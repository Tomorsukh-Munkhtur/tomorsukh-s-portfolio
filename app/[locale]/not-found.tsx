import type { Metadata } from "next";
import Link from "next/link";
import { StatusArrow, statusButton, StatusScreen } from "@/components/site/status-screen";
import { getDictionary, localePath } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  return { title: getDictionary(locale).notFound.title };
}

/**
 * The site's 404: an address that matches no page ([...rest]) or a project that doesn't
 * exist. Ways out: home, or the list of works.
 */
export default async function NotFound() {
  const locale = await getLocale();
  const dict = getDictionary(locale);

  return (
    <StatusScreen code="404" title={dict.notFound.title} lead={dict.notFound.lead}>
      <Link href={localePath(locale)} className={statusButton.primary}>
        {dict.notFound.home}
        <StatusArrow />
      </Link>
      <Link href={localePath(locale, "/work")} className={statusButton.secondary}>
        {dict.work.viewAll}
      </Link>
    </StatusScreen>
  );
}
