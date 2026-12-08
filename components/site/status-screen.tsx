import type { ReactNode } from "react";
import { TopoField } from "./topo-field";

/** The buttons a status screen offers: a red one for the main way out, an outlined one beside it. */
export const statusButton = {
  primary:
    "group flex items-center gap-[0.5em] rounded-full bg-red px-6 py-4 font-display text-[clamp(13px,1vw,15px)] leading-none text-cream shadow-[0_6px_16px_rgb(247_56_89/0.25)] transition-[filter] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cream",
  secondary:
    "flex items-center rounded-full border border-cream/30 px-6 py-4 font-display text-[clamp(13px,1vw,15px)] leading-none text-cream transition-colors hover:border-cream hover:bg-cream hover:text-bg",
};

export function StatusArrow() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-[1em] transition-transform group-hover:translate-x-0.5">
      <path d="M2 8h11M9 4l4 4-4 4" />
    </svg>
  );
}

/**
 * A whole-screen message for when a page can't be shown (404, an error): the contour map
 * behind, a large outlined code like the loading screen's percentage, a title, a line of
 * text and the ways out. Works for server and client pages alike.
 */
export function StatusScreen({ code, title, lead, children }: { code: string; title: string; lead: string; children: ReactNode }) {
  return (
    <main className="relative isolate grid min-h-svh place-items-center overflow-hidden bg-bg px-6 py-16 text-center">
      <div aria-hidden className="fixed inset-0 -z-10 opacity-55">
        <TopoField className="size-full" />
      </div>

      <div className="flex animate-rise flex-col items-center">
        <p
          aria-hidden
          className="font-display text-[clamp(96px,min(30svh,32vw),300px)] leading-none font-bold text-transparent tabular-nums [-webkit-text-stroke:clamp(1px,0.25svh,2.5px)_var(--cream)]"
        >
          {code}
        </p>
        <h1 className="mt-[clamp(16px,3.5svh,36px)] font-display text-[clamp(22px,2.4vw,38px)] leading-tight text-balance text-cream">{title}</h1>
        <p className="mt-3 max-w-[44ch] text-[clamp(14px,1.05vw,17px)] leading-relaxed text-muted">{lead}</p>
        <div className="mt-[clamp(24px,4.5svh,44px)] flex flex-wrap justify-center gap-3">{children}</div>
      </div>
    </main>
  );
}
