import Link from "next/link";
import { ViewTransition } from "react";
import { ClothPlaque } from "@/components/site/cloth-plaque";
import { Intro } from "@/components/site/intro";
import { SiteNav } from "@/components/site/site-nav";
import { SwayTree } from "@/components/site/sway-tree";
import { TopoField } from "@/components/site/topo-field";
import { getSettings } from "@/lib/data";
import { displayName, getDictionary, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { CLOSE, OPEN } from "@/lib/transitions";

/** If scripts are off there is no loader: show the home screen as it is. */
const NO_SCRIPT_CSS = ".intro-loader{display:none!important}.intro-hide{opacity:1!important;translate:none!important;transform:none!important}";

/**
 * v4 home: a loading count, then the night-blue screen with contour lines, the hanging
 * name plaque and two red trees (top left and bottom right). The tree pictures live in
 * /public/v4; the plaque is drawn in code (lib/plaque-art).
 * `--mark-b` and `--mark-w` set a spot at the bottom centre: the menu's last item lines up
 * with it, and the page-change ring starts from it (see .ring-marker in globals.css).
 */
export default async function HomePage() {
  const locale = await getLocale();
  const settings = await getSettings();
  const dict = getDictionary(locale);
  const name = displayName(settings, locale);
  const role = t(settings, "role", locale);
  // `next dev` sets NODE_ENV to "development"; every build is "production",
  // so the admin shortcut exists only on the local dev server, never on the live site.
  const isLocal = process.env.NODE_ENV === "development";

  return (
    // Stays put under the ring when Work or About clears in over it, and clears back in
    // outside the closing ring on the way home. It must sit outside Intro's own box: React only
    // animates a page's outermost ViewTransition as it comes and goes.
    <ViewTransition
      exit={{ [OPEN]: "ring-under", default: "none" }}
      enter={{ [CLOSE]: "ring-close-reveal", default: "none" }}
      default="none"
    >
      <Intro label={dict.intro.loading}>
        <noscript>
          <style>{NO_SCRIPT_CSS}</style>
        </noscript>

        <main className="relative h-svh overflow-hidden bg-bg [--plaque-h:min(56.1svh,84vw)] [--plaque-w:calc(var(--plaque-h)*201/404)] [--tree-u:min(1svh,1.3725vw)] [--mark-b:3.6svh] [--mark-w:clamp(40px,4.4vw,72px)]">
          <TopoField className="absolute inset-0 size-full" />
          {/*
            Figma's two trees. Top left: reaching in from the left edge, placed as in the
            mockup (its middle at 118, 259 of 1240 × 720), left out on upright screens (phones,
            tablets held upright), where it would fill half the screen behind the plaque.
            Bottom right: as much of it as the mockup shows (the screen cuts it at the right
            and bottom).
          */}
          <SwayTree
            variant="corner"
            className="absolute top-[calc(var(--tree-u)*35.99)] left-[calc(var(--tree-u)*16.39)] w-[calc(var(--tree-u)*66)] -translate-1/2 portrait:hidden"
          />
          <SwayTree variant="right" className="absolute right-0 bottom-0 w-[calc(var(--tree-u)*60.14)]" />

          <h1 className="sr-only">
            {name}
            {role && ` — ${role}`}
          </h1>

          <SiteNav
            locale={locale}
            path="/"
            current="home"
            className="intro-hide opacity-0 transition-opacity delay-500 duration-1000 group-data-[intro=done]/intro:opacity-100"
          />

          {/* The cloth plaque hangs from the top edge and drops in once loading is done. */}
          <div className="absolute top-0 left-1/2 z-10 w-(--plaque-w) -translate-x-1/2">
            <ClothPlaque
              alt={settings.name_script || name}
              className="intro-hide -translate-y-[calc(115%+5rem)] transition-transform duration-[1600ms] ease-out-expo group-data-[intro=done]/intro:translate-y-0"
            />
          </div>

          {isLocal && (
            <Link
              href="/admin"
              className="absolute bottom-4 left-1/2 z-20 -translate-x-1/2 rounded-full border border-line-strong px-3.5 py-1.5 text-xs text-muted transition-colors hover:bg-fg hover:text-bg"
            >
              Админ →
            </Link>
          )}
        </main>
      </Intro>
    </ViewTransition>
  );
}
