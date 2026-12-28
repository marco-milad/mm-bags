import Link from "next/link";
import { getActiveShippingZones } from "@/lib/shipping/zones";
import { notFound } from "next/navigation";
import { Check } from "lucide-react";
import { hasLocale } from "@/lib/i18n-config";
import {
  absoluteUrl,
  localeAlternates,
} from "@/lib/seo/site";
import {
  breadcrumbSchema,
  productSchema,
  VARIANT_PARAM,
} from "@/lib/seo/jsonld";
import { clipWords, productDescription, productTitle } from "@/lib/seo/product-meta";
import { luggageFacts } from "@/lib/product/luggage";
import { luggageHighlights } from "@/lib/product/features";
import { materialName } from "@/lib/materials-config";
import { JsonLd } from "@/components/seo/JsonLd";
import { ViewItemTracker } from "@/components/analytics/ViewItemTracker";
import { getProductBySlug, getRelatedProducts, type ProductDetail } from "@/lib/queries/catalog";
import { ProductDetailLayout } from "@/components/product/ProductDetailLayout";
import { ProductSizes } from "@/components/product/ProductSizes";
import { ProductCard } from "@/components/product/ProductCard";
import { FirstOrderCoupon } from "@/components/coupons/FirstOrderCoupon";
import { ReviewsSection } from "@/components/reviews/ReviewsSection";
import { ReviewStars } from "@/components/reviews/ReviewStars";
import { getApprovedReviews, summarize } from "@/lib/queries/reviews";

export const dynamic = "force-dynamic";

const factsFor = (product: ProductDetail) =>
  luggageFacts({ ...product, collectionSlug: product.collection?.slug });

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/products/[slug]">) {
  const { locale, slug } = await params;
  if (!hasLocale(locale)) return {};
  const product = await getProductBySlug(slug);
  if (!product) return {};
  const isAr = locale === "ar";
  const name = isAr ? product.name_ar : product.name_en;
  const meta = { ...product, luggage: factsFor(product) };
  // Shared links keep the bare name and the product's own copy: a chat app
  // freezes the preview it fetched, so a price in it would go stale.
  const ownCopy = isAr ? product.description_ar : product.description_en;
  const shareText = ownCopy ? clipWords(ownCopy, 155) : undefined;
  // Share preview = the real product photo. The generated /api/og card
  // couldn't draw our WebP photos and rendered Arabic as disconnected,
  // reversed letters with a stale price (audit T5); the photo has none of
  // those problems. Brand card only when a product has no photo.
  const ogUrl = product.images?.[0] ?? "/api/og";
  return {
    title: productTitle(meta, isAr),
    description: productDescription(meta, isAr),
    alternates: localeAlternates(`/products/${slug}`, locale),
    openGraph: {
      title: name,
      description: shareText,
      url: absoluteUrl(`/${locale}/products/${slug}`),
      type: "website",
      locale: isAr ? "ar_EG" : "en_US",
      alternateLocale: isAr ? "en_US" : "ar_EG",
      siteName: "M.M Bags",
      images: [{ url: ogUrl, alt: name }],
    },
    twitter: {
      card: "summary_large_image",
      title: name,
      description: shareText,
      images: [ogUrl],
    },
  };
}

export default async function ProductDetailPage({
  params,
  searchParams,
}: PageProps<"/[locale]/products/[slug]">) {
  const { locale, slug } = await params;
  // ?variant={id} preselects a colour/size — each ProductGroup variant in
  // the JSON-LD links here (Google requires a URL that preselects it).
  // The canonical stays the bare product URL (localeAlternates).
  const requested = (await searchParams)[VARIANT_PARAM];
  const initialVariantId = typeof requested === "string" ? requested : null;
  if (!hasLocale(locale)) notFound();

  const product = await getProductBySlug(slug);
  if (!product) notFound();

  const [related, reviewsForSummary, shippingZones] = await Promise.all([
    getRelatedProducts({
      excludeProductId: product.id,
      collectionId: product.collection?.id ?? null,
      limit: 4,
    }),
    getApprovedReviews(product.id, 200),
    getActiveShippingZones(),
  ]);
  const summary = summarize(reviewsForSummary);
  const luggage = factsFor(product);

  const name = locale === "ar" ? product.name_ar : product.name_en;
  const collectionName =
    product.collection &&
    (locale === "ar"
      ? product.collection.name_ar
      : product.collection.name_en);
  const whatsappNumber =
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "+201229749608";

  // ─── JSON-LD: Product + BreadcrumbList ──────────────────────────
  const description =
    locale === "ar" ? product.description_ar : product.description_en;
  const breadcrumbItems: Array<{ name: string; url: string }> = [
    {
      name: locale === "ar" ? "الرئيسية" : "Home",
      url: `/${locale}`,
    },
    {
      name: locale === "ar" ? "المنتجات" : "Catalog",
      url: `/${locale}/catalog`,
    },
  ];
  if (product.collection && collectionName) {
    breadcrumbItems.push({
      name: collectionName,
      url: `/${locale}/catalog/${product.collection.slug}`,
    });
  }
  breadcrumbItems.push({
    name,
    url: `/${locale}/products/${product.slug}`,
  });
  const material = product.material_type ? materialName(product.material_type, locale) : null;
  const highlights = luggageHighlights(product, locale);
  const materialProse =
    (locale === "ar" ? product.material_ar : product.material_en)?.trim() || null;
  const pdpSchemas = [
    productSchema({
      name,
      description: description ?? name,
      slug: product.slug,
      locale,
      images: product.images ?? [],
      basePrice: product.base_price,
      salePrice: product.sale_price,
      variants: product.product_variants ?? [],
      averageRating: summary.average,
      reviewCount: summary.total,
      shippingZones,
      luggageSizes: luggage?.sizes,
      material: materialProse ?? material,
    }),
    breadcrumbSchema(breadcrumbItems),
  ];

  return (
    <article className="mx-auto max-w-6xl px-4 py-6 md:px-6 md:py-12">
      <JsonLd data={pdpSchemas} />
      <ViewItemTracker
        productId={product.id}
        name={product.name_en || product.name_ar}
        price={product.sale_price ?? product.base_price}
      />
      {/* Breadcrumb */}
      <nav
        className="mb-6 flex items-center gap-2 text-xs text-[var(--color-text-secondary)]"
        aria-label={locale === "ar" ? "مسار التنقل" : "Breadcrumb"}
      >
        <Link href={`/${locale}/catalog`} className="hover:text-[var(--color-text)]">
          {locale === "ar" ? "المنتجات" : "Shop"}
        </Link>
        {product.collection && (
          <>
            <span>/</span>
            <Link
              href={`/${locale}/catalog/${product.collection.slug}`}
              className="hover:text-[var(--color-text)]"
            >
              {collectionName}
            </Link>
          </>
        )}
      </nav>

      {/* Main grid — client wrapper owns the shared hovered-color state
          so a swatch in the buy-box can preview the matching image in
          the gallery without a global store. The header block stays
          server-rendered and is handed to the client wrapper as
          children. */}
      <ProductDetailLayout
        product={product}
        collectionSlug={product.collection?.slug ?? null}
        locale={locale}
        name={name}
        whatsappNumber={whatsappNumber}
        initialVariantId={initialVariantId}
        luggage={luggage}
        afterActions={<FirstOrderCoupon locale={locale} productId={product.id} />}
        header={
          <header className="flex flex-col gap-2">
            {collectionName && (
              <p className="font-mono text-xs uppercase tracking-[0.25em] text-[var(--color-accent-dark)]">
                {collectionName}
              </p>
            )}
            <h1 className="font-display text-3xl leading-tight md:text-4xl">{name}</h1>
            {locale === "ar" && product.name_en && (
              <p className="text-sm text-[var(--color-text-secondary)]">
                {product.name_en}
              </p>
            )}
            {/* The material up front (owner, 2026-12-17): PP silicone or ABS
                is the first thing a luggage shopper compares. */}
            {material && (
              <p className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-full bg-[var(--color-surface-2)] px-3 py-1 text-xs font-medium text-[var(--color-text)]">
                <span className="text-[var(--color-text-secondary)]">
                  {locale === "ar" ? "الخامة:" : "Material:"}
                </span>
                {material}
              </p>
            )}
            {/* Lock, expansion and wheels next to it (owner, 2026-12-17). */}
            {highlights.length > 0 && (
              <ul className="flex flex-wrap gap-1.5">
                {highlights.map((h) => (
                  <li
                    key={h.key}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--color-surface-2)] px-3 py-1 text-xs font-medium text-[var(--color-text)]"
                  >
                    <Check
                      aria-hidden
                      className="h-3.5 w-3.5 text-[var(--color-success)]"
                      strokeWidth={2.25}
                    />
                    {h.label}
                  </li>
                ))}
              </ul>
            )}
            {summary.total > 0 && (
              <a
                href="#reviews"
                className="mt-1 inline-flex items-center gap-2 text-sm text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
              >
                <ReviewStars value={summary.average} size="sm" />
                <span className="font-mono">
                  {summary.average.toFixed(1)}
                </span>
                <span>
                  ({summary.total} {locale === "ar" ? "تقييم" : summary.total > 1 ? "reviews" : "review"})
                </span>
              </a>
            )}
          </header>
        }
      />

      <ProductSizes
        luggage={luggage}
        name={name}
        locale={locale}
        // A search for "ميلانو 308 26 بوصه" links here with the 26" variant
        // picked; the size drawing opens on the same size.
        initialInches={
          (product.product_variants ?? []).find((v) => v.id === initialVariantId)?.size_inches ?? null
        }
      />

      {/* Reviews */}
      <ReviewsSection
        productId={product.id}
        productSlug={product.slug}
        locale={locale}
      />

      {/* Related products */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-6 font-display text-2xl md:text-3xl">
            {locale === "ar" ? "ممكن يعجبك كمان" : "You may also like"}
          </h2>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {related.map((p) => (
              <li key={p.id}>
                {/* Related-products grid is 2-col mobile / 4-col md+
                    (no 3-col tablet step like the catalog uses). */}
                <ProductCard
                  product={p}
                  locale={locale}
                  sizes="(min-width: 768px) 25vw, 50vw"
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
