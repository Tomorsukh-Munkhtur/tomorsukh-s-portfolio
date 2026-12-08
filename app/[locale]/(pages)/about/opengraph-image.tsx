import { shareBasics, shareImage, shareLocale } from "@/lib/og/share-image";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Shared link to About: the page's name over the role. */
export default async function Image({ params }: { params: Promise<{ locale: string }> }) {
  const locale = await shareLocale(params);
  const { dict, name, role } = await shareBasics(locale);
  return shareImage({ eyebrow: name, title: dict.about.eyebrow, lead: role });
}
