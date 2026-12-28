import Link from "next/link";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { CheckCircle2, Clock, MessageCircle, Package, XCircle } from "lucide-react";
import { hasLocale } from "@/lib/i18n-config";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { shippingContactForViewer } from "@/lib/mask";
import {
  ORDER_OWNER_COOKIE,
  isOrderOwner,
  orderCookieSecret,
  parseOwnedOrders,
} from "@/lib/orders/ownership";
import { formatPriceEGP } from "@/lib/utils";
import { WhatsAppLink } from "@/components/analytics/WhatsAppLink";
import { InstapayInstructions } from "@/components/order/InstapayInstructions";
import { instapayExpirationBusinessHours } from "@/lib/orders/instapay-expiry";
import { logPurchase } from "@/lib/analytics/log-purchase";
import { SITE_URL } from "@/lib/seo/site";
import { SaveOrderNumber } from "@/components/order/SaveOrderNumber";
import { PurchaseTracker } from "@/components/analytics/PurchaseTracker";
import { getViewToken } from "@/lib/orders/order-view";
import { orderLinkPath } from "@/lib/orders/share";
import { orderShippingText, shippingFeeNote } from "@/lib/shipping/shared";
import {
  awaitingConfirmation,
  confirmDeadline,
  formatDeadline,
} from "@/lib/orders/confirm-window";

// InstaPay handle read from env so Marco can edit it without a code
// change. NO fallback: a fake placeholder handle would send customers'
// bank apps to a dead recipient. When unset, InstapayInstructions
// renders without the handle row and points the customer to WhatsApp
// for transfer details (checkout also hides the InstaPay option, so
// this only matters for orders placed before a misconfigured deploy).
const INSTAPAY_HANDLE =
  process.env.NEXT_PUBLIC_INSTAPAY_HANDLE?.trim() || null;

// App-generated share link (ipn.eg is InstaPay's verified Universal /
// App Link domain — a real anchor tap opens the app with the recipient
// prefilled). We only accept links on that domain: the trailing code is
// opaque and app-generated, so anything else in this var is a config
// mistake we refuse to ship to customers.
function instapayShareLink(): string | null {
  const raw = process.env.NEXT_PUBLIC_INSTAPAY_SHARE_LINK?.trim();
  if (!raw) return null;
  if (!/^https:\/\/ipn\.eg\//i.test(raw)) {
    console.warn(
      "[order-confirmation] NEXT_PUBLIC_INSTAPAY_SHARE_LINK is set but is not an https://ipn.eg/ link — ignoring it.",
    );
    return null;
  }
  return raw;
}

// The customer-facing InstaPay address (IPA), derived from the share
// link's own path — https://ipn.eg/S/{handle}/instapay/{code} → the
// recipient is {handle}@instapay. Deriving (instead of a second env
// var) means the manual fallback can never display a different
// account than the one the native handoff opens.
function instapayIpaFromShareLink(link: string | null): string | null {
  if (!link) return null;
  const m = /^https:\/\/ipn\.eg\/S\/([^/]+)\/instapay(\/|$)/i.exec(link);
  if (!m) return null;
  try {
    return `${decodeURIComponent(m[1])}@instapay`;
  } catch {
    return null;
  }
}

// QR of the share link, rendered server-side into a data URL so the
// client bundle never ships the qrcode library. Encodes EXACTLY the
// configured link — no amount, no order id, no invented parameters.
async function shareLinkQrDataUrl(link: string): Promise<string | null> {
  try {
    const QRCode = (await import("qrcode")).default;
    return await QRCode.toDataURL(link, { margin: 1, width: 220 });
  } catch (err) {
    console.warn(
      "[order-confirmation] QR generation failed:",
      err instanceof Error ? err.message : err,
    );
    return null;
  }
}

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Order confirmed",
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Same window as logPurchase: only the buyer, right after ordering, counts. */
const PURCHASE_FRESH_MS = 30 * 60 * 1000;
function isFreshOrder(createdAt: string): boolean {
  return Date.now() - new Date(createdAt).getTime() <= PURCHASE_FRESH_MS;
}

type ShippingAddressShape = {
  name?: string;
  phone?: string;
  governorate?: string;
  city?: string;
};

export default async function OrderConfirmationPage({
  params,
}: PageProps<"/[locale]/order-confirmation/[orderId]">) {
  const { locale, orderId } = await params;
  if (!hasLocale(locale)) notFound();
  if (!UUID_RE.test(orderId)) notFound();

  const admin = getSupabaseAdminClient();
  const { data: order } = await admin
    .from("orders")
    .select(
      "id, order_number, user_id, guest_email, status, payment_method, payment_status, subtotal, discount_amount, manual_discount, shipping_fee, cod_fee, total, shipping_address, created_at, order_items (qty, unit_price, snapshot_name, product_id)",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (!order) notFound();

  // Analytics: tie this order to the buyer's session (purchase event). Not
  // awaited and caught — analytics must never slow or fail this page.
  // logPurchase is idempotent by order id and only fires on a fresh order.
  if (order.status !== "cancelled") {
    void logPurchase({
      orderId: order.id,
      total: Number(order.total),
      createdAt: order.created_at,
      locale,
      path: `/${locale}/order-confirmation`,
    }).catch((e) => console.warn("[analytics] purchase log failed", e));
  }

  // L1: the URL alone is not proof of ownership (it can be shared,
  // screenshotted or sit in browser history). Full name, full phone and the
  // track-link prefill are shown only to the browser that placed the order
  // (signed cookie set by placeOrder) or the signed-in account holder.
  const viewerIsOwner = await resolveViewerIsOwner(order.id, order.user_id);
  // The private order link is the buyer's to keep — never shown to a
  // stranger who only has this page's URL.
  const viewToken = viewerIsOwner ? await getViewToken(order.id) : null;
  const confirmBy = awaitingConfirmation(order)
    ? formatDeadline(confirmDeadline(order.created_at), locale)
    : null;

  const address = (order.shipping_address as ShippingAddressShape) ?? {};
  const phoneDigits = viewerIsOwner
    ? (address.phone?.replace(/[^\d]/g, "") ?? "")
    : "";
  // Non-owners get no phone digits at all: the order number is on this page
  // and the last 4 digits are the /track verification code.
  const { name: shownName, phone: shownPhone } = shippingContactForViewer(
    address,
    viewerIsOwner,
  );
  const whatsappNumber = (
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "+201229749608"
  ).replace(/[^\d]/g, "");
  const whatsappHref = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
    locale === "ar"
      ? `أهلاً، عندي استفسار عن طلبي رقم ${order.order_number}.`
      : `Hi, I have a question about order ${order.order_number}.`,
  )}`;

  const isInstapay = order.payment_method === "instapay";
  // Any cancelled InstaPay order gets the "window closed" treatment —
  // whether the expiry sweep cancelled it (payment_status='failed') or
  // an admin cancelled it manually (payment_status may still be
  // 'pending'). Either way, showing transfer instructions on a
  // cancelled order would invite the customer to pay for nothing.
  const paymentExpired = isInstapay && order.status === "cancelled";
  const awaitingPayment =
    isInstapay && order.payment_status === "pending" && !paymentExpired;
  if (awaitingPayment && !INSTAPAY_HANDLE) {
    console.warn(
      `[order-confirmation/${order.order_number}] NEXT_PUBLIC_INSTAPAY_HANDLE is not configured — rendering InstaPay instructions without a transfer handle.`,
    );
  }

  const shareLink = awaitingPayment ? instapayShareLink() : null;
  const qrDataUrl = shareLink ? await shareLinkQrDataUrl(shareLink) : null;
  const instapayIpa = instapayIpaFromShareLink(shareLink);

  return (
    <section className="mx-auto max-w-2xl px-4 py-12 md:px-6 md:py-16">
      <div className="flex flex-col items-center gap-4 text-center">
        {/* Three states: a warm "confirmed" tick for COD / paid
            orders, an amber "waiting for your transfer" clock for
            InstaPay orders that still owe payment, and a muted "window
            expired" mark for InstaPay orders the expiry sweep
            cancelled. The heading copy adjusts to match — we don't
            want to say "confirmed ✅" to a customer we haven't been
            paid by yet. */}
        {paymentExpired ? (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-error)]/10 text-[var(--color-error)]">
            <XCircle className="h-9 w-9" />
          </div>
        ) : awaitingPayment ? (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-accent)]/20 text-[var(--color-accent-dark)]">
            <Clock className="h-9 w-9" />
          </div>
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
        )}
        <h1 className="font-display text-3xl md:text-4xl">
          {paymentExpired
            ? locale === "ar"
              ? "انتهت مهلة الدفع"
              : "Payment window expired"
            : awaitingPayment
              ? locale === "ar"
                ? "طلبك اتحجز — باقي الدفع"
                : "Order reserved — payment pending"
              : confirmBy
                ? locale === "ar"
                  ? "طلبك وصلنا ✅"
                  : "We've got your order ✅"
                : locale === "ar"
                  ? "طلبك اتأكد ✅"
                  : "Order confirmed ✅"}
        </h1>
        <p className="text-sm text-[var(--color-text-secondary)]">
          {paymentExpired
            ? locale === "ar"
              ? "الطلب اتلغى لأننا لم نستلم التحويل في الوقت المحدد. تقدر تعمل طلب جديد في أي وقت — ولو كنت حوّلت بالفعل، كلمنا على واتساب فوراً ومعاك الإيصال."
              : "The order was cancelled because the transfer didn't arrive in time. You can place a new order anytime — and if you already transferred, message us on WhatsApp right away with the receipt."
            : awaitingPayment
              ? locale === "ar"
                ? "حوّل المبلغ عبر InstaPay وابعت الإيصال — هنبدأ التجهيز فوراً."
                : "Transfer via InstaPay and send us the receipt — we start prep the moment it's verified."
              : confirmBy
                ? locale === "ar"
                  ? `شكراً يا فندم — هنتواصل معاك ونأكد طلبك${order.shipping_fee === null ? " ونتفق على سعر الشحن" : ""} خلال 24 ساعة، قبل ${confirmBy}.`
                  : `Thank you! We'll contact you to confirm your order${order.shipping_fee === null ? " and agree the shipping price" : ""} within 24 hours — by ${confirmBy}.`
                : locale === "ar"
                  ? "شكراً يا فندم — طلبك اتأكد وبنجهّزه."
                  : "Thank you! Your order is confirmed and being prepared."}
        </p>
        <div className="mt-2 rounded-lg bg-[var(--color-surface)] px-4 py-3">
          <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
            {locale === "ar" ? "رقم الطلب" : "Order number"}
          </p>
          <p className="font-mono text-xl font-semibold text-[var(--color-primary)]" dir="ltr">
            {order.order_number}
          </p>
        </div>
        {/* Only the buyer needs "keep your number" — and only the buyer's
            browser may get a one-tap share of it. */}
        {/* Google Analytics / Meta purchase: consent-only (marketing.ts). */}
        {viewerIsOwner && order.status !== "cancelled" && isFreshOrder(order.created_at) && (
          <PurchaseTracker
            orderId={order.id}
            orderNumber={order.order_number}
            value={Number(order.total)}
            shipping={Number(order.shipping_fee ?? 0)}
            items={(order.order_items ?? []).map((i) => ({
              id: i.product_id ?? "unknown",
              name: i.snapshot_name ?? undefined,
              price: Number(i.unit_price),
              qty: i.qty,
            }))}
          />
        )}
        {viewerIsOwner && (
          <SaveOrderNumber
            orderNumber={order.order_number}
            siteUrl={SITE_URL}
            locale={locale}
            viewToken={viewToken}
          />
        )}
      </div>

      {/* Guest who gave an email: tell them how this order reaches an
          account (claimGuestOrders attaches it once that email is confirmed). */}
      {viewerIsOwner && !order.user_id && order.guest_email && (
        <div className="mt-6 rounded-2xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/5 p-4 text-center text-sm">
          <p className="text-[var(--color-text)]">
            {locale === "ar"
              ? "عايز تلاقي الطلب ده في حسابك على أي جهاز؟ اعمل حساب بنفس الإيميل اللي كتبته وهيظهر لوحده:"
              : "Want this order in an account you can open on any device? Sign up with the same email and it shows up automatically:"}
          </p>
          <p className="mt-1 font-mono text-[var(--color-text-secondary)]" dir="ltr">
            {order.guest_email}
          </p>
          <Link
            href={`/${locale}/auth/register`}
            className="mt-3 inline-flex min-h-11 items-center justify-center rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
          >
            {locale === "ar" ? "اعمل حساب" : "Create account"}
          </Link>
        </div>
      )}

      <div className="mt-10 space-y-6">
        {/* InstaPay payment instructions — first thing the customer
            sees under the header when payment is pending. Copy-to-
            clipboard handle + WhatsApp receipt CTA are inside the
            client subtree; this file stays a server component. */}
        {awaitingPayment && (
          <InstapayInstructions
            locale={locale}
            orderNumber={order.order_number}
            totalDue={order.total}
            whatsappNumber={whatsappNumber}
            instapayHandle={INSTAPAY_HANDLE}
            instapayIpa={instapayIpa}
            shareLink={shareLink}
            qrDataUrl={qrDataUrl}
            expirationBusinessHours={instapayExpirationBusinessHours()}
          />
        )}

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            {locale === "ar" ? "ملخص" : "Summary"}
          </h2>
          <ul className="divide-y divide-[var(--color-border)]">
            {order.order_items.map((item, i) => (
              <li key={i} className="flex justify-between gap-3 py-2 text-sm">
                <span className="line-clamp-1 text-[var(--color-text)]">
                  {item.snapshot_name} · × {item.qty}
                </span>
                <span className="font-mono text-[var(--color-text)]">
                  {formatPriceEGP(item.unit_price * item.qty, locale)}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1 border-t border-[var(--color-border)] pt-3 text-sm">
            <Row
              label={locale === "ar" ? "الإجمالي الفرعي" : "Subtotal"}
              value={formatPriceEGP(order.subtotal, locale)}
            />
            {Number(order.discount_amount) > 0 && (
              <Row
                label={locale === "ar" ? "خصم الكود" : "Code discount"}
                value={`− ${formatPriceEGP(Number(order.discount_amount), locale)}`}
              />
            )}
            {Number(order.manual_discount ?? 0) > 0 && (
              <Row
                label={locale === "ar" ? "خصم إضافي" : "Extra discount"}
                value={`− ${formatPriceEGP(Number(order.manual_discount), locale)}`}
              />
            )}
            <Row
              label={locale === "ar" ? "الشحن" : "Shipping"}
              value={orderShippingText(order.shipping_fee, locale === "ar", (n) => formatPriceEGP(n, locale))}
            />
            {Number(order.cod_fee ?? 0) > 0 && (
              <Row
                label={locale === "ar" ? "رسوم التحصيل (شركة الشحن)" : "Courier collection fee"}
                value={formatPriceEGP(Number(order.cod_fee), locale)}
              />
            )}
            <Row
              label={locale === "ar" ? "طريقة الدفع" : "Payment"}
              value={
                order.payment_method === "instapay"
                  ? locale === "ar"
                    ? "InstaPay"
                    : "InstaPay"
                  : order.payment_method === "card"
                    ? locale === "ar"
                      ? "بطاقة ائتمان"
                      : "Card"
                    : locale === "ar"
                      ? "الدفع عند الاستلام"
                      : "Cash on delivery"
              }
            />
            <div className="flex justify-between border-t border-[var(--color-border)] pt-2 text-base">
              <dt className="font-semibold">
                {order.shipping_fee === null
                  ? locale === "ar"
                    ? "الإجمالي (من غير الشحن)"
                    : "Total (before shipping)"
                  : locale === "ar"
                    ? "الإجمالي"
                    : "Total"}
              </dt>
              <dd className="font-mono font-semibold text-[var(--color-primary)]">
                {formatPriceEGP(order.total, locale)}
              </dd>
            </div>
            {order.shipping_fee === null && (
              <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
                {shippingFeeNote(locale === "ar")}
              </p>
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
            {locale === "ar" ? "هيوصل لـ" : "Shipping to"}
          </h2>
          <p className="text-sm font-medium text-[var(--color-text)]">{shownName}</p>
          <p className="text-sm text-[var(--color-text-secondary)]" dir="ltr">
            {shownPhone}
          </p>
          <p className="text-sm text-[var(--color-text)]">
            {[address.city, address.governorate].filter(Boolean).join(" — ")}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          {/* Track-order CTA — visible for both COD and InstaPay orders
              once they exist. For an InstaPay order still awaiting
              payment, tracking shows the "waiting for transfer" state,
              which is honest and still useful. */}
          <Link
            href={
              viewToken
                ? orderLinkPath(locale, viewToken)
                : `/${locale}/track/${order.order_number}${phoneDigits ? `?p=${phoneDigits.slice(-4)}` : ""}`
            }
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
          >
            <Package className="h-4 w-4" />
            {locale === "ar" ? "تتبع الطلب" : "Track order"}
          </Link>
          <WhatsAppLink
            placement="order"
            href={whatsappHref}
            className="inline-flex items-center justify-center gap-2 rounded-full border border-[var(--color-border)] px-6 py-3 text-sm font-medium text-[var(--color-text)] transition hover:border-[var(--color-accent)]"
          >
            <MessageCircle className="h-4 w-4" />
            {locale === "ar" ? "كلمنا على واتساب" : "Message us on WhatsApp"}
          </WhatsAppLink>
          <Link
            href={`/${locale}/catalog`}
            className="inline-flex items-center justify-center rounded-full px-6 py-3 text-sm text-[var(--color-text-secondary)] transition hover:text-[var(--color-text)]"
          >
            {locale === "ar" ? "مواصلة التسوق" : "Continue shopping"}
          </Link>
        </div>
      </div>
    </section>
  );
}

// Cookie first (no network); only orders tied to an account need the
// Supabase auth lookup. Any auth failure (stale/bad cookie) means "not the
// owner" — the page still renders, just with masked contact details.
async function resolveViewerIsOwner(
  orderId: string,
  orderUserId: string | null,
): Promise<boolean> {
  const secret = orderCookieSecret();
  const cookieStore = await cookies();
  const ownedOrderIds = secret
    ? parseOwnedOrders(
        cookieStore.get(ORDER_OWNER_COOKIE)?.value,
        Date.now() / 1000,
        secret,
      ).map((e) => e.id)
    : [];
  if (isOrderOwner({ orderId, orderUserId, ownedOrderIds, viewerUserId: null })) {
    return true;
  }
  if (!orderUserId) return false;

  let viewerUserId: string | null = null;
  try {
    const supabase = await createSupabaseServerClient();
    const { data } = await supabase.auth.getUser();
    viewerUserId = data.user?.id ?? null;
  } catch {
    viewerUserId = null;
  }
  return isOrderOwner({ orderId, orderUserId, ownedOrderIds, viewerUserId });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-[var(--color-text-secondary)]">{label}</dt>
      <dd className="font-mono text-[var(--color-text)]">{value}</dd>
    </div>
  );
}
