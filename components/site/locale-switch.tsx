"use client";

import Link from "next/link";
import { Fragment } from "react";
import { LOCALE_COOKIE, locales } from "@/lib/i18n";
import type { Locale } from "@/lib/types";
import { cn } from "@/lib/utils";

const LABELS: Record<Locale, string> = { mn: "Mn", en: "En" };

/** Remembered for a year; the proxy reads it when someone opens the bare domain. */
function remember(locale: Locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax`;
}

/** "Mn / En": the same page in the other language. */
export function LocaleSwitch({ locale, path, className }: { locale: Locale; path: string; className?: string }) {
  return (
    <span className={className}>
      {locales.map((l, i) => (
        <Fragment key={l}>
          {i > 0 && <span aria-hidden> / </span>}
          <Link
            href={`/${l}${path === "/" ? "" : path}`}
            hrefLang={l}
            lang={l}
            aria-current={l === locale ? "true" : undefined}
            onClick={() => remember(l)}
            className={cn("transition-opacity hover:opacity-100", l !== locale && "opacity-60")}
          >
            {LABELS[l]}
          </Link>
        </Fragment>
      ))}
    </span>
  );
}
