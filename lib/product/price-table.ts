/**
 * Price rows for the product page and the collection price list. Pure, and
 * priced with the buy box's rule (effectiveWebPrice), so a table can never
 * show a price the shopper won't be charged.
 */
import type { Product, ProductVariant } from "@/lib/supabase/types";
import { effectiveWebPrice } from "@/lib/catalog-shared";
import { pickLocalized } from "@/lib/i18n/pick";
import { isVariantPurchasable, optionKey, variantOptions, type VariantOption } from "./variant-selection";

type Priced = Pick<Product, "base_price" | "sale_price">;
type PricedVariant = Pick<ProductVariant, "price_override" | "stock_qty">;
type RowVariant = PricedVariant &
  Pick<ProductVariant, "size_inches" | "size_label_ar" | "color_hex" | "color_ar" | "color_en">;

export type PriceRowColor = { ar: string; en: string; inStock: boolean };

export type PriceRow = {
  key: string;
  /** Null for a variant with no size or set to choose. */
  option: VariantOption | null;
  price: number;
  /** Colours at this price, in swatch order; empty when none are named. */
  colors: PriceRowColor[];
  /** At least one colour at this price is in stock. */
  inStock: boolean;
};

/**
 * One row per option and distinct price: options in picker order, then price
 * ascending. Sold-out colours stay in the row, flagged, so the page doesn't
 * pretend they never existed.
 */
export function priceRows(
  product: Priced,
  variants: ReadonlyArray<RowVariant>,
): PriceRow[] {
  const options = variantOptions(variants);
  const groups = new Map<string, { row: PriceRow; order: number; byColor: Map<string, PriceRowColor> }>();

  for (const v of variants) {
    const key = optionKey(v);
    const price = effectiveWebPrice(product, v);
    const id = `${key ?? ""}|${price}`;
    let g = groups.get(id);
    if (!g) {
      const order = options.findIndex((o) => o.key === key);
      g = {
        row: { key: id, option: options[order] ?? null, price, colors: [], inStock: false },
        order,
        byColor: new Map(),
      };
      groups.set(id, g);
    }
    const inStock = isVariantPurchasable(v);
    g.row.inStock ||= inStock;

    const ar = pickLocalized(v.color_ar, v.color_en, true);
    const en = pickLocalized(v.color_ar, v.color_en, false);
    if (!ar) continue;
    // Same identity as the swatches (hex), falling back to the name.
    const colorId = v.color_hex ?? ar;
    const seen = g.byColor.get(colorId);
    if (seen) seen.inStock ||= inStock;
    else {
      const color = { ar, en, inStock };
      g.byColor.set(colorId, color);
      g.row.colors.push(color);
    }
  }

  return [...groups.values()]
    .sort((a, b) => a.order - b.order || a.row.price - b.row.price)
    .map((g) => g.row);
}

/**
 * Cheapest and dearest price on sale. Sold-out variants only count when
 * everything is sold out, so "from" is a price someone can actually pay.
 */
export function priceRange(
  product: Priced & { product_variants: ReadonlyArray<PricedVariant> },
): { min: number; max: number; inStock: boolean } {
  const stocked = product.product_variants.filter(isVariantPurchasable);
  const pool = stocked.length > 0 ? stocked : product.product_variants;
  const prices =
    pool.length > 0 ? pool.map((v) => effectiveWebPrice(product, v)) : [effectiveWebPrice(product)];
  return { min: Math.min(...prices), max: Math.max(...prices), inStock: stocked.length > 0 };
}

/** "3,149 ج.م" / "EGP 3,149" — Latin digits, as in the rest of the copy. */
export function priceText(value: number, isAr: boolean): string {
  const n = value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return isAr ? `${n} ج.م` : `EGP ${n}`;
}

/** "طقم ٣ قطع" / "22 بوصة": the picker's own labels, with the unit spelled out. */
export function optionName(option: VariantOption | null, isAr: boolean): string {
  if (!option) return isAr ? "الأساسي" : "Standard";
  if (option.inches !== null) return isAr ? `${option.inches} بوصة` : `${option.inches}-inch`;
  return isAr ? option.ar : option.en;
}

/** "كحلي، أسود، بترولي (خلصان)". In a fully sold-out row the row says it. */
export function colorsText(row: PriceRow, isAr: boolean): string {
  return row.colors
    .map((c) => {
      const name = isAr ? c.ar : c.en;
      if (c.inStock || !row.inStock) return name;
      return isAr ? `${name} (خلصان)` : `${name} (sold out)`;
    })
    .join(isAr ? "، " : ", ");
}

/** For products where nothing but the colour differs, a table would repeat
 *  one price; this says it once. */
export function priceSentence(row: PriceRow, isAr: boolean): string {
  const price = priceText(row.price, isAr);
  const name = row.option ? optionName(row.option, isAr) : null;
  const what = name && isAr && row.option?.inches != null ? `مقاس ${name}` : name;
  const many = row.colors.length > 1;
  const soldOut = row.inStock ? "" : isAr ? " خلصان دلوقتي." : " Sold out right now.";
  if (isAr) {
    const head = what ? `${what} بـ ${price}` : `السعر ${price}`;
    return `${head}${many ? ` في كل الألوان: ${colorsText(row, true)}` : ""}.${soldOut}`;
  }
  const head = what ? `${what}: ${price}` : `Price: ${price}`;
  return `${head}${many ? ` in every colour: ${colorsText(row, false)}` : ""}.${soldOut}`;
}
