"use client";

import Link from "next/link";
import { useId } from "react";
import { RefreshCcw, ShieldCheck, ShoppingBag, Wallet } from "lucide-react";
import type { Locale } from "@/lib/i18n-config";
import { formatPriceEGP } from "@/lib/utils";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import {
  useCartHasSoldOut,
  useCartIsOpen,
  useCartItems,
  useCartItemCount,
  useCartTotal,
  useCartStore,
  useSyncCartStock,
} from "@/store/cart";
import { CartItem } from "./CartItem";

import { FREE_SHIPPING_THRESHOLD } from "@/lib/checkout/schema";

export function CartDrawer({ locale }: { locale: Locale }) {
  const isOpen = useCartIsOpen();
  const setOpen = useCartStore((s) => s.setOpen);
  const items = useCartItems();
  const itemCount = useCartItemCount();
  const subtotal = useCartTotal();
  const hasSoldOut = useCartHasSoldOut();
  const blockedReasonId = useId();

  // The drawer stays mounted app-wide, so refresh stock when it OPENS
  // (persisted lines can be days stale), not on every page load.
  useSyncCartStock(isOpen && items.length > 0);

  // In RTL the cart icon sits on the LEFT of the navbar, so the drawer
  // slides in from the left. LTR is mirrored.
  const side = locale === "ar" ? "left" : "right";

  return (
    <Sheet open={isOpen} onOpenChange={setOpen}>
      <SheetContent
        side={side}
        closeAriaLabel={locale === "ar" ? "إغلاق" : "Close"}
      >
        <header className="border-b border-[var(--color-border)] px-5 py-4">
          <SheetTitle className="font-display text-xl text-[var(--color-primary)]">
            {locale === "ar" ? "السلة" : "Cart"}
            {itemCount > 0 && (
              <span className="ms-2 font-mono text-sm font-normal text-[var(--color-text-secondary)]">
                · {itemCount}
              </span>
            )}
          </SheetTitle>
          <SheetDescription className="sr-only">
            {locale === "ar"
              ? "المنتجات اللي اخترتها"
              : "Items you've added to your cart"}
          </SheetDescription>
        </header>

        {items.length === 0 ? (
          <EmptyCart locale={locale} />
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-5">
              {items.map((item) => (
                <CartItem key={item.variantId} item={item} locale={locale} />
              ))}
            </ul>

            <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-5 py-4">
              <FreeShippingBar
                subtotal={subtotal}
                threshold={FREE_SHIPPING_THRESHOLD}
                locale={locale}
              />


              <dl className="mb-4 space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-[var(--color-text-secondary)]">
                    {locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}
                  </dt>
                  <dd className="font-mono font-semibold text-[var(--color-text)]">
                    {formatPriceEGP(subtotal, locale)}
                  </dd>
                </div>
                <p className="text-[11px] text-[var(--color-text-secondary)]">
                  {locale === "ar"
                    ? "سعر الشحن بنتفق عليه معاك لما نكلمك نأكد الطلب، ومفيش رسوم تحصيل."
                    : "We agree the shipping price with you when we call to confirm. No collection fee."}
                </p>
              </dl>

              {/* A sold-out line would only fail at the server, so block
                  checkout here with the reason instead of linking on. */}
              {hasSoldOut ? (
                <>
                  <p
                    id={blockedReasonId}
                    className="mb-2 text-center text-xs font-medium text-[var(--color-error)]"
                  >
                    {locale === "ar"
                      ? "شيل المنتجات اللي خلصت عشان تكمل"
                      : "Remove sold-out items to continue"}
                  </p>
                  <button
                    type="button"
                    disabled
                    aria-describedby={blockedReasonId}
                    className="flex h-11 w-full cursor-not-allowed items-center justify-center rounded-full bg-[var(--color-primary)] px-6 text-sm font-semibold text-white opacity-40"
                  >
                    {locale === "ar" ? "إكمال الشراء" : "Checkout"}
                  </button>
                </>
              ) : (
                <Link
                  href={`/${locale}/checkout`}
                  onClick={() => setOpen(false)}
                  className="flex w-full items-center justify-center rounded-full bg-[var(--color-primary)] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
                >
                  {locale === "ar" ? "إكمال الشراء" : "Checkout"}
                </Link>
              )}

              {/* Trust micro-line under the checkout CTA — same three
                  objections the Hero pill-set answers ("safe to pay?",
                  "can I return?", "COD?"), but placed at the moment
                  the customer is about to click the money button.
                  Icons on the accent color to match the Hero trust
                  row's visual vocabulary. */}
              <ul className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[10px] text-[var(--color-text-secondary)]">
                <li className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3 w-3 text-[var(--color-accent-dark)]" aria-hidden />
                  {locale === "ar" ? "دفع آمن" : "Secure checkout"}
                </li>
                <li aria-hidden className="text-[var(--color-text-secondary)]/50">·</li>
                <li className="inline-flex items-center gap-1">
                  <RefreshCcw className="h-3 w-3 text-[var(--color-accent-dark)]" aria-hidden />
                  {locale === "ar" ? "إرجاع 14 يوم" : "14-day returns"}
                </li>
                <li aria-hidden className="text-[var(--color-text-secondary)]/50">·</li>
                <li className="inline-flex items-center gap-1">
                  <Wallet className="h-3 w-3 text-[var(--color-accent-dark)]" aria-hidden />
                  {locale === "ar" ? "الدفع عند الاستلام" : "Cash on delivery"}
                </li>
              </ul>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="mt-2 w-full rounded-full px-6 py-2 text-xs text-[var(--color-text-secondary)] transition hover:text-[var(--color-text)]"
              >
                {locale === "ar" ? "مواصلة التسوق" : "Continue shopping"}
              </button>
            </footer>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function FreeShippingBar({
  subtotal,
  threshold,
  locale,
}: {
  subtotal: number;
  threshold: number;
  locale: Locale;
}) {
  const reached = subtotal >= threshold;
  const pct = Math.min(100, (subtotal / threshold) * 100);
  const remaining = Math.max(0, threshold - subtotal);

  return (
    <div className="mb-4 flex flex-col gap-2 rounded-lg bg-[var(--color-bg)] px-3 py-2.5">
      <p className="text-xs font-medium text-[var(--color-text)]">
        {reached
          ? locale === "ar"
            ? "🎉 وصلت للشحن المجاني!"
            : "🎉 You qualified for free shipping!"
          : locale === "ar"
            ? `ضيف ${formatPriceEGP(remaining, locale)} كمان عشان الشحن يبقى مجاناً 🚚`
            : `Add ${formatPriceEGP(remaining, locale)} more for free shipping 🚚`}
      </p>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--color-surface-2)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={threshold}
        aria-valuenow={Math.min(subtotal, threshold)}
      >
        <div
          className="h-full rounded-full bg-[var(--color-accent)] transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

function EmptyCart({ locale }: { locale: Locale }) {
  const setOpen = useCartStore((s) => s.setOpen);
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
        <ShoppingBag className="h-7 w-7" />
      </div>
      <p className="font-display text-xl text-[var(--color-text)]">
        {locale === "ar" ? "سلتك فاضية — ابدأ التسوق" : "Your cart is empty"}
      </p>
      <p className="text-sm text-[var(--color-text-secondary)]">
        {locale === "ar"
          ? "اختار من تشكيلاتنا وابدأ شنط سفرك."
          : "Pick something from our collections and start your trip."}
      </p>
      <Link
        href={`/${locale}/catalog`}
        onClick={() => setOpen(false)}
        className="mt-2 rounded-full bg-[var(--color-primary)] px-6 py-2.5 text-sm font-medium text-white transition hover:bg-[var(--color-primary-light)]"
      >
        {locale === "ar" ? "تصفّح المنتجات" : "Browse products"}
      </Link>
    </div>
  );
}
