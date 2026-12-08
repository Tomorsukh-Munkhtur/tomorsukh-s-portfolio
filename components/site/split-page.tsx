import type { ReactNode } from "react";
import type { Locale } from "@/lib/types";
import { SiteNav, type Page } from "./site-nav";

/** Left column, lined up with the bead menu under it. */
const left = "px-4 split:col-start-1 split:pr-0 split:pl-[calc(5vw_-_11px)]";

/** Class names for the boxes a SplitPage holds (it is a grid: two columns, three rows). */
export const split = {
  left,
  /** Top of the left column: the eyebrow and title, level with Mn / En. */
  top: `${left} pt-[calc(7.8svh_+_44px)] split:row-start-1 split:pt-[calc(7.8svh_-_8px)]`,
  /**
   * The right column, which scrolls on its own; its top and bottom edges fade so the content
   * doesn't end in a hard line.
   */
  scroll:
    "px-4 pt-[clamp(28px,4vw,48px)] pb-36 [scrollbar-color:rgb(243_236_200/0.25)_transparent] [scrollbar-width:thin] split:col-start-2 split:row-span-3 split:row-start-1 split:mt-[calc(7.8svh_+_30px)] split:min-h-0 split:overflow-y-auto split:overscroll-contain split:pt-5 split:pr-[clamp(16px,2.9vw,56px)] split:pb-[clamp(40px,8svh,80px)] split:pl-0 split:[mask-image:linear-gradient(to_bottom,transparent,#000_20px,#000_calc(100%_-_56px),transparent)]",
};

/**
 * Work, About and a project, laid out like the home screen: its menu bottom left (a project
 * has its own pager there instead), Mn / En and «Холбогдох» top right. The page's title sits
 * on the left above the menu and stays put; the rest fills the right and scrolls on its own.
 * Phones: one column that scrolls, the menu fixed sideways along the bottom.
 * `--side` is the left column's width; `--mark-b` and `--mark-w` place the menu as on the
 * home screen.
 */
export function SplitPage({
  locale,
  path,
  current,
  menu = true,
  children,
}: {
  locale: Locale;
  path: string | Promise<string>;
  current: Page;
  /** The bead menu; a project page leaves it out. */
  menu?: boolean;
  children: ReactNode;
}) {
  return (
    <main className="relative grid split:h-svh split:grid-cols-[var(--side)_minmax(0,1fr)] split:grid-rows-[auto_auto_1fr] split:gap-x-[clamp(24px,3.5vw,64px)] split:overflow-hidden [--mark-b:3.6svh] [--mark-w:clamp(40px,4.4vw,72px)] [--side:clamp(260px,34vw,540px)]">
      <SiteNav locale={locale} path={path} current={current} phoneMenu="bottom" menu={menu} />

      {children}

      {/* Phones: the content fades out under the menu along the bottom. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 bottom-0 z-5 h-36 bg-linear-to-t from-bg from-45% to-transparent split:hidden" />
    </main>
  );
}
