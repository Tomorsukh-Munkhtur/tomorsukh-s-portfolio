import { NAME_SCRIPT_SVG } from "./plaque-name-script";

/*
 * The name plaque, drawn in code as one SVG: a navy cloth with an "алхан хээ" (interlocking
 * hammer / T) fret, a cream border with two fine dark lines that runs round the rounded bottom,
 * cloud scrolls (ургалж) and a round boss along the bottom edge, and the name in Mongolian
 * script from the Figma file. Units are the Figma frame's: 201 × 404.
 *
 * The same markup is shown as a still picture and is rasterised into the cloth's texture,
 * so it stays sharp at any screen size.
 */

export const PLAQUE_W = 201;
export const PLAQUE_H = 404;

const R = 21; // bottom corner radius
const BORDER = 10.75; // cream border width
const U = 1.1; // fret unit: every fret line and every gap is one unit wide
const CELL = 6; // fret cell, in units

type P = [number, number];
const n = (v: number) => Math.round(v * 100) / 100;
const pt = ([x, y]: P) => `${n(x)} ${n(y)}`;

/** The plaque's outline moved `d` inward; open past the top edge, which hangs off screen. */
function outline(d: number) {
  const r = Math.max(R - d, 0.5);
  const b = PLAQUE_H - d;
  return `M${n(d)} -2V${n(PLAQUE_H - R)}A${n(r)} ${n(r)} 0 0 0 ${n(R)} ${n(b)}H${n(PLAQUE_W - R)}A${n(r)} ${n(r)} 0 0 0 ${n(PLAQUE_W - d)} ${n(PLAQUE_H - R)}V-2Z`;
}

/* ---------------------------------------------------------------------------
   Fret: T shapes that tile the plane (a strip of up and down T's, the next strip
   shifted by two cells). Each T is drawn as its outline, one unit inside its cell
   edges, plus a T-shaped spine down its middle: lines and gaps all one unit.
   --------------------------------------------------------------------------- */

const T_DOWN: P[] = [[0, 0], [3, 0], [3, 1], [2, 1], [2, 2], [1, 2], [1, 1], [0, 1]];
const T_UP: P[] = [[1, 0], [2, 0], [2, 1], [3, 1], [3, 2], [0, 2], [0, 1], [1, 1]];
const TILE = 4 * CELL * U; // the pattern repeats every 4 × 4 cells

function inset(poly: P[], d: number): P[] {
  // Both shapes run clockwise on screen, so (−dy, dx) points inside. Moving each corner
  // along the sum of its two edge normals insets a right-angled outline exactly.
  const normal = (a: P, b: P): P => {
    const dx = Math.sign(b[0] - a[0]);
    const dy = Math.sign(b[1] - a[1]);
    return [-dy, dx];
  };
  return poly.map((v, i) => {
    const prev = poly[(i + poly.length - 1) % poly.length];
    const next = poly[(i + 1) % poly.length];
    const a = normal(prev, v);
    const b = normal(v, next);
    return [v[0] + d * (a[0] + b[0]), v[1] + d * (a[1] + b[1])];
  });
}

function fretPath() {
  const s = CELL * U;
  const parts: string[] = [];
  const t = (shape: P[], up: boolean, cx: number, cy: number) => {
    const cells = shape.map(([x, y]): P => [(cx + x) * s, (cy + y) * s]);
    const ring = inset(cells, U);
    parts.push(`M${ring.map(pt).join("L")}Z`);
    // spine: along the bar's middle, and down (or up) the stem's middle
    const barY = (cy + (up ? 1.5 : 0.5)) * s;
    const stemX = (cx + 1.5) * s;
    const stemEnd = (cy + (up ? 0.5 : 1.5)) * s;
    parts.push(`M${pt([(cx + 0.5) * s, barY])}H${n((cx + 2.5) * s)}M${pt([stemX, barY])}V${n(stemEnd)}`);
  };
  // Draw a ring of neighbouring tiles too, so shapes that cross the tile edge wrap seamlessly.
  for (let ty = -1; ty <= 1; ty++) {
    for (let tx = -1; tx <= 1; tx++) {
      const ox = tx * 4;
      const oy = ty * 4;
      t(T_DOWN, false, ox, oy);
      t(T_UP, true, ox + 2, oy);
      t(T_DOWN, false, ox + 2, oy + 2);
      t(T_UP, true, ox, oy + 2);
    }
  }
  return parts.join("");
}

/* ---------------------------------------------------------------------------
   Cloud scrolls: a ribbon of varying width along a curve that ends in a spiral.
   --------------------------------------------------------------------------- */

function cubic(p0: P, p1: P, p2: P, p3: P, steps: number): P[] {
  const out: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const m = 1 - t;
    out.push([
      m * m * m * p0[0] + 3 * m * m * t * p1[0] + 3 * m * t * t * p2[0] + t * t * t * p3[0],
      m * m * m * p0[1] + 3 * m * m * t * p1[1] + 3 * m * t * t * p2[1] + t * t * t * p3[1],
    ]);
  }
  return out;
}

/**
 * A spiral that tightens evenly (so the gap between its turns stays the same), starting at
 * angle a0 (0 = right, π/2 = down) and turning clockwise on screen (way = 1) or
 * anticlockwise (way = −1).
 */
function spiral(c: P, r0: number, rEnd: number, a0: number, turns: number, way: 1 | -1, steps = 160) {
  const pts: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = a0 + way * turns * 2 * Math.PI * s;
    const r = r0 + (rEnd - r0) * s;
    pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  // Direction of travel at the start, for a smooth join with the curve before it.
  const dx = pts[1][0] - pts[0][0];
  const dy = pts[1][1] - pts[0][1];
  const len = Math.hypot(dx, dy);
  return { pts, start: pts[0], dir: [dx / len, dy / len] as P };
}

/** The control point that leaves (or arrives at) `p` along `dir`, `len` away. */
const along = (p: P, dir: P, len: number): P => [p[0] + dir[0] * len, p[1] + dir[1] * len];

/**
 * Outline of a ribbon along `pts`; `width(t)` gives its width at 0…1 along the length.
 * The far end is rounded off.
 */
function ribbon(pts: P[], width: (t: number) => number, shift: P = [0, 0]) {
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    lengths.push(lengths[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  }
  const total = lengths[lengths.length - 1];
  const left: P[] = [];
  const right: P[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const tx = b[0] - a[0];
    const ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    const w = width(lengths[i] / total) / 2;
    left.push([pts[i][0] + nx * w + shift[0], pts[i][1] + ny * w + shift[1]]);
    right.push([pts[i][0] - nx * w + shift[0], pts[i][1] - ny * w + shift[1]]);
  }
  const cap = n(width(1) / 2);
  const end = right[right.length - 1];
  return `M${left.map(pt).join("L")}A${cap} ${cap} 0 0 0 ${pt(end)}L${right.reverse().map(pt).join("L")}Z`;
}

/** Piecewise-linear width along a ribbon: [[t, width], …]. */
const widths = (stops: [number, number][]) => (t: number) => {
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, w0] = stops[i - 1];
      const [t1, w1] = stops[i];
      return w0 + ((w1 - w0) * (t - t0)) / (t1 - t0);
    }
  }
  return stops[stops.length - 1][1];
};

type Band = { pts: P[]; width: (t: number) => number; shineFrom?: number };

/*
 * The left half of the bottom ornament (the right half is its mirror image): an S of two
 * heavy cloud scrolls standing on the bottom border, after the Figma banner.
 *   – The outer scroll runs along the bottom border, turns up the side border and rolls in
 *     clockwise. Above it the same band flicks up into a wave crest.
 *   – The inner scroll rises from the bottom border at the centre, arches over toward the
 *     side and rolls in anticlockwise. Its stem meets its mirror image under the boss.
 * Pieces listed later are drawn on top of earlier ones.
 */
function bands(): Band[] {
  const outer = spiral([35.5, 361.5], 18.5, 3.6, Math.PI, 1.1, 1);
  const outerStem = cubic([57, 386.5], [19, 386.5], along(outer.start, outer.dir, -19), outer.start, 40);

  const inner = spiral([67, 378.5], 18.5, 4.5, -Math.PI / 2, 1.1, -1);
  const innerStem = cubic([98.5, 404], [98.5, 385], along(inner.start, inner.dir, -18), inner.start, 40);

  const crest = cubic([17, 358], [17, 340], [18.5, 330], [26.5, 330], 30);
  const crestTip = cubic([26.5, 330], [31.5, 330], [34.5, 333], [34, 338], 16);

  return [
    { pts: [...crest, ...crestTip.slice(1)], width: widths([[0, 12], [0.35, 8], [1, 1]]), shineFrom: 0.3 },
    { pts: [...outerStem, ...outer.pts.slice(1)], width: widths([[0, 15], [0.22, 13.5], [0.6, 10], [1, 6]]) },
    { pts: [...innerStem, ...inner.pts.slice(1)], width: widths([[0, 14], [0.25, 12], [0.6, 9.5], [1, 6]]) },
  ];
}

const BOSS: P = [100.5, 358.5];

function ornament() {
  const parts = bands();
  const shapes = parts.map((p) => ribbon(p.pts, p.width));
  // Raised, rounded bands: a light ridge nudged toward the light (top left) and a soft shade
  // on the far side, blurred so the metal looks cast rather than flat, and kept inside
  // their own band so they don't spill onto the band below.
  const lit = parts.map((p, i) => {
    const from = Math.floor((p.shineFrom ?? 0) * p.pts.length);
    const f = from / p.pts.length;
    const pts = p.pts.slice(from);
    const w = (k: number) => (t: number) => p.width(f + t * (1 - f)) * k;
    return `<path d="${shapes[i]}" fill="url(#pq-metal)"/><g clip-path="url(#pq-band${i})" filter="url(#pq-soft)"><path d="${ribbon(pts, w(0.5), [0.9, 1.2])}" fill="#8f876a" opacity="0.55"/><path d="${ribbon(pts, w(0.42), [-0.7, -0.9])}" fill="#fffdf2" opacity="0.75"/></g>`;
  });
  // Stroke every piece first, then fill them in order, so the outline runs round the whole
  // shape and each piece covers the shading of those under it.
  const half = `<g clip-path="url(#pq-half)"><g stroke="#5a5541" stroke-width="1.1" stroke-linejoin="round">${shapes.map((d) => `<path d="${d}"/>`).join("")}</g>${lit.join("")}</g>`;
  const [bx, by] = BOSS;
  const boss = `<circle cx="${bx}" cy="${by}" r="10" fill="url(#pq-metal)" stroke="#5a5541" stroke-width="0.55"/><circle cx="${bx}" cy="${by}" r="7.6" fill="url(#pq-boss)" stroke="#9a947b" stroke-width="0.6"/><path d="M${bx - 5.6} ${by - 2.8}A6.4 6.4 0 0 1 ${bx + 2.6} ${by - 6.1}" fill="none" stroke="#fffbe9" stroke-width="0.7" stroke-linecap="round" opacity="0.55"/>`;
  // Clip paths resolve in the user space of whatever uses them, so the mirrored half can
  // reuse the same ones.
  const clips =
    `<clipPath id="pq-half"><rect width="${PLAQUE_W / 2}" height="${PLAQUE_H}"/></clipPath>` +
    shapes.map((d, i) => `<clipPath id="pq-band${i}"><path d="${d}"/></clipPath>`).join("");
  return {
    clips,
    art: `<g clip-path="url(#pq-inside)"><g filter="url(#pq-lift)">${half}<g transform="matrix(-1 0 0 1 ${PLAQUE_W} 0)">${half}</g>${boss}</g></g>`,
  };
}

/**
 * The plaque as a standalone SVG document (xmlns included, so it can be rasterised),
 * `width` × `height` px; the drawing always fills it.
 */
export function plaqueSvg(width = PLAQUE_W, height = PLAQUE_H) {
  const field = outline(BORDER);
  const orn = ornament();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PLAQUE_W} ${PLAQUE_H}" width="${width}" height="${height}"><defs><linearGradient id="pq-cream" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#cfc8a8"/><stop offset="0.04" stop-color="#f4eecf"/><stop offset="0.5" stop-color="#ece5c5"/><stop offset="0.96" stop-color="#f1ebcb"/><stop offset="1" stop-color="#c8c1a1"/></linearGradient><linearGradient id="pq-metal" gradientUnits="userSpaceOnUse" x1="0" y1="328" x2="0" y2="400"><stop offset="0" stop-color="#f3edcf"/><stop offset="0.5" stop-color="#e0d9b8"/><stop offset="1" stop-color="#c3bc9c"/></linearGradient><radialGradient id="pq-boss" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#4b5671"/><stop offset="1" stop-color="#1c2437"/></radialGradient><radialGradient id="pq-depth" cx="0.5" cy="0.45" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.35"/></radialGradient><pattern id="pq-fret" patternUnits="userSpaceOnUse" width="${n(TILE)}" height="${n(TILE)}" x="${n(PLAQUE_W / 2 - TILE / 2)}" y="-1"><rect width="${n(TILE)}" height="${n(TILE)}" fill="#1e2739"/><g fill="none" stroke-width="${U}" stroke-linejoin="miter"><path d="${fretPath()}" stroke="#121a2b" transform="translate(0.35 0.4)"/><path d="${fretPath()}" stroke="#6a7591" transform="translate(-0.28 -0.3)"/><path d="${fretPath()}" stroke="#4a546d"/></g></pattern><clipPath id="pq-field"><path d="${field}"/></clipPath><clipPath id="pq-inside"><path d="${outline(9.1)}"/></clipPath>${orn.clips}<filter id="pq-soft" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="0.8"/></filter><filter id="pq-lift" x="-10%" y="-10%" width="120%" height="130%"><feDropShadow dx="0.6" dy="1.1" stdDeviation="1.1" flood-color="#000" flood-opacity="0.45"/></filter></defs><path d="${outline(0)}" fill="url(#pq-cream)"/><g fill="none" stroke="#4f535b" stroke-width="1"><path d="${outline(1)}"/><path d="${outline(5.5)}"/></g><g fill="none" stroke="#fffbe9" opacity="0.5"><path d="${outline(3.2)}" stroke-width="1.1"/><path d="${outline(8.3)}" stroke-width="1.6"/></g><path d="${field}" fill="url(#pq-fret)"/><g clip-path="url(#pq-field)"><path d="${field}" fill="url(#pq-depth)"/><path d="${outline(BORDER + 1)}" fill="none" stroke="#000" stroke-opacity="0.45" stroke-width="2.4"/></g>${orn.art}<g transform="translate(32.5 82.75)">${NAME_SCRIPT_SVG}</g></svg>`;
}
