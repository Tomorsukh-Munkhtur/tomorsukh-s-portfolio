"use client";

import { useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import type { ImageAsset } from "@/lib/types";
import { cn, pad } from "@/lib/utils";
import { Img } from "./img";
import { useLocale } from "./locale-provider";

const radius = "rounded-[clamp(8px,0.9vw,14px)]";

/** A round button with an arrow or a cross, for the picture viewer. */
function RoundButton({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        "grid size-12 place-items-center rounded-full border border-cream/30 bg-bg/60 text-cream backdrop-blur-sm transition-colors hover:border-cream hover:bg-cream hover:text-bg",
        className,
      )}
    >
      <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-4">
        {children}
      </svg>
    </button>
  );
}

/**
 * A project's pictures, two to a row and kept small on purpose (the admin's «wide» mark is
 * not used here). A click opens the picture larger in a viewer that leaves a margin all
 * round: arrows or ← → move through them, Esc, × or a click beside the picture closes it,
 * and on phones a swipe moves too (.lightbox in globals.css).
 */
export function ProjectGallery({ title, images }: { title: string; images: ImageAsset[] }) {
  const { dict } = useLocale();
  const ref = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState<number | null>(null);
  const swipe = useRef<number | null>(null);
  const many = images.length > 1;

  const open = (i: number) => {
    setShown(i);
    ref.current?.showModal();
  };
  const close = () => ref.current?.close();
  const step = (by: number) => setShown((i) => (i === null ? i : (i + by + images.length) % images.length));

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === "ArrowRight") step(1);
    else if (e.key === "ArrowLeft") step(-1);
  };
  // A click on the empty space around the picture (not on it or a button) closes the viewer.
  const onClick = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.around !== undefined) close();
  };
  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") swipe.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (swipe.current === null) return;
    const dx = e.clientX - swipe.current;
    swipe.current = null;
    if (many && Math.abs(dx) > 48) step(dx < 0 ? 1 : -1);
  };

  const image = shown === null ? null : images[shown];

  return (
    <>
      <ul className="grid grid-cols-2 items-start gap-[clamp(10px,1.2vw,20px)]">
        {images.map((img, i) => (
          <li key={`${img.url}-${i}`} className="animate-rise" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => open(i)}
              className={cn("group relative block w-full cursor-zoom-in overflow-hidden bg-cream/5 ring-1 ring-cream/10", radius)}
            >
              <Img
                src={img.url}
                alt={`${title} — ${i + 1}`}
                width={img.width ?? 1600}
                height={img.height ?? 1200}
                sizes="(max-width: 640px) 46vw, 28vw"
                preload={i === 0}
                className="h-auto w-full transition-transform duration-700 ease-out-expo group-hover:scale-[1.03]"
              />
              <span
                aria-hidden
                className="absolute right-3 bottom-3 grid size-9 translate-y-2 place-items-center rounded-full bg-red text-cream opacity-0 shadow-[0_6px_16px_rgb(247_56_89/0.3)] transition duration-500 ease-out-expo group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} className="size-4">
                  <path d="M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zM10.3 10.3L14 14M7 5v4M5 7h4" />
                </svg>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <dialog
        ref={ref}
        aria-label={dict.project.gallery}
        className="lightbox"
        onClose={() => setShown(null)}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
      >
        <RoundButton label={dict.nav.close} onClick={close} className="absolute top-[clamp(12px,2.5svh,28px)] right-[clamp(12px,2.5vw,40px)] z-10">
          <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" />
        </RoundButton>

        {image && shown !== null && (
          <figure data-around className="flex h-full flex-col items-center justify-center gap-4 px-[clamp(16px,8vw,128px)] py-[clamp(64px,10svh,96px)]">
            <div data-around className="relative min-h-0 w-full flex-1">
              <Img
                key={image.url}
                src={image.url}
                alt={`${title} — ${shown + 1}`}
                fill
                sizes="84vw"
                className="object-contain"
              />
            </div>
            <figcaption className="font-mono text-sm text-cream/70 tabular-nums">
              <span className="text-cream">{pad(shown + 1)}</span> / {pad(images.length)}
            </figcaption>
          </figure>
        )}

        {many && (
          <>
            <RoundButton label={dict.project.prevImage} onClick={() => step(-1)} className="absolute top-1/2 left-[clamp(12px,2.5vw,40px)] -translate-y-1/2 max-sm:top-auto max-sm:bottom-6 max-sm:translate-y-0">
              <path d="M10 3.5L5.5 8l4.5 4.5" />
            </RoundButton>
            <RoundButton label={dict.project.nextImage} onClick={() => step(1)} className="absolute top-1/2 right-[clamp(12px,2.5vw,40px)] -translate-y-1/2 max-sm:top-auto max-sm:bottom-6 max-sm:translate-y-0">
              <path d="M6 3.5L10.5 8 6 12.5" />
            </RoundButton>
          </>
        )}
      </dialog>
    </>
  );
}
