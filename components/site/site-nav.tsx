import Link from "next/link";
import { Suspense } from "react";
import { getSettings } from "@/lib/data";
import { getDictionary, localePath } from "@/lib/i18n";
import { CLOSE, OPEN } from "@/lib/transitions";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ContactPanel } from "./contact-panel";
import { LocaleSwitch } from "./locale-switch";

export type Page = "home" | "work" | "about";

export const PAGES: [Page, string][] = [
  ["home", "/"],
  ["work", "/work"],
  ["about", "/about"],
];

export const navText = "font-display text-[clamp(11px,1.28vw,19px)] whitespace-nowrap";

/**
 * How a menu link changes the page: a ring opens from the home screen onto Work / About and
 * closes back on the way home; between Work and About there is no motion.
 */
export function ringTypes(from: Page | undefined, to: Page) {
  if (from === "home") return to === "home" ? undefined : [OPEN];
  return to === "home" ? [CLOSE] : undefined;
}

/**
 * The v4 menu on the home screen (and Work and About), from the owner's sketch. Top right:
 * Mn / En and a red «Холбогдох» button. Bottom left: the pages as a short list strung on a
 * thread, the current one a filled bead in a ring; the last one is level with the spot at
 * the bottom centre where the page-change ring starts (`--mark-w`, `--mark-b`, set by the
 * page). On phones Mn / En moves to the top left and the list turns sideways: just above
 * the home screen's tree (`--tree-u`), or fixed along the bottom of the screen on a page
 * that scrolls (`phoneMenu="bottom"`). A project page leaves the list out (`menu={false}`)
 * and has its own way back and on.
 */
/**
 * The bead menu laid sideways. On the home screen that happens below sm (a phone held
 * upright), just above the tree. On Work, About and a project it happens whenever those
 * pages stack into one column (`stack` in globals.css, which includes a phone on its side),
 * and the menu is fixed along the bottom. Two full lists, so Tailwind sees every class.
 */
const sideways = {
  tree: {
    nav: "max-sm:bottom-[calc(var(--tree-u)*60.14*1494/1299*0.7_+_24px)] max-sm:left-1/2 max-sm:-translate-x-1/2 max-sm:[--col:clamp(84px,26vw,112px)]",
    thread:
      "max-sm:top-[10.5px] max-sm:right-[calc(var(--col)/2_-_26px)] max-sm:bottom-auto max-sm:left-[calc(var(--col)/2_-_26px)] max-sm:h-px max-sm:w-auto max-sm:before:top-1/2 max-sm:before:left-[-4px] max-sm:after:top-1/2 max-sm:after:left-[calc(100%+4px)]",
    list: "max-sm:flex-row",
    item: "max-sm:h-auto max-sm:w-(--col) max-sm:justify-center",
    link: "max-sm:flex-col max-sm:gap-2.5",
  },
  bottom: {
    nav: "stack:fixed stack:bottom-[calc(16px_+_env(safe-area-inset-bottom))] stack:left-1/2 stack:-translate-x-1/2 stack:[--col:clamp(84px,26vw,112px)]",
    thread:
      "stack:top-[10.5px] stack:right-[calc(var(--col)/2_-_26px)] stack:bottom-auto stack:left-[calc(var(--col)/2_-_26px)] stack:h-px stack:w-auto stack:before:top-1/2 stack:before:left-[-4px] stack:after:top-1/2 stack:after:left-[calc(100%+4px)]",
    list: "stack:flex-row",
    item: "stack:h-auto stack:w-(--col) stack:justify-center",
    link: "stack:flex-col stack:gap-2.5",
  },
};

export function SiteNav({
  locale,
  path,
  current,
  phoneMenu = "tree",
  menu = true,
  className,
}: {
  locale: Locale;
  /** This page without the language part, for Mn / En; may arrive later (a project's slug). */
  path: string | Promise<string>;
  current?: Page;
  phoneMenu?: "tree" | "bottom";
  menu?: boolean;
  className?: string;
}) {
  const { nav } = getDictionary(locale);
  const side = sideways[phoneMenu];
  const switchText = "font-display text-[clamp(10px,1.09vw,16px)] whitespace-nowrap text-fg";

  return (
    <div className={cn("pointer-events-none absolute inset-0 z-10", className)}>
      <div className="pointer-events-auto absolute top-[7.8svh] right-[clamp(16px,2.9vw,56px)] flex -translate-y-1/2 items-center gap-[clamp(14px,1.8vw,28px)] max-sm:left-4 max-sm:justify-between">
        {typeof path === "string" ? (
          <LocaleSwitch locale={locale} path={path} className={switchText} />
        ) : (
          // Show the words until the path arrives.
          <Suspense fallback={<span className={cn(switchText, "opacity-60")}>Mn / En</span>}>
            <LocaleSwitchLater locale={locale} path={path} className={switchText} />
          </Suspense>
        )}
        <ContactButton label={nav.contact} />
      </div>

      {menu && (
        <nav
          aria-label={nav.label}
          className={cn(
            "pointer-events-auto absolute bottom-[calc(var(--mark-b)_+_var(--mark-w)*16/57_-_var(--step)/2)] left-[calc(5vw_-_11px)] [--step:clamp(36px,6.7svh,64px)]",
            side.nav,
          )}
        >
          {/* The thread through the beads, with a small diamond at each end. */}
          <span
            aria-hidden
            className={cn(
              "absolute top-[calc(var(--step)/2_-_26px)] bottom-[calc(var(--step)/2_-_26px)] left-[10.5px] w-px bg-cream/35 before:absolute before:top-[-4px] before:left-1/2 before:size-[5px] before:-translate-1/2 before:rotate-45 before:border before:border-cream after:absolute after:top-[calc(100%+4px)] after:left-1/2 after:size-[5px] after:-translate-1/2 after:rotate-45 after:border after:border-cream",
              side.thread,
            )}
          />
          <ol className={cn("relative flex flex-col", side.list)}>
            {PAGES.map(([page, href]) => {
              const here = current === page;
              return (
                <li key={page} className={cn("flex h-(--step) items-center", side.item)}>
                  <Link
                    href={localePath(locale, href)}
                    aria-current={here ? "page" : undefined}
                    transitionTypes={ringTypes(current, page)}
                    className={cn(
                      "group flex items-center gap-[17px] rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-cream",
                      side.link,
                    )}
                  >
                    <NavBead here={here} />
                    <span className={cn(navText, "transition-colors", here ? "text-cream" : "text-cream/70 group-hover:text-cream")}>
                      {nav[page]}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </nav>
      )}
    </div>
  );
}

async function LocaleSwitchLater({ path, ...props }: { locale: Locale; path: Promise<string>; className: string }) {
  return <LocaleSwitch {...props} path={await path} />;
}

/** The red «Холбогдох» button, with the message panel it opens (ContactPanel). */
export async function ContactButton({ label, text = navText, className }: { label: string; text?: string; className?: string }) {
  const settings = await getSettings();
  return (
    <ContactPanel
      label={label}
      text={text}
      className={className}
      direct={{ email: settings.email, phone: settings.phone, socials: settings.socials }}
    />
  );
}

/** A bead on the menu thread: hollow, or filled inside a ring for the current page. */
export function NavBead({ here }: { here: boolean }) {
  return (
    <span aria-hidden className="relative grid size-[22px] shrink-0 place-items-center">
      {here && <span className="absolute inset-0 rounded-full border border-cream/50" />}
      <span
        className={cn(
          "size-3 rounded-full border-[1.3px] border-cream transition-colors",
          here ? "bg-cream" : "bg-bg group-hover:bg-cream/40",
        )}
      />
    </span>
  );
}
