import type { Metadata } from "next";
import type { Locale } from "@/lib/i18n-config";
import type { Guide } from "@/lib/guides";
import { articleSchema, breadcrumbSchema, faqSchema } from "@/lib/seo/jsonld";
import { absoluteUrl, localeAlternates } from "@/lib/seo/site";
import { JsonLd } from "@/components/seo/JsonLd";
import { GuideArticle } from "./GuideArticle";

/** Metadata and page body shared by the two guide routes (static and live). */
export function guideMetadata(guide: Guide, locale: Locale): Metadata {
  const isAr = locale === "ar";
  return {
    title: isAr ? guide.title.ar : guide.title.en,
    description: isAr ? guide.description.ar : guide.description.en,
    alternates: localeAlternates(`/guides/${guide.slug}`, locale),
    // A page-level openGraph replaces the layout's whole object, so the
    // share image and url have to be restated here or links share bare.
    openGraph: {
      type: "article",
      modifiedTime: guide.updated,
      publishedTime: guide.published,
      url: absoluteUrl(`/${locale}/guides/${guide.slug}`),
      images: ["/api/og"],
    },
  };
}

export function GuidePage({ guide, locale }: { guide: Guide; locale: Locale }) {
  const isAr = locale === "ar";
  const path = `/${locale}/guides/${guide.slug}`;

  return (
    <>
      <JsonLd
        data={[
          articleSchema({
            headline: isAr ? guide.title.ar : guide.title.en,
            description: isAr ? guide.description.ar : guide.description.en,
            url: path,
            locale,
            datePublished: guide.published,
            dateModified: guide.updated,
          }),
          faqSchema(guide.faq.map((f) => ({ question: isAr ? f.q.ar : f.q.en, answer: isAr ? f.a.ar : f.a.en }))),
          breadcrumbSchema([
            { name: isAr ? "الرئيسية" : "Home", url: `/${locale}` },
            { name: isAr ? "أدلة الشراء" : "Buying guides", url: `/${locale}/guides` },
            { name: isAr ? guide.title.ar : guide.title.en, url: path },
          ]),
        ]}
      />
      <GuideArticle guide={guide} locale={locale} />
    </>
  );
}
