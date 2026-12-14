import type { CouponRequestState } from "@/lib/coupons/code";
import { cn } from "@/lib/utils";

const STATES: Record<CouponRequestState, { ar: string; en: string; cls: string }> = {
  pending: {
    ar: "مستني ردك",
    en: "Waiting for you",
    cls: "bg-[var(--color-warning)]/15 text-[var(--color-warning)]",
  },
  ready: {
    ar: "الكود شغال",
    en: "Code active",
    cls: "bg-[var(--color-accent)]/15 text-[var(--color-accent-dark)]",
  },
  used: {
    ar: "اشترى بيه",
    en: "Used on an order",
    cls: "bg-[var(--color-success)]/15 text-[var(--color-success)]",
  },
  expired: {
    ar: "الكود انتهى",
    en: "Expired",
    cls: "bg-[var(--color-surface-2)] text-[var(--color-text-secondary)]",
  },
  rejected: {
    ar: "مرفوض",
    en: "Rejected",
    cls: "bg-[var(--color-error)]/15 text-[var(--color-error)]",
  },
};

export const COUPON_REQUEST_STATES = Object.keys(STATES) as CouponRequestState[];

export function requestStateLabel(state: CouponRequestState, isAr: boolean): string {
  return isAr ? STATES[state].ar : STATES[state].en;
}

export function RequestStateBadge({
  state,
  isAr,
  children,
}: {
  state: CouponRequestState;
  isAr: boolean;
  children?: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        STATES[state].cls,
      )}
    >
      {requestStateLabel(state, isAr)}
      {children}
    </span>
  );
}
