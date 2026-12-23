import type { MetadataRoute } from "next";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/seo/site";
import { GUIDES } from "@/lib/guides";
import { VIRTUAL_COLLECTIONS } from "@/lib/catalog/virtual-collections";
import { bucketForMaterial } from "@/lib/material-buckets";

export const dynamic = "force-dynamic";
export const revalidate = 3600;

/**
 * Dynamic sitemap. Enumerates every public-facing URL across both
 * locales: static pages, active products, and every collection.
 *
 * Priorities + changeFrequency per the SEO spec:
 *   homepage   priority 1.0  daily
 *   product    priority 0.8  weekly
 *   collection priority 0.7  weekly
 *   static     priority 0.5  monthly
 *
 * Both ar/ and en/ variants are emitted so crawlers can index each
 * locale; hreflang on the pages themselves tells them which is
 * canonical. The /admin / /checkout / /auth / /account paths are
 * intentionally absent — robots.ts blocks them.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const admin = getSupabaseAdminClient();
  const [productsRes, collectionsRes] = await Promise.all([
    admin
      .from("products")
      .select("slug, updated_at, collection_id, material_type")
      .eq("is_active", true)
      .order("updated_at", { ascending: false }),
    admin
      .from("collections")
      .select("id, slug, parent_slug, created_at")
      .eq("is_active", true),
  ]);

  const products = productsRes.data ?? [];
  // An empty collection page is a thin page (and noindex) — keep it out
  // until it has products. A parent counts its children's products, the
  // same scope resolveCollectionScope() lists on the page.
  const stocked = new Set(products.map((p) => p.collection_id));
  const allCollections = collectionsRes.data ?? [];
  const collections = allCollections.filter(
    (c) =>
      stocked.has(c.id) ||
      allCollections.some((child) => child.parent_slug === c.slug && stocked.has(child.id)),
  );

  // Virtual collections (all PP suitcases, …): listed while the parent is
  // and at least one product of the scope is in the material family.
  const virtualPages = VIRTUAL_COLLECTIONS.filter((v) => {
    const parent = allCollections.find((c) => c.slug === v.parentSlug);
    if (!parent || !collections.includes(parent)) return false;
    const scopeIds = new Set(
      allCollections
        .filter(
          (c) =>
            (c.id === parent.id || c.parent_slug === parent.slug) &&
            !v.excludeSubSlugs.includes(c.slug),
        )
        .map((c) => c.id),
    );
    return products.some(
      (p) =>
        p.collection_id !== null &&
        scopeIds.has(p.collection_id) &&
        bucketForMaterial(p.material_type ?? "").id === v.materialBucket,
    );
  });

  const now = new Date();
  const entries: MetadataRoute.Sitemap = [];

  const localePaths = ["ar", "en"] as const;

  // Static pages — same priority everywhere.
  const STATIC: ReadonlyArray<{
    path: string;
    priority: number;
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"];
  }> = [
    { path: "", priority: 1.0, changeFrequency: "daily" },
    { path: "/categories", priority: 0.6, changeFrequency: "weekly" },
    { path: "/catalog", priority: 0.7, changeFrequency: "weekly" },
    { path: "/about", priority: 0.5, changeFrequency: "monthly" },
    { path: "/faq", priority: 0.5, changeFrequency: "monthly" },
    { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
    { path: "/track", priority: 0.4, changeFrequency: "monthly" },
  // Policies answer the questions buyers (and answer engines) ask most:
  // shipping time/cost, returns, payment — they must be discoverable.
  { path: "/shipping-policy", priority: 0.5, changeFrequency: "monthly" },
  { path: "/refund-policy", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy-policy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms-of-service", priority: 0.2, changeFrequency: "yearly" },
  { path: "/guides", priority: 0.6, changeFrequency: "monthly" },
  ];

  // Buying guides: lastModified is the guide's own review date, so a
  // re-crawl is only suggested when the content actually changed.
  const guidePages = GUIDES.map((g) => ({
    path: `/guides/${g.slug}`,
    updated: new Date(`${g.updated}T00:00:00Z`),
  }));

  for (const locale of localePaths) {
    for (const s of STATIC) {
      entries.push({
        url: `${SITE_URL}/${locale}${s.path}`,
        lastModified: now,
        changeFrequency: s.changeFrequency,
        priority: s.priority,
        // Hreflang alternates: each entry advertises both languages so
        // Search Console understands the cluster.
        alternates: {
          languages: {
            ar: `${SITE_URL}/ar${s.path}`,
            en: `${SITE_URL}/en${s.path}`,
          },
        },
      });
    }

    for (const g of guidePages) {
      entries.push({
        url: `${SITE_URL}/${locale}${g.path}`,
        lastModified: g.updated,
        changeFrequency: "monthly",
        priority: 0.7,
        alternates: {
          languages: {
            ar: `${SITE_URL}/ar${g.path}`,
            en: `${SITE_URL}/en${g.path}`,
          },
        },
      });
    }

    // Products
    for (const p of products) {
      entries.push({
        url: `${SITE_URL}/${locale}/products/${p.slug}`,
        lastModified: p.updated_at ? new Date(p.updated_at) : now,
        changeFrequency: "weekly",
        priority: 0.8,
        alternates: {
          languages: {
            ar: `${SITE_URL}/ar/products/${p.slug}`,
            en: `${SITE_URL}/en/products/${p.slug}`,
          },
        },
      });
    }

    for (const v of virtualPages) {
      entries.push({
        url: `${SITE_URL}/${locale}/catalog/${v.slug}`,
        lastModified: new Date(`${v.published}T00:00:00Z`),
        changeFrequency: "weekly",
        priority: 0.7,
        alternates: {
          languages: {
            ar: `${SITE_URL}/ar/catalog/${v.slug}`,
            en: `${SITE_URL}/en/catalog/${v.slug}`,
          },
        },
      });
    }

    // Collections
    for (const c of collections) {
      entries.push({
        url: `${SITE_URL}/${locale}/catalog/${c.slug}`,
        lastModified: c.created_at ? new Date(c.created_at) : now,
        changeFrequency: "weekly",
        priority: 0.7,
        alternates: {
          languages: {
            ar: `${SITE_URL}/ar/catalog/${c.slug}`,
            en: `${SITE_URL}/en/catalog/${c.slug}`,
          },
        },
      });
    }
  }

  return entries;
}
