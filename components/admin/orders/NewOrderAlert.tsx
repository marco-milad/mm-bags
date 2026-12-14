"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BellRing, X } from "lucide-react";
import type { OrderWatch } from "@/app/api/admin/orders/watch/route";
import { formatPriceEGP } from "@/lib/utils";

const POLL_MS = 60_000;

/** Something that just came in, as the banner and the desktop alert show it. */
export type Arrival = { id: string; title: string; detail: string; href: string };

/**
 * Watches for new online orders and discount requests while any admin page
 * is open. Returns how many wait for an answer (sidebar badges) and the
 * newest one that arrived since the page opened (banner). This is the
 * in-dashboard half; the phone alert is lib/notifications/owner-alert.ts.
 */
export function useOrderWatch(isAr: boolean): {
  pendingOrders: number;
  pendingCoupons: number;
  fresh: Arrival | null;
  dismiss: () => void;
} {
  const [pending, setPending] = useState({ orders: 0, coupons: 0 });
  const [fresh, setFresh] = useState<Arrival | null>(null);
  // Newest already seen; undefined until the first answer, so what was there
  // before the page opened is never announced.
  const seen = useRef<{ order: string; coupon: string } | undefined>(undefined);

  useEffect(() => {
    let stopped = false;
    const check = async () => {
      try {
        const res = await fetch("/api/admin/orders/watch", { cache: "no-store" });
        if (!res.ok || stopped) return;
        const data = (await res.json()) as OrderWatch;
        if (stopped) return;
        setPending({ orders: data.pending, coupons: data.coupons.pending });
        const { latest: order } = data;
        const { latest: coupon } = data.coupons;
        const last = seen.current;
        // Both in the same minute: the order wins, the badge shows the other.
        let arrival: Arrival | null = null;
        if (last && order && order.createdAt > last.order) {
          arrival = {
            id: order.id,
            title: isAr ? "طلب جديد وصل" : "New order",
            detail: `${order.orderNumber} · ${formatPriceEGP(order.total)}`,
            href: `/admin/orders/${order.id}`,
          };
        } else if (last && coupon && coupon.createdAt > last.coupon) {
          arrival = {
            id: coupon.id,
            title: isAr ? "طلب كود خصم جديد" : "New discount request",
            detail: isAr ? "العميل مستني ردك على واتساب" : "Waiting for your reply on WhatsApp",
            href: `/admin/coupons/${coupon.id}`,
          };
        }
        if (arrival) {
          setFresh(arrival);
          chime();
          notifyDesktop(arrival);
        }
        // Never backwards: once the newest request is answered, an older one
        // becomes the "latest" waiting again.
        seen.current = {
          order: later(last?.order, order?.createdAt),
          coupon: later(last?.coupon, coupon?.createdAt),
        };
      } catch {
        // Offline or a deploy in progress: try again next minute.
      }
    };
    void check();
    const timer = setInterval(check, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [isAr]);

  return {
    pendingOrders: pending.orders,
    pendingCoupons: pending.coupons,
    fresh,
    dismiss: () => setFresh(null),
  };
}

/** The later of two ISO times; "" when there is neither. */
function later(a = "", b = ""): string {
  return a > b ? a : b;
}

/** Two short tones; silently skipped when the browser blocks sound. */
function chime() {
  try {
    const ctx = new AudioContext();
    [880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.18;
      gain.gain.setValueAtTime(0.15, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.35);
    });
    setTimeout(() => void ctx.close(), 1500);
  } catch {
    // No audio support.
  }
}

function notifyDesktop(arrival: Arrival) {
  try {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const n = new Notification(`${arrival.title} — M.M Bags`, { body: arrival.detail, tag: arrival.id });
    n.onclick = () => {
      window.focus();
      location.href = arrival.href;
    };
  } catch {
    // Android Chrome only allows notifications from a service worker.
  }
}

/** Banner for the order or discount request that just came in. */
export function ArrivalBanner({
  arrival,
  isAr,
  onDismiss,
}: {
  arrival: Arrival;
  isAr: boolean;
  onDismiss: () => void;
}) {
  return (
    <div
      role="alert"
      className="fixed inset-x-3 bottom-4 z-[60] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-[var(--color-primary)] px-4 py-3 text-white shadow-2xl print:hidden"
    >
      <BellRing className="h-5 w-5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-semibold">{arrival.title}</p>
        <p className="text-xs opacity-90">{arrival.detail}</p>
      </div>
      <Link
        href={arrival.href}
        onClick={onDismiss}
        className="inline-flex min-h-10 items-center rounded-full bg-white px-4 text-xs font-semibold text-[var(--color-primary)]"
      >
        {isAr ? "افتح الطلب" : "Open"}
      </Link>
      <button
        type="button"
        onClick={onDismiss}
        aria-label={isAr ? "إخفاء" : "Dismiss"}
        className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

/** Asks the browser for permission; hidden once decided or unsupported. */
export function EnableDesktopAlerts({ isAr }: { isAr: boolean }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only permission state
    setShow(typeof Notification !== "undefined" && Notification.permission === "default");
  }, []);
  if (!show) return null;
  return (
    <button
      type="button"
      onClick={async () => {
        await Notification.requestPermission();
        setShow(false);
      }}
      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] px-4 py-2 text-xs font-semibold text-[var(--color-text)] transition hover:border-[var(--color-accent)]"
    >
      <BellRing className="h-3.5 w-3.5" />
      {isAr ? "فعّل إشعار الطلبات على الجهاز ده" : "Enable order alerts on this device"}
    </button>
  );
}
