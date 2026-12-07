"use client";

import { useEffect, useRef } from "react";
import { createProgram, FULL_TRIANGLE_VERTEX, fitCanvas, SIMPLEX_3D } from "@/lib/gl";
import { cn } from "@/lib/utils";

/*
 * Contour lines drawn on the GPU from a slowly changing height field, so the map drifts
 * and reshapes itself over minutes. Close to the mockup's topography rather than a copy.
 *
 * Tuning (measured against the mockup at 1240 px wide):
 *   UNIT    – CSS px per noise unit at 1240 px; bigger = larger hills.
 *   LEVELS  – contour lines per unit of height; bigger = lines closer together.
 *   SPEED   – how fast the height field changes; lines creep about a pixel a second.
 *   DRIFT   – a slow sideways slide of the whole map, in noise units per second.
 *   LINE    – line colour and opacity over the night-blue background.
 */
const UNIT = 540;
const LEVELS = 7.5;
const SPEED = 0.003;
const DRIFT: [number, number] = [0.0012, 0.0006];
const LINE_RGB: [number, number, number] = [143 / 255, 163 / 255, 217 / 255];
const LINE_ALPHA = 0.16;
const LINE_WIDTH = 1; // CSS px
const FRAME_MS = 1000 / 30; // slow motion needs no more than 30 frames a second

const FRAGMENT = `#version 300 es
precision highp float;

uniform float uUnit;   // device px per noise unit
uniform float uTime;
uniform vec2 uDrift;
uniform float uLevels;
uniform float uHalfLine; // half the line width, device px
uniform vec4 uLine;
out vec4 outColor;
${SIMPLEX_3D}

float height(vec2 p, float t) {
  // A gentle warp bends the hills into ridges and valleys, like the mockup's map.
  vec2 q = p + 0.4 * vec2(snoise(vec3(p * 0.45, t * 0.7 + 11.0)), snoise(vec3(p * 0.45 + 7.3, t * 0.7 + 3.0)));
  float h = snoise(vec3(q, t));
  h += 0.32 * snoise(vec3(q * 2.1 + 5.1, t * 1.4));
  h += 0.07 * snoise(vec3(q * 4.3 + 1.7, t * 1.9));
  return h;
}

void main() {
  vec2 p = gl_FragCoord.xy / uUnit + uDrift;
  float v = height(p, uTime) * uLevels;
  // Distance to the nearest contour in device px, from the screen-space slope.
  float slope = max(length(vec2(dFdx(v), dFdy(v))), 1e-4);
  float f = fract(v);
  float d = min(f, 1.0 - f) / slope;
  float a = 1.0 - smoothstep(uHalfLine - 0.5, uHalfLine + 0.5, d);
  // Where the lines would bunch up closer than a couple of px, let them fade out.
  a *= 1.0 - smoothstep(0.3, 0.7, slope);
  a *= uLine.a;
  outColor = vec4(uLine.rgb * a, a);
}`;

/** Starts drawing into the canvas and returns a function that stops it. */
function startTopo(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: false, premultipliedAlpha: true });
  // No WebGL 2: the plain night-blue background stays, which is fine.
  if (!gl) return () => {};
  const program = createProgram(gl, FULL_TRIANGLE_VERTEX, FRAGMENT);
  if (!program) return () => {};
  gl.useProgram(program);
  gl.bindVertexArray(gl.createVertexArray());

  const u = (name: string) => gl.getUniformLocation(program, name);
  const uUnit = u("uUnit");
  const uTime = u("uTime");
  const uDrift = u("uDrift");
  const uHalfLine = u("uHalfLine");
  gl.uniform1f(u("uLevels"), LEVELS);
  gl.uniform4f(u("uLine"), ...LINE_RGB, LINE_ALPHA);

  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  // A fixed start, so the map looks the same each time the page opens and then drifts.
  const origin = performance.now();
  let frame = 0;
  let lastDraw = -Infinity;
  let lost = false;

  const draw = (now: number) => {
    const seconds = motion.matches ? 0 : (now - origin) / 1000;
    gl.uniform1f(uTime, seconds * SPEED);
    gl.uniform2f(uDrift, seconds * DRIFT[0], seconds * DRIFT[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    lastDraw = now;
    if (!canvas.dataset.ready) canvas.dataset.ready = "";
  };

  const resize = () => {
    const dpr = fitCanvas(canvas);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Hills scale with the screen like the mockup, but never shrink below a phone-sized map.
    const scale = Math.max(canvas.clientWidth, canvas.clientHeight * (1240 / 720), 900) / 1240;
    gl.uniform1f(uUnit, UNIT * scale * dpr);
    gl.uniform1f(uHalfLine, (LINE_WIDTH * dpr) / 2);
    if (!lost) draw(performance.now());
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    if (now - lastDraw >= FRAME_MS) draw(now);
  };

  const play = () => {
    cancelAnimationFrame(frame);
    if (!motion.matches && !lost) frame = requestAnimationFrame(loop);
  };

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  motion.addEventListener("change", play);
  const onLost = (event: Event) => {
    event.preventDefault();
    lost = true;
    cancelAnimationFrame(frame);
  };
  canvas.addEventListener("webglcontextlost", onLost);

  resize();
  play();

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    motion.removeEventListener("change", play);
    canvas.removeEventListener("webglcontextlost", onLost);
    gl.deleteProgram(program);
  };
}

/** Night-sky topographic map behind the home screen; it fades in on its first frame. */
export function TopoField({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!ref.current) return;
    return startTopo(ref.current);
  }, []);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn("pointer-events-none opacity-0 transition-opacity duration-[1500ms] data-ready:opacity-100", className)}
    />
  );
}
