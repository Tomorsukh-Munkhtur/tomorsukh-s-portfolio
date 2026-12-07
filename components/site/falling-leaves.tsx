"use client";

import { useEffect, useRef, type RefObject } from "react";
import { breeze, fitCanvas, pointerVelocity, trackPointer } from "@/lib/gl";

/*
 * A few red leaves now and then come loose from a tree, drift toward the middle of the screen
 * with the same breeze that bends it, tumble as they fall, get blown about by a passing
 * pointer, and are gone once they leave the screen. Rustling the crown with the pointer
 * shakes one loose. Lengths are in tree units (the tree picture's width / 60, about 7 px on a
 * laptop).
 */
const MAX_LEAVES = 5;
const EVERY: [number, number] = [1.8, 4.5]; // seconds between leaves in an average breeze
const FIRST = 2.6; // the first leaf waits for the loading screen to clear
const SIZE: [number, number] = [1.9, 2.6]; // leaf length
const FALL = 3.2; // falling speed in still air, units per second
const WIND = 15; // drift toward the middle of the screen in a full gust, units per second
const CALM = 0.5; // even between gusts the air keeps moving this much
const LIFT = 4.5; // a strong gust lifts leaves a little instead of letting them sink
const FLUTTER = 2.2; // side-to-side swing while falling
const RELAX = 2.4; // how quickly a leaf takes up the air's speed, per second
const HAND_RADIUS = 7;
const HAND_CARRY = 0.9; // share of the pointer's speed passed on to a leaf it brushes
const HAND_AWAY = 9; // gentle push away from a pointer resting near a leaf
const RUSTLE = 22; // pointer speed over the crown (units per second) that shakes a leaf loose
// The tree's reds: front of the leaf, back of the leaf (paler), vein.
const COLOURS = [
  ["#e8435a", "#f27a8b", "#b02d43"],
  ["#de3a52", "#ef6f82", "#a5283d"],
  ["#ef5266", "#f5899a", "#b8344a"],
];

/** A leaf one unit long, along +x from stalk to tip, centred on the origin (an SVG path). */
const LEAF = "M-0.38 0C-0.22 -0.3 0.22 -0.31 0.5 0C0.24 0.28 -0.2 0.33 -0.38 0Z";

type Leaf = {
  x: number; y: number; vx: number; vy: number;
  size: number; angle: number; spin: number;
  turn: number; turnSpeed: number; // tumbling about its own length
  swing: number; swingSpeed: number;
  age: number; colours: string[];
};

const between = ([a, b]: [number, number]) => a + Math.random() * (b - a);

/** Which tree the leaves come from and how they leave it. */
export type LeafSource = {
  /** Where leaves come loose, as fractions of the (unturned) tree picture. */
  spawn: [number, number][];
  /** The part of the picture a pointer can rustle: left, top, right, bottom fractions. */
  crown: [number, number, number, number];
  /** The picture's turn, in degrees clockwise about its middle (its CSS `rotate`). */
  angle: number;
  /** Which way the breeze carries them across the screen: -1 left, 1 right. */
  drift: -1 | 1;
};

/**
 * Converts between the tree picture's own fractions and screen px, for a picture turned
 * about its middle. Its layout size (offsetWidth/Height) is the unturned one.
 */
function pictureFrame(tree: HTMLElement, angle: number) {
  const a = (angle * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const r = tree.getBoundingClientRect();
  const w = tree.offsetWidth;
  const h = tree.offsetHeight;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  return {
    width: w,
    toScreen: (fx: number, fy: number): [number, number] => {
      const x = (fx - 0.5) * w;
      const y = (fy - 0.5) * h;
      return [cx + c * x - s * y, cy + s * x + c * y];
    },
    toPicture: (px: number, py: number): [number, number] => {
      const x = px - cx;
      const y = py - cy;
      return [(c * x + s * y) / w + 0.5, (-s * x + c * y) / h + 0.5];
    },
  };
}

function startLeaves(canvas: HTMLCanvasElement, tree: HTMLElement, source: LeafSource) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const shape = new Path2D(LEAF);
  const { pointer, stop: stopPointer } = trackPointer();
  const handSpeed = pointerVelocity();
  const leaves: Leaf[] = [];
  let frame = 0;
  let last = 0;
  let next = FIRST;
  let clock = 0;
  let lastRustle = -Infinity;
  let drawn = true;

  const resize = () => {
    const dpr = fitCanvas(canvas);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const spawn = (x: number, y: number, unit: number) => {
    leaves.push({
      x, y, vx: 0, vy: 0,
      size: between(SIZE) * unit,
      angle: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 1.6,
      turn: Math.random() * Math.PI * 2,
      turnSpeed: (Math.random() < 0.5 ? -1 : 1) * between([1.8, 3.6]),
      swing: Math.random() * Math.PI * 2,
      swingSpeed: between([1.6, 2.6]),
      age: 0,
      colours: COLOURS[Math.floor(Math.random() * COLOURS.length)],
    });
  };

  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const dt = Math.min((now - (last || now)) / 1000, 0.05);
    last = now;
    clock += dt;

    const box = canvas.getBoundingClientRect();
    const picture = pictureFrame(tree, source.angle);
    const unit = picture.width / 60;
    if (unit <= 0 || box.width <= 0) return;
    const W = box.width;
    const H = box.height;
    const air = breeze(now / 1000);
    const wind = source.drift * WIND * Math.max(CALM, air) * unit;

    // The pointer, in canvas px.
    const v = handSpeed(pointer, dt || 1 / 60);
    const px = pointer.x - box.left;
    const py = pointer.y - box.top;

    // A new leaf every few seconds (sooner in a gust), and one whenever the crown is rustled.
    if (clock >= next) {
      next = clock + between(EVERY) / (0.6 + 0.8 * Math.max(0, air));
      if (leaves.length < MAX_LEAVES) {
        const [fx, fy] = source.spawn[Math.floor(Math.random() * source.spawn.length)];
        const [x, y] = picture.toScreen(fx, fy);
        spawn(x - box.left, y - box.top, unit);
      }
    }
    const [hx, hy] = picture.toPicture(pointer.x, pointer.y);
    const [x0, y0, x1, y1] = source.crown;
    const overCrown = pointer.active && hx > x0 && hx < x1 && hy > y0 && hy < y1;
    if (overCrown && Math.hypot(v.vx, v.vy) / unit > RUSTLE && clock - lastRustle > 0.7 && leaves.length < MAX_LEAVES) {
      lastRustle = clock;
      spawn(px, py, unit);
    }

    const k = 1 - Math.exp(-dt * RELAX);
    for (let i = leaves.length - 1; i >= 0; i--) {
      const leaf = leaves[i];
      leaf.age += dt;
      leaf.turn += leaf.turnSpeed * dt;
      leaf.swing += leaf.swingSpeed * dt;
      // Edge-on it slips through the air faster; flat it floats.
      const flat = Math.abs(Math.cos(leaf.turn));
      let ax = wind + Math.sin(leaf.swing) * FLUTTER * unit;
      let ay =
        FALL * unit * (0.75 + 0.45 * (1 - flat)) +
        Math.cos(leaf.swing * 2) * 0.8 * unit -
        LIFT * unit * Math.max(0, air - 0.4);
      let spin = leaf.spin;
      if (pointer.active) {
        const dx = leaf.x - px;
        const dy = leaf.y - py;
        const d = Math.hypot(dx, dy);
        const r = HAND_RADIUS * unit;
        if (d < r) {
          const f = (1 - d / r) ** 2;
          ax += v.vx * HAND_CARRY * f + (dx / (d || 1)) * HAND_AWAY * unit * f;
          ay += v.vy * HAND_CARRY * f + (dy / (d || 1)) * HAND_AWAY * unit * f;
          spin += ((dx * v.vy - dy * v.vx) / (r * unit)) * 0.05 * f;
        }
      }
      leaf.vx += (ax - leaf.vx) * k;
      leaf.vy += (ay - leaf.vy) * k;
      leaf.spin += (spin - leaf.spin) * k;
      leaf.x += leaf.vx * dt;
      leaf.y += leaf.vy * dt;
      leaf.angle += leaf.spin * dt + Math.cos(leaf.swing) * 0.6 * dt;
      const s = leaf.size;
      if (leaf.y - s > H || leaf.x + s < 0 || leaf.x - s > W) leaves.splice(i, 1);
    }

    if (!leaves.length && !drawn) return;
    ctx.clearRect(0, 0, W, H);
    drawn = leaves.length > 0;
    for (const leaf of leaves) {
      const c = Math.cos(leaf.turn);
      const [front, back, vein] = leaf.colours;
      ctx.save();
      ctx.globalAlpha = Math.min(1, leaf.age / 0.4);
      // A soft shadow lifts it off the crown and the map behind.
      ctx.shadowColor = "rgb(8 12 24 / 0.45)";
      ctx.shadowBlur = leaf.size * 0.25;
      ctx.shadowOffsetY = leaf.size * 0.12;
      ctx.translate(leaf.x, leaf.y);
      ctx.rotate(leaf.angle);
      // Tumbling about its length squashes it across; never quite to a line.
      ctx.scale(leaf.size, leaf.size * (Math.sign(c) || 1) * Math.max(0.12, Math.abs(c)));
      ctx.fillStyle = c >= 0 ? front : back;
      ctx.fill(shape);
      ctx.shadowColor = "transparent";
      ctx.strokeStyle = vein;
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.moveTo(-0.56, 0.03);
      ctx.lineTo(0.36, 0);
      ctx.stroke();
      ctx.restore();
    }
  };
  frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    stopPointer();
  };
}

/**
 * Leaves falling from a tree. Covers its positioned parent; `tree` is the tree picture's
 * box, which says where the crown is and how big a leaf should be, and `source` says where
 * on it leaves come loose and which way they drift.
 */
export function FallingLeaves({ tree, source }: { tree: RefObject<HTMLElement | null>; source: LeafSource }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const box = tree.current;
    if (!canvas || !box || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return startLeaves(canvas, box, source);
  }, [tree, source]);

  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 size-full" />;
}
