"use client";

import { useEffect, useRef, useState } from "react";
import { createProgram, fitCanvas, gust, MAX_DPR, pointerVelocity, rasteriseSvg, trackPointer, uploadTexture } from "@/lib/gl";
import { PLAQUE_H, PLAQUE_W, plaqueSvg } from "@/lib/plaque-art";
import { cn } from "@/lib/utils";

/*
 * The name plaque as a hanging piece of heavy cloth: a small mass-spring sheet pinned along
 * its top edge, stirred by a light breeze and pushed by the pointer. Its texture is the
 * plaque drawn in code (lib/plaque-art), rasterised at the size the screen needs, with a fine
 * plain weave and a satin sheen on the folds. Lengths are in plaque widths, time in seconds.
 */
const COLS = 14;
const ROWS = 28;
const STEP = 1 / 60;
const ITERATIONS = 10;
const GRAVITY = 20;
const DAMPING = 0.986;
const SHAPE = 1.6; // pull back toward hanging flat, so folds never stay
const WIND_SIDE = 1.3; // sideways breeze; the hem drifts a little
const WIND_FRONT = 3.2; // breeze through the cloth; makes the slow ripples
const AERO = 1.4;
const DRAG = 0.8;
const HAND_RADIUS = 0.5;
const HAND_PUSH = 4;
const HAND_DENT = 6;
const HAND_MAX = 6; // widths per second
const DEPTH = 4; // viewing distance for a touch of perspective, in widths
// Room around the plaque inside the canvas, so a swing or the shadow is never cut off.
const SIDE = 0.5;
const THREADS = 125; // threads across the plaque; the weave fades out when they get too fine to see
const WEAVE = 0.07; // how much the threads show
const SATIN = 0.09; // strength of the sheen along folds
const TEXTURE_SCALE = 1.25; // texture px per screen px, headroom for bulges toward the viewer
const ASPECT = PLAQUE_H / PLAQUE_W;
const LIGHT = (() => {
  const v = [-0.35, -0.55, 1];
  const l = Math.hypot(v[0], v[1], v[2]);
  return v.map((c) => c / l) as [number, number, number];
})();

const VERTEX = `#version 300 es
in vec3 aPos;
in vec3 aNormal;
in vec2 aUv;
uniform vec2 uSpan; // canvas size in plaque widths
out vec2 vUv;
out vec3 vNormal;
void main() {
  vUv = aUv;
  vNormal = aNormal;
  // Parts that bulge toward the viewer look a touch larger.
  float s = ${DEPTH.toFixed(1)} / (${DEPTH.toFixed(1)} - aPos.z);
  vec2 c = vec2(0.5, uSpan.y * 0.45);
  vec2 q = c + (aPos.xy - c) * s;
  vec2 p = vec2((q.x + ${SIDE.toFixed(2)}) / uSpan.x, q.y / uSpan.y);
  gl_Position = vec4(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D uTex;
uniform vec3 uLight;
in vec2 vUv;
in vec3 vNormal;
out vec4 outColor;

// A rounded strand: 1 along its middle, 0 at its edges (averages 2/3).
float strand(float f) { return 1.0 - 4.0 * f * f; }
// How much a highlight from the light and the viewer catches threads running along t.
float satin(vec3 t, vec3 h) { float th = dot(t, h); return pow(max(1.0 - th * th, 0.0), 40.0); }

void main() {
  vec4 c = texture(uTex, vUv);
  vec3 n = normalize(vNormal);
  vec3 h = normalize(uLight + vec3(0.0, 0.0, 1.0));

  // 1.0 where the cloth hangs flat, so the artwork keeps its colours; folds turn to or from the light.
  float shade = clamp(mix(1.0, dot(n, uLight) / uLight.z, 0.9), 0.6, 1.25);

  // Plain weave: warp and weft take turns on top, cell by cell. Fades out when a thread
  // would be thinner than about two screen pixels, so it never shimmers.
  vec2 g = vUv * vec2(${THREADS.toFixed(1)}, ${(THREADS * ASPECT).toFixed(1)});
  vec2 fw = fwidth(g);
  float fine = 1.0 - smoothstep(0.35, 0.6, max(fw.x, fw.y));
  vec2 f = fract(g) - 0.5;
  float warpOnTop = mod(floor(g.x) + floor(g.y), 2.0);
  float weave = mix(strand(f.y), strand(f.x), warpOnTop);
  float threads = 1.0 + (weave - 2.0 / 3.0) * ${WEAVE.toFixed(3)} * fine;

  // Satin: the weft runs across the cloth, so folds that turn it toward the light catch a
  // long soft highlight. Only the gain over hanging flat counts.
  vec3 weft = normalize(vec3(1.0, 0.0, 0.0) - n * n.x);
  float sheen = max(satin(weft, h) - satin(vec3(1.0, 0.0, 0.0), h), 0.0) * ${SATIN.toFixed(3)};
  float gloss = max(pow(max(dot(n, h), 0.0), 40.0) - pow(h.z, 40.0), 0.0) * 0.06;

  outColor = vec4(c.rgb * shade * threads + (sheen + gloss) * c.a, c.a);
}`;

type Hand = { x: number; y: number; vx: number; vy: number; on: boolean };

function makeCloth(aspect: number) {
  const W = COLS + 1;
  const count = W * (ROWS + 1);
  const pos = new Float32Array(count * 3);
  const rest = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);
  const free = new Uint8Array(count);
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= COLS; i++) {
      const k = j * W + i;
      rest[k * 3] = i / COLS;
      rest[k * 3 + 1] = (j / ROWS) * aspect;
      uv[k * 2] = i / COLS;
      uv[k * 2 + 1] = j / ROWS;
      free[k] = j === 0 ? 0 : 1; // the top edge hangs from above the screen
    }
  }
  pos.set(rest);
  const prev = pos.slice();

  // Springs: neighbours keep the weave, diagonals resist shear, two-apart links resist bending.
  const links: number[] = [];
  const lengths: number[] = [];
  const stiffness: number[] = [];
  const link = (a: number, b: number, s: number) => {
    links.push(a, b);
    lengths.push(Math.hypot(rest[a * 3] - rest[b * 3], rest[a * 3 + 1] - rest[b * 3 + 1]));
    stiffness.push(s);
  };
  for (let j = 0; j <= ROWS; j++) {
    for (let i = 0; i <= COLS; i++) {
      const k = j * W + i;
      if (i < COLS) link(k, k + 1, 1);
      if (j < ROWS) link(k, k + W, 1);
      if (i < COLS && j < ROWS) {
        // Cloth shears easily; that is what lets the hem swing under a fixed top edge.
        link(k, k + W + 1, 0.2);
        link(k + 1, k + W, 0.2);
      }
      if (i < COLS - 1) link(k, k + 2, 0.25);
      if (j < ROWS - 1) link(k, k + 2 * W, 0.25);
    }
  }

  const indices: number[] = [];
  for (let j = 0; j < ROWS; j++) {
    for (let i = 0; i < COLS; i++) {
      const k = j * W + i;
      indices.push(k, k + 1, k + W, k + 1, k + W + 1, k + W);
    }
  }

  const at = (i: number, j: number) => (Math.min(ROWS, Math.max(0, j)) * W + Math.min(COLS, Math.max(0, i))) * 3;

  const computeNormals = () => {
    for (let j = 0; j <= ROWS; j++) {
      for (let i = 0; i <= COLS; i++) {
        const r = at(i + 1, j);
        const l = at(i - 1, j);
        const d = at(i, j + 1);
        const u = at(i, j - 1);
        const tx = pos[r] - pos[l], ty = pos[r + 1] - pos[l + 1], tz = pos[r + 2] - pos[l + 2];
        const sx = pos[d] - pos[u], sy = pos[d + 1] - pos[u + 1], sz = pos[d + 2] - pos[u + 2];
        // across × down points toward the viewer when the cloth hangs flat
        let nx = ty * sz - tz * sy;
        let ny = tz * sx - tx * sz;
        let nz = tx * sy - ty * sx;
        const len = Math.hypot(nx, ny, nz) || 1;
        nx /= len;
        ny /= len;
        nz /= len;
        const k = at(i, j);
        normal[k] = nx;
        normal[k + 1] = ny;
        normal[k + 2] = nz;
      }
    }
  };

  const step = (dt: number, t: number, ax: number, ay: number, hand: Hand) => {
    computeNormals();
    const front = WIND_FRONT * (0.55 + 0.45 * gust(t * 0.35));
    const side = WIND_SIDE * gust(t * 0.23, 7);
    const dt2 = dt * dt;
    const raw = Math.hypot(hand.vx, hand.vy);
    const speed = Math.min(raw, HAND_MAX);
    const hx = raw > 0 ? (hand.vx * speed) / raw : 0;
    const hy = raw > 0 ? (hand.vy * speed) / raw : 0;
    for (let k = 0; k < count; k++) {
      if (!free[k]) continue;
      const o = k * 3;
      const x = pos[o], y = pos[o + 1], z = pos[o + 2];
      const vx = (x - prev[o]) / dt, vy = (y - prev[o + 1]) / dt, vz = (z - prev[o + 2]) / dt;
      // The breeze arrives in slow waves running down and across the cloth.
      const wave = 0.6 * Math.sin(t * 1.7 - y * 2.4 + x * 1.3) + 0.4 * Math.sin(t * 2.9 - y * 4.1 - x * 2.2);
      const rx = side * (0.7 + 0.3 * wave) - vx, ry = -vy, rz = -front * (0.35 + 0.65 * wave) - vz;
      const nx = normal[o], ny = normal[o + 1], nz = normal[o + 2];
      const dn = (nx * rx + ny * ry + nz * rz) * AERO;
      let fx = nx * dn + rx * DRAG - ax + (rest[o] - x) * SHAPE;
      let fy = ny * dn + ry * DRAG * 0.3 + GRAVITY - ay + (rest[o + 1] - y) * SHAPE;
      let fz = nz * dn + rz * DRAG * 0.3 + (rest[o + 2] - z) * SHAPE * 2;
      if (hand.on) {
        const dx = x - hand.x, dy = y - hand.y;
        const d = Math.hypot(dx, dy);
        if (d < HAND_RADIUS) {
          const f = (1 - d / HAND_RADIUS) ** 2;
          fx += hx * HAND_PUSH * f;
          fy += hy * HAND_PUSH * f;
          fz -= speed * HAND_DENT * f;
        }
      }
      // Verlet: keep (damped) velocity, add this step's forces.
      prev[o] = x;
      prev[o + 1] = y;
      prev[o + 2] = z;
      pos[o] = x + vx * dt * DAMPING + fx * dt2;
      pos[o + 1] = y + vy * dt * DAMPING + fy * dt2;
      pos[o + 2] = z + vz * dt * DAMPING + fz * dt2;
    }

    for (let n = 0; n < ITERATIONS; n++) {
      for (let c = 0, e = lengths.length; c < e; c++) {
        const ia = links[c * 2], ib = links[c * 2 + 1];
        const wa = free[ia], wb = free[ib];
        if (!wa && !wb) continue;
        const a = ia * 3, b = ib * 3;
        const dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2];
        const d = Math.hypot(dx, dy, dz);
        if (d === 0) continue;
        const diff = ((d - lengths[c]) / d) * stiffness[c];
        const sa = wa / (wa + wb), sb = wb / (wa + wb);
        pos[a] += dx * diff * sa;
        pos[a + 1] += dy * diff * sa;
        pos[a + 2] += dz * diff * sa;
        pos[b] -= dx * diff * sb;
        pos[b + 1] -= dy * diff * sb;
        pos[b + 2] -= dz * diff * sb;
      }
    }
  };

  return { pos, normal, uv, indices: new Uint16Array(indices), step, computeNormals };
}

type Options = { canvas: HTMLCanvasElement; onReady: () => void; onLost: () => void };

function startCloth({ canvas, onReady, onLost }: Options) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return () => {};
  const program = createProgram(gl, VERTEX, FRAGMENT);
  if (!program) return () => {};

  const cloth = makeCloth(ASPECT);
  const vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  const buffer = (data: Float32Array, name: string, size: number, usage: number) => {
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    const loc = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
    return b;
  };
  const posBuffer = buffer(cloth.pos, "aPos", 3, gl.DYNAMIC_DRAW);
  const normalBuffer = buffer(cloth.normal, "aNormal", 3, gl.DYNAMIC_DRAW);
  buffer(cloth.uv, "aUv", 2, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, cloth.indices, gl.STATIC_DRAW);

  gl.useProgram(program);
  const uSpan = gl.getUniformLocation(program, "uSpan");
  gl.uniform3f(gl.getUniformLocation(program, "uLight"), ...LIGHT);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const { pointer, stop: stopPointer } = trackPointer();
  const handSpeed = pointerVelocity();
  const hand: Hand = { x: 0, y: 0, vx: 0, vy: 0, on: false };

  let texture: WebGLTexture | null = null;
  let textureWidth = 0;
  let drawing = 0; // bumps on every (re)draw of the texture, so a stale one is dropped
  let frame = 0;
  let last = 0;
  let acc = 0;
  let t = 0;
  let ready = false;
  // How the plaque itself moves on screen (it drops in after the loading count).
  let lastTop = Number.NaN, lastLeft = 0, lastVy = 0, lastVx = 0;

  // The artwork is redrawn whenever the plaque gets noticeably bigger or smaller on screen.
  const paint = async () => {
    const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    const max = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    const plaque = canvas.clientWidth / (1 + 2 * SIDE);
    const width = Math.round(Math.min(plaque * dpr * TEXTURE_SCALE, max / ASPECT, 2048));
    if (width < 16 || Math.abs(width - textureWidth) < textureWidth * 0.2) return;
    textureWidth = width;
    const id = ++drawing;
    const height = Math.round(width * ASPECT);
    const art = await rasteriseSvg(plaqueSvg(width, height), width, height);
    if (!art || id !== drawing || gl.isContextLost()) return;
    texture = uploadTexture(gl, art, texture);
    if (!frame) frame = requestAnimationFrame(loop);
  };

  const resize = () => {
    fitCanvas(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
    lastTop = Number.NaN;
    paint();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - (last || now)) / 1000, 0.1);
    last = now;
    if (!texture) return;

    const rect = canvas.getBoundingClientRect();
    const unit = rect.width / (1 + 2 * SIDE);
    if (unit <= 0) return;

    // Moving the plaque shakes the cloth: the opposite of its acceleration acts on every point.
    let ax = 0, ay = 0;
    if (dt > 0 && !Number.isNaN(lastTop)) {
      const vx = (rect.left - lastLeft) / unit / dt;
      const vy = (rect.top - lastTop) / unit / dt;
      ax = Math.max(-60, Math.min(60, (vx - lastVx) / dt));
      ay = Math.max(-60, Math.min(60, (vy - lastVy) / dt));
      lastVx = vx;
      lastVy = vy;
    }
    lastTop = rect.top;
    lastLeft = rect.left;

    const v = handSpeed(pointer, dt || STEP);
    hand.on = pointer.active;
    hand.x = (pointer.x - rect.left) / unit - SIDE;
    hand.y = (pointer.y - rect.top) / unit;
    hand.vx = v.vx / unit;
    hand.vy = v.vy / unit;

    acc += dt;
    let steps = 0;
    while (acc >= STEP && steps < 4) {
      cloth.step(STEP, t, ax, ay, hand);
      acc -= STEP;
      t += STEP;
      steps++;
    }
    if (steps === 4) acc = 0;

    cloth.computeNormals();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.pos);
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, cloth.normal);
    gl.uniform2f(uSpan, 1 + 2 * SIDE, rect.height / unit);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, cloth.indices.length, gl.UNSIGNED_SHORT, 0);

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

  gl.activeTexture(gl.TEXTURE0);
  resize();

  return () => {
    drawing++;
    cancelAnimationFrame(frame);
    observer.disconnect();
    stopPointer();
    canvas.removeEventListener("webglcontextlost", lost);
    gl.deleteProgram(program);
    if (texture) gl.deleteTexture(texture);
  };
}

/** The artwork as markup, for the still picture shown before (or instead of) the cloth. */
const PLAQUE = plaqueSvg();

/**
 * The hanging name plaque. The still drawing is the fallback (no WebGL 2, reduced motion,
 * no script) and sets the size; the cloth canvas takes over once it has drawn.
 */
export function ClothPlaque({ alt, className }: { alt: string; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startCloth({ canvas, onReady: () => setLive(true), onLost: () => setLive(false) });
  }, []);

  return (
    <div className={cn("relative", className)}>
      {/* Hidden with opacity, not visibility, so the name stays readable to screen readers. */}
      <div
        role="img"
        aria-label={alt}
        className={cn(
          "drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)] [&>svg]:block [&>svg]:h-auto [&>svg]:w-full",
          live && "opacity-0",
        )}
        dangerouslySetInnerHTML={{ __html: PLAQUE }}
      />
      <canvas
        ref={canvasRef}
        aria-hidden
        className="pointer-events-none absolute top-0 -left-1/2 h-[113%] w-[200%] drop-shadow-[0_18px_30px_rgb(0_0_0/0.35)]"
      />
    </div>
  );
}
