import "server-only";

import { cache } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getSupabasePublicClient } from "@/lib/supabase/public";
import { buildSearchOrFilter } from "@/lib/search/expand";
import { nearestSize, parseSearchQuery, relevanceScore, tokenAndClause } from "@/lib/search/parse";
import { getSearchSynonyms } from "@/lib/search/synonyms";
import type { Collection } from "@/lib/supabase/types";
import type {
  CatalogCardProduct,
  CatalogSort,
  MegaFeaturedItem,
  ProductWithVariants,
} from "@/lib/catalog-shared";
import { effectivePrice, inVariantOrder, toMegaFeaturedItem } from "@/lib/catalog-shared";

export type ProductDetail = ProductWithVariants & { collection: Collection | null };

export type CollectionWithCount = Collection & { productCount: number };

export async function getCollectionsWithCounts(): Promise<CollectionWithCount[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("collections")
    .select("*, products!inner(id, is_active)")
    .eq("is_active", true)
    .eq("products.is_active", true)
    .order("sort_order", { ascending: true });

  if (error || !data) return [];

  // The above join only returns collections that have at least one active product.
  // Fetch ALL active collections separately so empty collections still appear.
  const { data: allCollections } = await supabase
    .from("collections")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  const countsBySlug = new Map<string, number>();
  for (const row of data) {
    const products = Array.isArray(row.products) ? row.products : [];
    countsBySlug.set(row.slug, products.length);
  }

  return (allCollections ?? []).map((c) => ({
    ...c,
    productCount: countsBySlug.get(c.slug) ?? 0,
  }));
}

export async function getCollections(): Promise<Collection[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("is_active", true)
    .order("sort_order", { ascending: true });

  if (error) throw new Error(`getCollections failed: ${error.message}`);
  return data ?? [];
}

export async function getCollectionBySlug(slug: string): Promise<Collection | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("collections")
    .select("*")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error(`getCollectionBySlug(${slug}) failed: ${error.message}`);
  return data;
}

/**
 * The three best-seller tiles the navbar mega-menu shows on every
 * page. Same predicate + ordering + count as the previous
 * `getProducts({ tag: "best-seller", limit: 3 })` call (is_active,
 * tag match, sort_order asc then created_at desc), but selects ONLY
 * the values the menu renders (plus each variant's price, for the
 * "from" price) instead of `select *` with every
 * variant — the rows cross into a client component on every request.
 */
// One call site today (the [locale] layout). Wrapped alongside the other
// layout query so a future second caller can't silently double the work.
export const getMegaFeaturedItems = cache(async (): Promise<MegaFeaturedItem[]> => {
  // Cookie-free for the same reason as getTopLevelCategoriesWithCounts:
  // this is the layout's other per-page read.
  const supabase = getSupabasePublicClient();
  const { data, error } = await supabase
    .from("products")
    .select("id, slug, name_ar, name_en, images, base_price, sale_price, product_variants(price_override)")
    .eq("is_active", true)
    .contains("tags", ["best-seller"])
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false })
    .limit(3);
  if (error) throw new Error(`getMegaFeaturedItems failed: ${error.message}`);
  return (data ?? []).map(toMegaFeaturedItem);
});

export async function getProducts(opts: {
  collectionId?: string;
  collectionIds?: string[]; // takes precedence over collectionId
  sort?: CatalogSort;
  sizeInches?: number;
  setOnly?: boolean;
  tag?: string;
  q?: string; // free-text search over name_ar / name_en
  material?: string; // filter by exact material_type value
  materials?: string[]; // filter by ANY of these material_type values (bucket expansion)
  limit?: number;
} = {}): Promise<ProductWithVariants[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("products")
    .select("*, product_variants(*)")
    .eq("is_active", true);

  if (opts.collectionIds && opts.collectionIds.length > 0) {
    query = query.in("collection_id", opts.collectionIds);
  } else if (opts.collectionId) {
    query = query.eq("collection_id", opts.collectionId);
  }
  if (opts.tag) {
    query = query.contains("tags", [opts.tag]);
  }
  if (opts.materials && opts.materials.length > 0) {
    // Bucket-driven filter: ShopByMaterial groups multiple raw material_type
    // values into one card (e.g. all leather variants → "جلد طبيعي"), so we
    // need a multi-value IN clause to match every member of the bucket.
    query = query.in("material_type", opts.materials);
  } else if (opts.material) {
    // Legacy / single-material filter — exact match on `material_type`.
    query = query.eq("material_type", opts.material);
  }
  if (opts.q) {
    // PostgREST `.or()` uses `*` as the wildcard inside its filter-string syntax.
    // Strip any `*`, `,`, parens, or commas the user typed so they can't break
    // the parser or escape into another filter.
    const safe = opts.q.trim().replace(/[*,()]/g, " ");
    if (safe) {
      query = query.or(`name_ar.ilike.*${safe}*,name_en.ilike.*${safe}*`);
    }
  }

  const sort = opts.sort ?? "featured";
  if (sort === "newest") {
    query = query.order("created_at", { ascending: false });
  } else {
    // featured | price-* — fetch by sort_order; price sorts applied client-side
    // because PostgREST can't ORDER BY COALESCE(sale_price, base_price).
    query = query
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw new Error(`getProducts failed: ${error.message}`);

  let products = ((data ?? []) as ProductWithVariants[]).map(inVariantOrder);

  // PostgREST can't filter a parent row by a condition on a nested table; do it here.
  if (opts.sizeInches !== undefined) {
    const target = opts.sizeInches;
    products = products.filter((p) =>
      p.product_variants.some((v) => v.size_inches === target),
    );
  }
  if (opts.setOnly) {
    products = products.filter((p) => (p.tags ?? []).includes("set"));
  }

  if (sort === "price-asc") {
    products.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  } else if (sort === "price-desc") {
    products.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  }

  if (opts.limit) {
    return products.slice(0, opts.limit);
  }
  return products;
}

// ─── Paginated catalog listing ───────────────────────────────────────
//
// The main /catalog page used to call getProducts() (select * + every
// variant column for every active product) and render all ~80 cards at
// once. This variant fetches ONLY the page being shown:
//
//   1. A tiny "index" query — id + the handful of columns the existing
//      filter/sort logic needs (prices, sort_order, created_at, tags,
//      variant sizes) — for every product matching the DB-side filters.
//      Roughly 100 bytes per product, so ~10 KB for the whole store.
//   2. Exactly the same in-JS filtering (size / set) and sorting
//      (featured / newest / price) that getProducts() applies today,
//      plus an explicit `id` tiebreak so page N+1 can never overlap or
//      skip page N.
//   3. A second query for JUST the card columns of JUST the ids on the
//      requested slice, re-ordered to match.
//
// Behaviour is therefore identical to before for every filter and sort
// combination, while the DB returns 24 card rows instead of 81 full
// rows, and the total count / min price stay correct (they come from
// the index, not the slice).

const CATALOG_CARD_SELECT =
  "id, slug, name_ar, name_en, base_price, sale_price, images, image_fit, " +
  "material_type, material_ar, material_en, dimensions, weight_kg, laptop_inches, capacity_liters, " +
  "wheel_type, lock_type, is_water_resistant, is_expandable, " +
  "product_variants(id, color_hex, color_ar, color_en, size_inches, size_label_ar, stock_qty, price_override, position)";

type CatalogIndexRow = {
  id: string;
  base_price: number;
  sale_price: number | null;
  sort_order: number | null;
  created_at: string;
  tags: string[] | null;
  product_variants: { size_inches: number | null }[];
  /** Selected only for a search, to rank the results. */
  search_blob?: string | null;
};

export type CatalogPageOptions = {
  sort?: CatalogSort;
  sizeInches?: number;
  setOnly?: boolean;
  q?: string;
  material?: string;
  materials?: string[];
  /** 0-based offset into the filtered + sorted result set. */
  offset: number;
  /** Number of products to return. */
  limit: number;
};

export type CatalogPage = {
  products: CatalogCardProduct[];
  /** Total products matching the filters (across all pages). */
  total: number;
  /** Cheapest effective price across ALL matching products, or null. */
  minPrice: number | null;
  /** Whether more products exist after `offset + limit`. */
  hasMore: boolean;
  /**
   * Ids of the matching products in rank order, capped at 20.
   *
   * These are what make search impressions possible, and they are nearly free:
   * the index query already holds the full result set where `total` is
   * computed. Impressions separate "nobody is looking for this" (a discovery
   * problem) from "people see it and skip it" (a merchandising one).
   */
  rankedIds: string[];
  /**
   * Search only: the size (inches) read from the query, and the size shown.
   * They differ when nobody stocks the asked size ("32 inch") and the nearest
   * one is shown instead. Null when the query named no size.
   */
  searchSize: { asked: number; shown: number } | null;
};

export async function getCatalogPage(opts: CatalogPageOptions): Promise<CatalogPage> {
  const supabase = await createSupabaseServerClient();

  // ── 1. index query: DB-side filters (same predicates as getProducts) ──
  const baseIndexQuery = () => {
    let q = supabase
      .from("products")
      .select(
        "id, base_price, sale_price, sort_order, created_at, tags, product_variants(size_inches)" +
          (opts.q ? ", search_blob" : ""),
      )
      .eq("is_active", true);
    if (opts.materials && opts.materials.length > 0) {
      q = q.in("material_type", opts.materials);
    } else if (opts.material) {
      q = q.eq("material_type", opts.material);
    }
    return q;
  };
  let indexQuery = baseIndexQuery();

  // The query is read as "which product" + "which size" (lib/search/parse.ts):
  // "ميلانو 308 26 بوصه" = ميلانو 308 in 26". A size typed in the query acts
  // like the size filter, unless the URL already sets one.
  const parsed = opts.q ? parseSearchQuery(opts.q) : null;
  const querySize = opts.sizeInches === undefined ? parsed?.sizeInches ?? null : null;
  // Only filler words left ("شنط سفر 26"): the text names no product, so if
  // it matches nothing as a phrase the size alone decides (see below).
  const fillerOnly = !!parsed && parsed.text !== "" && parsed.tokens.length === 0;
  if (opts.q && parsed && parsed.text !== "") {
    // Both sides of the comparison go through the same normalizer. Folding
    // only the query would match nothing at all, because the stored text still
    // carries the forms the fold removes.
    //
    // search_blob also carries slug, tags and curated keywords, so the
    // shopper's spelling stops deciding whether a product exists. The name
    // clauses stay as a fallback for rows whose blob has not been built yet.
    //
    // Admin-curated synonyms (search_synonyms) are OR'd in as extra terms, so
    // `total` / `rankedIds` — and therefore the logged search result_count —
    // describe what the shopper actually sees. See lib/search/expand.ts.
    //
    // Three branches are OR'd: the whole query as typed (plus synonyms, which
    // the owner maps to exact queries), the query without its size, and every
    // remaining word on its own (and(...)), so word order and filler words
    // ("شنطه سفر ميلانو 308") stop deciding whether a product is found.
    const synonyms = await getSearchSynonyms();
    const clauses = [
      buildSearchOrFilter(opts.q, synonyms),
      parsed.text !== opts.q ? buildSearchOrFilter(parsed.text, synonyms) : null,
      tokenAndClause(parsed),
    ].filter((c): c is string => !!c);
    if (clauses.length) indexQuery = indexQuery.or([...new Set(clauses)].join(","));
  }

  const { data: indexData, error: indexError } = await indexQuery;
  if (indexError) {
    throw new Error(`getCatalogPage(index) failed: ${indexError.message}`);
  }
  // The select string is built at runtime (search_blob only for a search), so
  // supabase-js cannot type the rows; CatalogIndexRow is the contract.
  let index = (indexData ?? []) as unknown as CatalogIndexRow[];

  if (index.length === 0 && fillerOnly && querySize !== null) {
    // "شنطه سفر 26": no product text says "شنطه سفر", so let the size decide.
    const { data, error } = await baseIndexQuery();
    if (error) throw new Error(`getCatalogPage(index) failed: ${error.message}`);
    index = (data ?? []) as unknown as CatalogIndexRow[];
  }

  let searchSize: CatalogPage["searchSize"] = null;
  if (querySize !== null && index.length > 0) {
    // Nobody stocks the asked size ("32 inch"): show the nearest one the
    // matching products come in, and say so, rather than an empty page.
    const sizes = new Set(
      index.flatMap((p) => p.product_variants.map((v) => v.size_inches)).filter(
        (s): s is number => typeof s === "number",
      ),
    );
    const shown = sizes.has(querySize) ? querySize : nearestSize(querySize, sizes);
    if (shown !== null) {
      searchSize = { asked: querySize, shown };
      index = index.filter((p) => p.product_variants.some((v) => v.size_inches === shown));
    }
  }

  // ── 2. in-JS filters + sort — identical rules to getProducts() ──
  if (opts.sizeInches !== undefined) {
    const target = opts.sizeInches;
    index = index.filter((p) =>
      p.product_variants.some((v) => v.size_inches === target),
    );
  }
  if (opts.setOnly) {
    index = index.filter((p) => (p.tags ?? []).includes("set"));
  }

  const sort = opts.sort ?? "featured";
  const byId = (a: CatalogIndexRow, b: CatalogIndexRow) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const newestFirst = (a: CatalogIndexRow, b: CatalogIndexRow) =>
    b.created_at.localeCompare(a.created_at);
  const featured = (a: CatalogIndexRow, b: CatalogIndexRow) =>
    (a.sort_order ?? 0) - (b.sort_order ?? 0) || newestFirst(a, b) || byId(a, b);

  if (sort === "newest") {
    index.sort((a, b) => newestFirst(a, b) || byId(a, b));
  } else if (sort === "price-asc") {
    // Stable secondary order so equal prices page deterministically.
    index.sort((a, b) => effectivePrice(a) - effectivePrice(b) || featured(a, b));
  } else if (sort === "price-desc") {
    index.sort((a, b) => effectivePrice(b) - effectivePrice(a) || featured(a, b));
  } else if (parsed && parsed.words.length > 0) {
    // A search on the default order: best match first ("شنطه سفر بيج" puts
    // beige luggage above a beige school bag), then the usual order.
    const score = new Map(index.map((p) => [p.id, relevanceScore(parsed, p.search_blob)]));
    index.sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0) || featured(a, b));
  } else {
    index.sort(featured);
  }

  const total = index.length;
  const minPrice =
    total > 0 ? Math.min(...index.map((p) => effectivePrice(p))) : null;

  const pageIds = index
    .slice(opts.offset, opts.offset + opts.limit)
    .map((p) => p.id);
  const hasMore = opts.offset + opts.limit < total;

  if (pageIds.length === 0) {
    return { products: [], total, minPrice, hasMore, rankedIds: [], searchSize };
  }

  // ── 3. card data for just this page ──
  // `.in()` puts every id in the request URL (~40 bytes each). Cumulative
  // deep pages could otherwise approach proxy URL limits once the store
  // is a few hundred products, so fetch in fixed-size chunks in parallel.
  const CHUNK = 100;
  const chunks: string[][] = [];
  for (let i = 0; i < pageIds.length; i += CHUNK) {
    chunks.push(pageIds.slice(i, i + CHUNK));
  }
  const cardResults = await Promise.all(
    chunks.map((ids) =>
      supabase.from("products").select(CATALOG_CARD_SELECT).in("id", ids),
    ),
  );
  const cardError = cardResults.find((r) => r.error)?.error;
  if (cardError) {
    throw new Error(`getCatalogPage(cards) failed: ${cardError.message}`);
  }
  const byIdMap = new Map(
    cardResults
      .flatMap((r) => (r.data ?? []) as unknown as CatalogCardProduct[])
      .map((p) => [p.id, inVariantOrder(p)] as const),
  );
  // Preserve the index order; drop ids that vanished between the two
  // queries (product deactivated mid-request) rather than rendering holes.
  const products = pageIds
    .map((id) => byIdMap.get(id))
    .filter((p): p is CatalogCardProduct => p !== undefined);

  return { products, total, minPrice, hasMore, rankedIds: pageIds.slice(0, 20), searchSize };
}

// generateMetadata and the page component both resolve the same slug in one
// request; cache() turns that into a single query.
export const getProductBySlug = cache(async (slug: string): Promise<ProductDetail | null> => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("products")
    .select("*, product_variants(*), collection:collections(*)")
    .eq("slug", slug)
    .eq("is_active", true)
    .maybeSingle();

  if (error) throw new Error(`getProductBySlug(${slug}) failed: ${error.message}`);
  return data ? inVariantOrder(data as ProductDetail) : null;
});

/**
 * Returns the single product picked for the homepage spotlight section
 * (rendered by components/home/FeaturedProduct.tsx). Reads the singleton
 * `homepage_featured_spotlight` row that the admin manages from
 * /admin/homepage — replaces the legacy `tags @> ['featured']` selector
 * (migration 0011) so admin merchandising decisions don't require
 * editing product tags.
 *
 * Falls back to the tag-based pick if (a) the singleton row hasn't been
 * set yet, or (b) it references an inactive / deleted product — keeps
 * the homepage from blinking to "nothing featured" during the cutover.
 */
export async function getFeaturedProduct(): Promise<ProductDetail | null> {
  const supabase = await createSupabaseServerClient();

  // Primary path: the admin-managed singleton.
  const { data: pickRow, error: pickErr } = await supabase
    .from("homepage_featured_spotlight")
    .select(
      "product:products(*, product_variants(*), collection:collections(*))",
    )
    .maybeSingle();
  if (pickErr) {
    throw new Error(`getFeaturedProduct failed (singleton): ${pickErr.message}`);
  }
  if (pickRow) {
    // PostgREST returns the embedded relation as object or array depending
    // on the FK shape; defensive normalisation matches the pattern in
    // getFeaturedHomepageProducts above.
    const embedded = (pickRow as { product: ProductDetail | ProductDetail[] | null })
      .product;
    const product = Array.isArray(embedded) ? embedded[0] : embedded;
    if (product && product.is_active !== false) return inVariantOrder(product);
    // Singleton row points at an inactive product — fall through to the
    // tag-based fallback below so the homepage still gets a card.
  }

  // Fallback: legacy `featured` tag. Kept so the homepage doesn't go
  // empty if (a) migration 0011 hasn't been applied yet or (b) the
  // admin cleared the singleton and we'd rather show *something*.
  const { data, error } = await supabase
    .from("products")
    .select("*, product_variants(*), collection:collections(*)")
    .eq("is_active", true)
    .contains("tags", ["featured"])
    .order("sort_order", { ascending: true })
    .limit(1);

  if (error) throw new Error(`getFeaturedProduct failed (fallback): ${error.message}`);
  const row = data?.[0] as ProductDetail | undefined;
  return row ? inVariantOrder(row) : null;
}

/**
 * Returns the spotlight's product id (or null if nothing is set). Used
 * by the admin manager to pre-select the current pick in the picker UI
 * without re-fetching the full product detail.
 */
export async function getFeaturedSpotlightProductId(): Promise<string | null> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("homepage_featured_spotlight")
    .select("product_id")
    .maybeSingle();
  if (error) {
    throw new Error(`getFeaturedSpotlightProductId failed: ${error.message}`);
  }
  return (data?.product_id as string | null) ?? null;
}

/**
 * A consolidated material family, ready for the homepage card grid. The
 * `id` is the canonical slug used by the catalog page's `?materialBucket=`
 * filter; `members` is the set of raw `material_type` values from the
 * products table that roll up into this bucket — the catalog uses them to
 * expand the bucket into a multi-value `IN (...)` query.
 */
export type MaterialBucketCount = {
  id: string;
  ar: string;
  en: string;
  members: string[];
  productCount: number;
  /**
   * Lowest effective price (sale_price ?? base_price) across the
   * bucket's active products, used by the homepage ShopByMaterial
   * card's "from X EGP" hint. `null` when no priced product exists
   * in the bucket. Variant-level price_override is NOT consulted —
   * rare and inspecting it would double the query cost.
   */
  minPrice: number | null;
};

// Backwards-compat alias — older imports use MaterialCount.
export type MaterialCount = MaterialBucketCount;

/**
 * Groups the raw `material_type` values across active products into a
 * customer-facing set of buckets (see `lib/material-buckets.ts` for the
 * rules), then returns the TOP 8 by product count.
 *
 * PostgREST doesn't support GROUP BY, so we pull material_type for all
 * active products and aggregate in JS. With ~60 products the work is
 * single-digit ms.
 */
const MAX_MATERIAL_CARDS = 8;

export async function getMaterialCounts(): Promise<MaterialBucketCount[]> {
  const { bucketForMaterial } = await import("@/lib/material-buckets");
  const supabase = await createSupabaseServerClient();
  // Also pull price fields — same round-trip we already pay for
  // material_type. We compute the per-bucket minPrice from these.
  const { data, error } = await supabase
    .from("products")
    .select("material_type, base_price, sale_price")
    .eq("is_active", true)
    .not("material_type", "is", null);

  if (error) throw new Error(`getMaterialCounts failed: ${error.message}`);

  const buckets = new Map<string, MaterialBucketCount>();
  for (const row of data ?? []) {
    const raw = row.material_type;
    if (!raw) continue;
    // Effective price = sale_price when set, else base_price. Same
    // rule the storefront's effectivePrice() helper applies. Only
    // positive numeric rows feed the min; nulls and zero are ignored
    // so a mis-priced row doesn't drag the display to "من 0 ج.م".
    const eff =
      typeof row.sale_price === "number" && row.sale_price > 0
        ? row.sale_price
        : typeof row.base_price === "number" && row.base_price > 0
          ? row.base_price
          : null;
    const meta = bucketForMaterial(raw);
    const existing = buckets.get(meta.id);
    if (existing) {
      existing.productCount += 1;
      if (!existing.members.includes(raw)) existing.members.push(raw);
      if (eff !== null && (existing.minPrice === null || eff < existing.minPrice)) {
        existing.minPrice = eff;
      }
    } else {
      buckets.set(meta.id, {
        id: meta.id,
        ar: meta.ar,
        en: meta.en,
        members: [raw],
        productCount: 1,
        minPrice: eff,
      });
    }
  }

  return Array.from(buckets.values())
    .sort((a, b) => b.productCount - a.productCount)
    .slice(0, MAX_MATERIAL_CARDS);
}

export async function getRelatedProducts(opts: {
  excludeProductId: string;
  collectionId: string | null;
  limit?: number;
}): Promise<ProductWithVariants[]> {
  const supabase = await createSupabaseServerClient();
  let query = supabase
    .from("products")
    .select("*, product_variants(*)")
    .eq("is_active", true)
    .neq("id", opts.excludeProductId)
    .limit(opts.limit ?? 4);

  if (opts.collectionId) {
    query = query.eq("collection_id", opts.collectionId);
  }

  const { data, error } = await query.order("sort_order", { ascending: true });
  if (error) throw new Error(`getRelatedProducts failed: ${error.message}`);
  return ((data ?? []) as ProductWithVariants[]).map(inVariantOrder);
}

/**
 * One row of the homepage_featured_products curation list, joined with the
 * product (and its variants) for rendering. The `id` is the join-row id —
 * use it as the stable handle for remove/reorder server actions; do NOT
 * use product.id for those because a product can only ever appear once
 * but the row id is what the table actually keys on.
 */
export type FeaturedHomepageRow = {
  id: string;
  product: ProductWithVariants;
};

/**
 * Loads the admin-curated homepage carousel as join-rows. Use this variant
 * from the admin manager UI, which needs the join-row id to remove or
 * reorder entries. Inactive products are filtered out so a soft-delete
 * elsewhere doesn't leak a broken card onto the homepage.
 *
 * Order: homepage_featured_products.position ASC, tiebroken by created_at
 * ASC so the older pick wins a tie deterministically.
 */
export async function getFeaturedHomepageProducts(): Promise<FeaturedHomepageRow[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("homepage_featured_products")
    .select("id, position, created_at, product:products(*, product_variants(*))")
    .order("position", { ascending: true })
    .order("created_at", { ascending: true });

  if (error) throw new Error(`getFeaturedHomepageProducts failed: ${error.message}`);

  type JoinRow = {
    id: string;
    position: number;
    created_at: string;
    // PostgREST returns the embedded relation as either an object or an array
    // depending on the FK shape; product_id is a 1:1 FK so it's an object here,
    // but we defensively normalise so a schema cache hiccup can't crash render.
    product: ProductWithVariants | ProductWithVariants[] | null;
  };

  const rows = (data ?? []) as unknown as JoinRow[];

  return rows
    .map((row) => {
      const product = Array.isArray(row.product) ? row.product[0] : row.product;
      if (!product) return null;
      if (product.is_active === false) return null;
      return { id: row.id, product: inVariantOrder(product) } satisfies FeaturedHomepageRow;
    })
    .filter((r): r is FeaturedHomepageRow => r !== null);
}

/**
 * Flat variant for the public homepage server component, which only needs the
 * products themselves (no join-row ids — it never mutates the list). Kept as a
 * thin wrapper so the page stays a one-liner and we don't accidentally couple
 * the public render path to the admin-shaped row type.
 */
export async function getFeaturedHomepageProductsFlat(): Promise<ProductWithVariants[]> {
  const rows = await getFeaturedHomepageProducts();
  return rows.map((row) => row.product);
}
