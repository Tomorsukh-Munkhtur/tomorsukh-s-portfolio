"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { localePath } from "@/lib/i18n";
import type { ImageAsset } from "@/lib/types";
import { cn, pad } from "@/lib/utils";
import { Img } from "./img";
import { useLocale } from "./locale-provider";

export type WorkCard = {
  slug: string;
  /** Place in the full list, so a row keeps its number when the list is filtered. */
  n: number;
  title: string;
  category: string;
  categorySlug: string | null;
  cover: ImageAsset | null;
};

export type WorkFilter = { slug: string; name: string; count: number };

/** The row under the mouse. */
type Hovered = { slug: string; row: HTMLElement };

type Props = {
  cards: WorkCard[];
  filters: WorkFilter[];
  active: string | null;
  /** Where the page puts the category buttons and the list (two separate boxes). */
  filtersClassName?: string;
  listClassName?: string;
};

/** The list with the category from `?category=`, so a filtered list can be shared. */
export function WorkListFromUrl(props: Omit<Props, "active">) {
  const wanted = useSearchParams().get("category");
  const active = props.filters.some((f) => f.slug === wanted) ? wanted : null;
  return <WorkList {...props} active={active} />;
}

/**
 * Category buttons and the projects as a list of names, as two boxes the page places (on
 * the Work page: the buttons on the left, the list on the right). With a mouse, the row
 * under the pointer brightens and its picture follows the pointer; on touch screens each
 * row shows a small picture of its own instead. Choosing a category rewrites the address,
 * nothing reloads.
 */
export function WorkList({ cards, filters, active, filtersClassName, listClassName }: Props) {
  const { locale, dict } = useLocale();
  const shown = active ? cards.filter((c) => c.categorySlug === active) : cards;
  const [hovered, setHovered] = useState<Hovered | null>(null);

  const choose = (slug: string | null) => {
    const url = new URL(window.location.href);
    if (slug) url.searchParams.set("category", slug);
    else url.searchParams.delete("category");
    window.history.replaceState(null, "", url);
  };

  const chip = (selected: boolean) =>
    cn(
      "flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition-colors",
      selected ? "border-cream bg-cream text-bg" : "border-cream/25 text-cream/80 hover:border-cream/60 hover:text-cream",
    );

  return (
    <>
      <div role="group" aria-label={dict.project.category} className={cn("flex flex-wrap gap-2", filtersClassName)}>
        <button type="button" aria-pressed={!active} onClick={() => choose(null)} className={chip(!active)}>
          {dict.work.all}
          <span className="font-mono text-[11px] opacity-60">{cards.length}</span>
        </button>
        {filters.map((f) => (
          <button
            key={f.slug}
            type="button"
            aria-pressed={active === f.slug}
            onClick={() => choose(f.slug)}
            className={chip(active === f.slug)}
          >
            {f.name}
            <span className="font-mono text-[11px] opacity-60">{f.count}</span>
          </button>
        ))}
      </div>

      <div className={listClassName}>
        {shown.length === 0 ? (
          <p className="text-muted">{dict.work.empty}</p>
        ) : (
          // Keyed by the filter so the rows rise in again each time it changes. With a mouse
          // over one row, the others dim.
          <ul
            key={active ?? "all"}
            onPointerLeave={() => setHovered(null)}
            className="border-t border-cream/15 pointer-fine:[&:has(a:hover)_a:not(:hover)]:opacity-40"
          >
            {shown.map((card, i) => (
              <li key={card.slug} className="animate-rise" style={{ animationDelay: `${Math.min(i, 10) * 45}ms` }}>
                <Link
                  href={localePath(locale, `/work/${card.slug}`)}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setHovered({ slug: card.slug, row: e.currentTarget })}
                  className="group flex items-center gap-x-[clamp(14px,1.8vw,32px)] border-b border-cream/15 py-3.5 transition-opacity duration-500 ease-out-expo focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream pointer-fine:py-[clamp(14px,2.5svh,24px)]"
                >
                  {/* Touch screens: a small picture in the row. */}
                  <span className="relative aspect-[4/3] w-[clamp(76px,22vw,112px)] shrink-0 overflow-hidden rounded-[10px] bg-cream/5 ring-1 ring-cream/10 pointer-fine:hidden">
                    {card.cover && <Img src={card.cover.url} alt="" fill sizes="112px" className="object-cover" />}
                  </span>

                  <span className="hidden w-[2.5em] shrink-0 font-mono text-xs text-cream/45 tabular-nums transition-colors group-hover:text-red pointer-fine:block">
                    {pad(card.n)}
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[clamp(15px,min(1.75vw,4svh),30px)] leading-[1.15] text-pretty text-cream transition-transform duration-500 ease-out-expo group-hover:translate-x-2">
                      {card.title}
                    </span>
                    <span className="mt-1.5 block text-[13px] text-muted pointer-fine:hidden">
                      <span className="font-mono text-cream/45">{pad(card.n)}</span>
                      {card.category && ` · ${card.category}`}
                    </span>
                  </span>

                  <span className="hidden max-w-[30%] shrink-0 text-right text-sm text-muted pointer-fine:block">{card.category}</span>

                  <span
                    aria-hidden
                    className="hidden size-9 shrink-0 -translate-x-2 place-items-center rounded-full bg-red text-cream opacity-0 transition duration-500 ease-out-expo group-hover:translate-x-0 group-hover:opacity-100 pointer-fine:grid"
                  >
                    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="size-4">
                      <path d="M2 8h11M9 4l4 4-4 4" />
                    </svg>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <FollowPicture cards={cards} hovered={hovered} />
    </>
  );
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/**
 * The hovered project's picture, floating beside the pointer and catching up with it a
 * little late, tilting as it moves. It sits just above the hovered row (just below it when
 * there is no room above), so it never covers the name being pointed at. Mouse only:
 * hidden on touch screens, where its pictures are never loaded. Holds every cover at once
 * so moving from row to row swaps them without a wait. The box takes each cover's own
 * shape, so the whole picture shows, never cropped.
 */
function FollowPicture({ cards, hovered }: { cards: WorkCard[]; hovered: Hovered | null }) {
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLElement | null>(null);
  const redraw = useRef<() => void>(() => {});
  const shown = hovered?.slug ?? null;
  // The last cover shown keeps the box in its shape while it fades out.
  const [last, setLast] = useState(shown);
  if (shown && shown !== last) setLast(shown);
  const cover = cards.find((c) => c.slug === (shown ?? last))?.cover;
  const ratio = cover?.width && cover.height ? cover.width / cover.height : 16 / 10;

  useEffect(() => {
    row.current = hovered?.row ?? null;
    redraw.current();
  }, [hovered]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let pointerX = 0;
    let x = 0;
    let y = 0;
    let placed = false;
    let frame = 0;

    // Centred on the pointer across; clear of the hovered row up and down; inside the window.
    const target = (r: DOMRect) => {
      const w = el.offsetWidth;
      const h = el.offsetHeight;
      const m = 16;
      let top = r.top - h - 12;
      if (top < m) top = r.bottom + 12;
      return {
        left: clamp(pointerX - w / 2, m, window.innerWidth - w - m),
        top: clamp(top, m, window.innerHeight - h - m),
      };
    };

    const draw = () => {
      frame = 0;
      // Hidden: it stays where it was and appears at the next row straight away.
      if (!row.current) {
        placed = false;
        return;
      }
      const t = target(row.current.getBoundingClientRect());
      if (!placed) {
        x = t.left;
        y = t.top;
        placed = true;
      }
      const k = still ? 1 : 0.16;
      const dx = t.left - x;
      x += dx * k;
      y += (t.top - y) * k;
      const tilt = still ? 0 : clamp(dx * 0.05, -7, 7);
      el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${tilt}deg)`;
      if (Math.abs(t.left - x) + Math.abs(t.top - y) > 0.4) frame = requestAnimationFrame(draw);
    };
    const request = () => {
      if (!frame) frame = requestAnimationFrame(draw);
    };
    redraw.current = request;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      pointerX = e.clientX;
      request();
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", request, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", request, { capture: true });
      cancelAnimationFrame(frame);
      redraw.current = () => {};
    };
  }, []);

  return (
    <div ref={box} aria-hidden className="pointer-events-none fixed top-0 left-0 z-30 hidden will-change-transform pointer-fine:block">
      <div
        className={cn(
          // As wide as before, but narrower for an upright cover so it is never too tall.
          "relative aspect-(--ratio) w-[min(clamp(220px,22vw,380px),calc(46svh*var(--ratio)))] overflow-hidden rounded-[clamp(10px,1vw,16px)] bg-[#404b69] shadow-[0_24px_60px_rgb(0_0_0/0.45)] ring-1 ring-cream/15 transition-[opacity,scale] duration-500 ease-out-expo",
          shown ? "scale-100 opacity-100" : "scale-75 opacity-0",
        )}
        style={{ "--ratio": ratio } as CSSProperties}
      >
        {cards.map(
          (card) =>
            card.cover && (
              <Img
                key={card.slug}
                src={card.cover.url}
                alt=""
                fill
                sizes="380px"
                className={cn("object-cover transition-opacity duration-300", shown === card.slug ? "opacity-100" : "opacity-0")}
              />
            ),
        )}
      </div>
    </div>
  );
}
