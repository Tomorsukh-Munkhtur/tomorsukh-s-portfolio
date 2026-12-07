import { cn } from "@/lib/utils";

/** One of the small diamonds that end the menu thread. */
export function ThreadEnd({ className }: { className?: string }) {
  return <span aria-hidden className={cn("size-[5px] shrink-0 rotate-45 border border-cream", className)} />;
}
