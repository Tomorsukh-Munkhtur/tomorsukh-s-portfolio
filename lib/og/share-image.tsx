import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE_URL } from "@/lib/config";
import { getSettings } from "@/lib/data";
import { defaultLocale, displayName, getDictionary, hasLocale, t } from "@/lib/i18n";
import type { Dictionary } from "@/lib/i18n";
import type { Locale } from "@/lib/types";

/** The size every share picture is made at (what Facebook, LinkedIn and Messenger expect). */
export const shareSize = { width: 1200, height: 630 };

const CREAM = "#f3ecc8";
const RED = "#f73859";

/** The language from a share picture's address, the site's default if it's not one we have. */
export async function shareLocale(params: Promise<{ locale: string }>): Promise<Locale> {
  const { locale } = await params;
  return hasLocale(locale) ? locale : defaultLocale;
}

/** What every share picture needs from the site's settings. */
export async function shareBasics(locale: Locale) {
  const settings = await getSettings();
  const dict: Dictionary = getDictionary(locale);
  return {
    dict,
    name: displayName(settings, locale),
    role: t(settings, "role", locale) || dict.meta.portfolio,
  };
}

/**
 * The picture shown when a page's link is shared: the site's contour map and red tree
 * (lib/og/background.jpg, taken from the site), a small label, a large title and a line
 * under it, and the site's address with a red dot at the bottom, like the favicon. Text is
 * set in EuropeExt; Mogul EuropeExt fills in Ө and Ү, which EuropeExt lacks.
 */
export async function shareImage({ eyebrow, title, lead }: { eyebrow: string; title: string; lead: string }) {
  // Spelled out in full so the build packs just these three files with the server code.
  const [europe, mogul, background] = await Promise.all([
    readFile(join(process.cwd(), "app/fonts/EuropeExt-Regular.otf")),
    readFile(join(process.cwd(), "app/fonts/MogulEuropeExt-Regular.ttf")),
    readFile(join(process.cwd(), "lib/og/background.jpg")),
  ]);
  const host = new URL(SITE_URL).host;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", position: "relative", background: "#273149", fontFamily: "EuropeExt, Mogul" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a share picture is drawn, not served to a page */}
      <img src={`data:image/jpeg;base64,${background.toString("base64")}`} alt="" width={1200} height={630} style={{ position: "absolute", top: 0, left: 0 }} />

      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: "100%", height: "100%", padding: "76px 84px" }}>
        <div style={{ display: "flex", flexDirection: "column", maxWidth: 700 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, color: "rgba(243,236,200,0.7)", fontSize: 20, letterSpacing: 3.5, textTransform: "uppercase" }}>
            <div style={{ width: 9, height: 9, border: `1.5px solid ${CREAM}`, transform: "rotate(45deg)" }} />
            <div style={{ width: 44, height: 1.5, background: "rgba(243,236,200,0.45)" }} />
            {eyebrow}
          </div>
          <div style={{ marginTop: 30, color: CREAM, fontSize: title.length > 14 ? 76 : 96, lineHeight: 1.04 }}>{title}</div>
          <div style={{ marginTop: 26, color: "rgba(237,240,239,0.72)", fontSize: 27, lineHeight: 1.45, maxWidth: 640 }}>{lead}</div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 14, color: "rgba(243,236,200,0.8)", fontSize: 21, letterSpacing: 1 }}>
          <div style={{ width: 12, height: 12, borderRadius: 999, background: RED }} />
          {host}
        </div>
      </div>
    </div>,
    {
      ...shareSize,
      fonts: [
        { name: "EuropeExt", data: europe, weight: 400, style: "normal" },
        { name: "Mogul", data: mogul, weight: 400, style: "normal" },
      ],
    },
  );
}
