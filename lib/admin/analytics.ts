import "server-only";

import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/admin/auth";
import {
  computeFunnel,
  EMPTY_FUNNEL_RAW,
  type Funnel,
  type FunnelRaw,
} from "@/lib/analytics/funnel";

export type { Funnel } from "@/lib/analytics/funnel";

/**
 * Admin read layer for analytics.
 *
 * requireAdmin() runs BEFORE the admin client is constructed in every one of
 * these. The service-role client bypasses RLS entirely, so that call is the
 * only thing standing between a logged-out visitor and the whole event log.
 */

export type OverviewSeriesPoint = {
  date: string;
  visitors: number;
  sessions: number;
  page_views: number;
  searches: number;
};

export type Overview = {
  visitors: number;
  newVisitors: number;
  sessions: number;
  pageViews: number;
  productOpens: number;
  searches: number;
  zeroResults: number;
  zeroResultRate: number;
  /** raw ÷ settled searches. Null when there were no searches. */
  collapseRatio: number | null;
  series: OverviewSeriesPoint[];
};

export type LiveEvent = {
  visitor: string;
  name: string;
  path: string | null;
  locale: string | null;
  device_type: string | null;
  query_raw: string | null;
  result_count: number | null;
  occurred_at: string;
};

export type Live = {
  activeNow: number;
  events: LiveEvent[];
  /** When this was read (ISO). "12s ago" counts from here, so the server
   *  render and the browser's first render print the same text. */
  asOf: string;
};

export type RangeKey = "7d" | "30d" | "all";

export function rangeToDates(range: RangeKey): { from: Date; to: Date } {
  const to = new Date();
  if (range === "all") return { from: new Date("2020-01-01T00:00:00Z"), to };
  const days = range === "7d" ? 7 : 30;
  return { from: new Date(to.getTime() - days * 24 * 60 * 60 * 1000), to };
}

/**
 * The equally long window immediately before the selected one (e.g. the 7 days
 * before "last 7 days"), for period-over-period deltas. "All time" has no
 * previous window.
 */
export function previousWindow(range: RangeKey): { from: Date; to: Date } | null {
  if (range === "all") return null;
  const { from, to } = rangeToDates(range);
  const span = to.getTime() - from.getTime();
  return { from: new Date(from.getTime() - span), to: from };
}

export async function getOverview(range: RangeKey = "30d"): Promise<Overview> {
  await requireAdmin();
  const { from, to } = rangeToDates(range);
  return overviewBetween(from, to);
}

/** Same metrics for the previous window, or null for "all time". */
export async function getPreviousOverview(range: RangeKey): Promise<Overview | null> {
  await requireAdmin();
  const w = previousWindow(range);
  return w ? overviewBetween(w.from, w.to) : null;
}

async function overviewBetween(from: Date, to: Date): Promise<Overview> {
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated
    // types predate migration 0018; see lib/analytics/db.ts for the same note.
    "analytics_overview" as any,
    { p_from: from.toISOString(), p_to: to.toISOString() } as any,
  );
  if (error) throw new Error(`analytics_overview failed: ${error.message}`);
  return data as unknown as Overview;
}

export async function getLive(): Promise<Live> {
  await requireAdmin();
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "analytics_live" as any,
  );
  if (error) throw new Error(`analytics_live failed: ${error.message}`);
  return { ...(data as unknown as Omit<Live, "asOf">), asOf: new Date().toISOString() };
}

export type DemandRow = {
  id: string;
  slug: string;
  name_ar: string;
  name_en: string;
  impressions: number;
  clicks: number;
  opens: number;
  /** Sessions that added this product to the cart (migration 0024). */
  carts: number;
  orders: number;
  /**
   * Derived here, not in SQL, and null rather than zero when the denominator
   * is zero. "No data" and "nobody bought" are different answers and the table
   * must render — for one and 0% for the other; swapping them invents a
   * finding that was never measured.
   */
  ctr: number | null;
  openToOrder: number | null;
};

const round1 = (v: number) => Math.round(v * 10) / 10;

export async function getProductDemand(range: RangeKey = "30d"): Promise<DemandRow[]> {
  await requireAdmin();
  const { from, to } = rangeToDates(range);
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "analytics_product_demand" as any,
    { p_from: from.toISOString(), p_to: to.toISOString(), p_limit: 50 } as any,
  );
  if (error) throw new Error(`analytics_product_demand failed: ${error.message}`);
  const rows = (data ?? []) as unknown as Omit<DemandRow, "ctr" | "openToOrder">[];
  return rows.map((r) => ({
    ...r,
    // Absent until migration 0024 is applied.
    carts: r.carts ?? 0,
    ctr: r.impressions ? round1((100 * r.clicks) / r.impressions) : null,
    openToOrder: r.opens ? round1((100 * r.orders) / r.opens) : null,
  }));
}

export type TermRow = {
  query_norm: string;
  sample_raw: string | null;
  searches: number;
};

export type TopTermRow = TermRow & {
  zero_results: number;
  clicks: number;
  top_product_slug: string | null;
  top_product_ar: string | null;
  top_product_en: string | null;
};

export type SearchReport = {
  topTerms: TopTermRow[];
  /**
   * Queried INDEPENDENTLY of topTerms, never filtered out of it. A term nobody
   * finds is rarely also a term everybody searches, so deriving these from the
   * top-N slice truncates away exactly the rows worth acting on.
   */
  zeroTerms: TermRow[];
  noClickTerms: TermRow[];
};

export async function getSearchReport(range: RangeKey = "30d"): Promise<SearchReport> {
  await requireAdmin();
  const { from, to } = rangeToDates(range);
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "analytics_search_report" as any,
    { p_from: from.toISOString(), p_to: to.toISOString(), p_limit: 20 } as any,
  );
  if (error) throw new Error(`analytics_search_report failed: ${error.message}`);
  return data as unknown as SearchReport;
}

export type Acquisition = {
  /** Sessions grouped by acquisition channel (landing touch). */
  channels: { channel: string; sessions: number }[];
  /** Top UTM sources by sessions. */
  sources: { source: string; sessions: number }[];
  /** Top UTM campaigns by sessions. */
  campaigns: { campaign: string; sessions: number }[];
  /** Top countries by distinct visitors. */
  countries: { country: string; visitors: number }[];
  browsers: { browser: string; visitors: number }[];
  os: { os: string; visitors: number }[];
  devices: { device: string; visitors: number }[];
};

export async function getAcquisition(range: RangeKey = "30d"): Promise<Acquisition> {
  await requireAdmin();
  const empty: Acquisition = {
    channels: [],
    sources: [],
    campaigns: [],
    countries: [],
    browsers: [],
    os: [],
    devices: [],
  };
  const { from, to } = rangeToDates(range);
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "analytics_acquisition" as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { p_from: from.toISOString(), p_to: to.toISOString(), p_limit: 10 } as any,
  );
  if (error) {
    // The acquisition RPC ships in migration 0023. If the code is deployed
    // before that migration is applied, degrade to an empty (hidden) section
    // instead of throwing and taking the whole analytics page down.
    console.warn("[analytics] acquisition unavailable:", error.message);
    return empty;
  }
  return (data as unknown as Acquisition) ?? empty;
}

// ─── Reach / paths / retention (migration 0030) ─────────────────────
// All three degrade to an empty result if the migration hasn't been applied,
// so the rest of the dashboard keeps working.

export type Reach = {
  trackedPageViews: number;
  trackedVisits: number;
  /** Cookieless counts from visitors who declined or didn't answer. */
  anonPageViews: number;
  anonVisits: number;
  anonProductViews: number;
  anonAddToCart: number;
  consentAccepted: number;
  consentRejected: number;
  anonChannels: { channel: string; visits: number }[];
  anonDevices: { device: string; visits: number }[];
};

export const EMPTY_REACH: Reach = {
  trackedPageViews: 0,
  trackedVisits: 0,
  anonPageViews: 0,
  anonVisits: 0,
  anonProductViews: 0,
  anonAddToCart: 0,
  consentAccepted: 0,
  consentRejected: 0,
  anonChannels: [],
  anonDevices: [],
};

export type Paths = {
  visits: number;
  singlePage: number;
  pagesPerVisit: number | null;
  entries: { page: string; visits: number }[];
  pages: { page: string; views: number; exits: number }[];
  moves: { from_page: string; to_page: string; moves: number }[];
};

const EMPTY_PATHS: Paths = { visits: 0, singlePage: 0, pagesPerVisit: null, entries: [], pages: [], moves: [] };

export type Retention = {
  cohorts: {
    week: string;
    visitors: number;
    w1: number;
    w2: number;
    w3: number;
    w4: number;
    /** Whole weeks since the cohort started — later columns haven't happened yet. */
    weeksElapsed: number;
  }[];
  visitors: number;
  returning: number;
  purchases: number;
  returningPurchases: number;
};

const EMPTY_RETENTION: Retention = { cohorts: [], visitors: 0, returning: 0, purchases: 0, returningPurchases: 0 };

async function rangeRpc<T>(fn: string, range: RangeKey, extra: Record<string, unknown>, empty: T): Promise<T> {
  await requireAdmin();
  const { from, to } = rangeToDates(range);
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generated types predate 0030
    fn as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { p_from: from.toISOString(), p_to: to.toISOString(), ...extra } as any,
  );
  if (error) {
    console.warn(`[analytics] ${fn} unavailable:`, error.message);
    return empty;
  }
  return { ...empty, ...((data as unknown as T) ?? {}) };
}

export const getReach = (range: RangeKey = "30d") => rangeRpc("analytics_reach", range, {}, EMPTY_REACH);
export const getPaths = (range: RangeKey = "30d") => rangeRpc("analytics_paths", range, { p_limit: 10 }, EMPTY_PATHS);
export async function getRetention(range: RangeKey = "30d"): Promise<Retention> {
  const r = await rangeRpc("analytics_retention", range, { p_weeks: 8 }, EMPTY_RETENTION);
  const now = Date.now();
  return {
    ...r,
    cohorts: r.cohorts.map((c) => ({
      ...c,
      weeksElapsed: Math.floor((now - Date.parse(`${c.week}T00:00:00Z`)) / (7 * 86_400_000)),
    })),
  };
}

// ─── AI assistants + WhatsApp (migration 0033) ──────────────────────

export type Engagement = {
  /** All visits in the window: consented sessions + anonymous tabs. */
  visits: number;
  waClicks: number;
  waVisits: number;
  waPlacements: { placement: string; clicks: number }[];
  waProducts: { slug: string; name_ar: string; name_en: string; clicks: number }[];
  waChannels: { channel: string; visits: number }[];
  /** Visits per assistant host, and how many of them went on to… */
  aiSources: {
    source: string;
    visits: number;
    viewed: number;
    carted: number;
    chatted: number;
    purchased: number;
  }[];
  aiPages: { page: string; visits: number }[];
};

const EMPTY_ENGAGEMENT: Engagement = {
  visits: 0,
  waClicks: 0,
  waVisits: 0,
  waPlacements: [],
  waProducts: [],
  waChannels: [],
  aiSources: [],
  aiPages: [],
};

export const getEngagement = (range: RangeKey = "30d") =>
  rangeRpc("analytics_engagement", range, { p_limit: 8 }, EMPTY_ENGAGEMENT);

export async function getFunnel(range: RangeKey = "30d"): Promise<Funnel> {
  await requireAdmin();
  const { from, to } = rangeToDates(range);
  return funnelBetween(from, to);
}

/** Funnel for the previous window, or null for "all time". */
export async function getPreviousFunnel(range: RangeKey): Promise<Funnel | null> {
  await requireAdmin();
  const w = previousWindow(range);
  return w ? funnelBetween(w.from, w.to) : null;
}

async function funnelBetween(from: Date, to: Date): Promise<Funnel> {
  const { data, error } = await getSupabaseAdminClient().rpc(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "analytics_funnel" as any,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    { p_from: from.toISOString(), p_to: to.toISOString() } as any,
  );
  if (error) {
    // Ships in migration 0024 — degrade to an empty funnel rather than
    // breaking the dashboard if the code lands first.
    console.warn("[analytics] funnel unavailable:", error.message);
    return computeFunnel(EMPTY_FUNNEL_RAW);
  }
  return computeFunnel((data as unknown as FunnelRaw) ?? EMPTY_FUNNEL_RAW);
}
