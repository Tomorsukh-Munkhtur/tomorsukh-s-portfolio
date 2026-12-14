import type { Metadata } from "next";
import Link from "next/link";
import { Eyebrow } from "@/components/site/eyebrow";
import { Img } from "@/components/site/img";
import { split, SplitPage } from "@/components/site/split-page";
import { getProjects, getSettings } from "@/lib/data";
import { displayName, getDictionary, localePath, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import { cn, lines, pad, paragraphs } from "@/lib/utils";

/** "Title — description" (en dash or hyphen also work, with spaces round them). */
function pair(line: string) {
  const m = line.match(/^(.*?)\s+[—–-]\s+(.*)$/);
  return m ? { title: m[1].trim(), text: m[2].trim() } : { title: line, text: "" };
}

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
 * About, laid out like Work (SplitPage): the name, role, whether open to offers and the counts
 * (years, projects, disciplines) on the left; on the right the photo and introduction, skills
 * and tools, how I work, industries, brands, and how to get in touch. All text comes from the
 * admin; the brands come from the projects' client field. Empty parts are left out.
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
  const years = settings.experience_years.trim();
  const tools = lines(settings.tools);
  const process = lines(t(settings, "process", locale)).map(pair);
  const industries = lines(t(settings, "industries", locale)).map(pair);

  // Brands, from each project's client, in the order of the work list; each links to its first project.
  const clients = [
    ...projects
      .reduce((all, p) => {
        const name = (p.client ?? "").trim();
        if (name && !all.has(name)) all.set(name, { name, slug: p.slug });
        return all;
      }, new Map<string, { name: string; slug: string }>())
      .values(),
  ];

  const contacts = [
    settings.email && { label: dict.contact.email, value: settings.email, href: `mailto:${settings.email}` },
    settings.phone && { label: dict.contact.phone, value: settings.phone, href: `tel:${settings.phone.replace(/[^\d+]/g, "")}` },
    location && { label: dict.hero.basedIn, value: location },
  ].filter((c): c is { label: string; value: string; href?: string } => !!c);

  return (
    <SplitPage locale={locale} path="/about" current="about">
      <header className={split.top}>
        <Eyebrow>{dict.about.eyebrow}</Eyebrow>
        {/*
          The name is one word, so it is sized to fit the left column on one line: the display face
          is about 0.77em a letter in Latin and Cyrillic, and the column is --side less its left padding.
        */}
        <h1
          className="mt-[clamp(14px,2.4svh,24px)] font-display leading-[0.95] text-balance break-words text-cream"
          style={{
            fontSize: `clamp(36px, min(5vw, 10svh, calc((var(--side) - 5vw + 11px) / ${(Math.max(name.length, 1) * 0.77).toFixed(2)})), 88px)`,
          }}
        >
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

        <dl
          className={cn(
            "mt-[clamp(18px,3.4svh,32px)] grid gap-6 border-t border-cream/15 pt-[clamp(12px,2.2svh,20px)]",
            years ? "max-w-md grid-cols-3" : "max-w-sm grid-cols-2",
          )}
        >
          {years && (
            <div className="flex flex-col justify-between">
              <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{dict.about.years}</dt>
              <dd className="mt-2 font-display text-[clamp(28px,min(3vw,6svh),48px)] leading-none text-cream">{years}</dd>
            </div>
          )}
          <div className="flex flex-col justify-between">
            <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{dict.about.projectsDone}</dt>
            <dd className="mt-2 font-display text-[clamp(28px,min(3vw,6svh),48px)] leading-none text-cream">{projects.length}</dd>
          </div>
          <div className="flex flex-col justify-between">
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

        {/* Skills, and the tools under them */}
        {(services.length > 0 || tools.length > 0) && (
          <section className={section}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={heading}>{dict.about.services}</h2>
              {services.length > 0 && <p className="font-mono text-xs text-cream/50">{pad(services.length)}</p>}
            </div>
            {services.length > 0 && (
              <ol className="mt-[clamp(16px,2vw,28px)] grid gap-x-10 md:grid-cols-2">
                {services.map((s, i) => (
                  <li key={i} className="flex items-baseline gap-4 border-b border-cream/10 py-4">
                    <span className="font-mono text-xs text-cream/45 tabular-nums">{pad(i + 1)}</span>
                    <span className="text-[clamp(15px,1.1vw,18px)] text-cream/90">{s}</span>
                  </li>
                ))}
              </ol>
            )}
            {tools.length > 0 && (
              <div className="mt-[clamp(20px,2.4vw,32px)] flex flex-wrap items-center gap-x-5 gap-y-3">
                <h3 className="text-xs tracking-[0.14em] text-cream/50 uppercase">{dict.about.tools}</h3>
                <ul className="flex flex-wrap gap-2">
                  {tools.map((tool) => (
                    <li key={tool} className="rounded-full border border-cream/25 px-4 py-2 text-sm text-cream/90">
                      {tool}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>
        )}

        {/* How I work: numbered steps in cards */}
        {process.length > 0 && (
          <section className={section}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={heading}>{dict.about.process}</h2>
              <p className="font-mono text-xs text-cream/50">{pad(process.length)}</p>
            </div>
            <ol className="mt-[clamp(16px,2vw,28px)] grid gap-3 md:grid-cols-2">
              {process.map((step, i) => (
                <li
                  key={i}
                  className="rounded-[clamp(14px,1.4vw,22px)] border border-cream/15 bg-cream/[0.03] p-[clamp(18px,1.8vw,28px)]"
                >
                  <span className="font-mono text-xs text-red tabular-nums">{pad(i + 1)}</span>
                  <h3 className="mt-3 font-display text-[clamp(17px,1.35vw,22px)] leading-tight text-cream">{step.title}</h3>
                  {step.text && <p className="mt-2.5 text-[clamp(14px,1vw,16px)] leading-relaxed text-fg/70">{step.text}</p>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* Industries, each with the work done in it */}
        {industries.length > 0 && (
          <section className={section}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={heading}>{dict.about.industries}</h2>
              <p className="font-mono text-xs text-cream/50">{pad(industries.length)}</p>
            </div>
            <dl className="mt-[clamp(16px,2vw,28px)] divide-y divide-cream/10 border-y border-cream/10">
              {industries.map((x, i) => (
                <div key={i} className="grid gap-1 py-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-baseline md:gap-8">
                  <dt className="font-display text-[clamp(16px,1.25vw,20px)] text-cream">{x.title}</dt>
                  {x.text && <dd className="text-[clamp(14px,1vw,16px)] text-fg/65">{x.text}</dd>}
                </div>
              ))}
            </dl>
          </section>
        )}

        {/* Brands: a grid of names, each opening its project */}
        {clients.length > 0 && (
          <section className={section}>
            <div className="flex items-baseline justify-between gap-4">
              <h2 className={heading}>{dict.about.clients}</h2>
              <p className="font-mono text-xs text-cream/50">{pad(clients.length)}</p>
            </div>
            <ul className="mt-[clamp(16px,2vw,28px)] grid grid-cols-2 border-t border-l border-cream/12 md:grid-cols-3">
              {clients.map((c) => (
                <li key={c.name} className="border-r border-b border-cream/12">
                  <Link
                    href={localePath(locale, `/work/${c.slug}`)}
                    className="group flex h-full min-h-[clamp(76px,7vw,108px)] items-end justify-between gap-3 p-[clamp(14px,1.4vw,22px)] transition-colors hover:bg-cream/5"
                  >
                    <span className="font-display text-[clamp(14px,1.1vw,18px)] leading-tight text-cream/90 group-hover:text-cream">
                      {c.name}
                    </span>
                    <span aria-hidden className="text-sm text-cream/40 transition-[translate,color] group-hover:translate-x-0.5 group-hover:text-red">
                      →
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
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
