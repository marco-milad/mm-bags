"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import type { Locale } from "@/lib/i18n-config";
import { requestFirstOrderCoupon } from "@/lib/coupons/actions";
import {
  COUPON_REPLY_HOURS,
  FIRST_ORDER_PERCENT_OFF,
  firstOrderRefusalText,
  normalizeMobile,
  type FirstOrderRefusal,
} from "@/lib/coupons/code";
import { TurnstileWidget, useTurnstile } from "@/components/security/Turnstile";
import { cn } from "@/lib/utils";
import { rememberRequest, useRequestedCoupon } from "./useRequestedCoupon";

/**
 * "First time ordering? Get 10% off": the shopper leaves their mobile, the
 * request lands in /admin/coupons, and the owner answers on WhatsApp within
 * 24 hours. No code is ever shown here, and it is never a popup.
 *
 * Not for checkout: offering it there would only be a price cut for people
 * who are already buying. Checkout just lets an approved number use its code
 * (CouponField).
 *
 * `section` is a homepage section with the form open. `card` sits in the
 * product page's buy column and opens on tap, so it doesn't compete with
 * the order buttons above it.
 */
export function FirstOrderCoupon({
  locale,
  variant = "card",
  productId = null,
}: {
  locale: Locale;
  variant?: "card" | "section";
  /** The product page it's shown on, so the owner sees what they liked. */
  productId?: string | null;
}) {
  const isAr = locale === "ar";
  const section = variant === "section";
  const inputId = useId();
  const hintId = useId();
  const errorId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const answerRef = useRef<HTMLDivElement>(null);
  const human = useTurnstile();

  const askedBefore = useRequestedCoupon();
  const [answer, setAnswer] = useState<{ state: "received" | "ready"; phone: string } | null>(null);
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<FirstOrderRefusal | null>(null);
  const [isPending, startTransition] = useTransition();

  // The form (and the focused button in it) is gone once the answer arrives:
  // move the focus to the answer, which also has screen readers read it.
  useEffect(() => {
    if (answer) answerRef.current?.focus();
  }, [answer]);

  const fail = (reason: FirstOrderRefusal) => {
    setError(reason);
    inputRef.current?.focus();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isPending) return;
    const mobile = normalizeMobile(phone);
    if (!mobile) return fail("invalid_phone");
    setError(null);
    startTransition(async () => {
      const token = await human.getToken();
      if (human.blocked(token)) {
        human.reset();
        return fail("human_check");
      }
      const r = await requestFirstOrderCoupon(mobile, { locale, productId }, token).catch(() => null);
      human.reset();
      if (!r?.ok) return fail(r?.reason ?? "unavailable");
      rememberRequest(true);
      setAnswer({ state: r.state, phone: mobile });
    });
  };

  // A typo in the number would otherwise leave them waiting for a reply
  // that went to someone else.
  const changeNumber = () => {
    rememberRequest(false);
    setAnswer(null);
    setPhone("");
    setOpen(true);
    human.activate();
  };

  const Heading = section ? "h2" : "p";
  const title = (
    <div className="min-w-0">
      <p className={cn("leading-5 text-[var(--color-text-secondary)]", section ? "text-sm" : "text-xs")}>
        {isAr ? "أول مرة تطلب من M.M Bags؟" : "First time ordering from M.M Bags?"}
      </p>
      <Heading
        className={cn(
          "font-semibold text-[var(--color-text)]",
          section ? "font-display mt-1 text-2xl leading-tight md:text-3xl" : "mt-0.5 text-sm leading-6",
        )}
      >
        {isAr
          ? `خد خصم ${FIRST_ORDER_PERCENT_OFF}% على أول طلب`
          : `Get ${FIRST_ORDER_PERCENT_OFF}% off your first order`}
      </Heading>
      {section && (
        <p className="mt-2 text-sm leading-6 text-[var(--color-text-secondary)]">
          {isAr
            ? `سيب رقم موبايلك، وهنرد عليك على واتساب خلال ${COUPON_REPLY_HOURS} ساعة.`
            : `Leave your mobile number and we'll reply on WhatsApp within ${COUPON_REPLY_HOURS} hours.`}
        </p>
      )}
    </div>
  );

  const asked = answer || (askedBefore && !open);
  const message = asked && (
    <div
      ref={answerRef}
      tabIndex={-1}
      className={cn("flex items-start gap-3 focus:outline-none", !section && "min-h-22 max-[379px]:min-h-27")}
    >
      <span className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)]">
        <Check className="h-4 w-4" aria-hidden />
      </span>
      <div className="min-w-0">
        <p className={cn("font-semibold leading-6 text-[var(--color-text)]", section ? "text-base" : "text-sm")}>
          {answer?.state === "ready"
            ? isAr
              ? "كودك جاهز"
              : "Your code is ready"
            : isAr
              ? "طلبك وصلنا"
              : "We've got your request"}
        </p>
        <p
          className={cn(
            "mt-0.5 text-[var(--color-text-secondary)]",
            section ? "text-sm leading-6" : "text-xs leading-5",
          )}
        >
          {answer?.state === "ready" ? (
            isAr ? (
              <>اكتب نفس الرقم في صفحة الدفع، وهتلاقي زرار «استخدم كودك».</>
            ) : (
              <>Enter the same number at checkout and you&apos;ll see a &ldquo;Use your code&rdquo; button.</>
            )
          ) : (
            <>
              {isAr
                ? `هنرد عليك على واتساب خلال ${COUPON_REPLY_HOURS} ساعة`
                : `We'll reply on WhatsApp within ${COUPON_REPLY_HOURS} hours`}
              {answer && (
                <>
                  {isAr ? " على رقم " : " on "}
                  <span dir="ltr" className="font-medium text-[var(--color-text)]">
                    {answer.phone}
                  </span>
                </>
              )}
              {isAr
                ? ". ولما الكود يطلع، هتلاقيه كمان في صفحة الدفع لما تكتب نفس الرقم."
                : ". Once your code is ready, you'll also find it at checkout when you enter the same number."}
            </>
          )}{" "}
          <button
            type="button"
            onClick={changeNumber}
            // Negative margin: a 44px target without a taller line.
            className="-my-3.5 inline-flex min-h-11 items-center font-medium text-[var(--color-primary)] underline underline-offset-4"
          >
            {isAr ? "غيّر الرقم" : "Change number"}
          </button>
        </p>
      </div>
    </div>
  );

  const form = (
    <form onSubmit={submit} onFocusCapture={human.activate} noValidate>
      <label htmlFor={inputId} className="block text-sm font-medium text-[var(--color-text)]">
        {isAr ? "رقم موبايلك (عليه واتساب)" : "Your mobile number (with WhatsApp)"}
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          ref={inputRef}
          id={inputId}
          name="first-order-phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          // Only when a button just above opened the form: focusing the
          // always-open homepage one would scroll the page to it.
          autoFocus={open}
          placeholder="01012345678"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          readOnly={isPending}
          aria-invalid={!!error}
          aria-describedby={error ? `${errorId} ${hintId}` : hintId}
          className={cn(
            "min-h-11 min-w-0 flex-1 rounded-lg border bg-[var(--color-bg)] px-3 text-base transition focus:outline-none focus:ring-2 focus:ring-[var(--color-accent)] md:text-sm",
            error ? "border-[var(--color-error)]" : "border-[var(--color-border)]",
          )}
        />
        <button
          type="submit"
          aria-disabled={isPending}
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[var(--color-primary)] px-5 text-sm font-semibold text-white transition hover:bg-[var(--color-primary-light)] aria-disabled:opacity-70"
        >
          {isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {isAr ? "اطلب الخصم" : "Get my discount"}
        </button>
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 text-xs leading-5 text-[var(--color-error)]">
          {firstOrderRefusalText(error, isAr)}
        </p>
      )}
      <p id={hintId} className="mt-2 text-xs leading-5 text-[var(--color-text-secondary)]">
        {isAr
          ? "الكود بيشتغل لأول طلب وبنفس الرقم. ممكن نفكّرك بيه مرة واحدة قبل ما ينتهي."
          : "The code works on your first order, with the same number. We may remind you once before it expires."}
      </p>
      <TurnstileWidget locale={locale} control={human} action="first-order-coupon" />
    </form>
  );

  const panel = "border border-[var(--color-border)] bg-[var(--color-surface)]";
  if (section) {
    return (
      <section className="px-6 py-6 md:px-12 md:py-8">
        <div
          className={cn(
            panel,
            "mx-auto grid max-w-[1200px] gap-6 rounded-[18px] px-6 py-8 md:grid-cols-2 md:items-center md:gap-12 md:px-14 md:py-10",
          )}
        >
          {title}
          {/* Fixed floor: the message replaces the form after hydration for
              someone who already asked, and must not move the page. */}
          <div className="flex min-h-33 flex-col justify-center">{message || form}</div>
        </div>
      </section>
    );
  }
  return (
    <div className={cn(panel, "w-full max-w-[480px] rounded-xl p-4")}>
      {message ||
        (open ? (
          <>
            {title}
            <div className="mt-3">{form}</div>
          </>
        ) : (
          <div className="flex min-h-22 items-center justify-between gap-3 max-[379px]:min-h-27">
            {title}
            <button
              type="button"
              onClick={() => {
                setOpen(true);
                human.activate();
              }}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-full border border-[var(--color-primary)] px-5 text-sm font-semibold text-[var(--color-primary)] transition hover:bg-[var(--color-primary)]/5"
            >
              {isAr ? "اطلب الخصم" : "Get my discount"}
            </button>
          </div>
        ))}
    </div>
  );
}
