-- 0034 — Stable variant order, and an optional "sold elsewhere for" price.
--
--   1. `position`: product pages pair the n-th colour with the n-th photo,
--      and pick the first in-stock variant as the default. Variants used to
--      come back in physical row order, which moves every time a row is
--      updated (a sale, a stock edit), so colours could drift off their
--      photos. Each variant now carries an explicit position; the code sorts
--      by it. Existing rows keep the order shoppers see today, except the
--      supplier imports (BS / AirPlane / ET), which go back to SKU order: the
--      order their photos were uploaded in (stock edits on 2026-12-15 had
--      moved Milano 302's first colour, and AirPlane Journey's, to the end).
--      New rows take the next value of a sequence, so they always append.
--   2. `market_price`: what the same piece sells for elsewhere, shown only as
--      an informational line next to our price ("بيتباع في أماكن تانية
--      بـ …"). Never a struck-through "was" price. Owner, 2026-12-15:
--      values are filled in only with competitor evidence on file.
--
-- Columns only, no new functions: the table-level grants and the public
-- read policy already cover them (the sequence gets its own grant below).
-- Apply BEFORE deploying the code that selects `position`.

-- ─── 1. position ─────────────────────────────────────────────────────────
alter table public.product_variants add column if not exists position bigint;

-- Freeze today's order: the order PostgREST returns now (physical order).
with ordered as (
  select id, row_number() over (order by product_id, ctid) as rn
  from public.product_variants
)
update public.product_variants v
set position = o.rn
from ordered o
where o.id = v.id
  and v.position is null;

-- Supplier imports: SKU order is the upload order of their photos. Each
-- product's rows are renumbered inside the block of positions it already
-- holds, so no other product moves.
with targets as (
  select v.id,
         min(v.position) over (partition by v.product_id) as base,
         row_number() over (partition by v.product_id order by v.sku collate "C", v.id) as rn
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where p.slug like 'bs-%' or p.slug like 'airplane-%' or p.slug like 'et-%'
)
update public.product_variants v
set position = t.base + t.rn - 1
from targets t
where t.id = v.id;

create sequence if not exists public.product_variants_position_seq;
select setval(
  'public.product_variants_position_seq',
  (select coalesce(max(position), 0) + 1 from public.product_variants),
  false);
alter sequence public.product_variants_position_seq
  owned by public.product_variants.position;
-- Admin writes go through the service role; it needs the sequence for the
-- column default.
grant usage, select on sequence public.product_variants_position_seq to service_role;

alter table public.product_variants
  alter column position set default nextval('public.product_variants_position_seq'),
  alter column position set not null;

create index if not exists product_variants_product_position_idx
  on public.product_variants (product_id, position);

-- ─── 2. market_price ─────────────────────────────────────────────────────
alter table public.product_variants
  add column if not exists market_price numeric(12, 2);

alter table public.product_variants
  drop constraint if exists product_variants_market_price_check;
alter table public.product_variants
  add constraint product_variants_market_price_check
  check (market_price is null or market_price > 0);
