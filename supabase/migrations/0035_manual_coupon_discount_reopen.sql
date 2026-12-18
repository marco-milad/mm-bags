-- 0035 — Three admin tools the owner asked for on 2026-12-18.
--
--   1. Coupons made from the dashboard. The owner types a customer's mobile
--      and a percentage and gets a first-order code without the customer
--      asking on the site first. It is the same kind of code (one per
--      number, first order only, checked at checkout), filed as an approved
--      request so it shows in the same list with the same WhatsApp buttons.
--      `origin` says who started it: 'site' (the shopper asked) or 'admin'.
--   2. A manual discount on an online order, set by the owner after the
--      order arrives (a shopper mistyped their code, say). Kept apart from
--      discount_amount (the coupon's) so reports and the invoice can tell
--      them apart. orders.total and cod_fee are recalculated by the app in
--      the same conditional UPDATE that writes these columns.
--   3. Reopening a cancelled order. Cancelling (0025, and the InstaPay
--      expiry sweep) put the stock back, so reopening takes it out again in
--      one transaction, or refuses if a piece is no longer in stock.
--
-- Apply BEFORE deploying the code that selects these columns.

BEGIN;

-- ─── 1. Who started a coupon request ─────────────────────────────────────
ALTER TABLE public.coupon_requests
  ADD COLUMN IF NOT EXISTS origin text NOT NULL DEFAULT 'site';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'coupon_requests_origin_check') THEN
    ALTER TABLE public.coupon_requests
      ADD CONSTRAINT coupon_requests_origin_check CHECK (origin IN ('site', 'admin'));
  END IF;
END $$;

-- ─── 2. Manual discount on an order ──────────────────────────────────────
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS manual_discount      numeric(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS manual_discount_note text,
  ADD COLUMN IF NOT EXISTS manual_discount_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS manual_discount_at   timestamptz;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_manual_discount_check') THEN
    ALTER TABLE public.orders
      ADD CONSTRAINT orders_manual_discount_check
      CHECK (manual_discount >= 0 AND manual_discount <= subtotal);
  END IF;
END $$;

-- ─── 3. Reopen a cancelled order ─────────────────────────────────────────
-- reopen_cancelled_order(order_id, status):
--   * locks the order; refuses anything that isn't cancelled;
--   * `status` must be a live, pre-delivery status;
--   * an InstaPay order whose payment was marked 'failed' by the cancel
--     goes back to payment 'pending', and never to status 'pending': the
--     expiry sweep cancels pending unpaid InstaPay orders past their
--     deadline, so it would be cancelled again at once. It lands on
--     'confirmed' instead;
--   * per variant, takes out what the order holds minus what it still has
--     out (the order's own stock_movements), so it never deducts twice;
--     refuses, changing nothing, if any variant lacks the stock;
--   * variant rows locked in id order, like checkout and the cancel.
-- Ledger: type 'online_sale', reference_type 'order_reopen'.
CREATE OR REPLACE FUNCTION public.reopen_cancelled_order(
  p_order_id uuid,
  p_status   text,
  p_by       uuid DEFAULT NULL
) RETURNS TABLE (
  new_status    text,
  items_taken   int,
  units_taken   int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order  record;
  v_line   record;
  v_qty    int;
  v_status text := p_status;
  v_items  int := 0;
  v_units  int := 0;
BEGIN
  IF p_status NOT IN ('pending', 'confirmed', 'processing', 'shipped', 'out_for_delivery') THEN
    RAISE EXCEPTION 'reopen_cancelled_order: status % is not allowed', p_status;
  END IF;

  SELECT o.id, o.status, o.payment_method, o.payment_status
  INTO v_order
  FROM public.orders o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'reopen_cancelled_order: order % not found', p_order_id;
  END IF;
  IF v_order.status <> 'cancelled' THEN
    RAISE EXCEPTION 'reopen_cancelled_order: order % is not cancelled', p_order_id;
  END IF;

  IF v_order.payment_method = 'instapay'
     AND v_order.payment_status IN ('pending', 'failed')
     AND v_status = 'pending' THEN
    v_status := 'confirmed';
  END IF;

  FOR v_line IN
    WITH held AS (
      SELECT oi.variant_id,
             max(oi.product_id::text)::uuid AS product_id,
             sum(oi.qty)::int               AS qty
      FROM public.order_items oi
      WHERE oi.order_id = p_order_id
        AND oi.variant_id IS NOT NULL
      GROUP BY oi.variant_id
    ), still_out AS (
      SELECT sm.variant_id, (-sum(sm.qty_change))::int AS qty
      FROM public.stock_movements sm
      WHERE sm.reference_id = p_order_id
        AND sm.variant_id IS NOT NULL
      GROUP BY sm.variant_id
    )
    SELECT h.variant_id, h.product_id,
           greatest(h.qty - coalesce(s.qty, 0), 0) AS need
    FROM held h
    LEFT JOIN still_out s ON s.variant_id = h.variant_id
    WHERE h.qty - coalesce(s.qty, 0) > 0
    ORDER BY h.variant_id
  LOOP
    SELECT pv.stock_qty INTO v_qty
    FROM public.product_variants pv
    WHERE pv.id = v_line.variant_id
    FOR UPDATE;

    IF v_qty IS NULL THEN
      RAISE EXCEPTION 'reopen_cancelled_order: variant % no longer exists', v_line.variant_id
        USING ERRCODE = 'P0002';
    END IF;
    IF v_qty < v_line.need THEN
      RAISE EXCEPTION 'reopen_cancelled_order: variant % has % in stock, needs %',
        v_line.variant_id, v_qty, v_line.need
        USING ERRCODE = 'P0001', HINT = v_line.variant_id::text;
    END IF;

    UPDATE public.product_variants
    SET stock_qty = stock_qty - v_line.need
    WHERE id = v_line.variant_id;

    INSERT INTO public.stock_movements (
      variant_id, product_id, type, qty_change,
      qty_before, qty_after, reference_type, reference_id,
      notes, created_by
    ) VALUES (
      v_line.variant_id, v_line.product_id, 'online_sale', -v_line.need,
      v_qty, v_qty - v_line.need, 'order_reopen', p_order_id,
      'Order reopened after cancellation', p_by
    );

    v_items := v_items + 1;
    v_units := v_units + v_line.need;
  END LOOP;

  UPDATE public.orders
  SET status = v_status,
      payment_status = CASE
        WHEN v_order.payment_method = 'instapay' AND v_order.payment_status = 'failed'
          THEN 'pending'
        ELSE payment_status
      END
  WHERE id = p_order_id;

  new_status := v_status; items_taken := v_items; units_taken := v_units;
  RETURN NEXT;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.reopen_cancelled_order(uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reopen_cancelled_order(uuid, text, uuid)
  TO service_role;

COMMENT ON FUNCTION public.reopen_cancelled_order IS
  'Reopens a cancelled order at a pre-delivery status and takes its stock out again (refuses if short). service_role only.';

COMMIT;
