/*
 * Small WebGL 2 helpers shared by the moving pieces of the v4 home screen
 * (contour background, cloth plaque, swaying tree). Browser-only.
 */

/** Canvases never render above this pixel ratio; past 2 the extra pixels aren't visible. */
export const MAX_DPR = 2;

/** One triangle that covers the canvas. `vUv` runs 0→1 left to right and top to bottom. */
export const FULL_TRIANGLE_VERTEX = `#version 300 es
out vec2 vUv;
void main() {
  vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  vUv = vec2(p.x, 1.0 - p.y);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

/** 3D simplex noise: Ian McEwan, Ashima Arts / Stefan Gustavson (webgl-noise, MIT licence). */
export const SIMPLEX_3D = `
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v) {
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x;
  p1 *= norm.y;
  p2 *= norm.z;
  p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.warn("shader:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

/** Compiles and links a program; null if the GPU refuses it (the caller keeps its fallback). */
export function createProgram(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const vs = compile(gl, gl.VERTEX_SHADER, vertex);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
  const program = gl.createProgram();
  if (!vs || !fs || !program) return null;
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  // The shaders live on inside the program; flag them for deletion with it.
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    console.warn("program:", gl.getProgramInfoLog(program));
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * Puts a picture into a mipmapped texture with premultiplied alpha, replacing what
 * `texture` held (or making a new one). Leaves the texture bound.
 */
export function uploadTexture(gl: WebGL2RenderingContext, source: TexImageSource, texture?: WebGLTexture | null) {
  const target = texture ?? gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, target);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  return target;
}

/** Loads an image file into a texture (see uploadTexture). */
export async function loadTexture(gl: WebGL2RenderingContext, src: string) {
  const image = new Image();
  image.decoding = "async";
  image.src = src;
  try {
    await image.decode();
  } catch {
    return null;
  }
  if (gl.isContextLost()) return null;
  return uploadTexture(gl, image);
}

/**
 * Draws an SVG document (it must carry its xmlns) onto a canvas of the given pixel size,
 * so a texture made from it is as sharp as the screen needs.
 */
export async function rasteriseSvg(svg: string, width: number, height: number) {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const image = new Image(width, height);
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, width, height);
  return canvas;
}

/** Sizes the canvas backing store to its CSS box; returns the pixel ratio used. */
export function fitCanvas(canvas: HTMLCanvasElement) {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  const width = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const height = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return dpr;
}

/**
 * Where the pointer (mouse, pen or finger) is, in client px, and how fast it moves.
 * One shared listener for every animated piece on the page.
 */
export type PointerState = { x: number; y: number; active: boolean; moved: number };

const pointer: PointerState = { x: 0, y: 0, active: false, moved: 0 };
let listeners = 0;

const onMove = (event: PointerEvent) => {
  pointer.x = event.clientX;
  pointer.y = event.clientY;
  pointer.active = true;
  pointer.moved = performance.now();
};
const onLeave = () => {
  pointer.active = false;
};
// A lifted finger or pen is gone; a mouse stays where it is.
const onUp = (event: PointerEvent) => {
  if (event.pointerType !== "mouse") pointer.active = false;
};

/** Starts tracking (reference counted); call the returned function to stop. */
export function trackPointer() {
  if (listeners++ === 0) {
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onMove, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("pointercancel", onUp, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
    window.addEventListener("blur", onLeave);
  }
  return {
    pointer,
    stop() {
      if (--listeners === 0) {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerdown", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
        document.documentElement.removeEventListener("pointerleave", onLeave);
        window.removeEventListener("blur", onLeave);
      }
    },
  };
}

/**
 * Pointer velocity in client px per second, measured frame to frame. A pointer that just
 * appeared (or a finger that lands somewhere new) starts at rest instead of jumping.
 */
export function pointerVelocity() {
  let px = 0;
  let py = 0;
  let was = false;
  let vx = 0;
  let vy = 0;
  return (state: PointerState, dt: number) => {
    if (!state.active) {
      was = false;
      vx = vy = 0;
      return { vx, vy };
    }
    if (!was) {
      px = state.x;
      py = state.y;
      was = true;
    }
    // Light smoothing: mice report at uneven rates.
    const k = 1 - Math.exp(-dt / 0.05);
    vx += ((state.x - px) / dt - vx) * k;
    vy += ((state.y - py) / dt - vy) * k;
    px = state.x;
    py = state.y;
    return { vx, vy };
  };
}

/** A smooth, never-repeating wobble in −1…1 for wind gusts (sum of incommensurate sines). */
export function gust(t: number, seed = 0) {
  return (
    0.5 * Math.sin(t * 0.61 + seed) +
    0.3 * Math.sin(t * 1.37 + seed * 2.1 + 1.3) +
    0.2 * Math.sin(t * 2.71 + seed * 3.7 + 4.1)
  );
}

/**
 * The breeze across the home screen at `t` seconds of page time (performance.now() / 1000):
 * how hard it blows toward the left, mostly 0…1 with short lulls a little below 0. The tree
 * leans with it and its falling leaves drift with it, so they move together.
 */
export function breeze(t: number) {
  return 0.25 + 0.75 * gust(t * 1.1, 5);
}
