"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Truck } from "lucide-react";
import { setShippingFee, type ShippingFeeResult } from "@/lib/admin/order-actions";
import {
  parseShippingFee,
  SHIPPING_FEE_MAX,
  totalsWithShippingFee,
  type ShippingFeeOrder,
} from "@/lib/orders/shipping-fee";
import { cn, formatPriceEGP } from "@/lib/utils";

/**
 * The shipping price agreed with the shopper on the confirmation call
 * (owner, 2026-12-28: checkout no longer adds it). Shows the new total
 * before saving; for a paid InstaPay order, how much is owed.
 */
export function ShippingFeeForm({
  orderId,
  order,
  isAr,
}: {
  orderId: string;
  order: ShippingFeeOrder;
  isAr: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const egp = (n: number) => formatPriceEGP(n, isAr ? "ar" : "en");

  const agreed = order.shipping_fee !== null;
  const typed =
    value.trim() === ""
      ? null
      : Number(value.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  const fee = typed === null ? null : parseShippingFee(typed);
  const preview = fee !== null ? totalsWithShippingFee(order, fee) : null;
  const invalidText = isAr
    ? `اكتب مبلغ بالجنيه من غير كسور، من 0 (مجاني) لحد ${egp(SHIPPING_FEE_MAX)}.`
    : `Enter whole pounds, from 0 (free) up to ${egp(SHIPPING_FEE_MAX)}.`;

  function save(next: number) {
    setMessage(null);
    startTransition(async () => {
      const r = await setShippingFee({ orderId, fee: next }).catch(
        (): ShippingFeeResult => ({ ok: false, reason: "unavailable" }),
      );
      if (r.ok) {
        setValue("");
        const after = isAr ? `الإجمالي بقى ${egp(r.total)}.` : `The total is now ${egp(r.total)}.`;
        const money =
          r.owed > 0
            ? isAr
              ? ` الطلب اتدفع قبل كده: العميل عليه ${egp(r.owed)} للشحن.`
              : ` This order was already paid: the customer owes ${egp(r.owed)} for shipping.`
            : r.refund > 0
              ? isAr
                ? ` الطلب اتدفع قبل كده: رجّع للعميل ${egp(r.refund)} على InstaPay.`
                : ` This order was already paid: send the customer ${egp(r.refund)} back on InstaPay.`
              : "";
        setMessage({ ok: true, text: after + money });
        router.refresh();
        return;
      }
      const text =
        r.reason === "locked"
          ? isAr
            ? "الطلب اتسلّم لشركة الشحن أو خلص، فمينفعش نغيّر سعره دلوقتي."
            : "The order is with the courier or finished, so its price can't change now."
          : r.reason === "changed"
            ? isAr
              ? "الطلب اتغيّر من مكان تاني في نفس الوقت. حدّث الصفحة وجرّب تاني."
              : "The order changed somewhere else meanwhile. Refresh and try again."
            : r.reason === "invalid"
              ? invalidText
              : isAr
                ? "حصلت مشكلة وماتحفظش حاجة. جرّب تاني."
                : "Something went wrong and nothing was saved. Try again.";
      setMessage({ ok: false, text });
    });
  }

  return (
    <section className="ms-auto w-full max-w-xs space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm print:hidden">
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
        <Truck className="h-3.5 w-3.5" />
        {isAr ? "سعر الشحن" : "Shipping price"}
      </p>

      <p
        className={cn(
          "rounded-md px-3 py-2 text-xs leading-5",
          agreed
            ? "bg-[var(--color-surface)] text-[var(--color-text)]"
            : "bg-[var(--color-accent)]/10 text-[var(--color-accent-dark)]",
        )}
      >
        {agreed
          ? isAr
            ? <>عليه دلوقتي <b>{Number(order.shipping_fee) === 0 ? "مجاني" : egp(Number(order.shipping_fee))}</b></>
            : <>Now <b>{Number(order.shipping_fee) === 0 ? "free" : egp(Number(order.shipping_fee))}</b></>
          : isAr
            ? "لسه متحددش. اتفق عليه مع العميل في مكالمة التأكيد واكتبه هنا عشان يدخل في الإجمالي."
            : "Not set yet. Agree it with the customer on the confirmation call and enter it here so it goes into the total."}
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (fee === null) return;
          save(fee);
        }}
        className="space-y-2"
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="numeric"
          dir="ltr"
          placeholder="100"
          aria-label={isAr ? "سعر الشحن بالجنيه" : "Shipping price in EGP"}
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
        />

        {typed !== null && (
          <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
            {fee === null || !preview ? (
              invalidText
            ) : (
              <>
                {isAr ? "الشحن " : "Shipping "}
                <b>{fee === 0 ? (isAr ? "مجاني" : "free") : egp(fee)}</b>
                {isAr ? " · الإجمالي الجديد " : " · new total "}
                <b className="text-[var(--color-primary)]">{egp(preview.total)}</b>
                {preview.owed > 0 &&
                  (isAr
                    ? `. الطلب مدفوع: العميل عليه ${egp(preview.owed)}.`
                    : `. Already paid: the customer owes ${egp(preview.owed)}.`)}
                {preview.refund > 0 &&
                  (isAr
                    ? `. الطلب مدفوع: هترجّع للعميل ${egp(preview.refund)}.`
                    : `. Already paid: you'll send back ${egp(preview.refund)}.`)}
              </>
            )}
          </p>
        )}

        <button
          type="submit"
          disabled={isPending || fee === null}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--color-primary-light)] disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {agreed ? (isAr ? "غيّر سعر الشحن" : "Change shipping") : isAr ? "احفظ سعر الشحن" : "Save shipping"}
        </button>
      </form>

      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={cn("text-xs leading-5", message.ok ? "text-[var(--color-success)]" : "text-[var(--color-error)]")}
        >
          {message.text}
        </p>
      )}
    </section>
  );
}
