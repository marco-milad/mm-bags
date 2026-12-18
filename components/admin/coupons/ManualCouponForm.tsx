"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, TicketPercent } from "lucide-react";
import { createManualCoupon, type ManualCouponResult } from "@/lib/admin/coupon-actions";
import {
  FIRST_ORDER_PERCENT_OFF,
  FIRST_ORDER_VALID_DAYS,
  MANUAL_DAYS_MAX,
  MANUAL_DAYS_MIN,
  MANUAL_PERCENT_MAX,
  MANUAL_PERCENT_MIN,
} from "@/lib/coupons/code";

type Refusal = Extract<ManualCouponResult, { ok: false }>["reason"];

const REFUSED: Record<Refusal, { ar: string; en: string }> = {
  invalid_phone: {
    ar: "رقم موبايل غير صحيح. لازم يكون 11 رقم ويبدأ بـ 010 / 011 / 012 / 015.",
    en: "Invalid mobile number. It should be 11 digits starting with 010 / 011 / 012 / 015.",
  },
  invalid_percent: {
    ar: `النسبة لازم تكون رقم من ${MANUAL_PERCENT_MIN} لـ ${MANUAL_PERCENT_MAX}.`,
    en: `The percentage must be a whole number from ${MANUAL_PERCENT_MIN} to ${MANUAL_PERCENT_MAX}.`,
  },
  invalid_days: {
    ar: `المدة لازم تكون من ${MANUAL_DAYS_MIN} لـ ${MANUAL_DAYS_MAX} يوم.`,
    en: `Validity must be ${MANUAL_DAYS_MIN} to ${MANUAL_DAYS_MAX} days.`,
  },
  not_first_order: {
    ar: "الرقم ده طلب من الموقع قبل كده، والكود لأول طلب بس، فمش هيشتغل معاه.",
    en: "This number has already ordered, and the code is for a first order only, so it wouldn't work.",
  },
  used: {
    ar: "الرقم ده أخد كود واستخدمه قبل كده.",
    en: "This number already had a code and used it.",
  },
  unavailable: {
    ar: "حصلت مشكلة وماتحفظش حاجة. حدّث الصفحة وجرّب تاني.",
    en: "Something went wrong and nothing was saved. Refresh and try again.",
  },
};

const field =
  "w-full rounded-md border border-[var(--color-border)] bg-[var(--color-bg)] px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none";

/** Owner types a mobile and his terms; the code's page opens with the WhatsApp buttons. */
export function ManualCouponForm({ isAr }: { isAr: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError(null);
    startTransition(async () => {
      const r = await createManualCoupon({
        phone: form.get("phone"),
        percent: form.get("percent"),
        days: form.get("days"),
        locale: form.get("locale"),
      }).catch((): ManualCouponResult => ({ ok: false, reason: "unavailable" }));
      if (r.ok) router.push(`/admin/coupons/${r.id}`);
      else setError(isAr ? REFUSED[r.reason].ar : REFUSED[r.reason].en);
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="max-w-md space-y-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-5"
    >
      <label className="block text-xs">
        <span className="mb-1 block text-[var(--color-text-secondary)]">
          {isAr ? "رقم موبايل العميل" : "Customer's mobile"}
        </span>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          dir="ltr"
          required
          autoComplete="off"
          placeholder="01012345678"
          className={field}
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block text-xs">
          <span className="mb-1 block text-[var(--color-text-secondary)]">
            {isAr ? "نسبة الخصم %" : "Discount %"}
          </span>
          <input
            name="percent"
            type="number"
            inputMode="numeric"
            dir="ltr"
            required
            min={MANUAL_PERCENT_MIN}
            max={MANUAL_PERCENT_MAX}
            step={1}
            defaultValue={FIRST_ORDER_PERCENT_OFF}
            className={field}
          />
        </label>
        <label className="block text-xs">
          <span className="mb-1 block text-[var(--color-text-secondary)]">
            {isAr ? "صالح كام يوم" : "Valid for (days)"}
          </span>
          <input
            name="days"
            type="number"
            inputMode="numeric"
            dir="ltr"
            required
            min={MANUAL_DAYS_MIN}
            max={MANUAL_DAYS_MAX}
            step={1}
            defaultValue={FIRST_ORDER_VALID_DAYS}
            className={field}
          />
        </label>
      </div>

      <fieldset className="text-xs">
        <legend className="mb-1 text-[var(--color-text-secondary)]">{isAr ? "لغة الرسالة" : "Message language"}</legend>
        <div className="flex gap-4 text-sm">
          <label className="inline-flex items-center gap-1.5">
            <input type="radio" name="locale" value="ar" defaultChecked />
            {isAr ? "عربي" : "Arabic"}
          </label>
          <label className="inline-flex items-center gap-1.5">
            <input type="radio" name="locale" value="en" />
            {isAr ? "إنجليزي" : "English"}
          </label>
        </div>
      </fieldset>

      <p className="text-xs leading-5 text-[var(--color-text-secondary)]">
        {isAr
          ? "الكود لأول طلب بس، بيشتغل مرة واحدة وبرقم الموبايل ده بس، على المنتجات من غير الشحن. لو الرقم عنده كود لسه ما استخدمهوش، نفس الكود هيتحدّث بالنسبة والمدة دول."
          : "The code is for a first order only, works once and only with this mobile, on the products (not shipping). If the number already has an unused code, that same code gets this percentage and validity."}
      </p>

      <button
        type="submit"
        disabled={isPending}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)] disabled:opacity-60"
      >
        {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <TicketPercent className="h-4 w-4" />}
        {isAr ? "طلّع الكود" : "Create the code"}
      </button>

      {error && (
        <p role="alert" className="text-xs text-[var(--color-error)]">
          {error}
        </p>
      )}
    </form>
  );
}
