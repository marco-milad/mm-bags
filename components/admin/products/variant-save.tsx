"use client";

import { createContext, useContext, useMemo, useRef } from "react";
import {
  saveVariant,
  type VariantActionResult,
} from "@/lib/admin/product-actions";

/**
 * Lets the product form's «حفظ التعديلات» also save the variant rows.
 *
 * Each variant row is its own <form> (see VariantsManager), so the big
 * save button never submitted them. The owner typed new prices into the
 * rows, pressed the big button and the prices never reached the site
 * (2026-12-27). Rows now register here; the product form asks the hub
 * to save every row that differs from what was loaded, before it saves
 * the product itself.
 */
export type VariantRowHandle = {
  /** FormData for the row if it has unsaved edits, otherwise null. */
  collect: () => FormData | null;
  /** Shows the result of a bulk save on the row itself. */
  report: (result: VariantActionResult) => void;
};

type VariantSaveApi = {
  register: (key: string, handle: VariantRowHandle) => () => void;
  saveDirty: () => Promise<{ saved: number; failed: number }>;
};

const VariantSaveContext = createContext<VariantSaveApi | null>(null);

export function VariantSaveProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const rows = useRef(new Map<string, VariantRowHandle>());
  const api = useMemo<VariantSaveApi>(
    () => ({
      register(key, handle) {
        rows.current.set(key, handle);
        return () => {
          if (rows.current.get(key) === handle) rows.current.delete(key);
        };
      },
      async saveDirty() {
        let saved = 0;
        let failed = 0;
        // Map order = registration order = table order (add row last).
        // Sequential on purpose: one write at a time, errors map 1:1.
        for (const handle of Array.from(rows.current.values())) {
          const fd = handle.collect();
          if (!fd) continue;
          let result: VariantActionResult;
          try {
            result = await saveVariant(undefined, fd);
          } catch (err) {
            result = {
              ok: false,
              error: err instanceof Error ? err.message : String(err),
            };
          }
          handle.report(result);
          if (result.ok) saved++;
          else failed++;
        }
        return { saved, failed };
      },
    }),
    [],
  );
  return (
    <VariantSaveContext.Provider value={api}>
      {children}
    </VariantSaveContext.Provider>
  );
}

/** Null outside a provider (the "new product" page has no variants). */
export function useVariantSave(): VariantSaveApi | null {
  return useContext(VariantSaveContext);
}

/**
 * True when any submittable control of the form differs from what was
 * loaded. Uses the DOM defaults, which React keeps in step with the
 * `defaultValue` / `defaultChecked` props after every refresh. A
 * controlled checkbox has no reliable default, so it carries its saved
 * state in `data-saved-checked`.
 */
export function isFormDirty(form: HTMLFormElement): boolean {
  for (const el of Array.from(form.elements)) {
    if (el instanceof HTMLInputElement) {
      if (el.type === "hidden" || el.disabled) continue;
      if (el.type === "checkbox" || el.type === "radio") {
        const saved =
          el.dataset.savedChecked !== undefined
            ? el.dataset.savedChecked === "1"
            : el.defaultChecked;
        if (el.checked !== saved) return true;
      } else if (el.type === "color") {
        // value is sanitised to lowercase, the default keeps the DB case.
        if (el.value.toLowerCase() !== el.defaultValue.toLowerCase())
          return true;
      } else if (el.value !== el.defaultValue) {
        return true;
      }
    } else if (el instanceof HTMLTextAreaElement) {
      if (!el.disabled && el.value !== el.defaultValue) return true;
    }
  }
  return false;
}
