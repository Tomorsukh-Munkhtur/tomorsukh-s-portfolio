import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ThreadEnd } from "./thread-end";

/** Small label over a heading, hung on a piece of the menu's thread. */
export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-3 text-xs tracking-[0.18em] text-cream/65 uppercase", className)}>
      <ThreadEnd />
      <span aria-hidden className="-ml-1 h-px w-8 bg-cream/35" />
      {children}
    </p>
  );
}
