"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, X } from "lucide-react";
import { approveCouponRequest, rejectCouponRequest, type ReviewResult } from "@/lib/admin/coupon-actions";

const REFUSED: Record<Extract<ReviewResult, { ok: false }>["reason"], { ar: string; en: string }> = {
  not_first_order: {
    ar: "الرقم ده طلب من الموقع قبل كده، فالكود مش هيشتغل معاه.",
    en: "This number has already ordered, so the code wouldn't work for it.",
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

/** Approve (issue or renew the code) and, while it's still waiting, reject. */
export function ReviewButtons({
  id,
  approveLabel,
  canReject,
  isAr,
}: {
  id: string;
  approveLabel: string;
  canReject: boolean;
  isAr: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const run = (action: (id: string) => Promise<ReviewResult>) => {
    setError(null);
    startTransition(async () => {
      const r = await action(id).catch((): ReviewResult => ({ ok: false, reason: "unavailable" }));
      if (!r.ok) setError(isAr ? REFUSED[r.reason].ar : REFUSED[r.reason].en);
    });
  };

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => run(approveCouponRequest)}
          disabled={isPending}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)] disabled:opacity-60"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
          {approveLabel}
        </button>
        {canReject && (
          <button
            type="button"
            onClick={() => run(rejectCouponRequest)}
            disabled={isPending}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--color-border)] px-5 text-sm font-semibold text-[var(--color-text)] transition hover:border-[var(--color-error)] hover:text-[var(--color-error)] disabled:opacity-60"
          >
            <X className="h-4 w-4" />
            {isAr ? "ارفض" : "Reject"}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-[var(--color-error)]">
          {error}
        </p>
      )}
    </div>
  );
}
