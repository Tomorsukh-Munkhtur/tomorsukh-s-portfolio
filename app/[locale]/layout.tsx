import type { Metadata, Viewport } from "next";
import { Geist_Mono, Manrope } from "next/font/google";
import localFont from "next/font/local";
import { LocaleProvider } from "@/components/site/locale-provider";
import { ViewTracker } from "@/components/site/view-tracker";
import { SITE_URL } from "@/lib/config";
import { getSettings } from "@/lib/data";
import { displayName, getDictionary, locales, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import "../globals.css";

const manrope = Manrope({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-manrope",
});

/*
 * Display face for the v4 nav and loader. EuropeExt covers Latin and Russian Cyrillic
 * but has no Ө/Ү, so Mogul EuropeExt (the Mongolian cut of the same design) fills those in.
 * No adjusted fallback on EuropeExt: it would supply Ө/Ү from Arial before Mogul is tried.
 */
const europeExt = localFont({
  src: [
    { path: "../fonts/EuropeExt-Regular.otf", weight: "400", style: "normal" },
    { path: "../fonts/EuropeExt-Bold.otf", weight: "700", style: "normal" },
  ],
  variable: "--font-europe-ext",
  adjustFontFallback: false,
});

const mogulEuropeExt = localFont({
  src: "../fonts/MogulEuropeExt-Regular.ttf",
  weight: "400",
  variable: "--font-mogul-europe-ext",
  adjustFontFallback: false,
});

const geistMono = Geist_Mono({
  subsets: ["latin", "cyrillic", "cyrillic-ext"],
  variable: "--font-geist-mono",
});

export async function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const settings = await getSettings();
  const role = t(settings, "role", locale) || getDictionary(locale).meta.portfolio;
  const name = displayName(settings, locale);

  return {
    metadataBase: new URL(SITE_URL),
    title: {
      default: `${name} — ${role}`,
      template: `%s — ${name}`,
    },
    description: t(settings, "intro", locale),
    alternates: {
      canonical: `/${locale}`,
      languages: { mn: "/mn", en: "/en" },
    },
    openGraph: {
      type: "website",
      siteName: name,
      locale: locale === "mn" ? "mn_MN" : "en_US",
    },
  };
}

// v4 has a single night-blue look (see [data-site] in globals.css).
export const viewport: Viewport = {
  themeColor: "#273149",
};

export default async function SiteLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = await getLocale();

  return (
    <html
      lang={locale}
      data-theme="dark"
      data-site=""
      className={`${manrope.variable} ${geistMono.variable} ${europeExt.variable} ${mogulEuropeExt.variable}`}
    >
      <body className="min-h-svh">
        <LocaleProvider locale={locale} dict={getDictionary(locale)}>
          {children}
          <ViewTracker />
        </LocaleProvider>
        {/*
          Marks where the page-change ring starts (the bottom centre of the screen). It is
          invisible; during a ring change its view-transition group is drawn as the ring
          (see .ring-marker in globals.css).
        */}
        <div aria-hidden className="ring-marker" />
      </body>
    </html>
  );
}
