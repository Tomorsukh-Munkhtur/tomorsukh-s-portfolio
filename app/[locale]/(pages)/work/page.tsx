import type { Metadata } from "next";
import { Suspense } from "react";
import { Eyebrow } from "@/components/site/eyebrow";
import { split, SplitPage } from "@/components/site/split-page";
import { WorkList, WorkListFromUrl, type WorkCard, type WorkFilter } from "@/components/site/work-list";
import { getCategories, getProjects } from "@/lib/data";
import { getDictionary, t } from "@/lib/i18n";
import { getLocale } from "@/lib/locale";

export async function generateMetadata(): Promise<Metadata> {
  const locale = await getLocale();
  const { work } = getDictionary(locale);
  return {
    title: work.title,
    description: work.lead,
    alternates: {
      canonical: `/${locale}/work`,
      languages: { mn: "/mn/work", en: "/en/work" },
    },
  };
}

/** Where the category buttons (left, under the title) and the list of names (right) go. */
const place = {
  filtersClassName: `${split.left} pt-6 split:row-start-2 split:self-start split:pt-[clamp(16px,3.4svh,32px)]`,
  listClassName: split.scroll,
};

/**
 * Every published project as a row in a list of names, with buttons to show one category
 * at a time: the title and the buttons on the left, the list on the right (SplitPage). It
 * is kept apart from a project's own page, which shows pictures on the right.
 */
export default async function WorkPage() {
  const locale = await getLocale();
  const dict = getDictionary(locale);
  const [projects, categories] = await Promise.all([getProjects(), getCategories()]);

  const cards: WorkCard[] = projects.map((p, i) => {
    const category = categories.find((c) => c.id === p.category_id);
    return {
      slug: p.slug,
      n: i + 1,
      title: t(p, "title", locale),
      category: category ? t(category, "name", locale) : "",
      categorySlug: category?.slug ?? null,
      cover: p.cover,
    };
  });

  // Only the categories that have something in them, in the admin's order.
  const filters: WorkFilter[] = categories
    .map((c) => ({ slug: c.slug, name: t(c, "name", locale), count: cards.filter((card) => card.categorySlug === c.slug).length }))
    .filter((f) => f.count > 0);

  return (
    <SplitPage locale={locale} path="/work" current="work">
      <header className={split.top}>
        <Eyebrow>{dict.work.eyebrow}</Eyebrow>
        <h1 className="mt-[clamp(14px,2.4svh,24px)] font-display text-[clamp(36px,min(5vw,10svh),88px)] leading-[0.95] text-cream">
          {dict.work.title}
        </h1>
        <p className="mt-[clamp(12px,2.2svh,22px)] max-w-[40ch] text-[clamp(14px,1.05vw,17px)] leading-relaxed text-muted">{dict.work.lead}</p>
        <p className="mt-3 font-display text-[clamp(12px,0.95vw,15px)] text-cream/70">
          <span className="text-cream">{projects.length}</span> {dict.work.projects}
        </p>
      </header>

      {/* The first HTML shows every project; the address's category is applied in the browser. */}
      <Suspense fallback={<WorkList cards={cards} filters={filters} active={null} {...place} />}>
        <WorkListFromUrl cards={cards} filters={filters} {...place} />
      </Suspense>
    </SplitPage>
  );
}
