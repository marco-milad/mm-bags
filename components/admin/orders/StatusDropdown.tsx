"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { reopenCancelledOrder, updateOrderStatus, type ReopenResult } from "@/lib/admin/order-actions";
import { orderStatusLabel, ORDER_STATUSES } from "@/lib/admin/labels";
import type { AdminLocale } from "@/lib/admin/locale";
import type { OrderStatus } from "@/lib/supabase/types";

/**
 * Inline status dropdown for each row of /admin/orders. We don't use
 * a save button — picking a new value POSTs the server action and
 * the row revalidates. After "delivered", the order page offers a
 * WhatsApp button to ask the customer for a review.
 *
 * A cancelled order can be reopened from the same dropdown (owner,
 * 2026-12-18): that goes through reopenCancelledOrder, which takes the
 * stock out again, and never straight to "delivered".
 */
export function StatusDropdown({
  orderId,
  current,
  locale,
}: {
  orderId: string;
  current: OrderStatus;
  locale: AdminLocale;
}) {
  const [pending, startTransition] = useTransition();
  const isAr = locale === "ar";
  const isCancelled = current === "cancelled";

  function reopen(next: OrderStatus) {
    startTransition(async () => {
      const r = await reopenCancelledOrder({ orderId, status: next }).catch(
        (): ReopenResult => ({ ok: false, reason: "unavailable" }),
      );
      if (r.ok) {
        if (r.movedFromPending) {
          window.alert(
            isAr
              ? `الطلب رجع «${orderStatusLabel("confirmed", locale)}» مش «${orderStatusLabel("pending", locale)}»: ده طلب InstaPay لسه ما اتدفعش، ولو رجع في الانتظار النظام هيلغيه تاني لوحده. لما التحويل يوصل اضغط «تأكيد الدفع» في صفحة الطلب.`
              : `The order went back to "${orderStatusLabel("confirmed", locale)}", not "${orderStatusLabel("pending", locale)}": it's an unpaid InstaPay order, and a pending one would be cancelled again automatically. When the transfer arrives, press "Confirm payment" on the order page.`,
          );
        }
        return;
      }
      const text =
        r.reason === "stock"
          ? isAr
            ? `مينفعش نرجّع الطلب: «${r.item || "منتج في الطلب"}» فاضل منه ${r.have} بس، والطلب محتاج ${r.need}. زوّد المخزون الأول وجرّب تاني.`
            : `Can't reopen: "${r.item || "an item"}" has only ${r.have} left and the order needs ${r.need}. Add stock first, then try again.`
          : r.reason === "gone"
            ? isAr
              ? "منتج من الطلب اتمسح من الموقع، فمينفعش نرجّع الطلب."
              : "A product in this order has been deleted, so the order can't be reopened."
            : r.reason === "not_cancelled"
              ? isAr
                ? "الطلب ده مش ملغي دلوقتي. حدّث الصفحة."
                : "This order isn't cancelled any more. Refresh the page."
              : isAr
                ? "حصلت مشكلة وماتغيّرتش حالة الطلب. جرّب تاني."
                : "Something went wrong — the order status was not changed. Please try again.";
      window.alert(text);
    });
  }

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value as OrderStatus;
    if (next === current) return;

    if (isCancelled) {
      const ok = window.confirm(
        isAr
          ? `ترجّع الطلب الملغي لـ«${orderStatusLabel(next, locale)}»؟ الكمية هتتخصم من المخزون تاني.`
          : `Reopen this cancelled order as "${orderStatusLabel(next, locale)}"? Its items come out of stock again.`,
      );
      e.target.value = current;
      if (ok) reopen(next);
      return;
    }

    // Delivered is final (it can't be cancelled any more): confirm it.
    if (
      next === "delivered" &&
      !window.confirm(
        isAr
          ? "تأكيد تسليم الطلب؟ بعدها هتلاقي في صفحة الطلب زرار تبعت بيه للعميل طلب تقييم على واتساب."
          : "Mark this order delivered? The order page will then have a button to ask the customer for a review on WhatsApp.",
      )
    ) {
      e.target.value = current;
      return;
    }
    // Cancelling puts the stock back; it can be taken back later from this
    // same dropdown, which takes the stock out again.
    if (
      next === "cancelled" &&
      !window.confirm(
        isAr
          ? "إلغاء الطلب؟ الكمية هترجع للمخزون. لو غيّرت رأيك، تقدر ترجّعه بعدين من نفس القائمة."
          : "Cancel this order? Its items go back into stock. If you change your mind, you can reopen it later from this same list.",
      )
    ) {
      e.target.value = current;
      return;
    }
    const formData = new FormData();
    formData.set("id", orderId);
    formData.set("status", next);
    startTransition(async () => {
      try {
        await updateOrderStatus(formData);
      } catch {
        window.alert(
          isAr
            ? "حصلت مشكلة وماتغيّرتش حالة الطلب. جرّب تاني."
            : "Something went wrong — the order status was not changed. Please try again.",
        );
      }
    });
  }

  return (
    <span className="inline-flex items-center gap-1.5">
      <select
        value={current}
        onChange={onChange}
        disabled={pending}
        className="rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-2 py-1 text-xs disabled:opacity-60"
      >
        {ORDER_STATUSES.map((s) => (
          // From cancelled, back to any step before delivery; delivered
          // comes after, the normal way.
          <option key={s} value={s} disabled={isCancelled && s === "delivered"}>
            {orderStatusLabel(s, locale)}
          </option>
        ))}
      </select>
      {pending && (
        <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-text-secondary)]" />
      )}
    </span>
  );
}
