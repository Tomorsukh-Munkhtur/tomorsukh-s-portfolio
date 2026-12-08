import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Eyebrow } from "@/components/site/eyebrow";
import { ProjectGallery } from "@/components/site/project-gallery";
import { split, SplitPage } from "@/components/site/split-page";
import { getCategories, getProject, getProjects } from "@/lib/data";
import { getDictionary, localePath, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";
import type { Locale } from "@/lib/types";
import { cn, pad, paragraphs } from "@/lib/utils";

export async function generateStaticParams() {
  const projects = await getProjects();
  // Cache Components needs at least one sample param to check the route at build time.
  return projects.length > 0 ? projects.map((p) => ({ slug: p.slug })) : [{ slug: "__placeholder__" }];
}

export async function generateMetadata({ params }: PageProps<"/[locale]/work/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const result = await getProject(slug);
  if (!result) return {};
  const { project } = result;
  const description = t(project, "summary", locale) || paragraphs(t(project, "description", locale))[0] || "";
  return {
    title: t(project, "title", locale),
    description: description.length > 180 ? `${description.slice(0, 177).trimEnd()}…` : description,
    alternates: {
      canonical: `/${locale}/work/${slug}`,
      languages: { mn: `/mn/work/${slug}`, en: `/en/work/${slug}` },
    },
    openGraph: project.cover ? { images: [{ url: project.cover.url }] } : undefined,
  };
}

/**
 * The left column: the title, write-up and facts on top (scrolling on their own when long), the
 * pager at the bottom where Work and About have the menu. Phones: the pager is fixed along
 * the bottom instead.
 */
const side = cn(
  split.left,
  "pt-[calc(7.8svh_+_44px)] split:row-span-3 split:row-start-1 split:flex split:min-h-0 split:flex-col split:pt-[calc(7.8svh_-_30px)] split:pb-[clamp(16px,3.6svh,32px)]",
);
const titleSize = "text-[clamp(26px,min(3.2vw,6.4svh),54px)]";

/**
 * One project, laid out like Work and About (SplitPage) but with a way back and a pager in
 * place of the menu: the title, write-up and facts on the left, the pictures (two to a row,
 * larger on a click) on the right. The frame and a placeholder are the same for every project,
 * so Next can fetch them ahead of the click and open a project from the list at once; the
 * project itself streams into the placeholder. Opened directly, the page arrives whole
 * (each project is built ahead of time).
 */
export default async function ProjectPage({ params }: PageProps<"/[locale]/work/[slug]">) {
  const locale = await getLocale();
  // Read the slug only inside the boundaries below, never at the top of the page.
  const slug = params.then((p) => p.slug);

  return (
    <SplitPage locale={locale} path={slug.then((s) => `/work/${s}`)} current="work" menu={false}>
      <Suspense fallback={<ProjectSkeleton />}>
        <Project slug={slug} locale={locale} />
      </Suspense>
    </SplitPage>
  );
}

/** Same outline as a project: way back, label, title on the left; pictures on the right. */
function ProjectSkeleton() {
  return (
    <>
      <div aria-hidden className={cn(side, "animate-pulse")}>
        <div className="h-4 w-24 rounded-full bg-cream/10 split:mt-5" />
        <div className="mt-[clamp(20px,4svh,40px)] h-3 w-28 rounded-full bg-cream/10" />
        <div className={cn("mt-5 h-[1.05em] w-4/5 rounded-xl bg-cream/10", titleSize)} />
        <div className={cn("mt-3 h-[1.05em] w-3/5 rounded-xl bg-cream/10", titleSize)} />
        <div className="mt-6 grid max-w-[46ch] gap-3">
          <div className="h-3 w-full rounded-full bg-cream/10" />
          <div className="h-3 w-11/12 rounded-full bg-cream/10" />
          <div className="h-3 w-2/3 rounded-full bg-cream/10" />
        </div>
      </div>
      <div aria-hidden className={cn(split.scroll, "animate-pulse")}>
        <div className="aspect-video rounded-[clamp(8px,0.9vw,14px)] bg-cream/5 ring-1 ring-cream/10" />
        <div className="mt-[clamp(10px,1.2vw,20px)] grid grid-cols-2 gap-[clamp(10px,1.2vw,20px)]">
          <div className="aspect-[4/3] rounded-[clamp(8px,0.9vw,14px)] bg-cream/5 ring-1 ring-cream/10" />
          <div className="aspect-[4/3] rounded-[clamp(8px,0.9vw,14px)] bg-cream/5 ring-1 ring-cream/10" />
        </div>
      </div>
    </>
  );
}

/** Title, write-up, facts and pager on the left; pictures on the right. */
async function Project({ slug: slugPromise, locale }: { slug: Promise<string>; locale: Locale }) {
  const slug = await slugPromise;
  const dict = getDictionary(locale);
  const [result, categories, projects] = await Promise.all([getProject(slug), getCategories(), getProjects()]);
  if (!result) notFound();

  const { project } = result;
  const title = t(project, "title", locale);
  const summary = t(project, "summary", locale);
  const body = paragraphs(t(project, "description", locale));
  const category = categories.find((c) => c.id === project.category_id);
  const index = projects.findIndex((p) => p.id === project.id);
  const count = projects.length;
  // The list wraps round: the first project's previous one is the last.
  const prev = count > 1 ? projects[(index - 1 + count) % count] : null;
  const next = count > 1 ? projects[(index + 1) % count] : null;
  const pictures = [...(project.cover ? [project.cover] : []), ...project.gallery];

  // Only the facts that are filled in.
  const facts = [
    { label: dict.project.client, value: project.client },
    { label: dict.project.year, value: project.year ? String(project.year) : "" },
    { label: dict.project.role, value: t(project, "role", locale) },
    { label: dict.project.tools, value: project.tools.join(", ") },
  ].filter((f) => f.value);

  const pagerButton =
    "grid size-11 place-items-center rounded-full border border-cream/30 text-cream transition-colors hover:border-cream hover:bg-cream hover:text-bg";

  return (
    <>
      <div className={side}>
        {/* Scrolls on its own when the write-up runs long; its edges fade like the right column. */}
        <div className="[scrollbar-color:rgb(243_236_200/0.25)_transparent] [scrollbar-width:thin] split:min-h-0 split:flex-1 split:overflow-y-auto split:overscroll-contain split:pt-5 split:pr-4 split:pb-10 split:[mask-image:linear-gradient(to_bottom,transparent,#000_20px,#000_calc(100%_-_40px),transparent)]">
          <Link
            href={localePath(locale, "/work")}
            className="group inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-cream"
          >
            <span aria-hidden className="transition-transform duration-500 ease-out-expo group-hover:-translate-x-1">
              ←
            </span>
            {dict.project.back}
          </Link>

          <div className="mt-[clamp(20px,4svh,40px)] animate-rise">
            {category && (
              <Eyebrow>
                <Link href={`${localePath(locale, "/work")}?category=${category.slug}`} className="transition-colors hover:text-cream">
                  {t(category, "name", locale)}
                </Link>
              </Eyebrow>
            )}
            <h1 className={cn("mt-[clamp(12px,2.2svh,20px)] font-display leading-[1.04] text-balance text-cream", titleSize)}>{title}</h1>

            {/* The write-up right under the title: the summary, then the overview. */}
            {(summary || body.length > 0) && (
              <div className="mt-[clamp(14px,2.6svh,24px)] max-w-[46ch] space-y-4 text-[clamp(14px,1.05vw,16px)] leading-relaxed">
                {summary && <p className="text-cream">{summary}</p>}
                {body.map((p, i) => (
                  <p key={i} className="text-fg/80">
                    {p}
                  </p>
                ))}
              </div>
            )}

            {facts.length > 0 && (
              <dl className="mt-[clamp(16px,3svh,28px)] grid max-w-md grid-cols-2 gap-x-8 gap-y-4 border-t border-cream/15 pt-[clamp(12px,2.2svh,20px)] text-sm">
                {facts.map((f) => (
                  <div key={f.label}>
                    <dt className="text-xs tracking-[0.14em] text-cream/50 uppercase">{f.label}</dt>
                    <dd className="mt-1.5 text-cream">{f.value}</dd>
                  </div>
                ))}
              </dl>
            )}

            {project.external_url && (
              <a
                href={project.external_url}
                target="_blank"
                rel="noreferrer"
                className="group mt-[clamp(16px,3svh,28px)] inline-flex items-center gap-2 rounded-full border border-cream/30 px-5 py-2.5 text-sm text-cream transition-colors hover:border-cream hover:bg-cream hover:text-bg"
              >
                {dict.project.visit}
                <span aria-hidden className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5">
                  ↗
                </span>
              </a>
            )}
          </div>
        </div>

        {/* ‹ 01 / 24 ›: the previous and next project, going round at the ends. */}
        {prev && next && (
          <nav
            aria-label={`${dict.project.prev} / ${dict.project.next}`}
            className="mt-8 flex shrink-0 items-center gap-4 stack:fixed stack:inset-x-0 stack:bottom-[calc(16px_+_env(safe-area-inset-bottom))] stack:z-10 stack:justify-center split:mt-[clamp(16px,3svh,28px)]"
          >
            <Link href={localePath(locale, `/work/${prev.slug}`)} aria-label={`${dict.project.prev}: ${t(prev, "title", locale)}`} className={pagerButton}>
              <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-4">
                <path d="M10 3.5L5.5 8l4.5 4.5" />
              </svg>
            </Link>
            <span className="font-mono text-sm text-cream/60 tabular-nums">
              <span className="text-cream">{pad(index + 1)}</span> / {pad(count)}
            </span>
            <Link href={localePath(locale, `/work/${next.slug}`)} aria-label={`${dict.project.next}: ${t(next, "title", locale)}`} className={pagerButton}>
              <svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} className="size-4">
                <path d="M6 3.5L10.5 8 6 12.5" />
              </svg>
            </Link>
          </nav>
        )}
      </div>

      <div className={split.scroll}>{pictures.length > 0 && <ProjectGallery title={title} images={pictures} />}</div>
    </>
  );
}
