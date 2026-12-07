import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/site/eyebrow";
import { Img } from "@/components/site/img";
import { split, SplitPage } from "@/components/site/split-page";
import { getProjects, getSettings } from "@/lib/data";
import { displayName, getDictionary, localePath, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { lines, pad, paragraphs } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const settings = await getSettings();
  return {
    title: getDictionary(locale).nav.about,
    description: t(settings, "tagline", locale) || paragraphs(t(settings, "about", locale))[0],
    alternates: {
      canonical: `/${locale}/about`,
      languages: { mn: "/mn/about", en: "/en/about" },
    },
  };
}

const section = "mt-[clamp(48px,7vw,112px)] border-t border-cream/15 pt-[clamp(28px,3.5vw,56px)]";
const heading = "font-display text-[clamp(22px,2.2vw,36px)] leading-tight text-cream";

/**
 * About, laid out like Work (SplitPage): the name, role, whether open to offers and two
 * counts on the left; the photo and introduction, skills, and how to get in touch on the
 * right. All text comes from the admin.
 */
export default async function AboutPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const [settings, projects] = await Promise.all([getSettings(), getProjects()]);

  const name = displayName(settings, locale);
  const role = t(settings, "role", locale);
  const tagline = t(settings, "tagline", locale);
  const about = paragraphs(t(settings, "about", locale));
  const services = lines(t(settings, "services", locale));
  const location = t(settings, "location", locale);
  const disciplines = new Set(projects.map((p) => p.category_id).filter(Boolean)).size;

  const contacts = [
    settings.email && { label: dict.contact.email, value: settings.email, href: `mailto:${settings.email}` },
    settings.phone && { label: dict.contact.phone, value: settings.phone, href: `tel:${settings.phone.replace(/[^\d+]/g, "")}` },
    location && { label: dict.hero.basedIn, value: location },
  ].filter((c): c is { label: string; value: string; href?: string } => !!c);

  return (
    <SplitPage locale={locale} path="/about" current="about">
      <header className={split.top}>
        <Eyebrow>{dict.about.eyebrow}</Eyebrow>
        <h1 className="mt-[clamp(14px,2.4svh,24px)] font-display text-[clamp(36px,min(5vw,10svh),88px)] leading-[0.95] text-balance break-words text-cream">
          {name}
        </h1>
        {role && <p className="mt-[clamp(10px,1.8svh,16px)] font-display text-[clamp(13px,1.1vw,18px)] text-cream/70">{role}</p>}

        <p className="mt-[clamp(14px,2.6svh,26px)] inline-flex items-center gap-2.5 rounded-full border border-cream/20 px-4 py-2 text-sm text-cream/85">
          <span aria-hidden className="relative flex size-2">
            {settings.available && <span className="absolute inset-0 animate-ping rounded-full bg-cream/60" />}
            <span className={settings.available ? "relative size-2 rounded-full bg-cream" : "relative size-2 rounded-full border border-cream/60"} />
          </span>
          {settings.available ? dict.hero.available : dict.hero.unavailable}
        </p>

        <dl className="mt-[clamp(18px,3.4svh,32px)] grid max-w-sm grid-cols-2 gap-6 border-t border-cream/15 pt-[clamp(12px,2.2svh,20px)]">
          <div>
            <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{dict.about.projectsDone}</dt>
            <dd className="mt-2 font-display text-[clamp(28px,min(3vw,6svh),48px)] leading-none text-cream">{projects.length}</dd>
          </div>
          <div>
            <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{dict.about.categories}</dt>
            <dd className="mt-2 font-display text-[clamp(28px,min(3vw,6svh),48px)] leading-none text-cream">{disciplines}</dd>
          </div>
        </dl>
      </header>

      <div className={split.scroll}>
        {/* Photo and introduction */}
        <section className="grid gap-[clamp(24px,3vw,48px)] lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
          {settings.avatar && (
            <div className="animate-rise">
              {/* A thin frame set off behind the photo, like a mount. */}
              <div className="relative max-w-[min(calc(100%_-_12px),22rem)]">
                <span aria-hidden className="absolute inset-0 translate-3 rounded-[clamp(14px,1.6vw,26px)] border border-cream/25" />
                <Img
                  src={settings.avatar.url}
                  alt={name}
                  width={settings.avatar.width ?? 1200}
                  height={settings.avatar.height ?? 1600}
                  sizes="(max-width: 640px) 92vw, (max-width: 1024px) 50vw, 22vw"
                  preload
                  className="relative h-auto w-full rounded-[clamp(14px,1.6vw,26px)] bg-cream/5"
                />
              </div>
            </div>
          )}

          <div className="animate-rise [animation-delay:100ms]">
            {tagline && (
              <p className="max-w-[30ch] font-display text-[clamp(18px,1.7vw,28px)] leading-snug text-balance text-cream">{tagline}</p>
            )}

            {about.length > 0 && (
              <div className="mt-6 max-w-[60ch] space-y-5 text-[clamp(15px,1.05vw,17px)] leading-relaxed text-fg/80 first:mt-0">
                {about.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>
            )}

            <Link
              href={localePath(locale, "/work")}
              className="group mt-8 inline-flex items-center gap-2.5 rounded-full bg-red px-6 py-3.5 font-display text-[clamp(12px,1vw,15px)] text-cream shadow-[0_6px_16px_rgb(247_56_89/0.25)] transition-[filter] hover:brightness-110"
            >
              {dict.hero.viewWork}
              <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-[1em] transition-transform group-hover:translate-x-0.5">
                <path d="M2 8h11M9 4l4 4-4 4" />
              </svg>
            </Link>
          </div>
        </section>

        {/* Skills */}
        {services.length > 0 && (
          <section className={section}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={heading}>{dict.about.services}</h2>
              <p className="font-mono text-xs text-cream/50">{pad(services.length)}</p>
            </div>
            <ol className="mt-[clamp(16px,2vw,28px)] grid gap-x-10 md:grid-cols-2">
              {services.map((s, i) => (
                <li key={i} className="flex items-baseline gap-4 border-b border-cream/10 py-4">
                  <span className="font-mono text-xs text-cream/45 tabular-nums">{pad(i + 1)}</span>
                  <span className="text-[clamp(15px,1.1vw,18px)] text-cream/90">{s}</span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Contact */}
        {contacts.length > 0 && (
          <section id="contact" className={section}>
            <Eyebrow>{dict.contact.eyebrow}</Eyebrow>
            <h2 className={`${heading} mt-5 max-w-[16ch] text-balance`}>{dict.contact.title}</h2>
            <dl className="mt-[clamp(20px,2.5vw,36px)] divide-y divide-cream/10 border-y border-cream/10">
              {contacts.map((c) => (
                <div key={c.label} className="grid gap-1 py-5 md:grid-cols-[9rem_minmax(0,1fr)] md:items-baseline">
                  <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{c.label}</dt>
                  <dd className="font-display text-[clamp(16px,1.5vw,24px)] break-words text-cream">
                    {c.href ? (
                      <a href={c.href} className="group inline-flex items-center gap-3 transition-colors hover:text-red">
                        {c.value}
                        <span aria-hidden className="text-[0.7em] text-cream/50 transition-transform group-hover:translate-x-1">
                          →
                        </span>
                      </a>
                    ) : (
                      c.value
                    )}
                  </dd>
                </div>
              ))}
            </dl>
            {settings.socials.length > 0 && (
              <ul className="mt-6 flex flex-wrap gap-2">
                {settings.socials.map((s) => (
                  <li key={s.url}>
                    <a
                      href={s.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-full border border-cream/25 px-4 py-2 text-sm text-cream/85 transition-colors hover:border-cream hover:text-cream"
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </div>
    </SplitPage>
  );
}
