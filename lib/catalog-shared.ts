import type { Product, ProductVariant } from "@/lib/supabase/types";

export type CatalogSort = "featured" | "newest" | "price-asc" | "price-desc";

export const CATALOG_SORTS: readonly CatalogSort[] = [
  "featured",
  "newest",
  "price-asc",
  "price-desc",
] as const;

export function isCatalogSort(value: string | undefined): value is CatalogSort {
  return !!value && (CATALOG_SORTS as readonly string[]).includes(value);
}

export type ProductWithVariants = Product & { product_variants: ProductVariant[] };

/**
 * Puts a product's variants in display order (`position`, migration 0034),
 * in place, and returns the product.
 *
 * PostgREST hands embedded rows back in physical order, which moves every
 * time a row is updated (a sale, a stock edit). Product pages pair the n-th
 * colour with the n-th photo and default to the first in-stock variant, so
 * every read that renders variants goes through here. The sort is stable:
 * rows without a position keep the order they came in.
 */
export function inVariantOrder<
  P extends { product_variants?: { position?: number | null }[] | null },
>(product: P): P {
  product.product_variants?.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  return product;
}

/**
 * Distinct colours in the order they first appear in variant order. The
 * n-th colour owns the n-th product photo: the product page shows it when
 * the colour is picked, and the cart shows it for that line. So photos are
 * uploaded in colour order, and the admin variants table shows which photo
 * each colour opens.
 */
export function colorOrder(variants: readonly { color_hex?: string | null }[]): string[] {
  const seen = new Set<string>();
  const list: string[] = [];
  for (const v of variants) {
    if (v.color_hex && !seen.has(v.color_hex)) {
      seen.add(v.color_hex);
      list.push(v.color_hex);
    }
  }
  return list;
}

/**
 * Index of the photo that belongs to colour `hex`, or -1 when it has none
 * (more colours than photos, or an unknown colour). -1 means "keep the
 * current photo" rather than showing another colour's.
 */
export function colorImageIndex(
  variants: readonly { color_hex?: string | null }[],
  imageCount: number,
  hex: string | null | undefined,
): number {
  if (!hex) return -1;
  const idx = colorOrder(variants).indexOf(hex);
  return idx >= 0 && idx < imageCount ? idx : -1;
}

/** The photo for one variant (its colour's photo), else the cover photo. */
export function variantImage(
  images: readonly string[] | null | undefined,
  variants: readonly { color_hex?: string | null }[],
  variant: { color_hex?: string | null } | null | undefined,
): string | null {
  const list = images ?? [];
  const idx = colorImageIndex(variants, list.length, variant?.color_hex);
  return list[idx >= 0 ? idx : 0] ?? null;
}

/**
 * The subset of product data a catalog card actually renders. This is
 * what the paginated catalog query selects (instead of `*`), and it is
 * the prop type of ProductCard / QuickView so TypeScript enforces the
 * contract in both directions. A full ProductWithVariants satisfies it
 * structurally, so existing callers (carousels, related products) keep
 * passing full rows unchanged.
 */
export type CatalogCardVariant = Pick<
  ProductVariant,
  | "id"
  | "color_hex"
  | "color_ar"
  | "color_en"
  | "size_inches"
  | "size_label_ar"
  | "stock_qty"
  | "price_override"
  | "position"
>;

export type CatalogCardProduct = Pick<
  Product,
  | "id"
  | "slug"
  | "name_ar"
  | "name_en"
  | "base_price"
  | "sale_price"
  | "images"
  | "image_fit"
  | "material_type"
  | "material_ar"
  | "material_en"
  | "dimensions"
  | "weight_kg"
  | "laptop_inches"
  | "capacity_liters"
  | "wheel_type"
  | "lock_type"
  | "is_water_resistant"
  | "is_expandable"
> & { product_variants: CatalogCardVariant[] };

/** Products per catalog page ("Load more" step). */
export const CATALOG_PAGE_SIZE = 24;

/**
 * Trim a full product row to exactly what a catalog card (and the
 * client components inside it) renders. Used at server→client
 * boundaries so `select *` rows never serialize into the RSC Flight
 * payload — the wire shape becomes identical to what the paginated
 * catalog query (Step 2) already selects.
 */
export function toCatalogCardProduct(p: ProductWithVariants): CatalogCardProduct {
  return {
    id: p.id,
    slug: p.slug,
    name_ar: p.name_ar,
    name_en: p.name_en,
    base_price: p.base_price,
    sale_price: p.sale_price,
    images: p.images,
    image_fit: p.image_fit,
    material_type: p.material_type,
    material_ar: p.material_ar,
    material_en: p.material_en,
    dimensions: p.dimensions,
    weight_kg: p.weight_kg,
    laptop_inches: p.laptop_inches,
    capacity_liters: p.capacity_liters,
    wheel_type: p.wheel_type,
    lock_type: p.lock_type,
    is_water_resistant: p.is_water_resistant,
    is_expandable: p.is_expandable,
    product_variants: p.product_variants.map((v) => ({
      id: v.id,
      color_hex: v.color_hex,
      color_ar: v.color_ar,
      color_en: v.color_en,
      size_inches: v.size_inches,
      size_label_ar: v.size_label_ar,
      stock_qty: v.stock_qty,
      price_override: v.price_override,
      position: v.position,
    })),
  };
}

/**
 * The mega-menu's featured column renders exactly these seven values —
 * nothing else from the product row should cross into the client
 * bundle's props (MegaMenu is a "use client" component mounted on
 * every page of the site).
 */
export type MegaFeaturedItem = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  /** First product image, already unwrapped from the images array. */
  image: string | null;
  base_price: number;
  sale_price: number | null;
  /** cardPrice: the cheapest piece, `from` when the pieces differ. */
  price: number;
  from: boolean;
};

export function toMegaFeaturedItem(
  p: Pick<Product, "id" | "slug" | "name_ar" | "name_en" | "images" | "base_price" | "sale_price"> & {
    product_variants?: Pick<ProductVariant, "price_override">[] | null;
  },
): MegaFeaturedItem {
  return {
    id: p.id,
    slug: p.slug,
    name_ar: p.name_ar,
    name_en: p.name_en,
    image: p.images?.[0] ?? null,
    base_price: p.base_price,
    sale_price: p.sale_price,
    ...cardPrice(p),
  };
}

export function effectivePrice(product: Pick<Product, "base_price" | "sale_price">): number {
  return product.sale_price ?? product.base_price;
}

/**
 * The price a product card (or any product-level price) shows. When the
 * variants are priced differently — a luggage set also sold as single
 * suitcases — it is the cheapest piece, flagged `from` so the card reads
 * "يبدأ من …" instead of passing a suitcase price off as the set's.
 * Otherwise it is effectivePrice, unchanged.
 */
export function cardPrice(
  product: Pick<Product, "base_price" | "sale_price"> & {
    product_variants?: Pick<ProductVariant, "price_override">[] | null;
  },
): { price: number; from: boolean } {
  const prices = (product.product_variants ?? []).map((v) => effectiveWebPrice(product, v));
  const min = Math.min(...prices);
  return prices.some((p) => p !== min)
    ? { price: min, from: true }
    : { price: effectivePrice(product), from: false };
}

/** "يبدأ من" / "From" — the prefix for a cardPrice with `from` set. */
export function fromPriceLabel(locale: string): string {
  return locale === "ar" ? "يبدأ من" : "From";
}

/**
 * The authoritative WEBSITE price for a variant, most-specific first:
 *
 *   1. variant.price_override — per-colour/size website override
 *   2. product.sale_price     — product-level discount
 *   3. product.base_price     — list price
 *
 * This is the single source of truth for storefront pricing. The catalog
 * cards, the PDP buy box, and — crucially — the server-side checkout
 * validator all resolve price through here, so what a shopper sees can
 * never drift from what the server charges. Client-supplied prices are a
 * display hint only; the server always re-derives the price with this
 * helper. Note this is the WEB price and deliberately ignores the POS-only
 * store_price / store_price_override (see effectivePosPrice).
 */
export function effectiveWebPrice(
  product: Pick<Product, "base_price" | "sale_price">,
  variant?: Pick<ProductVariant, "price_override"> | null,
): number {
  if (variant?.price_override != null) return variant.price_override;
  return product.sale_price ?? product.base_price;
}

/**
 * In-store (POS) price for a product, optionally narrowed to a
 * specific variant. Resolution order, most-specific first:
 *
 *   1. variant.store_price_override   — POS price for this colour/size
 *   2. product.store_price            — POS price for the whole product
 *   3. variant.price_override         — website per-variant override
 *   4. product.sale_price             — website discount
 *   5. product.base_price             — list price
 *
 * Crucially the storefront never reads (1) or (2). A POS-only quote
 * for a walk-in customer can sit on the row without ever leaking to
 * the public catalog.
 */
export function effectivePosPrice(
  product: Pick<Product, "base_price" | "sale_price" | "store_price">,
  variant?: Pick<ProductVariant, "price_override" | "store_price_override"> | null,
): number {
  if (variant?.store_price_override != null) return variant.store_price_override;
  if (product.store_price != null) return product.store_price;
  if (variant?.price_override != null) return variant.price_override;
  return product.sale_price ?? product.base_price;
}

/**
 * True when the POS price for this product/variant differs from the
 * website price by more than half a piastre. The cashier UI uses this
 * to surface a "POS price" badge so a counter quote is never read as
 * the published list price.
 */
export function hasStoreSpecificPrice(
  product: Pick<Product, "base_price" | "sale_price" | "store_price">,
  variant?: Pick<ProductVariant, "price_override" | "store_price_override"> | null,
): boolean {
  const pos = effectivePosPrice(product, variant);
  const web = effectiveWebPrice(product, variant);
  return Math.abs(pos - web) > 0.005;
}

export function totalStock(product: {
  product_variants: Pick<ProductVariant, "stock_qty">[];
}): number {
  if (!product.product_variants.length) return 0;
  return product.product_variants.reduce((sum, v) => sum + (v.stock_qty ?? 0), 0);
}
