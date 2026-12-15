"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, MessageCircle, ShoppingBag, Zap } from "lucide-react";
import { useBuyNowStore } from "@/store/buy-now";
import type { Locale } from "@/lib/i18n-config";
import type { ProductWithVariants } from "@/lib/catalog-shared";
import type { ProductVariant } from "@/lib/supabase/types";
import { cn, formatPriceEGP } from "@/lib/utils";
import { useCartStore } from "@/store/cart";
import {
  optionKey,
  namedOptionLabels,
  optionSwitchNote,
  resolveOptionForColor,
  variantOptions,
} from "@/lib/product/variant-selection";
import { optionHint, type LuggageFacts } from "@/lib/product/luggage";
import { FAST_AREA_AR, FAST_AREA_EN, FAST_DELIVERY_HOURS } from "@/lib/shipping/shared";
import { pickLocalized } from "@/lib/i18n/pick";
import { WhatsAppLink } from "@/components/analytics/WhatsAppLink";
import { WishlistButton } from "./WishlistButton";
import { BackInStockForm } from "./BackInStockForm";
import { SizeGuideModal } from "@/components/size-guide/SizeGuideModal";
import { Ruler } from "lucide-react";

type Color = { hex: string; ar: string; en: string };

function pickInitialVariant(
  variants: ProductVariant[],
  requestedId: string | null,
): ProductVariant | null {
  if (variants.length === 0) return null;
  // A requested variant (?variant=, the URL each JSON-LD variant links to)
  // wins even when sold out, so the page shows exactly what the link
  // described; otherwise the first variant in stock.
  const requested = requestedId ? variants.find((v) => v.id === requestedId) : undefined;
  return requested ?? variants.find((v) => (v.stock_qty ?? 0) > 0) ?? variants[0];
}

function variantPrice(
  variant: ProductVariant | null,
  base: number,
  sale: number | null,
): number {
  if (variant?.price_override !== null && variant?.price_override !== undefined) {
    return variant.price_override;
  }
  return sale ?? base;
}

export function ProductActions({
  product,
  locale,
  whatsappNumber,
  onColorHover,
  compact = false,
  initialVariantId = null,
  luggage = null,
}: {
  product: ProductWithVariants;
  locale: Locale;
  whatsappNumber: string;
  /** Notify the surrounding layout that the user is hovering / focusing a
      color swatch (hex value). `null` means the pointer has left — the
      layout should clear its preview-image override. Fired by both
      hover and keyboard focus to keep the image preview accessible. */
  onColorHover?: (hex: string | null) => void;
  /** Slug-scoped canary (bs-milano-classic): switch the color-swatch row
      from `flex-wrap` to a single horizontally-scrollable row to drop
      ~44 px of above-fold height on dense, multi-colour products.
      Size row is intentionally NOT compacted (small finite set, hiding
      behind a scroll affordance hurts conversion). All other products
      render byte-identically to today. */
  compact?: boolean;
  /** ?variant= from the URL; see pickInitialVariant. */
  initialVariantId?: string | null;
  /** Sizes and set pieces, for the line under the size picker. */
  luggage?: LuggageFacts | null;
}) {
  const variants = product.product_variants;
  const initial = pickInitialVariant(variants, initialVariantId);
  const [selectedColor, setSelectedColor] = useState<string | null>(
    initial?.color_hex ?? null,
  );
  // Size in inches OR a named option (set / large / small) — see optionKey.
  const [selectedOption, setSelectedOption] = useState<string | null>(
    initial ? optionKey(initial) : null,
  );
  // Set when picking a colour moved the shopper off a sold-out option.
  const [switchNote, setSwitchNote] = useState<string | null>(null);
  // Progressive disclosure for dense colour rails. Gated behind
  // `compact` (currently slug-scoped to bs-milano-classic) AND a hard
  // count threshold so products with ≤ 6 colours show every swatch
  // up front. Once expanded, every swatch wraps into the row as
  // normal and the disclosure button disappears.
  const [colorsExpanded, setColorsExpanded] = useState(false);
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartStore((s) => s.openDrawer);
  const startBuyNow = useBuyNowStore((s) => s.start);
  const router = useRouter();

  const colors: Color[] = useMemo(() => {
    const map = new Map<string, Color>();
    for (const v of variants) {
      if (!v.color_hex) continue;
      if (!map.has(v.color_hex)) {
        map.set(v.color_hex, {
          hex: v.color_hex,
          // Each side falls back to the other language, so a variant with
          // only one colour name never renders a blank swatch label.
          ar: pickLocalized(v.color_ar, v.color_en, true),
          en: pickLocalized(v.color_ar, v.color_en, false),
        });
      }
    }
    return [...map.values()];
  }, [variants]);

  const options = useMemo(() => variantOptions(variants), [variants]);
  const hasInches = options.some((o) => o.inches !== null);
  const hasNamed = options.some((o) => o.inches === null);

  const selectedVariant = useMemo(() => {
    return (
      variants.find(
        (v) =>
          v.color_hex === selectedColor &&
          (options.length === 0 || optionKey(v) === selectedOption),
      ) ?? null
    );
  }, [variants, selectedColor, selectedOption, options.length]);

  const stock = selectedVariant?.stock_qty ?? 0;
  const isOOS = !selectedVariant || stock === 0;
  const isLow = !isOOS && stock <= 5;
  const price = variantPrice(selectedVariant, product.base_price, product.sale_price);
  const hasSale =
    product.sale_price !== null && product.sale_price < product.base_price;
  const savings =
    hasSale && product.sale_price !== null
      ? Math.round(((product.base_price - product.sale_price) / product.base_price) * 100)
      : 0;
  // What the same piece sells for elsewhere (0034). Informational only: no
  // strikethrough, because it was never our price. Owner, 2026-12-15.
  const marketPrice = selectedVariant?.market_price ?? null;
  const marketSaving = marketPrice !== null && marketPrice > price ? marketPrice - price : 0;

  const variantHasStock = (predicate: (v: ProductVariant) => boolean) =>
    variants.some((v) => predicate(v) && (v.stock_qty ?? 0) > 0);

  const lineFor = (variant: ProductVariant) => {
    return {
    variantId: variant.id,
    productId: product.id,
    productSlug: product.slug,
    name_ar: product.name_ar,
    name_en: product.name_en,
    image: product.images?.[0] ?? null,
    color_hex: variant.color_hex,
    color_ar: variant.color_ar,
    color_en: variant.color_en,
    size_inches: variant.size_inches,
    ...namedOptionLabels(variant),
    unitPrice: price,
    stock,
    };
  };

  const onBuyNow = () => {
    if (!selectedVariant || isOOS) return;
    if (startBuyNow(lineFor(selectedVariant))) router.push(`/${locale}/checkout?buy=now`);
  };

  const onAdd = () => {
    if (!selectedVariant || isOOS) return;
    addItem(lineFor(selectedVariant));
    openDrawer();
  };

  const sizeHint = optionHint(
    luggage,
    options.find((o) => o.key === selectedOption) ?? null,
    locale === "ar",
  );
  const sizeHintLine = sizeHint && (
    <p className="text-sm leading-relaxed text-[var(--color-text-secondary)]">{sizeHint}</p>
  );

  const productName = locale === "ar" ? product.name_ar : product.name_en;
  const colorLabel = (c: Color) => (locale === "ar" ? c.ar : c.en);

  const whatsappHref = (() => {
    const num = whatsappNumber.replace(/[^\d]/g, "");
    const msg =
      locale === "ar"
        ? `أهلاً ماركو، عايز أسأل عن ${productName} على M.M Bags.`
        : `Hi Marco, I'd like to ask about ${productName} on M.M Bags.`;
    return `https://wa.me/${num}?text=${encodeURIComponent(msg)}`;
  })();

  return (
    <div className="flex flex-col gap-5">
      {/* Price */}
      <div className="flex flex-wrap items-baseline gap-3">
        <span className="font-mono text-3xl font-semibold text-[var(--color-primary)]">
          {formatPriceEGP(price, locale)}
        </span>
        {hasSale && (
          <>
            <span className="font-mono text-base text-[var(--color-text-secondary)] line-through">
              {formatPriceEGP(product.base_price, locale)}
            </span>
            <span className="rounded-full bg-[var(--color-accent)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--color-primary)]">
              -{savings}%
            </span>
          </>
        )}
      </div>
      {marketPrice !== null && marketSaving > 0 && (
        <p className="-mt-3 text-sm text-[var(--color-text-secondary)]">
          {locale === "ar"
            ? `بيتباع في أماكن تانية بـ ${formatPriceEGP(marketPrice, locale)} · وفّر ${formatPriceEGP(marketSaving, locale)} معانا`
            : `Sold elsewhere for ${formatPriceEGP(marketPrice, locale)} · save ${formatPriceEGP(marketSaving, locale)} with us`}
        </p>
      )}

      {/* Only payment options checkout really offers (no instalments). */}
      <p className="rounded-lg bg-[var(--color-surface)] px-3 py-2 text-xs leading-relaxed text-[var(--color-text-secondary)]">
        {locale === "ar"
          ? `الدفع عند الاستلام أو InstaPay · بيوصل ${FAST_AREA_AR} في أقل من ${FAST_DELIVERY_HOURS} ساعة، وباقي المحافظات خلال 2–3 أيام`
          : `Cash on delivery or InstaPay · Under ${FAST_DELIVERY_HOURS} hours to ${FAST_AREA_EN}, 2–3 days to the rest of Egypt`}
      </p>

      {/* Color picker */}
      {colors.length > 0 && (() => {
        // Show first 6 swatches + "+N more" link when the rail is
        // crowded; threshold of >6 means a row with exactly 6 colours
        // shows them all rather than 6 + "+0". Replaces the
        // horizontal-scroll pattern from the previous compact canary
        // — progressive disclosure beats a hidden scroll affordance
        // on touch.
        const COLORS_INITIAL = 6;
        const COLORS_DISCLOSURE_THRESHOLD = 6;
        const showColorDisclosure =
          compact &&
          colors.length > COLORS_DISCLOSURE_THRESHOLD &&
          !colorsExpanded;
        const visibleColors = showColorDisclosure
          ? colors.slice(0, COLORS_INITIAL)
          : colors;
        const hiddenColorCount = colors.length - COLORS_INITIAL;
        return (
        <div className="flex flex-col gap-2">
          <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
            {locale === "ar" ? "اللون" : "Color"}
            {selectedColor && (
              <span className="ml-2 normal-case text-[var(--color-text)]">
                · {colorLabel(colors.find((c) => c.hex === selectedColor)!)}
              </span>
            )}
          </p>
          <div
            className={cn(
              "flex flex-wrap items-center gap-2",
              compact && "py-1",
            )}
          >
            {visibleColors.map((c) => {
              // Struck through only when nothing in this colour is left: a
              // colour sold out in the chosen set may still have another one.
              const stockedForColor = variantHasStock((v) => v.color_hex === c.hex);
              const isActive = c.hex === selectedColor;
              return (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    setSelectedColor(c.hex);
                    // Keep the chosen size if this color has it in stock;
                    // otherwise move to one it does have and say so, so the
                    // selection never resolves to a null variant (H1) or
                    // reads as sold out while another size is available.
                    const next = resolveOptionForColor(variants, c.hex, selectedOption);
                    setSelectedOption(next);
                    setSwitchNote((prev) =>
                      // Tapping the active swatch again keeps its note.
                      c.hex === selectedColor && next === selectedOption
                        ? prev
                        : optionSwitchNote(variants, c.hex, selectedOption, next, locale === "ar"),
                    );
                    // Mobile tap: phones don't fire pointer-leave/blur
                    // reliably after a tap, so we keep the previewed image
                    // pinned to the just-selected color until the next
                    // tap on another swatch. Selecting the color is the
                    // intent, so this matches expectations.
                    onColorHover?.(c.hex);
                  }}
                  onMouseEnter={() => onColorHover?.(c.hex)}
                  onMouseLeave={() => onColorHover?.(null)}
                  onFocus={() => onColorHover?.(c.hex)}
                  onBlur={() => onColorHover?.(null)}
                  aria-label={colorLabel(c)}
                  aria-pressed={isActive ? "true" : "false"}
                  className={cn(
                    "relative h-11 w-11 rounded-full ring-offset-2 ring-offset-[var(--color-bg)] transition",
                    isActive
                      ? "ring-2 ring-[var(--color-primary)]"
                      : "ring-1 ring-[var(--color-border)] hover:ring-[var(--color-accent)]",
                    !stockedForColor && "opacity-40",
                  )}
                  style={{ background: c.hex }}
                >
                  {!stockedForColor && (
                    <span className="absolute inset-0 m-auto block h-px w-8 rotate-45 bg-white/70" />
                  )}
                </button>
              );
            })}
            {showColorDisclosure && (
              <button
                type="button"
                onClick={() => setColorsExpanded(true)}
                className="inline-flex h-11 items-center rounded-full border border-[var(--color-border)] px-3 text-xs font-semibold text-[var(--color-accent-dark)] transition hover:border-[var(--color-accent)] hover:bg-[var(--color-accent)]/10"
              >
                {locale === "ar"
                  ? `+${hiddenColorCount} لون آخر`
                  : `+${hiddenColorCount} more`}
              </button>
            )}
          </div>
        </div>
        );
      })()}

      {/* Size / set picker */}
      {options.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {hasInches && hasNamed
                ? locale === "ar" ? "المقاس أو الطقم" : "Size or set"
                : hasInches
                  ? locale === "ar" ? "المقاس" : "Size"
                  : locale === "ar" ? "الاختيار" : "Option"}
            </p>
            {hasInches && (
              <SizeGuideModal locale={locale}>
                <button
                  type="button"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] underline-offset-4 hover:underline"
                >
                  <Ruler className="h-3.5 w-3.5" />
                  {locale === "ar" ? "دليل المقاسات" : "Size guide"}
                </button>
              </SizeGuideModal>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {options.map((o) => {
              // Whether this option exists at all for the selected colour.
              // A struck-through-but-existing option (out of stock) stays
              // selectable so the shopper can reach Notify-me; one that
              // doesn't exist for the colour is disabled so a click can't
              // resolve to a null variant (the H1 dead-end via this axis).
              const existsForColor = variants.some(
                (v) =>
                  optionKey(v) === o.key &&
                  (selectedColor ? v.color_hex === selectedColor : true),
              );
              const stockedForOption = variantHasStock(
                (v) =>
                  optionKey(v) === o.key &&
                  (selectedColor ? v.color_hex === selectedColor : true),
              );
              const isActive = o.key === selectedOption;
              return (
                <button
                  key={o.key}
                  type="button"
                  onClick={() => {
                    setSelectedOption(o.key);
                    setSwitchNote(null);
                  }}
                  disabled={!existsForColor}
                  aria-pressed={isActive ? "true" : "false"}
                  className={cn(
                    "inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border px-4 py-2 text-sm transition",
                    o.inches !== null && "font-mono",
                    isActive
                      ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                      : "border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-accent)]",
                    !stockedForOption && "line-through opacity-40",
                    !existsForColor && "cursor-not-allowed",
                  )}
                >
                  {locale === "ar" ? o.ar : o.en}
                </button>
              );
            })}
          </div>
          {sizeHintLine}
        </div>
      )}
      {/* Sets with nothing to pick still say which sizes are inside. */}
      {options.length === 0 && sizeHintLine}

      {/* Stock status */}
      <div aria-live="polite" className="min-h-5">
        {switchNote && (
          <p className="mb-2 rounded-lg bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-text)]">
            {switchNote}
          </p>
        )}
        {isOOS ? (
          <p className="text-sm font-medium text-[var(--color-error)]">
            {locale === "ar" ? "غير متوفر حالياً" : "Out of stock"}
          </p>
        ) : isLow ? (
          <p className="text-sm font-medium text-[var(--color-warning)]">
            {locale === "ar" ? `باقي ${stock} قطع فقط!` : `Only ${stock} left!`}
          </p>
        ) : (
          <p className="text-sm text-[var(--color-success)]">
            {locale === "ar" ? "متوفر" : "In stock"}
          </p>
        )}
      </div>

      {/* CTA */}
      {isOOS ? (
        selectedVariant && (
          <BackInStockForm
            key={selectedVariant.id}
            productId={product.id}
            variantId={selectedVariant.id}
            locale={locale}
          />
        )
      ) : (
        // Order now (straight to checkout with this product only) leads;
        // Add to cart sits beside it for shoppers building a basket.
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onBuyNow}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-3.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
          >
            <Zap className="h-4 w-4" />
            {locale === "ar" ? "اطلب دلوقتي" : "Order now"}
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--color-primary)] px-4 py-3.5 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/5"
          >
            <ShoppingBag className="h-4 w-4" />
            {locale === "ar" ? "أضف للكارت" : "Add to cart"}
          </button>
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <WishlistButton
          locale={locale}
          variant="button"
          product={{
            productId: product.id,
            productSlug: product.slug,
            name_ar: product.name_ar,
            name_en: product.name_en,
            image: product.images?.[0] ?? null,
          }}
        />
        <WhatsAppLink
          href={whatsappHref}
          placement="product"
          productId={product.id}
          className="flex items-center justify-center gap-2 rounded-full border border-[var(--color-border)] px-6 py-3 text-sm font-medium text-[var(--color-text)] transition hover:border-[var(--color-accent)]"
        >
          <MessageCircle className="h-4 w-4" />
          {locale === "ar" ? "اسأل عن المنتج" : "Ask about this product"}
        </WhatsAppLink>
      </div>

      {/* Trust badges */}
      <ul className="grid grid-cols-2 gap-3 border-t border-[var(--color-border)] pt-5 text-xs text-[var(--color-text-secondary)] md:grid-cols-4">
        {(locale === "ar"
          ? ["شحن لكل مصر", "إرجاع خلال 14 يوم", "ضمان سنة", "الدفع عند الاستلام"]
          : ["Ships across Egypt", "14-day returns", "1-year warranty", "Cash on delivery"]
        ).map((label) => (
          <li
            key={label}
            className="flex min-w-0 items-center gap-2 rounded-md bg-[var(--color-surface)] px-3 py-2"
          >
            <Check className="h-3.5 w-3.5 shrink-0 text-[var(--color-success)]" />
            <span className="min-w-0 leading-tight">{label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
