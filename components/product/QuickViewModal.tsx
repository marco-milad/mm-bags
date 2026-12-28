"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ShoppingBag, Zap } from "lucide-react";
import { useMemo, useState } from "react";
import { useBuyNowStore } from "@/store/buy-now";
import type { Locale } from "@/lib/i18n-config";
import {
  colorImageIndex,
  variantImage,
  type CatalogCardProduct,
  type CatalogCardVariant,
} from "@/lib/catalog-shared";
import { cn, formatPriceEGP } from "@/lib/utils";
import { pickLocalized } from "@/lib/i18n/pick";
import { useCartStore } from "@/store/cart";
import {
  optionKey,
  namedOptionLabels,
  optionSwitchNote,
  resolveOptionForColor,
  variantOptions,
} from "@/lib/product/variant-selection";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { ProductSpecsChips } from "@/components/product/ProductSpecs";
import { ViewItemTracker } from "@/components/analytics/ViewItemTracker";

type Color = { hex: string; ar: string; en: string };

/** The variant shape this modal needs — the catalog card subset. A full
    ProductVariant satisfies it structurally. */
type ProductVariant = CatalogCardVariant;

/** First in-stock variant, falling back to the first variant overall. */
function pickInitialVariant(variants: ProductVariant[]): ProductVariant | null {
  if (variants.length === 0) return null;
  return variants.find((v) => (v.stock_qty ?? 0) > 0) ?? variants[0];
}

/** Variant price honors a per-variant override, then sale, then base. */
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

/**
 * Quick View modal body. Mounted by `QuickViewTrigger` after a dynamic
 * import — the catalog page never pays the cost of this code until a
 * customer actually clicks Quick View on a card.
 *
 * Mirrors the PDP's ProductActions selection logic (color, size, stock,
 * add-to-cart) so the two stay behaviorally consistent, but trimmed to
 * what fits in a modal — no installment line, no trust badges, no
 * WhatsApp CTA (the floating FAB already covers that contact path).
 */
export function QuickViewModal({
  product,
  locale,
  open,
  onOpenChange,
}: {
  product: CatalogCardProduct;
  locale: Locale;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isRTL = locale === "ar";
  const variants = product.product_variants;
  const initial = pickInitialVariant(variants);

  const [selectedColor, setSelectedColor] = useState<string | null>(
    initial?.color_hex ?? null,
  );
  // Size in inches OR a named option (set / large / small) — see optionKey.
  const [selectedOption, setSelectedOption] = useState<string | null>(
    initial ? optionKey(initial) : null,
  );
  // Set when picking a colour moved the shopper off a sold-out option.
  const [switchNote, setSwitchNote] = useState<string | null>(null);
  // Open on the photo of the colour that starts selected (colour n ↔ photo n).
  const [activeImageIdx, setActiveImageIdx] = useState(() =>
    Math.max(0, colorImageIndex(variants, product.images?.length ?? 0, initial?.color_hex)),
  );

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
  const price = variantPrice(
    selectedVariant,
    product.base_price,
    product.sale_price,
  );
  const hasSale =
    product.sale_price !== null && product.sale_price < product.base_price;
  const savings =
    hasSale && product.sale_price !== null
      ? Math.round(
          ((product.base_price - product.sale_price) / product.base_price) *
            100,
        )
      : 0;

  const variantHasStock = (predicate: (v: ProductVariant) => boolean) =>
    variants.some((v) => predicate(v) && (v.stock_qty ?? 0) > 0);

  const lineFor = (variant: ProductVariant) => {
    return {
      variantId: variant.id,
      productId: product.id,
      productSlug: product.slug,
      name_ar: product.name_ar,
      name_en: product.name_en,
      image: variantImage(product.images, variants, variant),
      color_hex: variant.color_hex,
      color_ar: variant.color_ar,
      color_en: variant.color_en,
      size_inches: variant.size_inches,
      ...namedOptionLabels(variant),
      unitPrice: price,
      stock,
    };
  };

  const onAdd = () => {
    if (!selectedVariant || isOOS) return;
    addItem(lineFor(selectedVariant));
    openDrawer();
    onOpenChange(false);
  };

  // Order now: checkout for this product only; the cart is left alone.
  const onBuyNow = () => {
    if (!selectedVariant || isOOS) return;
    if (!startBuyNow(lineFor(selectedVariant))) return;
    onOpenChange(false);
    router.push(`/${locale}/checkout?buy=now`);
  };

  const images = product.images ?? [];
  const mainImage = images[activeImageIdx] ?? images[0] ?? null;
  const Forward = isRTL ? ArrowLeft : ArrowRight;
  const colorLabel = (c: Color) => (isRTL ? c.ar : c.en);
  const selectedColorObj = colors.find((c) => c.hex === selectedColor);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Same event as the product page, different surface. active={open}
          starts the dwell timer when the modal opens, not when it mounts. */}
      <ViewItemTracker
        productId={product.id}
        name={product.name_en || product.name_ar}
        price={product.sale_price ?? product.base_price}
        active={open}
      />
      {/* Phones get a bottom sheet (thumb reach, more height); md+ keeps
          the centred dialog. */}
      <DialogContent
        className="max-w-3xl md:w-[90vw] md:max-w-4xl max-md:bottom-0 max-md:left-0 max-md:top-auto max-md:max-h-[92dvh] max-md:w-full max-md:max-w-none max-md:translate-x-0 max-md:translate-y-0 max-md:rounded-b-none"
        closeAriaLabel={isRTL ? "إغلاق" : "Close"}
      >
        {/* Accessible labels — visually hidden, announced to screen readers. */}
        <DialogTitle className="sr-only">
          {isRTL ? product.name_ar : product.name_en}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {isRTL ? "عرض سريع للمنتج" : "Quick view for the product"}
        </DialogDescription>

        <div className="grid max-h-[92dvh] grid-cols-1 overflow-y-auto md:max-h-none md:grid-cols-[1.05fr_1fr] md:overflow-hidden">
          {/* ── Gallery ─────────────────────────────────────────────── */}
          <div className="flex flex-col gap-3 bg-[var(--color-surface)] p-3 md:max-h-[88vh] md:overflow-hidden md:p-4">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-lg bg-[var(--color-surface-2)] md:aspect-square">
              {mainImage ? (
                <Image
                  src={mainImage}
                  alt={isRTL ? product.name_ar : product.name_en}
                  fill
                  sizes="(min-width: 768px) 420px, 92vw"
                  className="object-cover"
                  priority={false}
                />
              ) : (
                <div className="grid h-full place-items-center text-xs text-[var(--color-text-secondary)]">
                  {isRTL ? "بدون صورة" : "No image"}
                </div>
              )}
              {hasSale && !isOOS && (
                <span className="absolute top-3 z-10 rounded-full bg-[var(--color-accent)] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--color-primary)] ltr:left-3 rtl:right-3">
                  -{savings}%
                </span>
              )}
            </div>

            {/* Thumbnails — horizontal scroll. Hidden when there's only one
                image so we don't show a useless single-thumb row. */}
            {images.length > 1 && (
              <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {images.map((src, idx) => {
                  const isActive = idx === activeImageIdx;
                  return (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      aria-label={
                        isRTL ? `صورة ${idx + 1}` : `Image ${idx + 1}`
                      }
                      aria-pressed={isActive}
                      className={cn(
                        "relative h-16 w-16 shrink-0 overflow-hidden rounded-md transition",
                        isActive
                          ? "ring-2 ring-[var(--color-primary)] ring-offset-2 ring-offset-[var(--color-surface)]"
                          : "opacity-70 ring-1 ring-[var(--color-border)] hover:opacity-100",
                      )}
                    >
                      <Image
                        src={src}
                        alt=""
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ── Details ─────────────────────────────────────────────── */}
          <div className="flex flex-col gap-4 p-4 md:max-h-[88vh] md:overflow-y-auto md:p-6">
            {/* Both languages always visible — the user spec calls this
                out explicitly, and the secondary language helps customers
                searching the bilingual catalog confirm they're looking at
                the right product. */}
            <div>
              <h2 className="font-serif text-xl text-[var(--color-text)] md:text-2xl">
                {isRTL ? product.name_ar : product.name_en}
              </h2>
              <p
                dir={isRTL ? "ltr" : "rtl"}
                className="mt-1 text-sm text-[var(--color-text-secondary)]"
              >
                {isRTL ? product.name_en : product.name_ar}
              </p>
            </div>

            {/* Price */}
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold text-[var(--color-primary)]">
                {formatPriceEGP(price, locale)}
              </span>
              {hasSale && (
                <span className="font-mono text-sm text-[var(--color-text-secondary)] line-through">
                  {formatPriceEGP(product.base_price, locale)}
                </span>
              )}
            </div>

            {/* Color picker */}
            {colors.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {isRTL ? "اللون" : "Color"}
                  {selectedColorObj && (
                    <span className="ml-2 normal-case text-[var(--color-text)]">
                      · {colorLabel(selectedColorObj)}
                    </span>
                  )}
                </p>
                <div className="flex flex-wrap gap-2">
                  {colors.map((c) => {
                    const stockedForColor = variantHasStock((v) => v.color_hex === c.hex);
                    const isActive = c.hex === selectedColor;
                    return (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => {
                          setSelectedColor(c.hex);
                          // Same rule as the PDP: never land on a missing
                          // or sold-out colour×option pair while the colour
                          // has another in stock, and say when we switched.
                          const next = resolveOptionForColor(variants, c.hex, selectedOption);
                          setSelectedOption(next);
                          setSwitchNote((prev) =>
                            c.hex === selectedColor && next === selectedOption
                              ? prev
                              : optionSwitchNote(variants, c.hex, selectedOption, next, isRTL),
                          );
                          // Show this colour's photo (colour n ↔ photo n), as the PDP does.
                          const photo = colorImageIndex(variants, product.images?.length ?? 0, c.hex);
                          if (photo >= 0) setActiveImageIdx(photo);
                        }}
                        aria-label={colorLabel(c)}
                        aria-pressed={isActive ? "true" : "false"}
                        className={cn(
                          "relative h-9 w-9 rounded-full ring-offset-2 ring-offset-[var(--color-bg)] transition",
                          isActive
                            ? "ring-2 ring-[var(--color-primary)]"
                            : "ring-1 ring-[var(--color-border)] hover:ring-[var(--color-accent)]",
                          !stockedForColor && "opacity-40",
                        )}
                        style={{ background: c.hex }}
                      >
                        {!stockedForColor && (
                          <span className="absolute inset-0 m-auto block h-px w-6 rotate-45 bg-white/70" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size / set picker */}
            {options.length > 0 && (
              <div className="flex flex-col gap-2">
                <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {hasInches && hasNamed
                    ? isRTL ? "المقاس أو الطقم" : "Size or set"
                    : hasInches
                      ? isRTL ? "المقاس" : "Size"
                      : isRTL ? "الاختيار" : "Option"}
                </p>
                <div className="flex flex-wrap gap-2">
                  {options.map((o) => {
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
                          "rounded-lg border px-3.5 py-1.5 text-sm transition",
                          o.inches !== null && "font-mono",
                          isActive
                            ? "border-[var(--color-primary)] bg-[var(--color-primary)] text-white"
                            : "border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-accent)]",
                          !stockedForOption && "line-through opacity-40",
                          !existsForColor && "cursor-not-allowed",
                        )}
                      >
                        {isRTL ? o.ar : o.en}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Stock status */}
            <div aria-live="polite" className="min-h-5">
              {switchNote && (
                <p className="mb-2 rounded-lg bg-[var(--color-accent)]/10 px-3 py-2 text-sm text-[var(--color-text)]">
                  {switchNote}
                </p>
              )}
              {isOOS ? (
                <p className="text-sm font-medium text-[var(--color-error)]">
                  {isRTL ? "غير متوفر حالياً" : "Out of stock"}
                </p>
              ) : isLow ? (
                <p className="text-sm font-medium text-[var(--color-warning)]">
                  {isRTL ? `باقي ${stock} قطع فقط!` : `Only ${stock} left!`}
                </p>
              ) : (
                <p className="text-sm text-[var(--color-success)]">
                  {isRTL ? "متوفر" : "In stock"}
                </p>
              )}
            </div>

            {/* Specs chips */}
            <ProductSpecsChips product={product} locale={locale} max={6} />

            {/* CTAs — pushed to the bottom on tall variants via mt-auto.
                When stock is gone we hide the disabled cart button and
                show only the link to the PDP (where the back-in-stock
                form lives — keeping it here would duplicate that form
                across two places). On phones the bar sticks to the bottom
                of the sheet so "Add to cart" is always in reach. */}
            <div className="sticky bottom-0 -mx-4 mt-auto flex flex-col gap-2 border-t border-[var(--color-border)] bg-[var(--color-bg)] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 md:static md:mx-0 md:border-0 md:px-0 md:pb-0 md:pt-2">
              {!isOOS && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onBuyNow}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
                  >
                    <Zap className="h-4 w-4" />
                    {isRTL ? "اطلب دلوقتي" : "Order now"}
                  </button>
                  <button
                    type="button"
                    onClick={onAdd}
                    className="flex min-h-12 items-center justify-center gap-2 rounded-full border border-[var(--color-primary)] px-4 py-3 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/5"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    {isRTL ? "أضف للكارت" : "Add to cart"}
                  </button>
                </div>
              )}
              <Link
                href={`/${locale}/products/${product.slug}`}
                onClick={() => onOpenChange(false)}
                className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[var(--color-border)] px-6 py-3 text-sm font-medium text-[var(--color-text)] transition hover:border-[var(--color-accent)]"
              >
                {isRTL ? "عرض المنتج كاملاً" : "View full product"}
                <Forward className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
