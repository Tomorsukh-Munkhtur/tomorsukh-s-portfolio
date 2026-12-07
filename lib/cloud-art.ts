/*
 * The night sky on the left of the home screen: a full moon and Mongolian-style clouds
 * (heads of overlapping round lobes with curling lines inside, and long flowing tails),
 * drawn as SVG paths. Units are px of the 1240 × 720 home-screen mockup.
 *
 * `cloudPaths` takes the time and how much each cloud is being stirred, so the same code
 * draws the still picture and every frame of the moving one.
 */

export type P = [number, number];
/** A round lobe of a cloud's head: centre x, y and radius. */
export type Lobe = [number, number, number];

export type Cloud = {
  /** Back to front. They overlap heavily, so the head reads as one bumpy mass. */
  lobes: Lobe[];
  /**
   * The tail's centre line, a cubic that starts under the head (the head sits on it) and
   * runs out to the tip, and its width at the start.
   */
  tail: [P, P, P, P];
  tailWidth: number;
};

/** The user's palette. */
export const SKY_COLOURS = {
  red: "#F73859",
  cream: "#F3ECC8",
  night: "#283149",
  dusk: "#404B69",
};

export const MOON = { x: 210, y: 248, r: 52 };

export const CLOUDS: Cloud[] = [
  {
    // The big one across the bottom of the moon.
    lobes: [
      [182, 280, 25], [222, 286, 21], [150, 293, 19], [250, 302, 15],
      [124, 312, 15], [160, 311, 20], [201, 307, 22], [238, 316, 14],
    ],
    tail: [[118, 322], [230, 334], [360, 296], [486, 300]],
    tailWidth: 26,
  },
  {
    lobes: [[104, 440, 18], [134, 447, 14], [80, 455, 13], [110, 461, 16], [140, 465, 10]],
    tail: [[76, 468], [170, 478], [280, 440], [392, 452]],
    tailWidth: 18,
  },
  {
    lobes: [[348, 170, 13], [328, 179, 10], [365, 180, 9], [346, 183, 11]],
    tail: [[326, 186], [390, 192], [436, 166], [486, 172]],
    tailWidth: 11,
  },
];

const n = (v: number) => Math.round(v * 100) / 100;
const line = (pts: P[]) => `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}`;

function bezier([a, b, c, d]: [P, P, P, P], t: number): P {
  const m = 1 - t;
  return [
    m * m * m * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * c[0] + t * t * t * d[0],
    m * m * m * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * c[1] + t * t * t * d[1],
  ];
}

/** An evenly tightening spiral from radius r0 to r1, starting at angle a0, `way` = ±1. */
function spiral(c: P, r0: number, r1: number, a0: number, turns: number, way: number, steps = 70): P[] {
  const pts: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const a = a0 + way * turns * 2 * Math.PI * s;
    const r = r0 + (r1 - r0) * s;
    pts.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]);
  }
  return pts;
}

/** Points along the tail, each with its normal and width; the tail waves in the wind. */
function tailFrame(cloud: Cloud, time: number, wind: number, steps = 48) {
  const out: { p: P; nx: number; ny: number; w: number; s: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const s = i / steps;
    const p = bezier(cloud.tail, s);
    const q = bezier(cloud.tail, Math.min(1, s + 1e-3));
    const r = bezier(cloud.tail, Math.max(0, s - 1e-3));
    const tx = q[0] - r[0];
    const ty = q[1] - r[1];
    const l = Math.hypot(tx, ty) || 1;
    const nx = -ty / l;
    const ny = tx / l;
    // A wave runs out along the tail, growing toward the tip.
    const wave = Math.sin(s * 7 - time * (1.2 + wind)) * s * s * (3 + 4 * wind);
    out.push({ p: [p[0] + nx * wave, p[1] + ny * wave], nx, ny, w: cloud.tailWidth * (1 - s) ** 0.85, s });
  }
  return out;
}

export type CloudPaths = {
  /** Filled shapes, back to front: the tail, then each lobe with the rim drawn under it. */
  tail: string;
  lobes: { body: string; curl: string }[];
  /** Thin lines along the tail. */
  streaks: string;
};

/**
 * One cloud at `time` seconds. `wind` (0…1) speeds up the tail's wave; `spin` turns the
 * curls inside the lobes (radians), for a pointer stirring them.
 */
export function cloudPaths(cloud: Cloud, time = 0, wind = 0.5, spin = 0): CloudPaths {
  const frame = tailFrame(cloud, time, wind);
  const left = frame.map(({ p, nx, ny, w }): P => [p[0] + (nx * w) / 2, p[1] + (ny * w) / 2]);
  const right = frame.map(({ p, nx, ny, w }): P => [p[0] - (nx * w) / 2, p[1] - (ny * w) / 2]);
  // Rounded where it starts, under the head.
  const cap = n(cloud.tailWidth / 2);
  const tail = `${line(right.reverse())}A${cap} ${cap} 0 0 0 ${n(left[0][0])} ${n(left[0][1])}${line(left).replace("M", "L")}Z`;

  // The streaks start where the tail comes out from under the head.
  const clear = Math.max(...cloud.lobes.map(([x, , r]) => x + r)) - 4;
  const streak = (k: number) =>
    line(frame.filter(({ p, s }) => p[0] > clear && s < 0.72).map(({ p, nx, ny, w }): P => [p[0] + nx * w * k, p[1] + ny * w * k]));
  const streaks = streak(0.22) + streak(-0.2);

  const cx = cloud.lobes.reduce((sum, [x]) => sum + x, 0) / cloud.lobes.length;
  const lobes = cloud.lobes.map(([x, y, r]) => {
    const body = `M${n(x - r)} ${n(y)}a${n(r)} ${n(r)} 0 1 0 ${n(2 * r)} 0a${n(r)} ${n(r)} 0 1 0 ${n(-2 * r)} 0Z`;
    // A line that rises from the bottom of the bump, follows its edge over the top and curls
    // in. Bumps left of the middle curl one way, those right of it the other.
    const way = x <= cx ? 1 : -1;
    const start = (way > 0 ? 2.35 : 0.8) + spin * way;
    const curl = line(spiral([x, y + r * 0.06], r * 0.84, r * 0.14, start, 1.35, way));
    return { body, curl };
  });
  return { tail, lobes, streaks };
}

/** Moon and clouds as SVG markup (no outer <svg>), for a still picture or a first frame. */
export function skyMarkup(colours: { body: string; line: string; accent?: string } = {
  body: SKY_COLOURS.dusk,
  line: SKY_COLOURS.cream,
}) {
  const { x, y, r } = MOON;
  const moon =
    `<circle cx="${x}" cy="${y}" r="${r * 3.4}" fill="url(#sky-halo)"/>` +
    `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#sky-moon)"/>` +
    `<g fill="#d2c697" opacity="0.4" filter="url(#sky-soft)">` +
    [[-0.28, -0.1, 0.26, 0.2], [0.18, 0.12, 0.3, 0.22], [-0.05, 0.42, 0.18, 0.12], [0.3, -0.36, 0.14, 0.1]]
      .map(([dx, dy, rx, ry]) => `<ellipse cx="${n(x + dx * r)}" cy="${n(y + dy * r)}" rx="${n(rx * r)}" ry="${n(ry * r)}"/>`)
      .join("") +
    `</g>`;
  const defs =
    `<defs><radialGradient id="sky-halo" cx="${x}" cy="${y}" r="${r * 3.4}" gradientUnits="userSpaceOnUse">` +
    `<stop offset="0" stop-color="${SKY_COLOURS.cream}" stop-opacity="0.16"/><stop offset="0.35" stop-color="${SKY_COLOURS.cream}" stop-opacity="0.06"/><stop offset="1" stop-color="${SKY_COLOURS.cream}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="sky-moon" cx="0.38" cy="0.34" r="0.75"><stop offset="0" stop-color="#fffbe6"/><stop offset="0.6" stop-color="${SKY_COLOURS.cream}"/><stop offset="1" stop-color="#d9cea2"/></radialGradient>` +
    `<filter id="sky-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${n(r * 0.06)}"/></filter></defs>`;
  const clouds = CLOUDS.map((cloud) => {
    const c = cloudPaths(cloud);
    const lobes = c.lobes
      .map(
        (l) =>
          `<path d="${l.body}" fill="${colours.body}"/><path d="${l.curl}" fill="none" stroke="${colours.line}" stroke-width="1.1" stroke-linecap="round"/>`,
      )
      .join("");
    return (
      `<g><path d="${c.tail}" fill="${colours.body}"/>` +
      `<path d="${c.streaks}" fill="none" stroke="${colours.accent ?? colours.line}" stroke-width="1" stroke-linecap="round"/>${lobes}</g>`
    );
  }).join("");
  return defs + moon + clouds;
}
