"use client";

import type { AnchorHTMLAttributes } from "react";
import { flush, track } from "@/lib/analytics/track";
import { mkContact } from "@/lib/analytics/marketing";

/** Which button was tapped — the dashboard groups clicks by it. */
export type WhatsAppPlacement =
  | "fab"
  | "product"
  | "catalog"
  | "home_hero"
  | "footer"
  | "menu"
  | "faq"
  | "contact"
  | "order"
  | "tracking"
  | "instapay"
  | "policy";

/**
 * A wa.me link to the store that counts the tap (event `whatsapp_click`).
 * Use it for every storefront link to our own number. Flushes at once: the
 * tap usually leaves the page for the WhatsApp app.
 */
export function WhatsAppLink({
  placement,
  productId,
  onClick,
  children,
  ...anchor
}: Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
  href: string;
  placement: WhatsAppPlacement;
  productId?: string;
}) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      {...anchor}
      onClick={(e) => {
        track({ name: "whatsapp_click", listId: placement, productId });
        void flush();
        mkContact(placement, productId);
        onClick?.(e);
      }}
    >
      {children}
    </a>
  );
}
