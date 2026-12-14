import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n-config";
import { getGuide } from "@/lib/guides";
import { GuidePage, guideMetadata } from "@/components/guides/GuidePage";

// The price guide has its own route because its table must show the price the
// shopper would pay now. The other guides are static with hourly ISR, which
// serves the old copy first: after a quiet week, the first visitor (often a
// crawler that quotes us) would read last week's prices. Product pages are
// dynamic for the same reason.
export const dynamic = "force-dynamic";

const SLUG = "luggage-prices-egypt";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const guide = getGuide(SLUG);
  if (!hasLocale(locale) || !guide) return {};
  return guideMetadata(guide, locale);
}

export default async function LuggagePricesPage({ params }: Props) {
  const { locale } = await params;
  const guide = getGuide(SLUG);
  if (!hasLocale(locale) || !guide) notFound();
  return <GuidePage guide={guide} locale={locale} />;
}
