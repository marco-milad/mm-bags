import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { notFound } from "next/navigation";
import { getAdminOrderDetail } from "@/lib/queries/admin-orders";
import {
  getReturnableQuantitiesForOrder,
  listReturnsForOrder,
} from "@/lib/queries/admin-returns";
import {
  markHandedToCourier,
  markInstapayPaid,
  saveCodTracking,
} from "@/lib/admin/order-actions";
import {
  COURIER_NAME,
  DELIVERY_HOURS_MAX,
  DELIVERY_HOURS_MIN,
  deliveryDeadline,
} from "@/lib/shipping/shared";
import { formatDeadline } from "@/lib/orders/confirm-window";
import { StatusDropdown } from "@/components/admin/orders/StatusDropdown";
import { ManualDiscountForm } from "@/components/admin/orders/ManualDiscountForm";
import { canSetManualDiscount } from "@/lib/orders/manual-discount";
import { ShippingFeeForm } from "@/components/admin/orders/ShippingFeeForm";
import { canSetShippingFee } from "@/lib/orders/shipping-fee";
import { PrintInvoiceButton } from "@/components/admin/orders/PrintButton";
import { ReturnOrderDialog } from "@/components/admin/orders/ReturnOrderDialog";
import { getAdminLocale } from "@/lib/admin/locale";
import {
  orderStatusLabel,
  paymentMethodLabel,
  paymentStatusLabel,
  refundMethodLabel,
  returnReasonLabel,
} from "@/lib/admin/labels";
import type { OrderStatus } from "@/lib/supabase/types";
import { cn, formatPriceEGP } from "@/lib/utils";
import { CustomerOrderLink } from "@/components/admin/orders/CustomerOrderLink";
import { LateBadge, TimeLeft } from "@/components/admin/orders/LateConfirmation";
import { awaitingConfirmation, lateOrderIds } from "@/lib/orders/confirm-window";
import { customerWhatsappHref, orderLinkPath } from "@/lib/orders/share";
import { buildPostDeliveryMessage } from "@/lib/reviews/post-delivery";
import { ReviewRequestLink } from "@/components/admin/orders/ReviewRequestLink";
import { SITE_URL } from "@/lib/seo/site";

export const dynamic = "force-dynamic";

const STATUS_CLS: Record<OrderStatus, string> = {
  pending: "bg-[var(--color-warning)]/15 text-[var(--color-warning)]",
  confirmed: "bg-[var(--color-accent)]/15 text-[var(--color-accent-dark)]",
  processing: "bg-[var(--color-accent)]/15 text-[var(--color-accent-dark)]",
  shipped: "bg-[var(--color-primary)]/15 text-[var(--color-primary)]",
  out_for_delivery: "bg-[var(--color-primary)]/15 text-[var(--color-primary)]",
  delivered: "bg-[var(--color-success)]/15 text-[var(--color-success)]",
  cancelled: "bg-[var(--color-error)]/15 text-[var(--color-error)]",
};

const STATUS_FLOW: ReadonlyArray<OrderStatus> = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
];

export default async function OrderDetailPage({
  params,
}: PageProps<"/admin/orders/[id]">) {
  const locale = await getAdminLocale();
  const isAr = locale === "ar";
  const { id } = await params;
  const order = await getAdminOrderDetail(id);
  if (!order) notFound();

  const [returnable, existingReturns] = await Promise.all([
    getReturnableQuantitiesForOrder(order.id),
    listReturnsForOrder(order.id),
  ]);

  const status = order.status ?? "pending";
  const cod = order.cod_tracking;
  const customer = order.customer;
  const BackArrow = isAr ? ArrowRight : ArrowLeft;
  const isLate = lateOrderIds([order]).has(order.id);
  const waitingOnUs = awaitingConfirmation(order);
  // Undefined until migration 0031 has run.
  const customerLink = order.view_token
    ? `${SITE_URL.replace(/\/+$/, "")}${orderLinkPath("ar", order.view_token)}`
    : null;
  // Delivered: the review request, about the first product that still exists.
  const reviewItem = status === "delivered" ? order.items.find((it) => it.product_slug) : undefined;
  const reviewHref =
    reviewItem && customer.phone
      ? customerWhatsappHref(
          customer.phone,
          buildPostDeliveryMessage({
            locale: (customer as { locale?: string }).locale === "en" ? "en" : "ar",
            name: customer.name?.trim().split(/\s+/)[0] || (customer.name ?? ""),
            productSlug: reviewItem.product_slug!,
          }),
        )
      : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link
          href="/admin/orders"
          className="inline-flex items-center gap-1.5 text-xs text-[var(--color-text-secondary)] hover:text-[var(--color-text)]"
        >
          <BackArrow className="h-3 w-3" />
          {isAr ? "رجوع للطلبات" : "Back to orders"}
        </Link>
        <PrintInvoiceButton locale={locale} />
      </div>

      {/* The invoice container — the print stylesheet isolates this
          via #order-invoice-print so the rest of the admin chrome
          (sidebar, status form) is hidden when the admin hits print. */}
      <div id="order-invoice-print" className="space-y-6">
        <header className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-secondary)]">
              {order.order_number}
            </p>
            <h1 className="font-display text-2xl text-[var(--color-text)]">
              {customer.name ?? (isAr ? "(زائر)" : "(guest)")}
            </h1>
            <p className="mt-1 text-xs text-[var(--color-text-secondary)]">
              {isAr ? "تم الطلب " : "Placed "}
              {new Date(order.created_at).toLocaleString(
                isAr ? "ar-EG" : "en-US",
                {
                  dateStyle: "medium",
                  timeStyle: "short",
                  timeZone: "Africa/Cairo",
                },
              )}
            </p>
          </div>
          <span
            className={cn(
              "rounded-full px-3 py-1 font-mono text-[11px] uppercase tracking-wider",
              STATUS_CLS[status],
            )}
          >
            {orderStatusLabel(status, locale)}
            {waitingOnUs && (
              <span className="ms-2 normal-case">
                · <TimeLeft createdAt={order.created_at} isAr={isAr} />
              </span>
            )}
          </span>
          {isLate && <LateBadge isAr={isAr} />}
        </header>

        {reviewItem && (
          <ReviewRequestLink
            href={reviewHref}
            customerName={customer.name ?? null}
            customerPhone={customer.phone ?? null}
            productName={reviewItem.product_name ?? reviewItem.snapshot_name ?? null}
            isAr={isAr}
          />
        )}

        {customerLink && (
          <CustomerOrderLink
            link={customerLink}
            orderNumber={order.order_number}
            customerName={customer.name ?? null}
            customerPhone={customer.phone ?? null}
            isAr={isAr}
          />
        )}

        {/* Customer + items two-column */}
        <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
          {/* Customer panel */}
          <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5">
            <p className="mb-3 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
              {isAr ? "العميل" : "Customer"}
            </p>
            <dl className="space-y-2 text-sm">
              <DL
                label={isAr ? "الاسم" : "Name"}
                value={customer.name ?? (isAr ? "(زائر)" : "(guest)")}
              />
              <DL
                label={isAr ? "الموبايل" : "Phone"}
                value={customer.phone ?? "—"}
                mono
              />
              <DL
                label={isAr ? "البريد" : "Email"}
                value={customer.email ?? order.guest_email ?? "—"}
                mono
              />
              <DL
                label={isAr ? "المحافظة" : "Governorate"}
                value={customer.governorate ?? "—"}
              />
              {customer.shipping_zone && (
                <DL
                  label={isAr ? "منطقة الشحن" : "Shipping area"}
                  value={customer.shipping_zone}
                />
              )}
              <DL
                label={isAr ? "المدينة" : "City"}
                value={customer.city ?? "—"}
              />
              <DL
                label={isAr ? "الشارع" : "Street"}
                value={customer.street ?? "—"}
              />
              {customer.building && (
                <DL
                  label={isAr ? "العقار" : "Building"}
                  value={customer.building}
                />
              )}
              {customer.notes && (
                <DL
                  label={isAr ? "ملاحظات" : "Notes"}
                  value={customer.notes}
                />
              )}
            </dl>
          </section>

          {/* Items */}
          <section className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-[var(--color-border)]">
              <table className="w-full text-sm">
                <thead className="bg-[var(--color-surface)] text-[var(--color-text-secondary)]">
                  <tr>
                    <Th>{isAr ? "المنتج" : "Item"}</Th>
                    <Th className="text-end">{isAr ? "السعر" : "Unit"}</Th>
                    <Th className="text-end">{isAr ? "الكمية" : "Qty"}</Th>
                    <Th className="text-end">{isAr ? "الإجمالي" : "Total"}</Th>
                  </tr>
                </thead>
                <tbody>
                  {order.items.map((it) => (
                    <tr key={it.id} className="border-t border-[var(--color-border)]">
                      <td className="px-3 py-2">
                        <div className="flex items-center gap-3">
                          {it.snapshot_image && (
                            <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[var(--color-surface-2)]">
                              <Image
                                src={it.snapshot_image}
                                alt=""
                                fill
                                sizes="40px"
                                className="object-cover"
                              />
                            </span>
                          )}
                          <span className="min-w-0">
                            <span className="block text-[13px] text-[var(--color-text)]">
                              {it.product_name ?? it.snapshot_name ?? "—"}
                            </span>
                            {it.variant_label && (
                              <span className="font-mono text-[11px] text-[var(--color-text-secondary)]">
                                {it.variant_label}
                              </span>
                            )}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-end font-mono text-sm">
                        {formatPriceEGP(it.unit_price)}
                      </td>
                      <td className="px-3 py-2 text-end font-mono text-sm">
                        {it.qty}
                      </td>
                      <td className="px-3 py-2 text-end font-mono text-sm font-semibold">
                        {formatPriceEGP(it.qty * it.unit_price)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <dl className="ms-auto w-full max-w-xs space-y-1 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm">
              <DL
                label={isAr ? "الإجمالي قبل الشحن" : "Subtotal"}
                value={formatPriceEGP(order.subtotal)}
              />
              <DL
                label={isAr ? "الشحن" : "Shipping"}
                value={
                  order.shipping_fee === null
                    ? isAr
                      ? "لسه متحددش"
                      : "Not set yet"
                    : Number(order.shipping_fee) === 0
                      ? isAr
                        ? "مجاني"
                        : "Free"
                      : formatPriceEGP(order.shipping_fee)
                }
              />
              {Number(order.cod_fee ?? 0) > 0 && (
                <DL
                  label={isAr ? "رسوم التحصيل (لشركة الشحن)" : "Courier COD fee"}
                  value={formatPriceEGP(Number(order.cod_fee))}
                />
              )}
              {(order.discount_amount ?? 0) > 0 && (
                <DL
                  label={
                    order.coupon_code
                      ? `${isAr ? "خصم الكود" : "Code discount"} ${order.coupon_code}`
                      : isAr
                        ? "خصم"
                        : "Discount"
                  }
                  value={`- ${formatPriceEGP(order.discount_amount ?? 0)}`}
                />
              )}
              {(order.loyalty_discount ?? 0) > 0 && (
                <DL
                  label={isAr ? "نقاط الولاء" : "Loyalty"}
                  value={`- ${formatPriceEGP(order.loyalty_discount ?? 0)}`}
                />
              )}
              {Number(order.manual_discount ?? 0) > 0 && (
                <DL
                  label={isAr ? "خصم إضافي" : "Extra discount"}
                  value={`- ${formatPriceEGP(Number(order.manual_discount))}`}
                />
              )}
              {Number(order.manual_discount ?? 0) > 0 && order.manual_discount_note && (
                <p className="text-end text-[11px] text-[var(--color-text-secondary)] print:hidden">
                  {order.manual_discount_note}
                </p>
              )}
              <div className="my-1 border-t border-dashed border-[var(--color-border)]" />
              <DL
                label={
                  order.shipping_fee === null
                    ? isAr
                      ? "الإجمالي (من غير الشحن)"
                      : "Total (before shipping)"
                    : isAr
                      ? "الإجمالي"
                      : "Total"
                }
                value={formatPriceEGP(order.total)}
                strong
              />
              <DL
                label={isAr ? "طريقة الدفع" : "Payment"}
                value={paymentMethodLabel(order.payment_method, locale)}
              />
              <DL
                label={isAr ? "حالة الدفع" : "Status"}
                value={paymentStatusLabel(order.payment_status, locale)}
              />
            </dl>

            {canSetShippingFee(order) && (
              <ShippingFeeForm orderId={order.id} order={order} isAr={isAr} />
            )}

            {canSetManualDiscount(order) && (
              <ManualDiscountForm
                orderId={order.id}
                order={order}
                note={order.manual_discount_note ?? null}
                isAr={isAr}
              />
            )}
          </section>
        </div>

        {/* Status timeline */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 print:hidden">
          <p className="mb-3 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
            {isAr ? "مسار الحالة" : "Status timeline"}
          </p>
          <ol className="flex flex-wrap items-center gap-2">
            {STATUS_FLOW.map((s, idx) => {
              const reached = order.status
                ? STATUS_FLOW.indexOf(order.status) >= idx
                : false;
              const isCurrent = order.status === s;
              return (
                <li key={s} className="flex items-center gap-2">
                  <span
                    className={cn(
                      "inline-flex h-7 items-center rounded-full px-3 font-mono text-[10px] uppercase tracking-wider",
                      isCurrent
                        ? "bg-[var(--color-primary)] text-white"
                        : reached
                          ? "bg-[var(--color-success)]/15 text-[var(--color-success)]"
                          : "bg-[var(--color-surface-2)] text-[var(--color-text-secondary)]",
                    )}
                  >
                    {orderStatusLabel(s, locale)}
                  </span>
                  {idx < STATUS_FLOW.length - 1 && (
                    <span
                      aria-hidden
                      className={cn(
                        "h-px w-6",
                        reached
                          ? "bg-[var(--color-success)]/40"
                          : "bg-[var(--color-border)]",
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>
          {order.status === "cancelled" && (
            <p className="mt-3 inline-flex items-center rounded-full bg-[var(--color-error)]/15 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[var(--color-error)]">
              {orderStatusLabel("cancelled", locale)}
            </p>
          )}
          <div className="mt-4">
            <span className="me-3 text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {isAr ? "تحديث الحالة" : "Update status"}
            </span>
            <StatusDropdown
              orderId={order.id}
              current={status}
              locale={locale}
            />
            <div className="ms-3 inline-block">
              <ReturnOrderDialog
                orderId={order.id}
                returnable={returnable}
                locale={locale}
              />
            </div>
          </div>
        </section>

        {(order.has_returns || existingReturns.length > 0) && (
          <section className="rounded-xl border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/5 p-5 print:hidden">
            <header className="mb-3">
              <h2 className="font-display text-base text-[var(--color-text)]">
                {isAr ? "الإرجاعات السابقة" : "Previous returns"}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {isAr
                  ? `إجمالي مسترد: ${formatPriceEGP(order.returns_total ?? 0)}`
                  : `Total refunded: ${formatPriceEGP(order.returns_total ?? 0)}`}
              </p>
            </header>
            {existingReturns.length === 0 ? (
              <p className="text-xs text-[var(--color-text-secondary)]">
                {isAr ? "مفيش تفاصيل" : "No details"}
              </p>
            ) : (
              <ul className="space-y-2">
                {existingReturns.map((r) => (
                  <li
                    key={r.id}
                    className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] p-3"
                  >
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--color-text-secondary)]">
                        {new Date(r.createdAt).toLocaleString(
                          isAr ? "ar-EG" : "en-US",
                          { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" },
                        )}
                      </span>
                      <span className="font-mono text-sm font-semibold text-[var(--color-primary)]">
                        {formatPriceEGP(r.refundAmount)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-[var(--color-text)]">
                      <span>
                        <span className="text-[var(--color-text-secondary)]">
                          {isAr ? "السبب: " : "Reason: "}
                        </span>
                        {returnReasonLabel(r.reason, locale)}
                      </span>
                      <span>
                        <span className="text-[var(--color-text-secondary)]">
                          {isAr ? "طريقة الاسترداد: " : "Refund: "}
                        </span>
                        {refundMethodLabel(r.refundMethod, locale)}
                      </span>
                      <span>
                        <span className="text-[var(--color-text-secondary)]">
                          {isAr ? "عدد الأصناف: " : "Items: "}
                        </span>
                        {r.itemCount}
                      </span>
                    </div>
                    {r.notes ? (
                      <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
                        {r.notes}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {/* InstaPay payment confirmation — only surfaces on orders
            that picked InstaPay at checkout. Shows a "Confirm
            payment" action while payment_status is 'pending', or a
            green "already paid" pill once the transfer's been
            verified. The action is idempotent; the underlying server
            action refuses to double-flip. */}
        {order.payment_method === "instapay" && (
          <section className="rounded-xl border border-[var(--color-accent)]/40 bg-[var(--color-accent)]/5 p-5 print:hidden">
            <p className="mb-3 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
              {isAr ? "دفع InstaPay" : "InstaPay payment"}
            </p>
            {order.payment_status === "pending" ? (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-[var(--color-text)]">
                    {isAr
                      ? "بانتظار وصول التحويل"
                      : "Awaiting transfer"}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                    {isAr
                      ? `العميل شاف تعليمات التحويل. تأكد من الإيصال على واتساب قبل ما تضغط "تأكيد الدفع".`
                      : `The customer has seen the transfer instructions. Verify the receipt on WhatsApp before confirming.`}
                  </p>
                </div>
                <form action={markInstapayPaid}>
                  <input type="hidden" name="id" value={order.id} />
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
                  >
                    {isAr ? "تأكيد الدفع" : "Confirm payment"}
                  </button>
                </form>
              </div>
            ) : order.payment_status === "paid" ? (
              <div className="flex items-center gap-2 text-sm">
                <span className="inline-flex items-center rounded-full bg-[var(--color-success)]/15 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--color-success)]">
                  {isAr ? "تم الدفع" : "Paid"}
                </span>
                <span className="text-xs text-[var(--color-text-secondary)]">
                  {isAr
                    ? "التحويل اتأكد يدوياً — الطلب دخل مسار التجهيز."
                    : "Transfer manually confirmed — order moved into the fulfilment queue."}
                </span>
              </div>
            ) : order.payment_status === "failed" &&
              order.status === "cancelled" ? (
              <div className="flex items-center gap-2 text-sm">
                <span className="inline-flex items-center rounded-full bg-[var(--color-error)]/10 px-3 py-1 font-mono text-[10px] uppercase tracking-wider text-[var(--color-error)]">
                  {isAr ? "انتهت المهلة" : "Expired"}
                </span>
                <span className="text-xs text-[var(--color-text-secondary)]">
                  {isAr
                    ? "التحويل لم يصل خلال المهلة — الطلب اتلغى تلقائياً والمخزون رجع. لو العميل بعت إيصال بعدها، دي حالة دعم يدوية."
                    : "Transfer never arrived — auto-cancelled and restocked. If the customer sends a receipt after this, handle it as a manual support case."}
                </span>
              </div>
            ) : (
              <p className="text-sm text-[var(--color-text-secondary)]">
                {isAr
                  ? `حالة الدفع الحالية: ${paymentStatusLabel(order.payment_status, locale)}`
                  : `Current payment status: ${paymentStatusLabel(order.payment_status, locale)}`}
              </p>
            )}
          </section>
        )}

        {/* Courier handover — starts the customer's delivery clock. */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 print:hidden">
          <p className="mb-3 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
            {isAr ? `التسليم لشركة الشحن (${COURIER_NAME})` : `Courier handover (${COURIER_NAME})`}
          </p>
          {order.shipped_at ? (
            <p className="text-sm text-[var(--color-text)]">
              {isAr ? "اتسلّم للمندوب: " : "Handed over: "}
              <span className="font-semibold">{formatDeadline(new Date(order.shipped_at), locale)}</span>
              <span className="block text-xs text-[var(--color-text-secondary)]">
                {isAr ? "المفروض يوصل للعميل لحد: " : "Should reach the customer by: "}
                {formatDeadline(deliveryDeadline(order.shipped_at), locale)}
              </span>
            </p>
          ) : status === "confirmed" || status === "processing" ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[var(--color-text-secondary)]">
                {isAr
                  ? `اضغط أول ما المندوب يستلم الطلب. العميل هيشوف إن طلبه هيوصل خلال ${DELIVERY_HOURS_MIN}–${DELIVERY_HOURS_MAX} ساعة، بتاريخ متوقع.`
                  : `Press when the courier picks the order up. The customer then sees delivery within ${DELIVERY_HOURS_MIN}–${DELIVERY_HOURS_MAX} hours, with a date.`}
              </p>
              <form action={markHandedToCourier}>
                <input type="hidden" name="id" value={order.id} />
                <button
                  type="submit"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)]"
                >
                  {isAr ? "اتسلّم للمندوب" : "Handed to courier"}
                </button>
              </form>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-secondary)]">
              {status === "pending"
                ? isAr
                  ? "أكّد الطلب مع العميل الأول، وبعدها سلّمه للمندوب."
                  : "Confirm the order with the customer first, then hand it to the courier."
                : isAr
                  ? "الطلب ده مش في مرحلة التسليم للمندوب."
                  : "This order isn't at the courier-handover stage."}
            </p>
          )}
        </section>

        {/* COD tracking */}
        <section className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5 print:hidden">
          <p className="mb-3 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
            {isAr ? "تتبع الشحن (COD)" : "COD tracking"}
          </p>
          <form action={saveCodTracking} className="grid gap-3 md:grid-cols-2">
            <input type="hidden" name="orderId" value={order.id} />
            <label className="text-sm">
              <span className="mb-1 block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {isAr ? "شركة الشحن" : "Courier"}
              </span>
              <input
                name="courierName"
                defaultValue={cod?.courier_name ?? ""}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {isAr ? "رقم التتبع" : "Tracking #"}
              </span>
              <input
                name="trackingNumber"
                defaultValue={cod?.tracking_number ?? ""}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 font-mono text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {isAr ? "الحالة الحالية" : "Current status"}
              </span>
              <input
                name="currentStatus"
                defaultValue={cod?.current_status ?? ""}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <label className="text-sm">
              <span className="mb-1 block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {isAr ? "المكان الحالي" : "Current location"}
              </span>
              <input
                name="currentLocation"
                defaultValue={cod?.current_location ?? ""}
                className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </label>
            <div className="md:col-span-2">
              <button
                type="submit"
                className="rounded-md bg-[var(--color-primary)] px-4 py-2 text-sm font-medium text-white"
              >
                {isAr ? "حفظ التتبع" : "Save tracking"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

function Th({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={
        "px-3 py-2 text-start text-[11px] font-semibold uppercase tracking-wider " +
        (className ?? "")
      }
    >
      {children}
    </th>
  );
}

function DL({
  label,
  value,
  strong,
  mono,
}: {
  label: string;
  value: string | null;
  strong?: boolean;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <dt className="text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
        {label}
      </dt>
      <dd
        className={cn(
          mono && "font-mono text-[12px]",
          strong && "font-semibold text-[var(--color-primary)]",
          !mono && !strong && "text-[var(--color-text)]",
        )}
      >
        {value || "—"}
      </dd>
    </div>
  );
}
