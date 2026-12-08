"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useLocale } from "@/components/site/locale-provider";
import { StatusArrow, statusButton, StatusScreen } from "@/components/site/status-screen";
import { localePath } from "@/lib/i18n";

/**
 * Shown when a page fails to load (for example the database doesn't answer): the same
 * screen as the 404, with a button that tries the page again and a way home.
 */
export default function SiteError({ error, retry }: { error: unknown; retry: () => void }) {
  const { locale, dict } = useLocale();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusScreen code="500" title={dict.error.title} lead={dict.error.lead}>
      <button type="button" onClick={() => retry()} className={statusButton.primary}>
        {dict.error.retry}
        <StatusArrow />
      </button>
      <Link href={localePath(locale)} className={statusButton.secondary}>
        {dict.notFound.home}
      </Link>
    </StatusScreen>
  );
}
