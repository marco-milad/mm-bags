-- 0033 — WhatsApp click tracking, AI-assistant channel, first-order coupons.
--
--   1. `whatsapp_click` event (both the consented and the anonymous log), so
--      the dashboard shows how many visitors open a WhatsApp chat, from which
--      button and about which product.
--   2. Visits that arrive from ChatGPT, Perplexity, Gemini, Copilot… get
--      their own channel ('ai') instead of hiding under "referral". Old rows
--      are re-labelled here; new rows are labelled at ingest.
--   3. First-order coupons: a shopper leaves their mobile, the request waits
--      in the dashboard, and approving it issues one personal code tied to
--      that number (owner, 2026-12-14).
--
-- Additive, and safe to run before the code deploy. Runs as a single script:
-- the new enum value is only compared as text (see 0024).

-- ─── 1. WhatsApp clicks ──────────────────────────────────────────────────
alter type public.analytics_name add value if not exists 'whatsapp_click';

alter table public.analytics_anon_events
  drop constraint if exists analytics_anon_events_name_check;
alter table public.analytics_anon_events
  add constraint analytics_anon_events_name_check check (name in (
    'page_view', 'view_item', 'select_item', 'add_to_cart', 'whatsapp_click',
    'consent_accepted', 'consent_rejected'));

-- ─── 2. AI assistants as a channel ───────────────────────────────────────
-- Same host list as lib/analytics/ai-sources.ts. ChatGPT also tags its links
-- with utm_source=chatgpt.com, which survives when the app sends no referrer.
create or replace function public.is_ai_source(p_source text)
returns boolean
language sql
immutable
set search_path = public, pg_temp
as $$
  select coalesce(lower(p_source) ~
    '(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|claude\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|deepseek\.com|grok\.com|x\.ai|meta\.ai|mistral\.ai|you\.com|poe\.com)$', false);
$$;

revoke execute on function public.is_ai_source(text) from public, anon, authenticated;
grant  execute on function public.is_ai_source(text) to service_role;

update public.analytics_events
   set channel = 'ai'
 where channel is distinct from 'ai'
   and (public.is_ai_source(referrer_domain) or public.is_ai_source(utm_source));
update public.analytics_anon_events
   set channel = 'ai'
 where channel is distinct from 'ai'
   and (public.is_ai_source(referrer_domain) or public.is_ai_source(utm_source));

-- One report for both: WhatsApp clicks (by button, product, channel) and what
-- AI-assistant visits do (by assistant, plus the pages they land on). One
-- "visit" = a consented session (s:…) or an anonymous tab (a:…), as in 0030.
create or replace function public.analytics_engagement(
  p_from  timestamptz,
  p_to    timestamptz,
  p_limit int default 10
)
returns jsonb
language sql
security definer
set search_path = public, pg_temp
stable
as $$
with ev as (
  select 's:' || session_id as visit, name::text as name, occurred_at, path,
         channel, referrer_domain, utm_source, product_id, list_id
  from analytics_events
  where occurred_at between p_from and p_to
  union all
  select 'a:' || visit_key, name, occurred_at, path,
         channel, referrer_domain, utm_source, product_id, list_id
  from analytics_anon_events
  where occurred_at between p_from and p_to
    and name not in ('consent_accepted', 'consent_rejected')
),
landing as (
  select distinct on (visit)
         visit,
         coalesce(channel, 'direct') as channel,
         case when is_ai_source(utm_source) then lower(utm_source)
              else lower(referrer_domain) end as source,
         coalesce(nullif(regexp_replace(coalesce(path, '/'), '^/(ar|en)(/|$)', '/'), ''), '/') as page
  from ev
  order by visit, occurred_at
),
wa as (
  select e.visit, e.list_id, e.product_id, l.channel
  from ev e join landing l on l.visit = e.visit
  where e.name = 'whatsapp_click'
),
wa_place as (
  select coalesce(list_id, 'other') as placement, count(*)::int as clicks
  from wa group by 1 order by 2 desc, 1 limit p_limit
),
wa_prod as (
  select p.slug, p.name_ar, p.name_en, count(*)::int as clicks
  from wa join products p on p.id = wa.product_id
  group by 1, 2, 3 order by 4 desc, 1 limit p_limit
),
wa_chan as (
  select channel, count(distinct visit)::int as visits
  from wa group by 1 order by 2 desc, 1
),
ai as (
  select l.source, l.visit,
         bool_or(e.name = 'view_item')      as viewed,
         bool_or(e.name = 'add_to_cart')    as carted,
         bool_or(e.name = 'whatsapp_click') as chatted,
         bool_or(e.name = 'purchase')       as purchased
  from landing l join ev e on e.visit = l.visit
  where l.channel = 'ai'
  group by 1, 2
),
ai_src as (
  select coalesce(source, 'other') as source,
         count(*)::int                           as visits,
         count(*) filter (where viewed)::int     as viewed,
         count(*) filter (where carted)::int     as carted,
         count(*) filter (where chatted)::int    as chatted,
         count(*) filter (where purchased)::int  as purchased
  from ai group by 1 order by 2 desc, 1
),
ai_pages as (
  select page, count(*)::int as visits
  from landing where channel = 'ai'
  group by 1 order by 2 desc, 1 limit p_limit
)
select jsonb_build_object(
  'visits',      (select count(*)::int from landing),
  'waClicks',    (select count(*)::int from wa),
  'waVisits',    (select count(distinct visit)::int from wa),
  'waPlacements', coalesce((select jsonb_agg(to_jsonb(x)) from wa_place x), '[]'::jsonb),
  'waProducts',  coalesce((select jsonb_agg(to_jsonb(x)) from wa_prod x), '[]'::jsonb),
  'waChannels',  coalesce((select jsonb_agg(to_jsonb(x)) from wa_chan x), '[]'::jsonb),
  'aiSources',   coalesce((select jsonb_agg(to_jsonb(x)) from ai_src x), '[]'::jsonb),
  'aiPages',     coalesce((select jsonb_agg(to_jsonb(x)) from ai_pages x), '[]'::jsonb)
);
$$;

revoke execute on function public.analytics_engagement(timestamptz, timestamptz, int) from public, anon, authenticated;
grant  execute on function public.analytics_engagement(timestamptz, timestamptz, int) to service_role;

-- ─── 3. First-order coupons ──────────────────────────────────────────────
-- 3a) Codes. `phone` = the last 10 digits of the mobile, set only on
--     first-order codes; checkout accepts such a code only for that number.
alter table public.coupons
  add column if not exists phone  text,
  add column if not exists source text not null default 'newsletter';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'coupons_source_check') then
    alter table public.coupons
      add constraint coupons_source_check check (source in ('newsletter', 'first_order'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'coupons_phone_check') then
    alter table public.coupons
      add constraint coupons_phone_check check (phone is null or phone ~ '^1[0125][0-9]{8}$');
  end if;
end $$;

-- One first-order code per mobile number, even for two simultaneous approvals.
create unique index if not exists coupons_phone_key
  on public.coupons (phone) where phone is not null;

-- 3b) Requests: one row per mobile number. Asking again never adds a row; a
--     number whose code expired unused goes back to 'pending' in place.
create table if not exists public.coupon_requests (
  id           uuid        primary key default gen_random_uuid(),
  phone        text        not null unique check (phone ~ '^1[0125][0-9]{8}$'),
  locale       text        not null default 'ar' check (locale in ('ar', 'en')),
  -- The product page it was asked from; null = the homepage section.
  product_id   uuid        references public.products(id) on delete set null,
  status       text        not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  -- The latest time they asked: the 24-hour reply promise counts from here.
  requested_at timestamptz not null default now(),
  reviewed_at  timestamptz,
  coupon_id    uuid        references public.coupons(id) on delete set null
);

create index if not exists coupon_requests_recent_idx
  on public.coupon_requests (requested_at desc);

-- Phone numbers: server-only. The service role bypasses RLS; nobody else gets in.
alter table public.coupon_requests enable row level security;
alter table public.coupon_requests force  row level security;
revoke all on public.coupon_requests from anon, authenticated;
grant  all on public.coupon_requests to service_role;
