"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { mkBeginCheckout } from "@/lib/analytics/marketing";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Loader2, ShoppingBag } from "lucide-react";
import type { Locale } from "@/lib/i18n-config";
import { checkoutSchema, type CheckoutValues, calcTotals } from "@/lib/checkout/schema";
import { checkoutErrorMessage } from "@/lib/checkout/error-messages";
import { placeOrder } from "@/lib/checkout/actions";
import {
  refreshCartStock,
  useCartHasSoldOut,
  useCartHydrated,
  useCartItems,
  useCartStore,
  useSyncCartStock,
} from "@/store/cart";
import {
  refreshBuyNowStock,
  useBuyNowHasSoldOut,
  useBuyNowHydrated,
  useBuyNowItem,
  useBuyNowStore,
} from "@/store/buy-now";
import { cn, formatPriceEGP } from "@/lib/utils";
import { StepIndicator, type CheckoutStep } from "./StepIndicator";
import { CheckoutSkeleton } from "@/components/cart/CartSkeleton";
import { ShippingForm } from "./ShippingForm";
import { PaymentSelector } from "./PaymentSelector";
import { OrderReview } from "./OrderReview";
import { TurnstileWidget, useTurnstile } from "@/components/security/Turnstile";
import { CouponField, type AppliedCoupon } from "./CouponField";
import { rememberRequest } from "@/components/coupons/useRequestedCoupon";
import { myFirstOrderCode } from "@/lib/coupons/actions";
import type { ShippingZone } from "@/lib/shipping/shared";

const SHIPPING_FIELDS = [
  "name",
  "phone",
  "email",
  "governorate",
  "shippingZoneId",
  "city",
  "street",
  "building",
  "notes",
] as const;

export function CheckoutFlow({
  locale,
  instapayEnabled,
  zones,
  buyNow = false,
}: {
  locale: Locale;
  instapayEnabled: boolean;
  /** Active shipping areas with their courier price (server-read). */
  zones: ShippingZone[];
  /** /checkout?buy=now — order only the "Order now" product, not the cart. */
  buyNow?: boolean;
}) {
  const router = useRouter();
  const cartHydrated = useCartHydrated();
  const cartItems = useCartItems();
  const clearCart = useCartStore((s) => s.clearCart);
  const repriceCartItems = useCartStore((s) => s.repriceItems);
  const cartHasSoldOut = useCartHasSoldOut();
  const buyNowHydrated = useBuyNowHydrated();
  const buyNowItem = useBuyNowItem();
  const buyNowHasSoldOut = useBuyNowHasSoldOut();
  const clearBuyNow = useBuyNowStore((s) => s.clear);
  const repriceBuyNow = useBuyNowStore((s) => s.reprice);

  const hydrated = cartHydrated && buyNowHydrated;
  // A ?buy=now link opened in another tab has no buy-now line (it lives in
  // this tab's sessionStorage): fall back to the cart.
  const single = buyNow && buyNowItem !== null;
  const items = single ? [buyNowItem] : cartItems;
  // UX guard only — placeOrder re-validates stock server-side. Refresh stock
  // on arrival so a line that sold out since it was added is flagged in
  // Review and blocks "Place order" instead of failing at the server.
  const hasSoldOut = single ? buyNowHasSoldOut : cartHasSoldOut;
  const blockedReasonId = useId();
  useSyncCartStock(hydrated && !single && items.length > 0);
  // Google Analytics / Meta "checkout started" — once per visit to this page,
  // only once the stored lines are known, and only with consent (marketing.ts).
  const checkoutSent = useRef(false);
  useEffect(() => {
    const lines = single && buyNowItem ? [buyNowItem] : cartItems;
    if (!hydrated || checkoutSent.current || lines.length === 0) return;
    checkoutSent.current = true;
    mkBeginCheckout(
      lines.map((i) => ({ id: i.productId, name: i.name_en || i.name_ar, price: i.unitPrice, qty: i.qty })),
    );
  }, [hydrated, single, buyNowItem, cartItems]);
  useEffect(() => {
    if (hydrated && single) void refreshBuyNowStock();
  }, [hydrated, single]);

  const repriceItems = (updates: { variantId: string; unitPrice: number }[]) => {
    if (!single) return repriceCartItems(updates);
    const next = updates.find((u) => u.variantId === buyNowItem.variantId);
    if (next) repriceBuyNow(next.unitPrice);
  };
  const refreshStock = single ? refreshBuyNowStock : refreshCartStock;

  const [step, setStep] = useState<CheckoutStep>(1);
  const [serverError, setServerError] = useState<string | null>(null);
  const [appliedCoupon, setCoupon] = useState<AppliedCoupon | null>(null);
  const [isPending, startTransition] = useTransition();
  // Eager: the widget only mounts on the Review step, so the script loads there.
  const human = useTurnstile({ eager: true });

  const form = useForm<CheckoutValues>({
    resolver: zodResolver(checkoutSchema),
    mode: "onBlur",
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      governorate: undefined,
      shippingZoneId: "",
      city: "",
      street: "",
      building: "",
      notes: "",
      // Default to COD — the most common Egyptian-market choice, and
      // safe to pre-select because it has zero fraud surface. Card is
      // no longer a valid option (Paymob deferred); InstaPay is opt-
      // in via the radio so we don't force customers into the manual-
      // transfer flow.
      paymentMethod: "cod",
    },
  });

  // A code was checked for one number (first order only): going back and
  // typing another phone takes its discount out of the totals.
  const phone = form.watch("phone");
  const coupon = appliedCoupon && appliedCoupon.forPhone !== phone ? null : appliedCoupon;

  // Does this phone have an approved first-order code? Asked as soon as the
  // phone step is done, so the button is there when the Review step opens.
  const [ownCode, setOwnCode] = useState<{ phone: string; code: string | null } | null>(null);
  const phoneDone = step > 1;
  useEffect(() => {
    if (!phoneDone) return;
    let stale = false;
    myFirstOrderCode(phone).then(
      (code) => {
        if (!stale) setOwnCode({ phone, code });
      },
      () => {}, // No button then; the code can still be typed.
    );
    return () => {
      stale = true;
    };
  }, [phoneDone, phone]);

  const isRTL = locale === "ar";
  const Forward = isRTL ? ArrowLeft : ArrowRight;
  const Back = isRTL ? ArrowRight : ArrowLeft;

  const goNext = async () => {
    setServerError(null);
    if (step === 1) {
      const ok = await form.trigger([...SHIPPING_FIELDS]);
      if (!ok) return;
      setStep(2);
    } else if (step === 2) {
      const ok = await form.trigger(["paymentMethod"]);
      if (!ok) return;
      setStep(3);
    }
  };

  const goBack = () => {
    setServerError(null);
    if (step > 1) setStep((s) => (s - 1) as CheckoutStep);
  };

  const onSubmit = form.handleSubmit((values) => {
    // The submit button is disabled too; this also covers Enter-to-submit.
    if (hasSoldOut) return;
    setServerError(null);
    startTransition(async () => {
      // Waits (spinner showing) if Cloudflare hasn't answered yet.
      const turnstileToken = await human.getToken();
      if (human.blocked(turnstileToken)) {
        human.reset();
        setServerError(checkoutErrorMessage("HUMAN_CHECK_FAILED", locale));
        return;
      }
      const result = await placeOrder({
        checkout: values,
        items: items.map((i) => ({
          variantId: i.variantId,
          productId: i.productId,
          qty: i.qty,
          unitPrice: i.unitPrice,
          name_ar: i.name_ar,
          name_en: i.name_en,
          image: i.image,
          color_ar: i.color_ar,
          color_en: i.color_en,
          color_hex: i.color_hex,
          size_inches: i.size_inches,
        })),
        couponCode: coupon?.code,
        locale: locale === "en" ? "en" : "ar",
      }, turnstileToken);
      // The token was spent whatever the outcome; fetch a fresh one.
      human.reset();
      if (!result.ok) {
        // PRICE_CHANGED: the cart went stale between add-to-cart and checkout;
        // the server re-priced it and refused to charge the old total silently.
        // Apply the fresh prices and send the shopper back to Review to confirm
        // the new total. (Behavior unchanged — only the message is localized.)
        if (result.code === "PRICE_CHANGED" && result.reprice?.length) {
          repriceItems(
            result.reprice.map((r) => ({
              variantId: r.variantId,
              unitPrice: r.newUnitPrice,
            })),
          );
          setStep(3);
        }
        // INSUFFICIENT_STOCK: placeOrder doesn't return which line or how
        // many are left, so re-read stock for every line and let the store
        // clamp qty (sold-out lines stay, flagged in the cart, for the
        // shopper to remove). Then back to Review with the corrected cart.
        if (result.code === "INSUFFICIENT_STOCK") {
          await refreshStock();
          setStep(3);
        }
        // COUPON_INVALID: the code was used/expired since it was applied.
        // Drop it so the shopper sees the full total before confirming.
        if (result.code === "COUPON_INVALID") {
          setCoupon(null);
          setStep(3);
        }
        // SHIPPING_ZONE_INVALID: the area was switched off (or never matched
        // the governorate). Clear it and send the shopper back to pick again.
        if (result.code === "SHIPPING_ZONE_INVALID") {
          form.setValue("shippingZoneId", "");
          setStep(1);
        }
        // Localize every server error from its machine-readable H2 code; the
        // human-readable server `error` string is ignored here (fallback only).
        setServerError(checkoutErrorMessage(result.code, locale));
        return;
      }
      if (coupon?.firstOrder) rememberRequest(false);
      // Order now leaves the cart as it was; only its one line is done.
      if (single) clearBuyNow();
      else clearCart();
      router.push(`/${locale}/order-confirmation/${result.orderId}`);
    });
  });

  // min-h-[40vh] reserved 360px on a 900px desktop viewport while the real
  // form needs roughly three times that, so the footer sat above the fold and
  // then jumped. The skeleton mirrors the two-column checkout layout instead.
  if (!hydrated) {
    return <CheckoutSkeleton />;
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-16 text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
          <ShoppingBag className="h-7 w-7" />
        </div>
        <h2 className="font-display text-2xl">
          {locale === "ar" ? "سلتك فاضية" : "Your cart is empty"}
        </h2>
        <p className="text-sm text-[var(--color-text-secondary)]">
          {locale === "ar"
            ? "ضيف منتجات للسلة الأول وبعدين كمّل الشراء."
            : "Add some products to your cart before checking out."}
        </p>
        <Link
          href={`/${locale}/catalog`}
          className="mt-2 rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
        >
          {locale === "ar" ? "ابدأ التسوق" : "Browse products"}
        </Link>
      </div>
    );
  }

  const values = form.watch();
  const zone = zones.find((z) => z.id === values.shippingZoneId) ?? null;
  const totals = calcTotals(
    items,
    values.paymentMethod ?? "cod",
    coupon?.percentOff ?? 0,
    zone?.fee ?? null,
  );

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div>
        <StepIndicator current={step} locale={locale} />

        <div className="space-y-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 md:p-7">
          {step === 1 && (
            <>
              <header>
                <h2 className="font-display text-xl">
                  {locale === "ar" ? "بيانات الشحن" : "Shipping details"}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {locale === "ar"
                    ? "ادخل البيانات اللي هنوصلك عليها."
                    : "Tell us where to ship your order."}
                </p>
              </header>
              <ShippingForm
                form={form}
                locale={locale}
                zones={zones}
                freeShipping={totals.freeShipping}
              />
            </>
          )}

          {step === 2 && (
            <>
              <header>
                <h2 className="font-display text-xl">
                  {locale === "ar" ? "طريقة الدفع" : "Payment method"}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {locale === "ar"
                    ? "اختار اللي يناسبك."
                    : "Pick what works for you."}
                </p>
              </header>
              <PaymentSelector
                form={form}
                locale={locale}
                instapayEnabled={instapayEnabled}
                codFee={
                  calcTotals(items, "cod", coupon?.percentOff ?? 0, zone?.fee ?? null).codFee
                }
              />
            </>
          )}

          {step === 3 && (
            <>
              <header>
                <h2 className="font-display text-xl">
                  {locale === "ar" ? "راجع طلبك" : "Review your order"}
                </h2>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {locale === "ar"
                    ? "تأكد من كل البيانات قبل ما تكمل."
                    : "Confirm everything looks right before placing the order."}
                </p>
              </header>
              <OrderReview
                values={values}
                items={items}
                locale={locale}
                percentOff={coupon?.percentOff ?? 0}
                zone={zone}
              />
              <CouponField
                locale={locale}
                phone={values.phone}
                ownCode={ownCode?.phone === values.phone ? ownCode.code : null}
                applied={coupon}
                onChange={(c) => {
                  setCoupon(c);
                  setServerError(null);
                }}
                disabled={isPending}
              />
              <TurnstileWidget locale={locale} control={human} action="checkout" />
              {hasSoldOut && (
                // role="status": the stock refresh can flip this on after the
                // shopper reached Review, so it must be announced.
                <p
                  id={blockedReasonId}
                  role="status"
                  className="rounded-md border border-[var(--color-error)]/40 bg-[var(--color-error)]/10 px-3 py-2 text-sm text-[var(--color-error)]"
                >
                  {single
                    ? locale === "ar"
                      ? "المنتج ده خلص للأسف."
                      : "Sorry, this item just sold out."
                    : locale === "ar"
                      ? "شيل المنتجات اللي خلصت عشان تكمل"
                      : "Remove sold-out items to continue"}{" "}
                  <Link
                    href={single ? `/${locale}/products/${buyNowItem.productSlug}` : `/${locale}/cart`}
                    className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4"
                  >
                    {single
                      ? locale === "ar"
                        ? "ارجع للمنتج"
                        : "Back to the product"
                      : locale === "ar"
                        ? "افتح السلة"
                        : "Open cart"}
                  </Link>
                </p>
              )}
              {serverError && (
                <p
                  role="alert"
                  className="rounded-md border border-[var(--color-error)]/40 bg-[var(--color-error)]/10 px-3 py-2 text-sm text-[var(--color-error)]"
                >
                  {serverError}
                </p>
              )}
            </>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-[var(--color-border)] pt-5">
            <button
              type="button"
              onClick={goBack}
              disabled={step === 1 || isPending}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition",
                step === 1
                  ? "invisible"
                  : "border border-[var(--color-border)] text-[var(--color-text)] hover:border-[var(--color-border-dark)]",
              )}
            >
              <Back className="h-4 w-4" />
              {locale === "ar" ? "رجوع" : "Back"}
            </button>

            {step < 3 ? (
              <button
                type="button"
                onClick={goNext}
                className="inline-flex items-center gap-1.5 rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
              >
                {locale === "ar" ? "التالي" : "Next"}
                <Forward className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={isPending || hasSoldOut}
                aria-describedby={hasSoldOut ? blockedReasonId : undefined}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)] disabled:opacity-70",
                  hasSoldOut &&
                    "cursor-not-allowed hover:bg-[var(--color-primary)] disabled:opacity-40",
                )}
              >
                {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
                {locale === "ar" ? "إتمام الطلب" : "Place order"}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sticky summary (desktop) / inline (mobile) */}
      <aside className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            {locale === "ar" ? "ملخص الطلب" : "Order summary"}
          </h3>
          {single ? (
            // Order now: name the one product, and say the cart isn't part of it.
            <>
              <p className="text-sm font-medium text-[var(--color-text)]">
                {locale === "ar" ? buyNowItem.name_ar : buyNowItem.name_en}
              </p>
              {cartItems.length > 0 && (
                <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
                  {locale === "ar"
                    ? "المنتجات اللي في سلتك مش داخلة في الطلب ده، وهتفضل في السلة."
                    : "Items in your cart aren't part of this order — they stay in your cart."}
                </p>
              )}
            </>
          ) : (
            <p className="text-sm text-[var(--color-text-secondary)]">
              {locale === "ar"
                ? `${items.length} منتج · ${items.reduce((s, i) => s + i.qty, 0)} قطعة`
                : `${items.length} items · ${items.reduce((s, i) => s + i.qty, 0)} units`}
            </p>
          )}
          <dl className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-secondary)]">
                {locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}
              </dt>
              <dd className="font-mono text-[var(--color-text)]">
                {formatPriceEGP(totals.subtotal, locale)}
              </dd>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-[var(--color-success)]">
                <dt>{locale === "ar" ? "خصم الكود" : "Code discount"}</dt>
                <dd className="font-mono">− {formatPriceEGP(totals.discount, locale)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-[var(--color-text-secondary)]">
                {locale === "ar" ? "الشحن" : "Shipping"}
              </dt>
              <dd className="font-mono text-[var(--color-text)]">
                {totals.freeShipping
                  ? locale === "ar"
                    ? "مجاناً"
                    : "Free"
                  : totals.shippingPending
                    ? <span className="font-sans text-xs text-[var(--color-text-secondary)]">
                        {locale === "ar" ? "حسب منطقتك" : "Depends on your area"}
                      </span>
                    : formatPriceEGP(totals.shippingFee, locale)}
              </dd>
            </div>
            {totals.codFee > 0 && (
              <div className="flex justify-between">
                <dt className="text-[var(--color-text-secondary)]">
                  {locale === "ar" ? "رسوم التحصيل (شركة الشحن)" : "Courier collection fee"}
                </dt>
                <dd className="font-mono text-[var(--color-text)]">
                  {formatPriceEGP(totals.codFee, locale)}
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-base">
              <dt className="font-semibold text-[var(--color-text)]">
                {locale === "ar" ? "الإجمالي" : "Total"}
              </dt>
              <dd className="font-mono font-semibold text-[var(--color-primary)]">
                {formatPriceEGP(totals.total, locale)}
              </dd>
            </div>
          </dl>
        </div>
      </aside>
    </form>
  );
}
