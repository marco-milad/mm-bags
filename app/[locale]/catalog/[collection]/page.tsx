import { notFound } from "next/navigation";
import { hasLocale } from "@/lib/i18n-config";
import { CatalogView } from "@/components/catalog/CatalogView";
import { LuggagePriceTable } from "@/components/catalog/LuggagePriceTable";
import { cardPrice, isCatalogSort } from "@/lib/catalog-shared";
import { priceText } from "@/lib/product/price-table";
import { collectionSeo } from "@/lib/seo/collection-seo";
import { virtualCollection } from "@/lib/catalog/virtual-collections";
import { bucketForMaterial } from "@/lib/material-buckets";
import { CollectionAbout } from "@/components/catalog/CollectionAbout";
import {
  absoluteUrl,
  localeAlternates,
} from "@/lib/seo/site";
import {
  breadcrumbSchema,
  collectionPageSchema,
} from "@/lib/seo/jsonld";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCollectionBySlug, getProducts } from "@/lib/queries/catalog";
import { getLuggagePriceRows } from "@/lib/queries/luggage-prices";
import { isLuggageCollection } from "@/lib/product/size-specs";
import { FAST_AREA_AR, FAST_AREA_EN, FAST_DELIVERY_HOURS } from "@/lib/shipping/shared";
import {
  getSubCollections,
  getTopLevelCategoriesWithCounts,
  resolveCollectionScope,
  resolveVirtualScope,
  type CollectionScope,
} from "@/lib/queries/categories";

export const dynamic = "force-dynamic";

/** A DB collection's scope, or a virtual collection's (lib/catalog/virtual-collections.ts). */
async function scopeFor(slug: string) {
  const v = virtualCollection(slug);
  return v ? resolveVirtualScope(v) : resolveCollectionScope(slug);
}

/** A virtual collection keeps only the products of its material family. */
function inScope<T extends { material_type: string | null }>(
  products: T[],
  scope: CollectionScope,
): T[] {
  const bucket = scope.materialBucket;
  return bucket
    ? products.filter((p) => bucketForMaterial(p.material_type ?? "").id === bucket)
    : products;
}

/** Ends a sentence with a full stop unless it already has one. */
function withStop(text: string): string {
  return /[.!?؟]$/.test(text) ? text : `${text}.`;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/catalog/[collection]">) {
  const { locale, collection: slug } = await params;
  if (!hasLocale(locale)) return {};
  const scope = await scopeFor(slug);
  if (!scope) return {};
  const { collection } = scope;
  const name = locale === "ar" ? collection.name_ar : collection.name_en;
  const isAr = locale === "ar";
  // The products feed the starting price, the noindex check and the OG image.
  const products = inScope(await getProducts({ collectionIds: scope.collectionIds }), scope);
  // The collection's own copy, then the facts every buyer asks about. The
  // old "N منتج متاح" template was thin, identical across collections and
  // ungrammatical in Arabic.
  const own = (isAr ? collection.description_ar : collection.description_en)?.trim();
  // Travel collections get a search title in the words people type and the
  // live starting price (lib/seo/collection-seo.ts). Arabic only.
  const seo = isAr ? collectionSeo(slug) : undefined;
  const title = seo?.titleAr ?? name;
  const lead = seo?.leadAr ?? own;
  const excluded = new Set(
    (scope?.subCollections ?? [])
      .filter((c) => seo?.priceExcludeSubSlugs?.includes(c.slug))
      .map((c) => c.id),
  );
  const prices = products
    .filter((p) => !(p.collection_id && excluded.has(p.collection_id)))
    .map((p) => cardPrice(p).price)
    .filter((n) => Number.isFinite(n) && n > 0);
  const fromPrice =
    seo && prices.length > 0 ? ` الأسعار تبدأ من ${priceText(Math.min(...prices), true)}.` : "";
  const description = isAr
    ? `${seo ? withStop(lead || name) : lead || `تسوق ${name} من M.M Bags.`}${fromPrice} توصيل ${FAST_AREA_AR} في أقل من ${FAST_DELIVERY_HOURS} ساعة وباقي مصر خلال 2–3 أيام، والدفع عند الاستلام أو InstaPay.`
    : `${own || `Shop ${name} at M.M Bags.`} Delivery in under ${FAST_DELIVERY_HOURS} hours to ${FAST_AREA_EN}, 2–3 days to the rest of Egypt. Cash on delivery or InstaPay.`;
  return {
    title,
    description,
    alternates: localeAlternates(`/catalog/${slug}`, locale),
    // Nothing to show yet: keep it out of the index (the sitemap skips it
    // too) until products are added.
    ...(products.length === 0 ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: `${title} · M.M Bags`,
      description,
      url: absoluteUrl(`/${locale}/catalog/${slug}`),
      type: "website",
      locale: isAr ? "ar_EG" : "en_US",
      siteName: "M.M Bags",
      // A real product photo from this collection: the generated card
      // mangled Arabic titles (audit T5). Brand card as the fallback.
      images: [products.find((p) => p.images?.[0])?.images?.[0] ?? "/api/og"],
    },
  };
}

export default async function CollectionPage({
  params,
  searchParams,
}: PageProps<"/[locale]/catalog/[collection]">) {
  const { locale, collection: slug } = await params;
  if (!hasLocale(locale)) notFound();

  const sp = await searchParams;
  const sortParam = typeof sp?.sort === "string" ? sp.sort : undefined;
  const sort = isCatalogSort(sortParam) ? sortParam : "featured";
  const sizeRaw = typeof sp?.size === "string" ? Number(sp.size) : NaN;
  const sizeInches = Number.isInteger(sizeRaw) && sizeRaw > 0 ? sizeRaw : undefined;
  const setOnly = sp?.type === "set";

  const scope = await scopeFor(slug);
  if (!scope) notFound();

  const { collection, collectionIds, subCollections } = scope;

  // Build filter pills depending on whether this is a parent, leaf-with-siblings, or standalone leaf
  let filterCollections = subCollections; // parent's children
  let filterAllHref = `/${locale}/catalog/${collection.slug}`; // "All" goes back to parent
  let filterAllLabel = {
    ar: locale === "ar" ? "الكل" : "All",
    en: "All",
  };

  if (collection.parent_slug) {
    // We're on a child page — show siblings, "All" goes to parent
    const siblings = await getSubCollections(collection.parent_slug);
    filterCollections = siblings;
    filterAllHref = `/${locale}/catalog/${collection.parent_slug}`;
    const parent = await getCollectionBySlug(collection.parent_slug);
    if (parent) {
      filterAllLabel = {
        ar: `كل ${parent.name_ar}`,
        en: `All ${parent.name_en}`,
      };
    }
  } else if (subCollections.length === 0) {
    // Top-level leaf with no children — show other top-level categories
    const topLevel = await getTopLevelCategoriesWithCounts();
    filterCollections = topLevel.filter((c) => c.slug !== collection.slug);
    filterAllHref = `/${locale}/categories`;
    filterAllLabel = {
      ar: "كل التشكيلات",
      en: "All categories",
    };
  }

  // Breadcrumb: Home / Categories / [Parent name (if any)] / [Current]
  const crumbs = [
    { href: `/${locale}`, label: locale === "ar" ? "الرئيسية" : "Home" },
    {
      href: `/${locale}/categories`,
      label: locale === "ar" ? "التشكيلات" : "Categories",
    },
  ];
  if (collection.parent_slug) {
    const parent = await getCollectionBySlug(collection.parent_slug);
    if (parent) {
      crumbs.push({
        href: `/${locale}/catalog/${parent.slug}`,
        label: locale === "ar" ? parent.name_ar : parent.name_en,
      });
    }
  }
  crumbs.push({
    href: `/${locale}/catalog/${collection.slug}`,
    label: locale === "ar" ? collection.name_ar : collection.name_en,
  });

  // The price list ignores the grid's filters: it answers "what does this
  // collection cost", and it's fetched alongside the grid, not after it.
  const [allProducts, priceRows] = await Promise.all([
    getProducts({
      collectionIds,
      sort,
      sizeInches,
      setOnly,
    }),
    isLuggageCollection(collection.slug) ? getLuggagePriceRows(collection.slug) : [],
  ]);

  const products = inScope(allProducts, scope);
  const seo = locale === "ar" ? collectionSeo(collection.slug) : undefined;

  // Show the Compare CTA on Milano (the design brief) and the luggage
  // series set up like it. Other collections can opt in by extending this
  // allow-list; we keep it explicit so a random collection doesn't surface
  // an unhelpful 1-product comparison table.
  const COMPARE_ENABLED = new Set(["milano-series", "airplane-bags", "egyptian-traveller", "pp-samsonite"]);
  const compareHref =
    COMPARE_ENABLED.has(collection.slug) && products.length >= 2
      ? `/${locale}/catalog/${collection.slug}/compare`
      : undefined;

  // ─── JSON-LD ────────────────────────────────────────────────────
  const localizedName =
    locale === "ar" ? collection.name_ar : collection.name_en;
  const collectionDescription =
    (locale === "ar"
      ? collection.description_ar
      : collection.description_en) ?? localizedName;
  const pageSchemas = [
    collectionPageSchema({
      name: localizedName,
      description: collectionDescription,
      url: `/${locale}/catalog/${collection.slug}`,
      itemCount: products.length,
    }),
    breadcrumbSchema(
      (crumbs ?? []).map((c) => ({
        name: c.label,
        url: c.href,
      })),
    ),
  ];

  return (
    <>
      <JsonLd data={pageSchemas} />
      <CatalogView
        locale={locale}
        collections={filterCollections}
        products={products}
        activeCollection={collection}
        sort={sort}
        crumbs={crumbs}
        filterAllHref={filterAllHref}
        filterAllLabel={filterAllLabel}
        compareHref={compareHref}
        compareLabel={{
          ar: `قارن بين موديلات ${collection.name_ar}`,
          en: `Compare ${collection.name_en} models`,
        }}
      />
      {priceRows.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pb-12 md:px-6 md:pb-16">
          <h2 className="mb-4 font-display text-2xl md:mb-6 md:text-3xl">
            {locale === "ar"
              ? `أسعار ومقاسات ${localizedName}`
              : `${localizedName}: prices and sizes`}
          </h2>
          <LuggagePriceTable locale={locale} collectionSlug={collection.slug} />
        </section>
      )}
      {seo && products.length > 0 && <CollectionAbout name={localizedName} seo={seo} />}
    </>
  );
}
