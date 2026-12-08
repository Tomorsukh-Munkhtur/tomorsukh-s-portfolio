import { shareBasics, shareImage, shareLocale } from "@/lib/og/share-image";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/**
 * Shared link to Work. A project's own page shares its cover instead (its metadata names
 * the cover, which wins over this file); one without a cover falls back to this.
 */
export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await shareLocale(params);
  const { dict, name } = await shareBasics(locale);
  return shareImage({ eyebrow: name, title: dict.work.title, lead: dict.work.lead });
}
