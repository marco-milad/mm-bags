import Link from "next/link";
import type { Locale } from "@/lib/i18n-config";
import { cn, formatPriceEGP } from "@/lib/utils";
import { cardPrice, fromPriceLabel, totalStock, type CatalogCardProduct } from "@/lib/catalog-shared";
import { WishlistButton } from "@/components/product/WishlistButton";
import { ProductSpecsChips } from "@/components/product/ProductSpecs";
import { ImageContainer } from "@/components/product/ImageContainer";
import { QuickViewTrigger } from "@/components/product/QuickViewTrigger";
import { SelectItemLink } from "@/components/product/SelectItemLink";

/**
 * Default `sizes` matches the catalog grid (CatalogView): 2-col mobile,
 * 3-col md+, 4-col lg+. Carousels and other fixed-width hosts should pass
 * their own `sizes` so the image optimizer doesn't ship more bytes than
 * the rendered card is wide.
 */
const DEFAULT_SIZES = "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw";

/** Cap on how many colour dots to render inline on the card. Beyond
    this we render `+N` to signal "more colours available" without
    overflowing the compact card footprint. */
const MAX_SWATCHES = 5;

export function ProductCard({
  product,
  locale,
  sizes = DEFAULT_SIZES,
  urgencyStockThreshold,
  priority = false,
  prefetch,
  select,
  preferSize,
}: {
  /** Only the columns a card renders — a full ProductWithVariants
      satisfies this too, so carousels/related lists pass full rows. */
  product: CatalogCardProduct;
  locale: Locale;
  /** Eager-load + preload the primary image (above-the-fold cards). */
  priority?: boolean;
  /** Passed straight to next/link. Catalog grids pass `false` because
      viewport-prefetching dozens of dynamic product routes costs a
      server render each and — with no loading boundary on the PDP —
      buys nothing on click. Undefined keeps Next's default. */
  prefetch?: boolean;
  /** Override the `sizes` attribute for hosts that render the card at a
      different width than the catalog grid (e.g. BestSellersCarousel
      uses a fixed ~290px card; pass `sizes="290px"` there). */
  sizes?: string;
  /** When set, the under-price low-stock line switches to the "urgency"
      treatment used on best-sellers: fire emoji at any value ≤ this
      threshold, pulse animation at values ≤ 5, and a stronger color.
      Leave undefined for the standard catalog look (which only shows a
      muted "Only N left" line at ≤ 5). */
  urgencyStockThreshold?: number;
  /** When set, clicking the card fires a `select_item` event with this
      attribution (search funnel). Passed only by the search-results grid;
      omitted elsewhere so those cards stay plain links. */
  select?: { searchId?: string; listId: string; position?: number };
  /** Search results only: the size (inches) the shopper typed. The card
      links to the PDP with that size preselected (?variant=, the same param
      as VARIANT_PARAM in lib/seo/jsonld.ts), so its price shows first. */
  preferSize?: number;
}) {
  const name = locale === "ar" ? product.name_ar : product.name_en;
  // A set also sold as single suitcases shows its cheapest piece, "from".
  const { price, from } = cardPrice(product);
  const hasSale = product.sale_price !== null && product.sale_price < product.base_price;
  const savings =
    hasSale && product.sale_price !== null
      ? Math.round(((product.base_price - product.sale_price) / product.base_price) * 100)
      : 0;
  const stock = totalStock(product);
  const isOOS = stock === 0;

  // Distinct colour hexes in the order they first appear in the
  // variant list (same order the PDP swatches use, so the card and
  // detail page stay visually aligned).
  const colourHexes: string[] = [];
  const seenHex = new Set<string>();
  for (const v of product.product_variants) {
    if (v.color_hex && !seenHex.has(v.color_hex)) {
      seenHex.add(v.color_hex);
      colourHexes.push(v.color_hex);
    }
  }
  const visibleSwatches = colourHexes.slice(0, MAX_SWATCHES);
  const overflowSwatches = colourHexes.length - visibleSwatches.length;
  // Two distinct low-stock displays.
  // - "urgent": opt-in via urgencyStockThreshold. Shows fire + warning red
  //   for any value within the threshold; ≤5 also pulses.
  // - "standard": catalog default — quiet "Only N left" at ≤5.
  const urgentLow =
    !isOOS &&
    urgencyStockThreshold !== undefined &&
    stock <= urgencyStockThreshold;
  const urgentPulse = urgentLow && stock <= 5;
  const standardLow =
    !isOOS && urgencyStockThreshold === undefined && stock <= 5;
  const primaryImage = product.images?.[0];
  const secondaryImage = product.images?.[1];

  const sizeVariant =
    preferSize === undefined
      ? undefined
      : product.product_variants.find((v) => v.size_inches === preferSize && v.stock_qty > 0) ??
        product.product_variants.find((v) => v.size_inches === preferSize);
  const href = `/${locale}/products/${product.slug}${sizeVariant ? `?variant=${sizeVariant.id}` : ""}`;
  const cardClass =
    "group relative flex h-full flex-col overflow-hidden rounded-xl bg-[var(--color-surface)] ring-1 ring-[var(--color-border)] transition hover:shadow-lg hover:ring-[var(--color-accent)]";
  const inner = (
    <>
      {primaryImage ? (
        // Square aspect on the card image regardless of the product's
        // native orientation — uniform card heights are the dominant
        // visual signal in a grid, and `fit=contain` still letterboxes
        // portrait/landscape sources cleanly against bg-white. The
        // detail page keeps the native aspect for hero imagery.
        <ImageContainer
          src={primaryImage}
          secondarySrc={secondaryImage ?? null}
          alt={name}
          fit={product.image_fit}
          aspect="square"
          sizes={sizes}
          priority={priority}
        >
          <WishlistButton
            locale={locale}
            product={{
              productId: product.id,
              productSlug: product.slug,
              name_ar: product.name_ar,
              name_en: product.name_en,
              image: primaryImage,
            }}
          />
          {/* Availability is deliberately NOT surfaced on the card. A
              grid of "out of stock" banners reads as a dead shop, so the
              card sells the product and the detail page — where the
              shopper has already committed a click — tells them it is
              unavailable and offers the restock alert. The sale badge
              therefore renders on stock and out-of-stock cards alike;
              suppressing it here would leak the same fact the banner
              used to state outright. */}
          {hasSale && (
            <span className="absolute top-3 z-10 rounded-full bg-[var(--color-accent)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--color-primary)] ltr:left-3 rtl:right-3">
              -{savings}%
            </span>
          )}
          {/* Quick view — eye button on phones, hover pill on desktop. Off
              for OOS cards: the modal states availability and carries an
              add-to-cart, so opening it would disclose exactly what the
              card is holding back. Those cards route to the detail page
              instead. */}
          {!isOOS && <QuickViewTrigger product={product} locale={locale} />}
        </ImageContainer>
      ) : (
        <div className="relative flex aspect-square w-full items-center justify-center bg-[var(--color-surface-2)] text-xs text-[var(--color-text-secondary)]">
          {locale === "ar" ? "بدون صورة" : "No image"}
        </div>
      )}

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-sm font-medium text-[var(--color-text)]">{name}</h3>

        <div className="mt-auto flex items-baseline gap-2">
          {from && (
            <span className="text-xs text-[var(--color-text-secondary)]">{fromPriceLabel(locale)}</span>
          )}
          <span className="font-mono text-base font-semibold text-[var(--color-primary)]">
            {formatPriceEGP(price, locale)}
          </span>
          {hasSale && (
            <span className="font-mono text-xs text-[var(--color-text-secondary)] line-through">
              {formatPriceEGP(product.base_price, locale)}
            </span>
          )}
        </div>

        {standardLow && (
          <p className="text-[11px] text-[var(--color-warning)]">
            {locale === "ar" ? `باقي ${stock} قطع فقط!` : `Only ${stock} left!`}
          </p>
        )}

        {urgentLow && (
          <p
            className={cn(
              "text-[11px] font-semibold text-[var(--color-error)]",
              urgentPulse && "animate-pulse",
            )}
          >
            {locale === "ar"
              ? `باقي ${stock} قطعة فقط! 🔥`
              : `Only ${stock} left! 🔥`}
          </p>
        )}

        {/* Colour swatches — answers "does this come in a colour I
            like?" without requiring a click into the PDP. Standard
            e-commerce pattern (ASOS / Zalando / Zara). Renders up to
            MAX_SWATCHES dots + a "+N" pill when there are more. Order
            matches the PDP's swatch rail so the card and detail page
            read as the same product. Hidden entirely when the product
            has no colour-hex data. */}
        {visibleSwatches.length > 0 && (
          <div
            className="flex items-center gap-1.5"
            aria-label={
              locale === "ar"
                ? `${colourHexes.length} ألوان متاحة`
                : `${colourHexes.length} colours available`
            }
          >
            {visibleSwatches.map((hex) => (
              <span
                key={hex}
                aria-hidden
                className="h-3 w-3 rounded-full ring-1 ring-inset ring-black/10"
                style={{ background: hex }}
              />
            ))}
            {overflowSwatches > 0 && (
              <span
                aria-hidden
                className="ml-0.5 font-mono text-[10px] font-semibold text-[var(--color-text-secondary)]"
              >
                +{overflowSwatches}
              </span>
            )}
          </div>
        )}

        {/* Up to 3 spec chips — skipped automatically when product has no specs */}
        <ProductSpecsChips product={product} locale={locale} max={3} />
      </div>
    </>
  );

  return select ? (
    <SelectItemLink
      href={href}
      prefetch={prefetch}
      className={cardClass}
      productId={product.id}
      searchId={select.searchId}
      listId={select.listId}
      position={select.position}
    >
      {inner}
    </SelectItemLink>
  ) : (
    <Link href={href} prefetch={prefetch} className={cardClass}>
      {inner}
    </Link>
  );
}
