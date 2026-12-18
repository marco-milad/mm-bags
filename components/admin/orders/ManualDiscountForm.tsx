"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BadgePercent, Loader2 } from "lucide-react";
import { setManualDiscount, type ManualDiscountResult } from "@/lib/admin/order-actions";
import {
  MANUAL_DISCOUNT_NOTE_MAX,
  manualDiscountAmount,
  manualDiscountRoom,
  totalsWithManualDiscount,
  type ManualDiscountMode,
  type ManualDiscountOrder,
} from "@/lib/orders/manual-discount";
import { cn, formatPriceEGP } from "@/lib/utils";

/**
 * The owner's own discount on an online order, before it goes to the
 * courier (owner, 2026-12-18). Shows the new total, COD fee included,
 * before saving; for a paid InstaPay order, how much to send back.
 */
export function ManualDiscountForm({
  orderId,
  order,
  note,
  isAr,
}: {
  orderId: string;
  order: ManualDiscountOrder;
  note: string | null;
  isAr: boolean;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<ManualDiscountMode>("percent");
  const [value, setValue] = useState("");
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const egp = (n: number) => formatPriceEGP(n, isAr ? "ar" : "en");

  const current = Number(order.manual_discount ?? 0);
  const room = manualDiscountRoom(order);
  const typed = value.trim() === "" ? null : Number(value.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660)));
  const amount = typed === null ? null : manualDiscountAmount(mode, typed, order.subtotal);
  const tooMuch = amount !== null && amount > room;
  const preview = amount !== null && !tooMuch ? totalsWithManualDiscount(order, amount) : null;

  function save(next: { mode: ManualDiscountMode; value: number; note?: string }) {
    setMessage(null);
    startTransition(async () => {
      const r = await setManualDiscount({ orderId, ...next }).catch(
        (): ManualDiscountResult => ({ ok: false, reason: "unavailable" }),
      );
      if (r.ok) {
        setValue("");
        setReason("");
        const after = isAr ? `الإجمالي بقى ${egp(r.total)}.` : `The total is now ${egp(r.total)}.`;
        const money =
          r.refund > 0
            ? isAr
              ? ` الطلب اتدفع قبل كده: رجّع للعميل ${egp(r.refund)} على InstaPay.`
              : ` This order was already paid: send the customer ${egp(r.refund)} back on InstaPay.`
            : r.owed > 0
              ? isAr
                ? ` الطلب اتدفع قبل كده: العميل عليه ${egp(r.owed)} زيادة.`
                : ` This order was already paid: the customer owes ${egp(r.owed)} more.`
              : "";
        setMessage({ ok: true, text: after + money });
        router.refresh();
        return;
      }
      const text =
        r.reason === "too_much"
          ? isAr
            ? `الخصم أكبر من المنتجات. أقصى حاجة ${egp(r.room ?? room)}.`
            : `That's more than the products. The most is ${egp(r.room ?? room)}.`
          : r.reason === "locked"
            ? isAr
              ? "الطلب اتسلّم لشركة الشحن أو خلص، فمينفعش نغيّر سعره دلوقتي."
              : "The order is with the courier or finished, so its price can't change now."
            : r.reason === "changed"
              ? isAr
                ? "الطلب اتغيّر من مكان تاني في نفس الوقت. حدّث الصفحة وجرّب تاني."
                : "The order changed somewhere else meanwhile. Refresh and try again."
              : r.reason === "invalid"
                ? isAr
                  ? "اكتب رقم صحيح: النسبة من 1 لـ 100، والمبلغ بالجنيه من غير كسور."
                  : "Enter a valid number: a percentage from 1 to 100, or whole pounds."
                : isAr
                  ? "حصلت مشكلة وماتحفظش حاجة. جرّب تاني."
                  : "Something went wrong and nothing was saved. Try again.";
      setMessage({ ok: false, text });
    });
  }

  const tab = (m: ManualDiscountMode, label: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      aria-pressed={mode === m}
      className={cn(
        "rounded-full px-3 py-1 text-xs font-semibold transition",
        mode === m
          ? "bg-[var(--color-primary)] text-white"
          : "border border-[var(--color-border)] text-[var(--color-text)]",
      )}
    >
      {label}
    </button>
  );

  return (
    <section className="ms-auto w-full max-w-xs space-y-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 text-sm print:hidden">
      <p className="flex items-center gap-1.5 text-[10px] uppercase tracking-wider text-[var(--color-text-secondary)]">
        <BadgePercent className="h-3.5 w-3.5" />
        {isAr ? "خصم يدوي" : "Manual discount"}
      </p>

      {current > 0 && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 rounded-md bg-[var(--color-surface)] px-3 py-2 text-xs">
          <span>
            {isAr ? "عليه دلوقتي " : "Now "}
            <b>{egp(current)}</b>
            {note ? <span className="text-[var(--color-text-secondary)]"> · {note}</span> : null}
          </span>
          <button
            type="button"
            disabled={isPending}
            onClick={() => {
              if (window.confirm(isAr ? "تشيل الخصم اليدوي من الطلب؟" : "Remove the manual discount?")) {
                save({ mode: "amount", value: 0 });
              }
            }}
            className="text-xs font-medium text-[var(--color-error)] underline underline-offset-4 disabled:opacity-60"
          >
            {isAr ? "شيل الخصم" : "Remove"}
          </button>
        </div>
      )}

      <div className="flex gap-2">
        {tab("percent", isAr ? "نسبة %" : "Percent %")}
        {tab("amount", isAr ? "مبلغ ج.م" : "Amount EGP")}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (typed === null) return;
          save({ mode, value: typed, note: reason.trim() || undefined });
        }}
        className="space-y-2"
      >
        <input
          value={value}
          onChange={(e) => setValue(e.target.value)}
          inputMode="numeric"
          dir="ltr"
          placeholder={mode === "percent" ? "10" : "500"}
          aria-label={mode === "percent" ? (isAr ? "النسبة" : "Percent") : isAr ? "المبلغ" : "Amount"}
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
        />
        <input
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={MANUAL_DISCOUNT_NOTE_MAX}
          placeholder={isAr ? "السبب (ليك إنت بس): مثلًا كتب الكود غلط" : "Reason (only you see it): e.g. mistyped code"}
          className="w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-xs focus:border-[var(--color-accent)] focus:outline-none"
        />

        {typed !== null && (
          <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
            {amount === null
              ? isAr
                ? "اكتب رقم صحيح: النسبة من 1 لـ 100، والمبلغ بالجنيه من غير كسور."
                : "Enter a valid number: a percentage from 1 to 100, or whole pounds."
              : tooMuch
                ? isAr
                  ? `أكبر من المنتجات. أقصى خصم ${egp(room)}.`
                  : `More than the products. The most is ${egp(room)}.`
                : preview && (
                    <>
                      {isAr ? "الخصم " : "Discount "}
                      <b>{egp(amount)}</b>
                      {isAr ? " · الإجمالي الجديد " : " · new total "}
                      <b className="text-[var(--color-primary)]">{egp(preview.total)}</b>
                      {preview.codFee !== Number(order.cod_fee ?? 0) &&
                        (isAr
                          ? ` (رسوم التحصيل بقت ${egp(preview.codFee)})`
                          : ` (COD fee now ${egp(preview.codFee)})`)}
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
          disabled={isPending || amount === null || tooMuch}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--color-primary)] px-4 text-xs font-semibold text-white transition hover:bg-[var(--color-primary-light)] disabled:opacity-50"
        >
          {isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {current > 0 ? (isAr ? "غيّر الخصم" : "Change discount") : isAr ? "طبّق الخصم" : "Apply discount"}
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
