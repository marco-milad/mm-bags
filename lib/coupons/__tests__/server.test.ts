import { beforeEach, describe, expect, it, vi } from "vitest";

// A small stand-in for the tables, with the real unique indexes
// (coupons.code, coupons.phone, coupon_requests.phone) so the races behave
// like Postgres.
type Row = Record<string, unknown>;
type Table = "coupons" | "coupon_requests";
const UNIQUE: Record<Table, string[]> = { coupons: ["code", "phone"], coupon_requests: ["phone"] };

const state = {
  coupons: [] as Row[],
  coupon_requests: [] as Row[],
  orderPhones: [] as string[],
  has0033: true,
  /** Runs once, just before the next insert: a parallel request winning. */
  beforeInsert: null as null | (() => void),
  orFilters: [] as string[],
};

const missingColumn = { code: "42703", message: "column coupons.phone does not exist" };
const missingTable = { code: "PGRST205", message: "Could not find the table 'public.coupon_requests'" };

function query(table: Table) {
  const filters: [string, unknown][] = [];
  let write: { kind: "insert" | "update"; values: Row } | null = null;
  const run = () => {
    if (!state.has0033 && table === "coupon_requests") return { data: null, error: missingTable };
    if (!state.has0033 && (filters.some(([c]) => c === "phone") || write?.values.phone)) {
      return { data: null, error: missingColumn };
    }
    const rows = state[table];
    if (write?.kind === "insert") {
      const hook = state.beforeInsert;
      state.beforeInsert = null;
      hook?.();
      const defaults = table === "coupons" ? { used_at: null } : { status: "pending", coupon_id: null };
      const row: Row = { id: `${table}-${rows.length}`, ...defaults, ...write.values };
      if (rows.some((r) => UNIQUE[table].some((c) => r[c] === row[c]))) {
        return { data: null, error: { code: "23505", message: "duplicate key" } };
      }
      rows.push(row);
      return { data: row, error: null };
    }
    const row = rows.find((r) => filters.every(([k, v]) => r[k] === v)) ?? null;
    if (row && write) Object.assign(row, write.values);
    const coupon = state.coupons.find((c) => c.id === row?.coupon_id) ?? null;
    return { data: row && { ...row, coupon }, error: null };
  };
  const q = {
    select: () => q,
    insert: (values: Row) => ((write = { kind: "insert", values }), q),
    update: (values: Row) => ((write = { kind: "update", values }), q),
    eq: (c: string, v: unknown) => (filters.push([c, v]), q),
    is: (c: string, v: unknown) => (filters.push([c, v]), q),
    maybeSingle: async () => run(),
    single: async () => run(),
  };
  return q;
}

function ordersQuery() {
  let key = "";
  const q = {
    select: () => q,
    or: (f: string) => {
      state.orFilters.push(f);
      key = /\*(\d+)/.exec(f)?.[1] ?? "";
      return q;
    },
    neq: () => q,
    limit: async () => ({ data: state.orderPhones.filter((p) => p.endsWith(key)), error: null }),
  };
  return q;
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({
  getSupabaseAdminClient: () => ({
    from: (table: string) => (table === "orders" ? ordersQuery() : query(table as Table)),
  }),
}));

const { findUsableCoupon, firstOrderCodeFor, issueFirstOrderCoupon, phoneHasOrdered, submitCouponRequest } =
  await import("@/lib/coupons/server");

const PHONE = "1012345678";
const inDays = (d: number) => new Date(Date.now() + d * 86_400_000).toISOString();
const aCoupon = (over: Row = {}): Row => ({
  id: "c", code: "MM-ABC234", percent_off: 10, phone: PHONE, used_at: null, expires_at: inDays(5), ...over,
});

beforeEach(() => {
  Object.assign(state, {
    coupons: [], coupon_requests: [], orderPhones: [], has0033: true, beforeInsert: null, orFilters: [],
  });
  vi.restoreAllMocks();
});

describe("submitCouponRequest", () => {
  const from = { locale: "ar" as const, productId: null };

  it("files one request per number and issues no code", async () => {
    const first = await submitCouponRequest(PHONE, { locale: "en", productId: "p1" });
    expect(first).toEqual({ ok: true, state: "received", newId: "coupon_requests-0" });
    expect(state.coupon_requests[0]).toMatchObject({ phone: PHONE, locale: "en", product_id: "p1", status: "pending" });
    // Asking again: same answer, no second row, and no second email (newId).
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: true, state: "received", newId: null });
    expect(state.coupon_requests).toHaveLength(1);
    expect(state.coupons).toHaveLength(0);
  });

  it("two taps at the same moment still make one request", async () => {
    state.beforeInsert = () => state.coupon_requests.push({ id: "w", phone: PHONE, status: "pending", coupon_id: null });
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: true, state: "received", newId: null });
    expect(state.coupon_requests).toHaveLength(1);
  });

  it("says where an answered request stands", async () => {
    state.coupons.push(aCoupon());
    const request: Row = { id: "r", phone: PHONE, status: "approved", coupon_id: "c" };
    state.coupon_requests.push(request);
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: true, state: "ready" });
    state.coupons[0].used_at = inDays(-1);
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: false, reason: "used" });
    request.status = "rejected";
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: false, reason: "rejected" });
  });

  it("puts a number whose code expired back in the queue", async () => {
    state.coupons.push(aCoupon({ expires_at: inDays(-1) }));
    state.coupon_requests.push({ id: "r", phone: PHONE, status: "approved", coupon_id: "c", reviewed_at: inDays(-15) });
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: true, state: "received", newId: "r" });
    expect(state.coupon_requests).toHaveLength(1);
    expect(state.coupon_requests[0]).toMatchObject({ status: "pending", reviewed_at: null });
  });

  it("is unavailable, and says so once, before migration 0033", async () => {
    state.has0033 = false;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: false, reason: "unavailable" });
    expect(await submitCouponRequest(PHONE, from)).toEqual({ ok: false, reason: "unavailable" });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});

describe("issueFirstOrderCoupon", () => {
  it("issues one 14-day code per number and keeps it on a second approval", async () => {
    const a = await issueFirstOrderCoupon(PHONE, "marco");
    const b = await issueFirstOrderCoupon(PHONE, "marco");
    expect(a.ok).toBe(true);
    expect(b).toEqual(a);
    expect(state.coupons).toHaveLength(1);
    expect(state.coupons[0]).toMatchObject({
      phone: PHONE, source: "first_order", percent_off: 10, created_by: "marco",
    });
    const days = (Date.parse(state.coupons[0].expires_at as string) - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(14, 2);
  });

  it("renews an expired unused code in place", async () => {
    state.coupons.push(aCoupon({ expires_at: inDays(-1) }));
    expect(await issueFirstOrderCoupon(PHONE)).toEqual({ ok: true, id: "c", code: "MM-ABC234" });
    expect(state.coupons).toHaveLength(1);
    const days = (Date.parse(state.coupons[0].expires_at as string) - Date.now()) / 86_400_000;
    expect(days).toBeCloseTo(14, 2);
  });

  it("never revives a used code", async () => {
    state.coupons.push(aCoupon({ used_at: inDays(-2), expires_at: inDays(-1) }));
    expect(await issueFirstOrderCoupon(PHONE)).toEqual({ ok: false, reason: "used" });
  });

  it("returns the winner's code when a parallel approval got there first", async () => {
    state.beforeInsert = () => state.coupons.push(aCoupon({ id: "w", code: "MM-WWWWWW" }));
    expect(await issueFirstOrderCoupon(PHONE)).toEqual({ ok: true, id: "w", code: "MM-WWWWWW" });
    expect(state.coupons).toHaveLength(1);
  });

  it("draws another code when the random one is taken", async () => {
    const draws = [0, 0, 1]; // the first customer, then a collision, then a free one
    vi.spyOn(crypto, "getRandomValues").mockImplementation((a) => (a as Uint8Array).fill(draws.shift()!) as typeof a);
    expect(await issueFirstOrderCoupon("1112345678")).toMatchObject({ ok: true, code: "MM-AAAAAA" });
    expect(await issueFirstOrderCoupon(PHONE)).toMatchObject({ ok: true, code: "MM-BBBBBB" });
  });
});

describe("firstOrderCodeFor (the checkout button)", () => {
  it("offers only a code that checkout would accept right now", async () => {
    expect(await firstOrderCodeFor(PHONE)).toBeNull();
    state.coupons.push(aCoupon());
    expect(await firstOrderCodeFor(PHONE)).toBe("MM-ABC234");
    expect(await firstOrderCodeFor("1112345678")).toBeNull();
    state.coupons[0].expires_at = inDays(-1);
    expect(await firstOrderCodeFor(PHONE)).toBeNull();
    Object.assign(state.coupons[0], { expires_at: inDays(5), used_at: inDays(-1) });
    expect(await firstOrderCodeFor(PHONE)).toBeNull();
  });

  it("offers nothing to a number that already ordered, or before 0033", async () => {
    state.coupons.push(aCoupon());
    state.orderPhones.push("01012345678");
    expect(await firstOrderCodeFor(PHONE)).toBeNull();
    state.orderPhones = [];
    state.has0033 = false;
    expect(await firstOrderCodeFor(PHONE)).toBeNull();
  });
});

describe("findUsableCoupon", () => {
  const code = "MM-ABC234";

  it("applies the phone rules to first-order codes", async () => {
    state.coupons.push(aCoupon());
    expect(await findUsableCoupon(code, { phone: "01012345678" })).toEqual({
      ok: true,
      coupon: { code, percentOff: 10, phoneBound: true },
    });
    expect(await findUsableCoupon(code, { phone: "01112345678" })).toEqual({ ok: false, reason: "wrong_phone" });
    expect(await findUsableCoupon(code)).toEqual({ ok: false, reason: "wrong_phone" });
    state.orderPhones.push("01012345678");
    expect(await findUsableCoupon(code, { phone: "01012345678" })).toEqual({ ok: false, reason: "not_first_order" });
  });

  it("newsletter codes work with any number, for its first order only", async () => {
    state.has0033 = false; // older rows have no phone column: still fine
    state.coupons.push({ code, percent_off: 10, used_at: null, expires_at: inDays(5) });
    expect(await findUsableCoupon(code, { phone: "01112345678" })).toEqual({
      ok: true,
      coupon: { code, percentOff: 10, phoneBound: false },
    });
    // The same person used the first-order code on an earlier order.
    state.orderPhones.push("01012345678");
    expect(await findUsableCoupon(code, { phone: "01012345678" })).toEqual({ ok: false, reason: "not_first_order" });
    expect(state.orFilters.at(-1)).toContain("1012345678");
  });
});

describe("phoneHasOrdered", () => {
  it("looks at guest and account orders, and only ever puts digits in the filter", async () => {
    state.orderPhones.push("01012345678");
    expect(await phoneHasOrdered(PHONE)).toBe(true);
    expect(await phoneHasOrdered("1112345678")).toBe(false);
    expect(state.orFilters[0]).toBe(`guest_phone.like.*${PHONE},shipping_address->>phone.like.*${PHONE}`);
    expect(await phoneHasOrdered("1),id.not.is.null,(x")).toBeNull();
    expect(state.orFilters).toHaveLength(2);
  });
});
