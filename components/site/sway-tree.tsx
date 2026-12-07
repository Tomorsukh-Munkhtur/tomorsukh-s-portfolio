"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { FallingLeaves, type LeafSource } from "@/components/site/falling-leaves";
import { breeze, createProgram, FULL_TRIANGLE_VERTEX, fitCanvas, gust, loadTexture, pointerVelocity, SIMPLEX_3D, trackPointer } from "@/lib/gl";
import { cn } from "@/lib/utils";

/*
 * The red trees from Figma, bent by the wind on the GPU: each crown leans toward the middle
 * of the screen with the breeze (more the higher up), the leaves flutter on their own, and a
 * passing pointer rustles the leaves and gives the tree a push. A few leaves come loose and
 * fall (FallingLeaves). Distances are in widths of the tree picture.
 */
const SWAY = 0.025; // how far the crown top leans in a strong gust
const SWAY_SPRING = 5; // the crown's springiness (about 0.35 swings a second)
const SWAY_DAMPING = 0.9;
const HAND_SWAY = 0.012; // how hard a passing pointer pushes the crown
const HAND_DECAY = 1.4; // how quickly rustling dies down, per second
// Room around the picture inside the canvas (left and top) for the crown to lean into.
const ROOM_X = 0.08;
const ROOM_Y = 0.06;

type Tree = {
  src: string;
  width: number;
  height: number;
  /** The picture's turn, degrees clockwise about its middle (applied as CSS `rotate`). */
  angle: number;
  /** The screen cuts the picture on its right edge, so that edge must not move. */
  cutRight: boolean;
  leaves: Omit<LeafSource, "angle">;
};

export const TREES = {
  // Bottom right, cut by the screen on the right and at the bottom. Leaves come loose along
  // the top and the upper left edge of the crown and drift left, over the middle.
  right: {
    src: "/v4/tree.webp",
    width: 1299,
    height: 1494,
    angle: 0,
    cutRight: true,
    leaves: {
      spawn: [
        [0.6, 0.32], [0.66, 0.32], [0.79, 0.29], [0.9, 0.35], [0.52, 0.36], [0.45, 0.42],
        [0.54, 0.48], [0.38, 0.55], [0.34, 0.59], [0.38, 0.69],
      ],
      crown: [0.3, 0.3, 1.1, 0.8],
      drift: -1,
    },
  },
  // Top left: Figma's watercolour tree repainted in the red tree's colours, upright in its
  // picture (with clear room around the crown) and turned so it reaches in from the left
  // edge. Leaves come loose on the crown's lower right rim and drift right, over the middle.
  corner: {
    src: "/v4/tree-corner.webp",
    width: 1004,
    height: 1465,
    angle: 35.78,
    cutRight: false,
    leaves: {
      spawn: [
        [0.74, 0.42], [0.14, 0.27], [0.65, 0.78], [0.7, 0.06], [0.95, 0.61], [0.47, 0.57],
        [0.47, 0.28], [0.3, 0.43], [0.82, 0.22], [0.69, 0.63],
      ],
      crown: [0.06, 0.06, 0.95, 0.8],
      drift: 1,
    },
  },
} satisfies Record<string, Tree>;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec4 uBox;     // the picture inside the canvas: x, y, width, height (canvas uv)
uniform float uAspect; // picture width / height
uniform float uTime;
uniform float uWind;   // 0…1, how gusty it is right now
uniform float uSway;   // lean of the crown top, in picture widths
uniform vec3 uHand;    // pointer in picture uv; z = how much it is rustling, 0…1
uniform float uCutRight; // 1 if the screen cuts the picture on the right
in vec2 vUv;
out vec4 outColor;
${SIMPLEX_3D}
void main() {
  vec2 p = (vUv - uBox.xy) / uBox.zw;
  // 0 where the screen cuts the trunk at the bottom, 1 toward the top of the crown.
  float up = clamp((1.0 - p.y) / 0.75, 0.0, 1.0);
  float bend = up * up;

  // Leaves are the red parts of a blurred copy of the picture; the trunk stays firm.
  vec4 blur = textureLod(uTex, p, 3.0);
  float leaf = smoothstep(0.1, 0.28, blur.r - max(blur.g, blur.b));

  // Work in picture widths so circles stay round.
  vec2 w = vec2(p.x, p.y / uAspect);
  vec2 toHand = w - vec2(uHand.x, uHand.y / uAspect);
  float near = uHand.z * (1.0 - smoothstep(0.0, 0.3, length(toHand)));

  vec2 q = w * 9.0;
  float speed = 0.7 + 0.6 * uWind + 2.0 * near;
  vec2 flutter = vec2(snoise(vec3(q, uTime * speed)), snoise(vec3(q + 19.1, uTime * speed)));

  vec2 d = vec2(uSway * bend, 0.0);
  d += flutter * leaf * (0.0025 + 0.003 * uWind + 0.01 * near);
  d += normalize(toHand + 1e-5) * near * leaf * 0.012;
  // The screen cuts the trunk at the bottom (and some pictures on the right): keep those
  // edges still.
  d *= mix(1.0, 1.0 - smoothstep(0.95, 1.0, p.x), uCutRight) * (1.0 - smoothstep(0.92, 1.0, p.y));

  outColor = texture(uTex, p - vec2(d.x, d.y * uAspect));
}`;

type Options = {
  canvas: HTMLCanvasElement;
  /** The picture's box (it carries the turn); the canvas sits inside it. */
  box: HTMLElement;
  tree: Tree;
  onReady: () => void;
  onLost: () => void;
};

function startTree({ canvas, box, tree, onReady, onLost }: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return () => {};
  const program = createProgram(gl, FULL_TRIANGLE_VERTEX, FRAGMENT);
  if (!program) return () => {};
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uTime = u("uTime");
  const uWind = u("uWind");
  const uSway = u("uSway");
  const uHand = u("uHand");
  gl.uniform1f(u("uAspect"), tree.width / tree.height);
  gl.uniform1f(u("uCutRight"), tree.cutRight ? 1 : 0);
  const turn = (tree.angle * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  gl.uniform4f(u("uBox"), ROOM_X / (1 + ROOM_X), ROOM_Y / (1 + ROOM_Y), 1 / (1 + ROOM_X), 1 / (1 + ROOM_Y));

  const { pointer, stop: stopPointer } = trackPointer();
  const handSpeed = pointerVelocity();

  let texture: WebGLTexture | null = null;
  let frame = 0;
  let last = 0;
  let t = 0;
  let sway = 0;
  let swayV = 0;
  let rustle = 0;
  let ready = false;

  const resize = () => {
    fitCanvas(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - (last || now)) / 1000, 0.1);
    last = now;
    t += dt;

    // The pointer in the picture's own (unturned) fractions. A hidden tree does nothing.
    const boxW = box.offsetWidth;
    const boxH = box.offsetHeight;
    if (!boxW) return;
    const rect = box.getBoundingClientRect();
    const dx = pointer.x - (rect.left + rect.width / 2);
    const dy = pointer.y - (rect.top + rect.height / 2);
    const hx = (cos * dx + sin * dy) / boxW + 0.5;
    const hy = (-sin * dx + cos * dy) / boxH + 0.5;

    // A pointer moving over the crown rustles it and pushes it sideways.
    const v = handSpeed(pointer, dt || 1 / 60);
    const over = pointer.active && hx > -0.1 && hx < 1.1 && hy > 0.1 && hy < 1.05;
    const speed = Math.hypot(v.vx, v.vy) / boxW; // picture widths per second
    const across = cos * v.vx + sin * v.vy; // the pointer's speed along the picture's width
    rustle *= Math.exp(-dt * HAND_DECAY);
    if (over) rustle = Math.max(rustle, Math.min(1, speed / 2.5));

    // The breeze sets where the crown wants to lean; a spring makes it overshoot and settle.
    // Mostly leaning toward the middle with the breeze, swinging back a little between gusts.
    const wind = 0.5 + 0.5 * gust(t * 0.5, 2);
    const target = tree.leaves.drift * SWAY * breeze(now / 1000);
    let a = (target - sway) * SWAY_SPRING - swayV * SWAY_DAMPING;
    if (over) a += (across / boxW) * HAND_SWAY * Math.max(0, 1 - hy) * 4;
    swayV += a * dt;
    sway += swayV * dt;

    if (!texture) return;
    gl.uniform1f(uTime, t);
    gl.uniform1f(uWind, wind);
    gl.uniform1f(uSway, sway);
    gl.uniform3f(uHand, hx, hy, rustle);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (!ready) {
      ready = true;
      onReady();
    }
  };

  const lost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    onLost();
  };
  canvas.addEventListener("webglcontextlost", lost);

  let cancelled = false;
  loadTexture(gl, tree.src).then((tex) => {
    if (cancelled || !tex) return;
    texture = tex;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    resize();
    frame = requestAnimationFrame(loop);
  });

  return () => {
    cancelled = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    stopPointer();
    canvas.removeEventListener("webglcontextlost", lost);
    gl.deleteProgram(program);
    if (texture) gl.deleteTexture(texture);
  };
}

/**
 * One of the home screen's trees (see TREES), with its falling leaves. The picture is the
 * fallback and sets the size; the moving canvas takes over once it has drawn. `className`
 * places the box; the tree's turn is applied here.
 */
export function SwayTree({ variant, className }: { variant: keyof typeof TREES; className?: string }) {
  const tree: Tree = TREES[variant];
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const [live, setLive] = useState(false);
  const leaves = useMemo<LeafSource>(() => ({ ...tree.leaves, angle: tree.angle }), [tree]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startTree({
      canvas,
      box,
      tree,
      onReady: () => setLive(true),
      onLost: () => setLive(false),
    });
  }, [tree]);

  return (
    <>
      <div
        ref={boxRef}
        style={tree.angle ? { rotate: `${tree.angle}deg` } : undefined}
        className={cn("pointer-events-none select-none", className)}
      >
        <Image src={tree.src} alt="" width={tree.width} height={tree.height} unoptimized preload className={cn("h-auto w-full", live && "opacity-0")} />
        <canvas
          ref={canvasRef}
          aria-hidden
          className="absolute -top-[6%] -left-[8%] h-[106%] w-[108%]"
        />
      </div>
      {/* Over the whole screen (the tree's positioned parent), so leaves can drift anywhere. */}
      <FallingLeaves tree={boxRef} source={leaves} />
    </>
  );
}
