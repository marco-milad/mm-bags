"use client";

import { Loader2 } from "lucide-react";
import { useTransition } from "react";
import { updateOrderStatus } from "@/lib/admin/order-actions";
import { orderStatusLabel, ORDER_STATUSES } from "@/lib/admin/labels";
import type { AdminLocale } from "@/lib/admin/locale";
import type { OrderStatus } from "@/lib/supabase/types";

/**
 * Inline status dropdown for each row of /admin/orders. We don't use
 * a save button — picking a new value POSTs the server action and
 * the row revalidates. After "delivered", the order page offers a
 * WhatsApp button to ask the customer for a review.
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

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const next = e.target.value as OrderStatus;
    if (next === current) return;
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
    // Cancelling is one-way (a cancelled order can't be reopened) and
    // puts the stock back — confirm it like the delivered transition.
    if (
      next === "cancelled" &&
      !window.confirm(
        isAr
          ? "إلغاء الطلب نهائيًا؟ الكمية هترجع للمخزون، ومش هينفع ترجّع الطلب تاني."
          : "Cancel this order for good? Its items go back into stock, and it can't be reopened.",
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
          <option key={s} value={s}>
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
