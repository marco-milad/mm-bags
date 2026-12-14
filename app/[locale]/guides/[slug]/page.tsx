import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, locales } from "@/lib/i18n-config";
import { GUIDES, getGuide } from "@/lib/guides";
import { GuidePage, guideMetadata } from "@/components/guides/GuidePage";

// Static with hourly ISR, like the policy pages: the content is in the repo;
// only the layout's navigation reads the DB.
export const revalidate = 3600;
// Only the guides in lib/guides exist; anything else is a real 404.
export const dynamicParams = false;

// Guides with live prices have their own dynamic route
// (../luggage-prices-egypt), so they are not built here.
const STATIC_GUIDES = GUIDES.filter(
  (g) => !g.sections.some((s) => s.blocks.some((b) => b.kind === "livePrices")),
);

export function generateStaticParams() {
  return locales.flatMap((locale) => STATIC_GUIDES.map((g) => ({ locale, slug: g.slug })));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/guides/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  const guide = getGuide(slug);
  if (!hasLocale(locale) || !guide) return {};
  return guideMetadata(guide, locale);
}

export default async function Page({ params }: PageProps<"/[locale]/guides/[slug]">) {
  const { locale, slug } = await params;
  const guide = getGuide(slug);
  if (!hasLocale(locale) || !guide) notFound();
  return <GuidePage guide={guide} locale={locale} />;
}
