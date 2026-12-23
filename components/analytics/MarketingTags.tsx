"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import {
  clearMarketingCookiesWithoutConsent,
  metaPageView,
  startMarketing,
} from "@/lib/analytics/marketing";

/**
 * Starts Google Analytics + Meta Pixel for a visitor who already accepted —
 * after the page has finished loading and the main thread is idle, so the
 * tags never compete with the first paint on a mid-range phone. (A visitor
 * who accepts on the banner starts them from there, at once.)
 *
 * Without consent this component does nothing at all; see marketing.ts.
 */
export function MarketingTags() {
  const pathname = usePathname();

  useEffect(() => {
    clearMarketingCookiesWithoutConsent();
    let cancelled = false;
    let idleId: number | undefined;
    const go = () => {
      if (cancelled) return;
      const idle = window.requestIdleCallback;
      if (idle) idleId = idle(() => startMarketing(), { timeout: 4000 });
      else setTimeout(() => startMarketing(), 1500);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
    return () => {
      cancelled = true;
      window.removeEventListener("load", go);
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
    };
  }, []);

  // One Meta PageView per route; a no-op until the tags have started.
  useEffect(() => {
    metaPageView();
  }, [pathname]);

  return null;
}
