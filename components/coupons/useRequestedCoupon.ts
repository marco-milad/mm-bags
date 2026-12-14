"use client";

import { useMemo, useSyncExternalStore } from "react";
import { isRecentRequest } from "@/lib/coupons/code";

/** Holds only the time of the request (ISO), never the phone number. */
const KEY = "mm-coupon-request:v1";
/** Same-tab changes: the browser's own "storage" event only reaches other tabs. */
const CHANGED = "mm-coupon-request";

// Storage can throw (blocked cookies, full quota). The request is in the
// database anyway, so losing this note only shows the offer again.
function read(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

/** Remembers that this browser asked for the discount, or forgets it. */
export function rememberRequest(asked: boolean): void {
  try {
    if (asked) localStorage.setItem(KEY, new Date().toISOString());
    else localStorage.removeItem(KEY);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

/** Null during SSR and hydration, so the first render always matches. */
const readOnServer = () => null;

/** Did this browser ask for the first-order discount recently? */
export function useRequestedCoupon(): boolean {
  const at = useSyncExternalStore(subscribe, read, readOnServer);
  return useMemo(() => isRecentRequest(at), [at]);
}
