-- 010: What can we get? Availability per item size, and "couldn't get it".
--
-- We hold no stock: the shopper buys after customers pay. So each size is either
-- available, limited to a number per delivery day, or not available. Only paid
-- orders use up a limit, and a limit starts again for the next delivery day.
--
-- Existing orders, prices and the in_stock switches are not changed.

-- 1. LIMITS (no row = no limit). "Not available" stays product_variants.in_stock.
CREATE TABLE IF NOT EXISTS public.variant_limits (
  variant_id TEXT PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE,
  per_delivery INTEGER NOT NULL CHECK (per_delivery BETWEEN 1 AND 100000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.availability_log (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  item TEXT NOT NULL,
  change TEXT NOT NULL,
  changed_by TEXT NOT NULL
);

-- One row per order line the shopper could not buy.
CREATE TABLE IF NOT EXISTS public.order_shortages (
  order_item_id TEXT PRIMARY KEY REFERENCES public.order_items(id) ON DELETE CASCADE,
  reported_by TEXT NOT NULL,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  note TEXT CHECK (note IS NULL OR char_length(note) <= 300),
  outcome TEXT CHECK (outcome IS NULL OR outcome IN ('found', 'replaced', 'refunded')),
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ
);

-- Everything goes through the functions below.
ALTER TABLE public.variant_limits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.availability_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_shortages ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.variant_limits, public.availability_log, public.order_shortages FROM PUBLIC, anon, authenticated;

-- 2. ORDER LINES remember the exact size, so limits survive a renamed size.
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS variant_id TEXT
  REFERENCES public.product_variants(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_order_items_variant ON public.order_items(variant_id) WHERE variant_id IS NOT NULL;

-- How many of a size are already paid for on a delivery day.
CREATE OR REPLACE FUNCTION public.variant_paid_quantity(p_variant_id TEXT, p_date DATE)
RETURNS INTEGER
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(sum(i.quantity), 0)::INTEGER
  FROM public.order_items i
  JOIN public.orders o ON o.id = i.order_id
  WHERE i.variant_id = p_variant_id AND o.delivery_date = p_date
    AND o.payment_status = 'paid' AND o.order_status NOT IN ('cancelled', 'refunded');
$$;
REVOKE ALL ON FUNCTION public.variant_paid_quantity(TEXT, DATE) FROM PUBLIC, anon, authenticated;

-- The first thing in an order that can no longer be supplied, in plain words.
CREATE OR REPLACE FUNCTION public.order_availability_problem(p_order_id TEXT)
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v RECORD;
  v_left INTEGER;
BEGIN
  FOR v IN
    SELECT i.variant_id, min(i.product_name) AS product_name, min(i.variant_name) AS variant_name, sum(i.quantity) AS wanted,
           bool_and(pv.in_stock AND p.in_stock) AS on_sale, min(l.per_delivery) AS per_delivery
    FROM public.order_items i
    JOIN public.product_variants pv ON pv.id = i.variant_id
    JOIN public.products p ON p.id = pv.product_id
    LEFT JOIN public.variant_limits l ON l.variant_id = i.variant_id
    WHERE i.order_id = p_order_id
    GROUP BY i.variant_id
    ORDER BY i.variant_id
  LOOP
    v_left := CASE
      WHEN NOT v.on_sale THEN 0
      WHEN v.per_delivery IS NULL THEN NULL
      ELSE GREATEST(0, v.per_delivery - public.variant_paid_quantity(v.variant_id, public.next_delivery_date(now())))
    END;
    IF v_left = 0 THEN
      RETURN format('%s (%s) is sold out for this delivery. Please remove it from your basket.', v.product_name, v.variant_name);
    ELSIF v_left < v.wanted THEN
      RETURN format('Only %s left of %s (%s) for this delivery. Please lower the quantity in your basket.', v_left, v.product_name, v.variant_name);
    END IF;
  END LOOP;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.order_availability_problem(TEXT) FROM PUBLIC, anon, authenticated;

-- Order lines are only ever written by the order functions, which copy the
-- name, unit and price from the size itself.
CREATE OR REPLACE FUNCTION public.link_order_item_variant()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.variant_id IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT id INTO NEW.variant_id FROM public.product_variants
    WHERE product_id = NEW.product_id AND name = NEW.variant_name AND unit = NEW.unit AND price = NEW.unit_price
    ORDER BY id LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.link_order_item_variant() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_link_order_item_variant ON public.order_items;
CREATE TRIGGER trg_link_order_item_variant BEFORE INSERT ON public.order_items
  FOR EACH ROW EXECUTE FUNCTION public.link_order_item_variant();

-- Runs once all the lines of a new order are in; refusing cancels the order.
CREATE OR REPLACE FUNCTION public.check_new_order_availability()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_problem TEXT;
BEGIN
  v_problem := public.order_availability_problem(NEW.order_id);
  IF v_problem IS NOT NULL THEN RAISE EXCEPTION '%', v_problem; END IF;
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.check_new_order_availability() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_check_new_order_availability ON public.order_items;
CREATE TRIGGER trg_check_new_order_availability AFTER INSERT ON public.order_items
  FOR EACH ROW WHEN (NEW.variant_id IS NOT NULL) EXECUTE FUNCTION public.check_new_order_availability();

-- Same as 008, plus a last check before money is taken: the item may have run
-- out since the order was placed.
CREATE OR REPLACE FUNCTION public.start_payment_attempt(
  p_order_id TEXT, p_phone TEXT, p_email TEXT, p_reference TEXT, p_channel TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_problem TEXT;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id;
  -- One answer for "no such order" and "not your order", so IDs cannot be probed.
  IF NOT FOUND
     OR public.normalize_ng_phone(COALESCE(p_phone, '')) <> public.normalize_ng_phone(v_order.customer_phone)
     OR LOWER(TRIM(COALESCE(p_email, ''))) <> LOWER(TRIM(v_order.customer_email)) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'not_found', 'error', 'Order not found for these contact details');
  END IF;
  IF v_order.payment_status NOT IN ('pending', 'failed') OR v_order.order_status IN ('cancelled', 'refunded') THEN
    RETURN jsonb_build_object('ok', false, 'code', 'closed', 'error', 'This order is already paid or closed');
  END IF;
  IF v_order.payment_method <> 'paystack' OR v_order.created_at < now() - interval '3 days' THEN
    RETURN jsonb_build_object('ok', false, 'code', 'expired', 'error', 'This order has expired because market prices change. Please place it again.');
  END IF;
  IF NOT public.check_rate_limit('payment_attempt:' || v_order.id, 10, 600) THEN
    RETURN jsonb_build_object('ok', false, 'code', 'rate_limited', 'error', 'Too many payment attempts. Please wait a few minutes.');
  END IF;
  v_problem := public.order_availability_problem(v_order.id);
  IF v_problem IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'code', 'sold_out', 'error', v_problem);
  END IF;
  INSERT INTO public.payment_attempts (reference, order_id, amount_kobo, channel)
  VALUES (p_reference, v_order.id, round(v_order.total * 100)::BIGINT,
          CASE WHEN p_channel IN ('web', 'mobile_app') THEN p_channel ELSE 'unknown' END);
  RETURN jsonb_build_object('ok', true, 'amountKobo', round(v_order.total * 100)::BIGINT,
    'email', LOWER(TRIM(v_order.customer_email)), 'orderNumber', v_order.order_number);
END;
$$;
REVOKE ALL ON FUNCTION public.start_payment_attempt(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_payment_attempt(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;

-- 3. WHAT VISITORS MAY KNOW: only sizes that are nearly finished ({"size": left}).
CREATE OR REPLACE FUNCTION public.get_low_availability()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_object_agg(variant_id, left_now), '{}'::jsonb)
  FROM (
    SELECT variant_id, GREATEST(0, per_delivery - public.variant_paid_quantity(variant_id, public.next_delivery_date(now()))) AS left_now
    FROM public.variant_limits
  ) q
  WHERE left_now <= 5;
$$;
REVOKE ALL ON FUNCTION public.get_low_availability() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_low_availability() TO anon, authenticated, service_role;

-- 4. STAFF: change availability, with a history of who changed what
CREATE OR REPLACE FUNCTION public.staff_display_name()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT COALESCE(NULLIF(TRIM(name), ''), initcap(role)) FROM public.profiles WHERE id = auth.uid()), 'System');
$$;
REVOKE ALL ON FUNCTION public.staff_display_name() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_availability(p_changes JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c JSONB;
  v RECORD;
  v_mode TEXT;
  v_limit INTEGER;
  v_before TEXT;
  v_after TEXT;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can change this.';
  END IF;
  IF p_changes IS NULL OR jsonb_typeof(p_changes) <> 'array' OR jsonb_array_length(p_changes) > 500 THEN
    RAISE EXCEPTION 'Nothing to save.';
  END IF;
  -- This function writes its own history line, so the triggers below stay quiet.
  PERFORM set_config('app.availability_quiet', 'true', true);

  FOR c IN SELECT * FROM jsonb_array_elements(p_changes)
  LOOP
    v_mode := c->>'mode';
    v_limit := CASE WHEN v_mode = 'limited' AND COALESCE(c->>'limit', '') ~ '^[0-9]{1,6}$' THEN (c->>'limit')::INTEGER END;
    IF v_mode IS NULL OR v_mode NOT IN ('available', 'limited', 'off') THEN RAISE EXCEPTION 'Unknown setting.'; END IF;
    IF v_mode = 'limited' AND (v_limit IS NULL OR v_limit NOT BETWEEN 1 AND 100000) THEN
      RAISE EXCEPTION 'A limit must be a whole number from 1 to 100,000.';
    END IF;

    SELECT pv.id, pv.name, pv.in_stock, p.id AS product_id, p.name AS product_name, p.in_stock AS product_on, l.per_delivery
    INTO v
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    LEFT JOIN public.variant_limits l ON l.variant_id = pv.id
    WHERE pv.id = c->>'variantId'
    FOR UPDATE OF pv, p;
    IF NOT FOUND THEN RAISE EXCEPTION 'One of these items no longer exists. Please refresh the page.'; END IF;

    v_before := CASE WHEN NOT (v.in_stock AND v.product_on) THEN 'Not available'
      WHEN v.per_delivery IS NOT NULL THEN 'Limited to ' || v.per_delivery ELSE 'Available' END;
    v_after := CASE v_mode WHEN 'off' THEN 'Not available' WHEN 'limited' THEN 'Limited to ' || v_limit ELSE 'Available' END;
    CONTINUE WHEN v_before = v_after;

    -- The whole item was switched off: switch it on, but only for this size.
    IF v_mode <> 'off' AND NOT v.product_on THEN
      UPDATE public.product_variants SET in_stock = false WHERE product_id = v.product_id AND in_stock;
      UPDATE public.products SET in_stock = true WHERE id = v.product_id;
    END IF;
    UPDATE public.product_variants SET in_stock = (v_mode <> 'off') WHERE id = v.id;
    IF v_mode = 'limited' THEN
      INSERT INTO public.variant_limits (variant_id, per_delivery) VALUES (v.id, v_limit)
      ON CONFLICT (variant_id) DO UPDATE SET per_delivery = EXCLUDED.per_delivery, updated_at = now();
    ELSE
      DELETE FROM public.variant_limits WHERE variant_id = v.id;
    END IF;
    INSERT INTO public.availability_log (item, change, changed_by)
    VALUES (v.product_name || ' (' || v.name || ')', v_before || ' → ' || v_after, public.staff_display_name());
    v_count := v_count + 1;
  END LOOP;

  PERFORM set_config('app.availability_quiet', '', true);
  RETURN v_count;
END;
$$;

-- Switches flipped on the catalogue page also appear in the history.
CREATE OR REPLACE FUNCTION public.log_stock_switch()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item TEXT;
BEGIN
  IF COALESCE(current_setting('app.availability_quiet', true), '') = 'true' THEN RETURN NULL; END IF;
  IF TG_TABLE_NAME = 'products' THEN
    v_item := NEW.name || ' (all sizes)';
  ELSE
    SELECT name || ' (' || NEW.name || ')' INTO v_item FROM public.products WHERE id = NEW.product_id;
  END IF;
  INSERT INTO public.availability_log (item, change, changed_by)
  VALUES (COALESCE(v_item, NEW.name), CASE WHEN NEW.in_stock THEN 'Switched on' ELSE 'Switched off' END, public.staff_display_name());
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.log_stock_switch() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_log_stock_switch ON public.products;
CREATE TRIGGER trg_log_stock_switch AFTER UPDATE ON public.products
  FOR EACH ROW WHEN (OLD.in_stock IS DISTINCT FROM NEW.in_stock) EXECUTE FUNCTION public.log_stock_switch();
DROP TRIGGER IF EXISTS trg_log_stock_switch ON public.product_variants;
CREATE TRIGGER trg_log_stock_switch AFTER UPDATE ON public.product_variants
  FOR EACH ROW WHEN (OLD.in_stock IS DISTINCT FROM NEW.in_stock) EXECUTE FUNCTION public.log_stock_switch();

-- 5. STAFF: "Couldn't get it"
CREATE OR REPLACE FUNCTION public.report_shortage(p_item_ids TEXT[], p_note TEXT DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can record this.';
  END IF;
  INSERT INTO public.order_shortages AS s (order_item_id, reported_by, note)
  SELECT i.id, public.staff_display_name(), NULLIF(left(TRIM(COALESCE(p_note, '')), 300), '')
  FROM public.order_items i
  JOIN public.orders o ON o.id = i.order_id
  WHERE i.id = ANY(p_item_ids) AND o.payment_status = 'paid'
    AND o.order_status NOT IN ('delivered', 'cancelled', 'refunded')
  ON CONFLICT (order_item_id) DO UPDATE SET reported_by = EXCLUDED.reported_by, reported_at = now(), note = EXCLUDED.note,
    outcome = NULL, resolved_by = NULL, resolved_at = NULL
  WHERE s.outcome = 'found';
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Only a record. The owner sends any refund.
CREATE OR REPLACE FUNCTION public.resolve_shortage(p_item_id TEXT, p_outcome TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_outcome = 'found' THEN
    IF NOT public.is_shopper_or_admin() THEN RAISE EXCEPTION 'Only the shopper or the owner can record this.'; END IF;
  ELSIF p_outcome IN ('replaced', 'refunded') THEN
    IF NOT public.is_admin() THEN RAISE EXCEPTION 'Only the owner can record this.'; END IF;
  ELSE
    RAISE EXCEPTION 'Unknown outcome.';
  END IF;
  UPDATE public.order_shortages SET outcome = p_outcome, resolved_by = public.staff_display_name(), resolved_at = now()
  WHERE order_item_id = p_item_id AND outcome IS NULL;
  RETURN FOUND;
END;
$$;

-- 6. STAFF: everything the page shows. Customer contacts, line amounts and the
-- history are for the owner only.
CREATE OR REPLACE FUNCTION public.get_availability_board()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_owner BOOLEAN := public.is_admin();
  v_next DATE := public.next_delivery_date(now());
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can see this.';
  END IF;
  RETURN jsonb_build_object(
    'nextDeliveryDate', v_next,
    'limits', (SELECT COALESCE(jsonb_object_agg(variant_id, jsonb_build_object(
        'perDelivery', per_delivery, 'paid', public.variant_paid_quantity(variant_id, v_next))), '{}'::jsonb)
      FROM public.variant_limits),
    'toBuy', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'itemId', i.id, 'orderNumber', o.order_number, 'district', o.district, 'deliveryDate', o.delivery_date,
        'name', i.product_name, 'variant', i.variant_name, 'quantity', i.quantity
      ) ORDER BY o.delivery_date, i.product_name, i.variant_name, o.created_at), '[]'::jsonb)
      FROM public.order_items i
      JOIN public.orders o ON o.id = i.order_id
      LEFT JOIN public.order_shortages s ON s.order_item_id = i.id
      WHERE o.payment_status = 'paid' AND (s.order_item_id IS NULL OR s.outcome = 'found')
        AND o.order_status IN ('order_received', 'payment_confirmed', 'shopping_in_progress')),
    'shortages', (SELECT COALESCE(jsonb_agg(jsonb_build_object(
        'itemId', i.id, 'orderNumber', o.order_number, 'district', o.district, 'deliveryDate', o.delivery_date,
        'name', i.product_name, 'variant', i.variant_name, 'quantity', i.quantity,
        'note', s.note, 'reportedBy', s.reported_by, 'reportedAt', s.reported_at,
        'outcome', s.outcome, 'resolvedAt', s.resolved_at
      ) || CASE WHEN v_owner THEN jsonb_build_object(
        'customerName', o.customer_name, 'customerPhone', o.customer_phone, 'amount', i.subtotal
      ) ELSE '{}'::jsonb END ORDER BY (s.outcome IS NULL) DESC, s.reported_at DESC), '[]'::jsonb)
      FROM public.order_shortages s
      JOIN public.order_items i ON i.id = s.order_item_id
      JOIN public.orders o ON o.id = i.order_id
      WHERE s.outcome IS NULL OR (s.outcome <> 'found' AND s.resolved_at > now() - interval '30 days')),
    'history', CASE WHEN v_owner THEN (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
        SELECT jsonb_build_object('id', id, 'at', created_at, 'item', item, 'change', change, 'by', changed_by) AS r
        FROM public.availability_log ORDER BY id DESC LIMIT 100) h)
      ELSE '[]'::jsonb END
  );
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'set_availability(JSONB)', 'report_shortage(TEXT[], TEXT)', 'resolve_shortage(TEXT, TEXT)', 'get_availability_board()'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END;
$$;
