"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Pictures the home screen shows first; the counter waits for these (same URLs the page
 * uses). The plaque is drawn in code, so it needs no download.
 */
const ASSETS = ["/v4/tree.webp", "/v4/tree-corner.webp"];
/** The count never finishes faster than this, so it reads as a moment rather than a flicker. */
const MIN_MS = 1800;

// Once per page load: coming back to the home page during the same visit skips the loader.
let played = false;

/**
 * Loading screen ("0 %" → "100 %" with a bar) over the home screen, then the reveal.
 * Children style their entrance with `group-data-[intro=done]/intro:` variants.
 */
export function Intro({ label, children }: { label: string; children: ReactNode }) {
  const [done, setDone] = useState(played);
  const meterRef = useRef<HTMLDivElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const barRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (played) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const duration = reduced ? 400 : MIN_MS;

    // Real progress: each image and the fonts count as one step.
    const total = ASSETS.length + 1;
    let loaded = 0;
    const step = () => {
      loaded += 1;
    };
    for (const src of ASSETS) {
      const img = new Image();
      img.onload = img.onerror = step;
      img.src = src;
    }
    document.fonts.ready.then(step, step);

    const start = performance.now();
    let last = start;
    let shown = 0;
    let frame = 0;
    let timer = 0;
    const tick = (now: number) => {
      // Never run ahead of what has loaded, nor of the minimum duration.
      const goal = Math.min(loaded / total, (now - start) / duration, 1) * 100;
      // Ease toward the goal by elapsed time, so slow or throttled frames don't stall the count.
      const ease = 1 - Math.exp(-(now - last) / 90);
      last = now;
      shown = goal - shown < 0.5 ? goal : shown + (goal - shown) * ease;
      const value = Math.round(shown);
      if (valueRef.current) valueRef.current.textContent = String(value);
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown / 100})`;
      meterRef.current?.setAttribute("aria-valuenow", String(value));

      if (shown >= 100) {
        played = true;
        timer = window.setTimeout(() => setDone(true), reduced ? 0 : 320);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, []);

  return (
    <div data-intro={done ? "done" : "loading"} className="group/intro relative">
      {children}

      <div
        ref={meterRef}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={done ? 100 : 0}
        className="intro-loader pointer-events-none fixed inset-0 z-30 grid place-items-center transition-[opacity,visibility] duration-700 group-data-[intro=done]/intro:invisible group-data-[intro=done]/intro:opacity-0"
      >
        <div className="flex flex-col items-center gap-[2.9svh] transition-transform duration-700 ease-out-expo group-data-[intro=done]/intro:-translate-y-4">
          <p className="font-display text-[clamp(40px,min(11svh,17vw),128px)] leading-none font-bold text-transparent tabular-nums [-webkit-text-stroke:clamp(1px,0.2svh,2px)_var(--cream)]">
            <span ref={valueRef}>0</span> %
          </p>
          <span className="relative block h-[3px] w-[clamp(180px,20.7vw,340px)] overflow-hidden bg-track">
            <span ref={barRef} className="absolute inset-0 origin-left bg-cream" style={{ transform: "scaleX(0)" }} />
          </span>
        </div>
      </div>
    </div>
  );
}
