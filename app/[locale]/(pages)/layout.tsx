import { ViewTransition } from "react";
import { TopoField } from "@/components/site/topo-field";
import { CLOSE, OPEN } from "@/lib/transitions";

/**
 * The inner pages (Work, a project, About): the home screen's contour map stays put behind
 * them, a little dimmer so text reads well over it. Each page lays itself out with SplitPage
 * (the home screen's menu and buttons, the title on the left, the rest on the right), since
 * it knows which menu item is current and its own path for Mn / En.
 *
 * Coming from the home screen these pages clear in behind a ring spreading from the bottom
 * centre, and the ring closes back over them on the way home. Moving between them has no
 * such motion: this layout stays in place then.
 */
export default function PagesLayout({ children }: { children: React.ReactNode }) {
  return (
    <ViewTransition
      enter={{ [OPEN]: "ring-open-reveal", default: "none" }}
      exit={{ [CLOSE]: "ring-under", default: "none" }}
      default="none"
    >
      {/*
        `isolate` keeps the fixed map above this box's own background but under the content. The
        background is solid so the page hides the home screen fully as it clears in over it.
      */}
      <div id="top" className="relative isolate flex min-h-svh flex-col bg-bg">
        <div aria-hidden className="fixed inset-0 -z-10 opacity-55">
          <TopoField className="size-full" />
        </div>
        {children}
      </div>
    </ViewTransition>
  );
}
