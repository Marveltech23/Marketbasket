-- 008: Paystack, free delivery on Wednesdays and Saturdays, minimum order, and
-- separate accounts for the owner and the shopper.
--
-- Money flow: customers pay the owner through Paystack. The shopper's price for
-- each item already includes the shopper's own profit. For every PAID order the
-- owner sends the shopper the food money (shopper prices) plus the delivery
-- money. Whatever is left after Paystack's fee is the owner's gain.
--
-- Existing orders are not changed.

-- 1. STORE SETTINGS (one row; only the owner can change it)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  delivery_cost INTEGER NOT NULL DEFAULT 3000 CHECK (delivery_cost BETWEEN 0 AND 100000),
  delivery_share_percent NUMERIC(5,2) NOT NULL DEFAULT 8 CHECK (delivery_share_percent BETWEEN 0 AND 50),
  min_order INTEGER NOT NULL DEFAULT 35000 CHECK (min_order BETWEEN 0 AND 10000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO public.store_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.store_settings FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.store_settings TO authenticated;
DROP POLICY IF EXISTS "Staff read store settings" ON public.store_settings;
CREATE POLICY "Staff read store settings" ON public.store_settings FOR SELECT TO authenticated
  USING (public.is_shopper_or_admin());

-- 2. PRIVATE BUYING COSTS. product_variants is readable by every visitor, so the
-- shopper's prices and market costs move to a staff-only table.
CREATE TABLE IF NOT EXISTS public.variant_costs (
  variant_id TEXT PRIMARY KEY REFERENCES public.product_variants(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  shopper_price INTEGER CHECK (shopper_price IS NULL OR shopper_price BETWEEN 1 AND 50000000),
  market_cost INTEGER CHECK (market_cost IS NULL OR market_cost BETWEEN 1 AND 50000000),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.variant_costs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.variant_costs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.variant_costs TO authenticated;
DROP POLICY IF EXISTS "Staff read variant costs" ON public.variant_costs;
CREATE POLICY "Staff read variant costs" ON public.variant_costs FOR SELECT TO authenticated
  USING (public.is_shopper_or_admin());

INSERT INTO public.variant_costs (variant_id, shopper_price, market_cost)
SELECT id, NULLIF(obm_supply_price, 0), NULLIF(round(market_purchase_est_cost), 0)::INTEGER
FROM public.product_variants
WHERE COALESCE(obm_supply_price, 0) > 0 OR COALESCE(market_purchase_est_cost, 0) > 0
ON CONFLICT (variant_id) DO NOTHING;

-- Any cost written to product_variants (by the admin page) is moved to the
-- private table and never stored where the public can read it.
CREATE OR REPLACE FUNCTION public.move_variant_costs_private()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(NEW.obm_supply_price, 0) > 0 OR COALESCE(NEW.market_purchase_est_cost, 0) > 0 THEN
    INSERT INTO public.variant_costs AS c (variant_id, shopper_price, market_cost, updated_at)
    VALUES (NEW.id, NULLIF(NEW.obm_supply_price, 0), NULLIF(round(NEW.market_purchase_est_cost), 0)::INTEGER, now())
    ON CONFLICT (variant_id) DO UPDATE SET
      shopper_price = COALESCE(EXCLUDED.shopper_price, c.shopper_price),
      market_cost = COALESCE(EXCLUDED.market_cost, c.market_cost),
      updated_at = now();
  END IF;
  NEW.obm_supply_price := NULL;
  NEW.market_purchase_est_cost := NULL;
  NEW.marvab_markup := NULL;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.move_variant_costs_private() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_move_variant_costs_private ON public.product_variants;
UPDATE public.product_variants SET obm_supply_price = NULL, market_purchase_est_cost = NULL, marvab_markup = NULL
WHERE obm_supply_price IS NOT NULL OR market_purchase_est_cost IS NOT NULL OR marvab_markup IS NOT NULL;
CREATE TRIGGER trg_move_variant_costs_private BEFORE INSERT OR UPDATE ON public.product_variants
  FOR EACH ROW EXECUTE FUNCTION public.move_variant_costs_private();

-- Quotation items are sent to the customer, so the shopper's prices inside them
-- are moved out in the same way.
CREATE TABLE IF NOT EXISTS public.quotation_costs (
  quotation_id TEXT PRIMARY KEY REFERENCES public.custom_quotations(id) ON DELETE CASCADE DEFERRABLE INITIALLY DEFERRED,
  items JSONB NOT NULL DEFAULT '[]'::jsonb
);
ALTER TABLE public.quotation_costs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.quotation_costs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.quotation_costs TO authenticated;
DROP POLICY IF EXISTS "Staff read quotation costs" ON public.quotation_costs;
CREATE POLICY "Staff read quotation costs" ON public.quotation_costs FOR SELECT TO authenticated
  USING (public.is_shopper_or_admin());

CREATE OR REPLACE FUNCTION public.move_quotation_costs_private()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF jsonb_typeof(NEW.items) = 'array' THEN
    IF EXISTS (SELECT 1 FROM jsonb_array_elements(NEW.items) i WHERE i ? 'obmSupplyPrice') THEN
      INSERT INTO public.quotation_costs (quotation_id, items)
      SELECT NEW.id, jsonb_agg(jsonb_build_object('id', i->>'id', 'shopperUnit', i->'obmSupplyPrice', 'marketCost', i->'marketCost'))
      FROM jsonb_array_elements(NEW.items) i
      ON CONFLICT (quotation_id) DO UPDATE SET items = EXCLUDED.items;
    END IF;
    SELECT COALESCE(jsonb_agg(i - 'obmSupplyPrice' - 'marketCost' - 'marvabMarkup'), '[]'::jsonb) INTO NEW.items
    FROM jsonb_array_elements(NEW.items) i;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.move_quotation_costs_private() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_move_quotation_costs_private ON public.custom_quotations;
CREATE TRIGGER trg_move_quotation_costs_private BEFORE INSERT OR UPDATE ON public.custom_quotations
  FOR EACH ROW EXECUTE FUNCTION public.move_quotation_costs_private();
UPDATE public.custom_quotations SET items = items; -- strips costs from old quotations
UPDATE public.order_items SET actual_market_cost = NULL WHERE actual_market_cost IS NOT NULL;

-- 3. PRICES: shopper's price + the owner's percentage + a delivery share.
-- Keep the tiers in step with src/lib/pricingTiers.ts (a test compares them).
CREATE OR REPLACE FUNCTION public.customer_price(p_shopper_price NUMERIC, p_share_percent NUMERIC, p_delivery_cost NUMERIC)
RETURNS NUMERIC
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  WITH tier AS (
    SELECT * FROM (VALUES
      (1, 15.0, 150), (3001, 12.0, 450), (10001, 9.0, 1200), (20001, 6.5, 1800),
      (50001, 5.0, 3250), (100001, 4.0, 5000), (200001, 3.0, 8000)
    ) AS t(min_price, percent, floor_amount)
    WHERE p_shopper_price >= t.min_price ORDER BY t.min_price DESC LIMIT 1
  ), base AS (
    SELECT p_shopper_price + GREATEST(floor_amount, round(p_shopper_price * percent / 100 / 50) * 50) AS b FROM tier
  )
  SELECT b + LEAST(p_delivery_cost, round(b * p_share_percent / 100 / 50) * 50) FROM base;
$$;
REVOKE ALL ON FUNCTION public.customer_price(NUMERIC, NUMERIC, NUMERIC) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_store_settings(
  p_delivery_cost INTEGER, p_delivery_share_percent NUMERIC, p_min_order INTEGER, p_update_prices BOOLEAN DEFAULT true
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_changed INTEGER := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can change store settings.';
  END IF;
  UPDATE public.store_settings
  SET delivery_cost = p_delivery_cost, delivery_share_percent = p_delivery_share_percent, min_order = p_min_order, updated_at = now()
  WHERE id = 1;

  IF p_update_prices THEN
    WITH changed AS (
      UPDATE public.product_variants v
      SET price = public.customer_price(c.shopper_price, p_delivery_share_percent, p_delivery_cost)
      FROM public.variant_costs c
      WHERE c.variant_id = v.id AND c.shopper_price IS NOT NULL
        AND v.price IS DISTINCT FROM public.customer_price(c.shopper_price, p_delivery_share_percent, p_delivery_cost)
      RETURNING v.product_id
    ), touched AS (
      UPDATE public.products p SET last_price_updated = now() WHERE p.id IN (SELECT product_id FROM changed) RETURNING 1
    )
    SELECT count(*) INTO v_changed FROM changed;
  END IF;
  RETURN jsonb_build_object('ok', true, 'pricesChanged', v_changed);
END;
$$;
REVOKE ALL ON FUNCTION public.save_store_settings(INTEGER, NUMERIC, INTEGER, BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_store_settings(INTEGER, NUMERIC, INTEGER, BOOLEAN) TO authenticated;

-- Saves shopper prices and sets each customer price from the formula, all at once.
CREATE OR REPLACE FUNCTION public.save_shopper_prices(p_prices JSONB)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_settings public.store_settings%ROWTYPE;
  v_row RECORD;
  v_count INTEGER := 0;
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can change prices.';
  END IF;
  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;
  FOR v_row IN SELECT * FROM jsonb_to_recordset(p_prices) AS r(id TEXT, price INTEGER) LOOP
    IF v_row.price IS NULL OR v_row.price < 1 THEN
      RAISE EXCEPTION 'Every price must be more than ₦0.';
    END IF;
    UPDATE public.product_variants
    SET obm_supply_price = v_row.price,
        price = public.customer_price(v_row.price, v_settings.delivery_share_percent, v_settings.delivery_cost)
    WHERE id = v_row.id;
    IF NOT FOUND THEN RAISE EXCEPTION 'An item no longer exists. Refresh and try again.'; END IF;
    UPDATE public.products SET last_price_updated = now()
    WHERE id = (SELECT product_id FROM public.product_variants WHERE id = v_row.id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;
REVOKE ALL ON FUNCTION public.save_shopper_prices(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_shopper_prices(JSONB) TO authenticated;

-- 4. DELIVERY DAYS (Abuja time). Orders paid by Monday 8 PM go out on Wednesday;
-- orders paid by Thursday 8 PM go out on Saturday. Keep in step with
-- src/lib/abujaHours.ts.
CREATE OR REPLACE FUNCTION public.next_delivery_date(p_at TIMESTAMPTZ DEFAULT now())
RETURNS DATE
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  WITH t AS (SELECT p_at AT TIME ZONE 'Africa/Lagos' AS l)
  SELECT min(d)::date
  FROM t, generate_series(date_trunc('day', l), date_trunc('day', l) + interval '9 days', interval '1 day') d
  WHERE extract(isodow FROM d) IN (3, 6) AND l < d - interval '2 days' + interval '20 hours';
$$;
GRANT EXECUTE ON FUNCTION public.next_delivery_date(TIMESTAMPTZ) TO anon, authenticated, service_role;

-- What any visitor may know: never the delivery cost or the percentages.
CREATE OR REPLACE FUNCTION public.get_store_info()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object('minOrder', min_order, 'nextDeliveryDate', public.next_delivery_date(now()))
  FROM public.store_settings WHERE id = 1;
$$;
GRANT EXECUTE ON FUNCTION public.get_store_info() TO anon, authenticated, service_role;

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS delivery_date DATE;
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('paystack', 'paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify'));

-- 5. ACCOUNTS (owner only) AND PAYMENT ATTEMPTS
CREATE TABLE IF NOT EXISTS public.shopper_payouts (
  id TEXT PRIMARY KEY DEFAULT 'pay-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 12),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  food_total INTEGER NOT NULL CHECK (food_total >= 0),
  delivery_total INTEGER NOT NULL CHECK (delivery_total >= 0),
  order_count INTEGER NOT NULL CHECK (order_count > 0),
  reference TEXT CHECK (reference IS NULL OR char_length(reference) <= 120),
  voided_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS public.order_finance (
  order_id TEXT PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  customer_total INTEGER NOT NULL CHECK (customer_total >= 0),
  food_due INTEGER NOT NULL CHECK (food_due >= 0),
  delivery_due INTEGER NOT NULL CHECK (delivery_due >= 0),
  payment_fee INTEGER CHECK (payment_fee IS NULL OR payment_fee >= 0),
  has_estimates BOOLEAN NOT NULL DEFAULT false,
  paid_at TIMESTAMPTZ,
  payout_id TEXT REFERENCES public.shopper_payouts(id),
  shopper_market_cost INTEGER CHECK (shopper_market_cost IS NULL OR shopper_market_cost BETWEEN 0 AND 50000000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_order_finance_payout ON public.order_finance(payout_id);
CREATE TABLE IF NOT EXISTS public.payment_attempts (
  reference TEXT PRIMARY KEY CHECK (char_length(reference) BETWEEN 6 AND 120),
  order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  channel TEXT NOT NULL DEFAULT 'unknown' CHECK (channel IN ('web', 'mobile_app', 'unknown')),
  status TEXT NOT NULL DEFAULT 'started' CHECK (status IN ('started', 'pending', 'paid', 'failed', 'review')),
  last_message TEXT CHECK (last_message IS NULL OR char_length(last_message) <= 300),
  checks INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_checked_at TIMESTAMPTZ,
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_order ON public.payment_attempts(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_open ON public.payment_attempts(created_at) WHERE status IN ('started', 'pending');

ALTER TABLE public.shopper_payouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_finance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.shopper_payouts, public.order_finance, public.payment_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.shopper_payouts, public.order_finance, public.payment_attempts TO authenticated;
DROP POLICY IF EXISTS "Staff read payouts" ON public.shopper_payouts;
CREATE POLICY "Staff read payouts" ON public.shopper_payouts FOR SELECT TO authenticated USING (public.is_shopper_or_admin());
DROP POLICY IF EXISTS "Owner reads order finance" ON public.order_finance;
CREATE POLICY "Owner reads order finance" ON public.order_finance FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "Owner reads payment attempts" ON public.payment_attempts;
CREATE POLICY "Owner reads payment attempts" ON public.payment_attempts FOR SELECT TO authenticated USING (public.is_admin());

ALTER TABLE public.payment_transactions DROP CONSTRAINT IF EXISTS payment_transactions_status_check;
ALTER TABLE public.payment_transactions ADD CONSTRAINT payment_transactions_status_check
  CHECK (status IN ('initialized', 'verified', 'failed', 'refunded', 'review'));

-- The old settlement log assumed customers paid the shopper. It is replaced by
-- shopper_payouts; only the owner keeps access to the old records.
DROP POLICY IF EXISTS "Admins can manage marvab_settlements" ON public.marvab_settlements;
CREATE POLICY "Admins can manage marvab_settlements" ON public.marvab_settlements
  FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. ORDER CREATION: minimum order, free delivery, private cost snapshot

CREATE OR REPLACE FUNCTION public.create_verified_order(
  p_customer_name TEXT,
  p_customer_phone TEXT,
  p_customer_email TEXT,
  p_delivery_address TEXT,
  p_district TEXT,
  p_landmark TEXT DEFAULT NULL,
  p_delivery_instructions TEXT DEFAULT NULL,
  p_payment_method TEXT DEFAULT 'paystack_card',
  p_marketing_opt_in BOOLEAN DEFAULT true,
  p_items JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order_id TEXT;
  v_order_number TEXT;
  v_delivery_pin TEXT;
  v_customer_id UUID;
  v_delivery_fee NUMERIC;
  v_district_name TEXT;
  v_subtotal NUMERIC := 0;
  v_total NUMERIC := 0;
  v_market_cost_total NUMERIC := 0;
  v_item JSONB;
  v_qty_raw TEXT;
  v_qty INTEGER;
  v_prod RECORD;
  v_var RECORD;
  v_item_subtotal NUMERIC;
  v_item_market_cost NUMERIC;
  v_status_history JSONB;
  v_result JSONB;
  v_settings public.store_settings%ROWTYPE;
  v_shopper_unit NUMERIC;
  v_food_due NUMERIC := 0;
  v_estimated BOOLEAN := false;
  v_finance_items JSONB := '[]'::jsonb;
BEGIN
  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;

  -- H4: Sliding-window rate limit against automated checkout spam
  IF NOT public.check_rate_limit('rpc:create_verified_order:' || public.normalize_ng_phone(p_customer_phone), 10, 300) THEN
    RAISE EXCEPTION 'Too many order attempts in a short window. Please wait a few minutes or contact our Abuja desk.';
  END IF;

  IF TRIM(COALESCE(p_customer_name, '')) = '' OR length(p_customer_name) > 150 THEN
    RAISE EXCEPTION 'Invalid customer name';
  END IF;
  IF TRIM(COALESCE(p_customer_phone, '')) = '' OR length(p_customer_phone) > 40 THEN
    RAISE EXCEPTION 'Invalid customer phone number';
  END IF;
  IF TRIM(COALESCE(p_customer_email, '')) = '' OR position('@' in p_customer_email) < 2 OR length(p_customer_email) > 200 THEN
    RAISE EXCEPTION 'Invalid customer email address';
  END IF;
  IF TRIM(COALESCE(p_delivery_address, '')) = '' OR length(p_delivery_address) > 400 THEN
    RAISE EXCEPTION 'Invalid delivery address';
  END IF;
  IF p_payment_method = 'monnify' THEN
    RAISE EXCEPTION 'Please refresh the page or update the Food Basket app to continue.';
  END IF;
  IF p_payment_method NOT IN ('paystack', 'paystack_card', 'paystack_transfer', 'paystack_ussd') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 100 THEN
    RAISE EXCEPTION 'Order must contain between 1 and 100 items';
  END IF;

  SELECT name, delivery_fee INTO v_district_name, v_delivery_fee
  FROM public.abuja_districts
  WHERE LOWER(name) = LOWER(TRIM(COALESCE(p_district, '')))
     OR LOWER(id) = LOWER(TRIM(COALESCE(p_district, '')))
  LIMIT 1;

  IF v_delivery_fee IS NULL THEN
    RAISE EXCEPTION 'Unsupported Abuja delivery district: %', COALESCE(p_district, '');
  END IF;

  -- 008: delivery is free for the customer (its cost is already in our prices).
  -- The district is still required so we can plan the delivery route.
  v_delivery_fee := 0;

  -- Higher-entropy CSPRNG order identifiers + true random 4-digit server delivery PIN
  v_customer_id := auth.uid();
  v_order_id := 'ord-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  v_order_number := 'MB-ABJ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_delivery_pin := lpad((1000 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 9000 + 9000) % 9000)::text, 4, '0');

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty_raw := TRIM(COALESCE(v_item->>'quantity', ''));
    IF v_qty_raw !~ '^[1-9][0-9]*$' THEN
      RAISE EXCEPTION 'Quantity must be a whole number of at least 1';
    END IF;

    v_qty := v_qty_raw::INTEGER;
    IF v_qty < 1 OR v_qty > 500 THEN
      RAISE EXCEPTION 'Quantity must be between 1 and 500';
    END IF;

    SELECT id, name, in_stock INTO v_prod
    FROM public.products WHERE id = (v_item->>'product_id');

    IF NOT FOUND THEN RAISE EXCEPTION 'Product not found'; END IF;
    IF NOT v_prod.in_stock THEN RAISE EXCEPTION 'Product is currently out of stock: %', v_prod.name; END IF;

    SELECT v.id, v.name, v.unit, v.price, c.market_cost AS market_purchase_est_cost, c.shopper_price, v.in_stock INTO v_var
    FROM public.product_variants v
    LEFT JOIN public.variant_costs c ON c.variant_id = v.id
    WHERE v.id = (v_item->>'variant_id') AND v.product_id = v_prod.id;

    IF NOT FOUND THEN RAISE EXCEPTION 'Invalid product measure selected for %', v_prod.name; END IF;
    IF NOT v_var.in_stock THEN RAISE EXCEPTION 'Selected measure is out of stock for %', v_prod.name; END IF;
    IF v_var.price IS NULL OR v_var.price <= 0 THEN RAISE EXCEPTION 'Invalid database price for %', v_prod.name; END IF;

    v_item_subtotal := v_var.price * v_qty;
    v_subtotal := v_subtotal + v_item_subtotal;
    v_item_market_cost := COALESCE(v_var.market_purchase_est_cost, round(v_var.price * 0.78)) * v_qty;
    v_market_cost_total := v_market_cost_total + v_item_market_cost;

    -- What we owe the shopper for this line (their price already includes their
    -- own profit). Without a saved shopper price we estimate and flag it.
    v_shopper_unit := COALESCE(v_var.shopper_price, v_var.market_purchase_est_cost, round(v_var.price * 0.8));
    v_estimated := v_estimated OR v_var.shopper_price IS NULL;
    v_food_due := v_food_due + v_shopper_unit * v_qty;
    v_finance_items := v_finance_items || jsonb_build_object(
      'name', v_prod.name, 'variant', v_var.name, 'unit', v_var.unit, 'quantity', v_qty,
      'shopperUnit', v_shopper_unit, 'shopperTotal', v_shopper_unit * v_qty,
      'estimated', v_var.shopper_price IS NULL
    );
  END LOOP;

  IF v_subtotal < v_settings.min_order THEN
    RAISE EXCEPTION 'The minimum order is ₦%. Please add a little more to your basket.', to_char(v_settings.min_order, 'FM999,999,999');
  END IF;

  v_total := v_subtotal + v_delivery_fee;

  -- C1: Never trust frontend claim of 'paid' — server awaits the verified Paystack webhook or Lead Admin confirmation
  v_status_history := jsonb_build_array(
    jsonb_build_object(
      'status', 'order_received',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Order submitted and prices verified by server — awaiting verified payment confirmation (' || upper(replace(p_payment_method, '_', ' ')) || ')'
    )
  );

  INSERT INTO public.orders (
    id, order_number, customer_id, customer_name, customer_phone, customer_email,
    delivery_address, district, landmark, delivery_instructions,
    subtotal, delivery_fee, total, payment_status, payment_method,
    order_status, status_history, is_custom_list_order
  ) VALUES (
    v_order_id, v_order_number, v_customer_id,
    TRIM(p_customer_name), TRIM(p_customer_phone), LOWER(TRIM(p_customer_email)),
    TRIM(p_delivery_address), v_district_name,
    NULLIF(TRIM(COALESCE(p_landmark, '')), ''),
    NULLIF(TRIM(COALESCE(p_delivery_instructions, '')), ''),
    v_subtotal, v_delivery_fee, v_total, 'pending', p_payment_method,
    'order_received', v_status_history, false
  );

  INSERT INTO public.order_delivery_pins (order_id, pin)
  VALUES (v_order_id, v_delivery_pin);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (TRIM(v_item->>'quantity'))::INTEGER;
    SELECT id, name INTO v_prod FROM public.products WHERE id = (v_item->>'product_id');
    SELECT id, name, unit, price INTO v_var
    FROM public.product_variants WHERE id = (v_item->>'variant_id') AND product_id = v_prod.id;

    INSERT INTO public.order_items (
      id, order_id, product_id, product_name, variant_name, unit,
      unit_price, quantity, subtotal, instructions, actual_market_cost, substitution_status
    ) VALUES (
      'item-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
      v_order_id, v_prod.id, v_prod.name, v_var.name, v_var.unit,
      v_var.price, v_qty, v_var.price * v_qty,
      NULLIF(left(TRIM(COALESCE(v_item->>'instructions', '')), 300), ''),
      NULL,
      'original'
    );
  END LOOP;

  INSERT INTO public.order_sourcing_records (
    id, order_id, market_location, shopper_name, actual_market_total_cost,
    packaging_cost, rider_delivery_fee_paid, customer_delivery_fee_collected,
    product_revenue, net_contribution
  ) VALUES (
    'src-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
    v_order_id, 'Abuja Operations Hub', 'Assigned Shopper Team',
    round(v_market_cost_total), 0, 0,
    0, v_subtotal, round(v_subtotal - v_market_cost_total)
  );

  INSERT INTO public.order_finance (order_id, items, customer_total, food_due, delivery_due, has_estimates)
  VALUES (v_order_id, v_finance_items, round(v_total), round(v_food_due), v_settings.delivery_cost, v_estimated);

  -- Record customer contact in CRM without inflating total_spent until payment is server-verified
  PERFORM set_config('app.internal_rpc', 'true', true);
  PERFORM public.upsert_customer_from_activity(
    TRIM(p_customer_name), TRIM(p_customer_phone), LOWER(TRIM(p_customer_email)),
    v_district_name, TRIM(p_delivery_address),
    NULLIF(TRIM(COALESCE(p_landmark, '')), ''),
    NULLIF(TRIM(COALESCE(p_delivery_instructions, '')), ''),
    0, false, false, COALESCE(p_marketing_opt_in, true), 'checkout'
  );

  SELECT (public.get_tracked_orders(ARRAY[v_order_id]))->0 INTO v_result;
  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_quotation_and_create_order(
  p_quotation_id TEXT,
  p_payment_method TEXT DEFAULT 'paystack_card',
  p_phone TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quot RECORD;
  v_req RECORD;
  v_order_id TEXT;
  v_order_number TEXT;
  v_delivery_pin TEXT;
  v_customer_id UUID;
  v_item JSONB;
  v_unit_price NUMERIC;
  v_item_sub NUMERIC;
  v_calc_subtotal NUMERIC := 0;
  v_total NUMERIC;
  v_status_history JSONB;
  v_result JSONB;
  v_settings public.store_settings%ROWTYPE;
  v_costs JSONB;
  v_cost JSONB;
  v_units NUMERIC;
  v_shopper_line NUMERIC;
  v_food_due NUMERIC := 0;
  v_estimated BOOLEAN := false;
  v_finance_items JSONB := '[]'::jsonb;
BEGIN
  SELECT * INTO v_settings FROM public.store_settings WHERE id = 1;

  IF p_payment_method = 'monnify' THEN
    RAISE EXCEPTION 'Please refresh the page or update the Food Basket app to continue.';
  END IF;
  IF p_payment_method NOT IN ('paystack', 'paystack_card', 'paystack_transfer', 'paystack_ussd') THEN
    RAISE EXCEPTION 'Invalid payment method';
  END IF;

  SELECT * INTO v_quot FROM public.custom_quotations WHERE id = p_quotation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quotation not found'; END IF;

  -- C3: Ownership verification (blocks unauthorized approval by strangers)
  IF NOT public.is_staff() THEN
    IF public.normalize_ng_phone(COALESCE(p_phone, '')) <> public.normalize_ng_phone(v_quot.phone)
       OR LOWER(TRIM(COALESCE(p_email, ''))) <> LOWER(TRIM(v_quot.email)) THEN
      RAISE EXCEPTION 'Unauthorized: phone and email must match the quotation owner.';
    END IF;
  END IF;

  IF v_quot.status <> 'awaiting_customer_approval' THEN
    RAISE EXCEPTION 'Quotation is no longer awaiting approval (current status: %)', v_quot.status;
  END IF;
  IF v_quot.expires_at < now() THEN
    UPDATE public.custom_quotations SET status = 'expired' WHERE id = v_quot.id;
    RAISE EXCEPTION 'This quotation has expired. Please request a refreshed quote.';
  END IF;

  SELECT * INTO v_req FROM public.custom_shopping_requests WHERE id = v_quot.request_id FOR UPDATE;
  IF COALESCE(v_req.has_unread_edit, false) THEN
    RAISE EXCEPTION 'This shopping list was recently edited and is awaiting an updated quote from our shopper.';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(v_quot.items, '[]'::jsonb))
  LOOP
    v_item_sub := COALESCE((v_item->>'itemSubtotal')::NUMERIC, 0);
    IF v_item_sub <= 0 THEN RAISE EXCEPTION 'Invalid quotation line item amount'; END IF;
    v_calc_subtotal := v_calc_subtotal + v_item_sub;
  END LOOP;

  IF v_calc_subtotal <= 0 THEN v_calc_subtotal := v_quot.items_subtotal; END IF;
  -- 008: delivery is free for the customer; the same minimum order applies.
  v_total := v_calc_subtotal;
  IF v_calc_subtotal < v_settings.min_order THEN
    RAISE EXCEPTION 'The minimum order is ₦%. Please add a little more to your list.', to_char(v_settings.min_order, 'FM999,999,999');
  END IF;

  SELECT items INTO v_costs FROM public.quotation_costs WHERE quotation_id = v_quot.id;
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(v_quot.items, '[]'::jsonb))
  LOOP
    v_item_sub := (v_item->>'itemSubtotal')::NUMERIC;
    SELECT c INTO v_cost FROM jsonb_array_elements(COALESCE(v_costs, '[]'::jsonb)) c WHERE c->>'id' = v_item->>'id' LIMIT 1;
    v_units := CASE WHEN COALESCE((v_item->>'unitPrice')::NUMERIC, 0) > 0 THEN v_item_sub / (v_item->>'unitPrice')::NUMERIC ELSE 1 END;
    IF COALESCE((v_cost->>'shopperUnit')::NUMERIC, 0) > 0 THEN
      v_shopper_line := round((v_cost->>'shopperUnit')::NUMERIC * v_units);
    ELSE
      v_shopper_line := round(v_item_sub * 0.8);
      v_estimated := true;
    END IF;
    v_food_due := v_food_due + v_shopper_line;
    v_finance_items := v_finance_items || jsonb_build_object(
      'name', COALESCE(v_item->>'foodstuffName', 'Custom item'), 'variant', COALESCE(v_item->>'quantityQuoted', '1'),
      'unit', COALESCE(v_item->>'unit', 'unit'), 'quantity', round(v_units, 2),
      'shopperUnit', round(v_shopper_line / NULLIF(v_units, 0)), 'shopperTotal', v_shopper_line,
      'estimated', COALESCE((v_cost->>'shopperUnit')::NUMERIC, 0) <= 0
    );
  END LOOP;

  v_customer_id := auth.uid();
  v_order_id := 'ord-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
  v_order_number := 'MB-ABJ-CL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  v_delivery_pin := lpad((1000 + (('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 9000 + 9000) % 9000)::text, 4, '0');

  v_status_history := jsonb_build_array(
    jsonb_build_object(
      'status', 'order_received',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Custom quotation ' || v_quot.quotation_number || ' approved by customer — awaiting verified payment confirmation'
    )
  );

  INSERT INTO public.orders (
    id, order_number, customer_id, customer_name, customer_phone, customer_email,
    delivery_address, district, delivery_instructions,
    subtotal, delivery_fee, total, payment_status, payment_method,
    order_status, status_history, is_custom_list_order, quotation_id
  ) VALUES (
    v_order_id, v_order_number, v_customer_id,
    v_quot.customer_name, v_quot.phone, v_quot.email,
    v_quot.delivery_address, v_quot.district, v_req.additional_instructions,
    v_calc_subtotal, 0, v_total, 'pending', p_payment_method,
    'order_received', v_status_history, true, v_quot.id
  );

  INSERT INTO public.order_delivery_pins (order_id, pin)
  VALUES (v_order_id, v_delivery_pin);

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(v_quot.items, '[]'::jsonb))
  LOOP
    v_item_sub := COALESCE((v_item->>'itemSubtotal')::NUMERIC, 1);
    v_unit_price := v_item_sub;
    INSERT INTO public.order_items (
      id, order_id, product_name, variant_name, unit,
      unit_price, quantity, subtotal, instructions, actual_market_cost, substitution_status
    ) VALUES (
      'item-q-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
      v_order_id,
      COALESCE(v_item->>'foodstuffName', 'Custom Item'),
      COALESCE(v_item->>'quantityQuoted', '1') || ' (' || COALESCE(v_item->>'unit', 'unit') || ')',
      COALESCE(v_item->>'unit', 'unit'),
      v_unit_price, 1, v_item_sub,
      NULLIF(v_item->>'staffComment', ''),
      NULL,
      'original'
    );
  END LOOP;

  INSERT INTO public.order_sourcing_records (
    id, order_id, market_location, shopper_name, actual_market_total_cost,
    packaging_cost, rider_delivery_fee_paid, customer_delivery_fee_collected,
    product_revenue, net_contribution
  ) VALUES (
    'src-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
    v_order_id, 'Abuja Operations Hub', 'Assigned Shopper Team',
    v_food_due, 0, 0,
    0, v_calc_subtotal, round(v_calc_subtotal - v_food_due)
  );

  INSERT INTO public.order_finance (order_id, items, customer_total, food_due, delivery_due, has_estimates)
  VALUES (v_order_id, v_finance_items, round(v_total), round(v_food_due), v_settings.delivery_cost, v_estimated);

  PERFORM set_config('app.internal_rpc', 'true', true);
  PERFORM public.customer_decide_quotation(v_quot.request_id, v_quot.id, 'approved', v_order_number, v_quot.phone, v_quot.email);
  PERFORM public.upsert_customer_from_activity(
    v_quot.customer_name, v_quot.phone, v_quot.email,
    v_quot.district, v_quot.delivery_address, NULL, NULL,
    0, false, false, true, 'custom_list'
  );

  SELECT (public.get_tracked_orders(ARRAY[v_order_id]))->0 INTO v_result;
  RETURN v_result;
END;
$$;

-- 7. PAYMENT RECORDING: double payments and wrong amounts are held for review

CREATE OR REPLACE FUNCTION public.record_verified_payment(
  p_order_id TEXT,
  p_reference TEXT,
  p_amount_kobo BIGINT,
  p_currency TEXT DEFAULT 'NGN',
  p_provider TEXT DEFAULT 'paystack',
  p_verified_by TEXT DEFAULT 'webhook',
  p_raw_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_existing_txn RECORD;
  v_expected_kobo BIGINT;
  v_next_status TEXT;
  v_next_history JSONB;
  v_problem TEXT;
  v_fee INTEGER;
BEGIN
  -- Strictly callable by service_role (Edge Function webhook/verifier) or Lead Admin
  IF COALESCE(auth.role(), '') <> 'service_role' AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Only verified server payment processor or Lead Admin may confirm payments.';
  END IF;

  IF TRIM(COALESCE(p_reference, '')) = '' OR length(p_reference) > 120 THEN
    RAISE EXCEPTION 'Invalid payment reference.';
  END IF;

  IF UPPER(COALESCE(p_currency, '')) <> 'NGN' THEN
    RAISE EXCEPTION 'Unsupported currency: % (NGN required)', COALESCE(p_currency, '');
  END IF;

  -- Idempotency check: if reference was already verified, return success cleanly without double-processing
  SELECT * INTO v_existing_txn FROM public.payment_transactions WHERE reference = TRIM(p_reference);
  IF FOUND AND v_existing_txn.status = 'verified' THEN
    UPDATE public.payment_attempts SET status = 'paid', last_checked_at = now()
    WHERE reference = TRIM(p_reference) AND status <> 'paid';
    RETURN jsonb_build_object('ok', true, 'idempotentReplay', true, 'orderId', v_existing_txn.order_id);
  END IF;
  IF FOUND AND v_existing_txn.status = 'review' THEN
    RETURN jsonb_build_object('ok', false, 'review', true, 'orderId', v_existing_txn.order_id);
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for payment verification.';
  END IF;

  v_expected_kobo := ROUND(v_order.total * 100)::BIGINT;

  -- Real money arrived, but it must not silently become (or change) an order.
  -- Keep a record so the owner sees it under "Payment problems".
  v_problem := CASE
    WHEN v_order.payment_status = 'paid' THEN 'Paid twice: this order was already paid. Refund this payment in Paystack.'
    WHEN v_order.payment_status = 'refunded' OR v_order.order_status IN ('cancelled', 'refunded')
      THEN 'Paid after the order was closed. Refund it in Paystack or contact the customer.'
    WHEN p_amount_kobo < v_expected_kobo THEN 'Wrong amount: received ₦' || to_char(p_amount_kobo / 100.0, 'FM999,999,990.00')
      || ' instead of ₦' || to_char(v_order.total, 'FM999,999,990')
    ELSE NULL
  END;
  IF v_problem IS NOT NULL THEN
    INSERT INTO public.payment_transactions (
      reference, order_id, provider, amount_kobo, currency, status, verified_by, raw_metadata
    ) VALUES (
      TRIM(p_reference), v_order.id, left(COALESCE(p_provider, 'paystack'), 40),
      p_amount_kobo, 'NGN', 'review', left(COALESCE(p_verified_by, 'webhook'), 60),
      COALESCE(p_raw_metadata, '{}'::jsonb) || jsonb_build_object('expected_kobo', v_expected_kobo, 'reason', v_problem)
    )
    ON CONFLICT (reference) DO UPDATE SET status = 'review', raw_metadata = EXCLUDED.raw_metadata;
    INSERT INTO public.payment_attempts (reference, order_id, amount_kobo, channel, status, last_message, last_checked_at)
    VALUES (TRIM(p_reference), v_order.id, p_amount_kobo, 'unknown', 'review', v_problem, now())
    ON CONFLICT (reference) DO UPDATE SET status = 'review', amount_kobo = EXCLUDED.amount_kobo,
      last_message = EXCLUDED.last_message, last_checked_at = now();
    RETURN jsonb_build_object('ok', false, 'review', true, 'orderId', v_order.id, 'reason', v_problem);
  END IF;

  INSERT INTO public.payment_transactions (
    reference, order_id, provider, amount_kobo, currency, status, verified_by, raw_metadata, verified_at
  ) VALUES (
    TRIM(p_reference), v_order.id, left(COALESCE(p_provider, 'paystack'), 40),
    p_amount_kobo, 'NGN', 'verified', left(COALESCE(p_verified_by, 'webhook'), 60),
    COALESCE(p_raw_metadata, '{}'::jsonb), now()
  )
  ON CONFLICT (reference) DO UPDATE SET
    status = 'verified',
    verified_at = now(),
    raw_metadata = EXCLUDED.raw_metadata;

  v_next_status := CASE
    WHEN v_order.order_status = 'order_received' THEN 'payment_confirmed'
    ELSE v_order.order_status
  END;

  v_next_history := COALESCE(v_order.status_history, '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object(
      'status', v_next_status,
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Payment verified on server (Ref: ' || left(TRIM(p_reference), 40) || ')'
    )
  );

  PERFORM set_config('app.internal_rpc', 'true', true);
  UPDATE public.orders
  SET
    payment_status = 'paid',
    payment_reference = TRIM(p_reference),
    order_status = v_next_status,
    status_history = v_next_history,
    delivery_date = COALESCE(delivery_date, public.next_delivery_date(now())),
    updated_at = now()
  WHERE id = v_order.id;

  UPDATE public.payment_attempts SET status = 'paid', last_message = NULL, last_checked_at = now()
  WHERE reference = TRIM(p_reference);

  -- Paystack reports its exact fee; otherwise use its published local rate
  -- (1.5% + ₦100, the ₦100 waived under ₦2,500, capped at ₦2,000).
  v_fee := CASE
    WHEN COALESCE(p_raw_metadata->>'fees_kobo', '') ~ '^[0-9]{1,12}$' THEN round((p_raw_metadata->>'fees_kobo')::NUMERIC / 100)
    ELSE LEAST(2000, round(p_amount_kobo / 100.0 * 0.015) + CASE WHEN p_amount_kobo >= 250000 THEN 100 ELSE 0 END)
  END;
  INSERT INTO public.order_finance (order_id, items, customer_total, food_due, delivery_due, has_estimates)
  SELECT v_order.id, '[]'::jsonb, round(v_order.total), round(v_order.subtotal * 0.8), s.delivery_cost, true
  FROM public.store_settings s WHERE s.id = 1
  ON CONFLICT (order_id) DO NOTHING;
  UPDATE public.order_finance SET payment_fee = v_fee, paid_at = now() WHERE order_id = v_order.id;

  -- Credit CRM customer spend ONLY once payment is truly verified!
  PERFORM public.upsert_customer_from_activity(
    v_order.customer_name, v_order.customer_phone, v_order.customer_email,
    v_order.district, v_order.delivery_address, v_order.landmark, v_order.delivery_instructions,
    v_order.total, true, false, true, 'verified_payment'
  );

  RETURN jsonb_build_object('ok', true, 'idempotentReplay', false, 'orderId', v_order.id);
END;
$$;

-- 8. CUSTOMER LOOKUPS: also return the delivery day

CREATE OR REPLACE FUNCTION public.get_tracked_orders(p_identifiers TEXT[], p_phones TEXT[] DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
  v_trusted BOOLEAN := public.is_trusted_lookup_caller();
  v_phones TEXT[] := public.normalize_phone_list(p_phones);
BEGIN
  IF NOT public.check_visitor_rate_limit('rpc:get_tracked_orders', 60, 1500, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait a moment and try again.';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      CASE WHEN v_trusted OR public.normalize_ng_phone(o.customer_phone) = ANY(v_phones) THEN
        jsonb_build_object(
          'id', o.id,
          'order_number', o.order_number,
          'created_at', o.created_at,
          'customer_name', o.customer_name,
          'customer_phone', o.customer_phone,
          'customer_email', o.customer_email,
          'delivery_address', o.delivery_address,
          'district', o.district,
          'landmark', o.landmark,
          'delivery_instructions', o.delivery_instructions,
          'subtotal', o.subtotal,
          'delivery_fee', o.delivery_fee,
          'total', o.total,
          'payment_status', o.payment_status,
          'payment_method', o.payment_method,
          'order_status', o.order_status,
          'delivery_date', o.delivery_date,
          'status_history', o.status_history,
          'assigned_rider', o.assigned_rider,
          'delivery_pin', (SELECT p.pin FROM public.order_delivery_pins p WHERE p.order_id = o.id),
          'is_custom_list_order', o.is_custom_list_order,
          'quotation_id', o.quotation_id,
          'limited', false,
          'order_items', COALESCE(
            (SELECT jsonb_agg(
              jsonb_build_object(
                'id', i.id,
                'product_id', i.product_id,
                'product_name', i.product_name,
                'variant_name', i.variant_name,
                'unit', i.unit,
                'unit_price', i.unit_price,
                'quantity', i.quantity,
                'subtotal', i.subtotal,
                'instructions', i.instructions,
                'substitution_status', i.substitution_status
              )
            ) FROM public.order_items i WHERE i.order_id = o.id),
            '[]'::jsonb
          )
        )
      ELSE
        -- Status-only view: no name, phone, email, address, rider or PIN.
        jsonb_build_object(
          'id', o.id,
          'order_number', o.order_number,
          'created_at', o.created_at,
          'district', o.district,
          'subtotal', o.subtotal,
          'delivery_fee', o.delivery_fee,
          'total', o.total,
          'payment_status', o.payment_status,
          'payment_method', o.payment_method,
          'order_status', o.order_status,
          'delivery_date', o.delivery_date,
          'status_history', o.status_history,
          'is_custom_list_order', o.is_custom_list_order,
          'quotation_id', o.quotation_id,
          'limited', true,
          'order_items', COALESCE(
            (SELECT jsonb_agg(
              jsonb_build_object(
                'id', i.id,
                'product_id', i.product_id,
                'product_name', i.product_name,
                'variant_name', i.variant_name,
                'unit', i.unit,
                'unit_price', i.unit_price,
                'quantity', i.quantity,
                'subtotal', i.subtotal,
                'substitution_status', i.substitution_status
              )
            ) FROM public.order_items i WHERE i.order_id = o.id),
            '[]'::jsonb
          )
        )
      END
      ORDER BY o.created_at DESC
    ),
    '[]'::jsonb
  ) INTO v_result
  FROM public.orders o
  WHERE COALESCE(array_length(p_identifiers, 1), 0) BETWEEN 1 AND 25
    AND (o.id = ANY(p_identifiers) OR UPPER(o.order_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x));

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.restore_customer_history(p_phone text, p_email text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_norm_phone TEXT;
  v_clean_email TEXT;
  v_profile JSONB;
  v_orders JSONB;
  v_requests JSONB;
BEGIN
  IF NOT public.check_visitor_rate_limit('rpc:restore_customer_history', 10, 300, 60) THEN
    RAISE EXCEPTION 'Too many attempts. Please wait a minute and try again.';
  END IF;

  v_norm_phone := public.normalize_ng_phone(p_phone);
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));

  IF v_norm_phone = '' OR v_clean_email = '' THEN
    RETURN jsonb_build_object('found', false, 'profile', NULL, 'orders', '[]'::jsonb, 'custom_requests', '[]'::jsonb);
  END IF;

  -- 1. Match saved customer profile
  SELECT jsonb_build_object(
    'name', c.name,
    'phone', c.phone,
    'email', c.email,
    'address', c.address,
    'district', c.district,
    'landmark', c.landmark,
    'deliveryInstructions', c.delivery_instructions,
    'marketingOptIn', c.marketing_opt_in
  )
  INTO v_profile
  FROM public.customers c
  WHERE c.normalized_phone = v_norm_phone
    AND LOWER(TRIM(c.email)) = v_clean_email
  LIMIT 1;

  -- 2. Match all orders (excluding internal staff profit margins)
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', o.id, 'order_number', o.order_number, 'created_at', o.created_at,
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone,
      'customer_email', o.customer_email, 'delivery_address', o.delivery_address,
      'district', o.district, 'landmark', o.landmark,
      'delivery_instructions', o.delivery_instructions, 'subtotal', o.subtotal,
      'delivery_fee', o.delivery_fee, 'total', o.total,
      'payment_status', o.payment_status, 'payment_method', o.payment_method,
      'order_status', o.order_status, 'delivery_date', o.delivery_date, 'status_history', o.status_history,
      'assigned_rider', o.assigned_rider, 'is_custom_list_order', o.is_custom_list_order,
      'quotation_id', o.quotation_id,
      'order_items', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id', i.id, 'product_id', i.product_id, 'product_name', i.product_name,
        'variant_name', i.variant_name, 'unit', i.unit, 'unit_price', i.unit_price,
        'quantity', i.quantity, 'subtotal', i.subtotal, 'instructions', i.instructions,
        'substitution_status', i.substitution_status
      )) FROM public.order_items i WHERE i.order_id = o.id), '[]'::jsonb)
    ) ORDER BY o.created_at DESC
  ), '[]'::jsonb)
  INTO v_orders
  FROM public.orders o
  WHERE public.normalize_ng_phone(o.customer_phone) = v_norm_phone
    AND LOWER(TRIM(o.customer_email)) = v_clean_email;

  -- 3. Match all custom shopping requests & quotations
  SELECT COALESCE(jsonb_agg(
    jsonb_build_object(
      'id', r.id, 'request_number', r.request_number, 'created_at', r.created_at,
      'customer_name', r.customer_name, 'phone', r.phone, 'email', r.email,
      'delivery_address', r.delivery_address, 'district', r.district,
      'additional_instructions', r.additional_instructions, 'attached_photo_url', r.attached_photo_url,
      'status', r.status, 'status_history', r.status_history,
      'linked_order_number', r.linked_order_number,
      'last_edited_at', r.last_edited_at, 'edit_count', r.edit_count, 'has_unread_edit', r.has_unread_edit,
      'items', r.items,
      'custom_quotations', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'id', q.id, 'quotation_number', q.quotation_number, 'request_id', q.request_id,
        'created_at', q.created_at, 'expires_at', q.expires_at,
        'customer_name', q.customer_name, 'phone', q.phone, 'email', q.email,
        'delivery_address', q.delivery_address, 'district', q.district,
        'items_subtotal', q.items_subtotal, 'delivery_fee', q.delivery_fee,
        'total_payable', q.total_payable, 'status', q.status,
        'staff_notes', q.staff_notes, 'items', q.items
      )) FROM public.custom_quotations q WHERE q.request_id = r.id), '[]'::jsonb)
    ) ORDER BY r.created_at DESC
  ), '[]'::jsonb)
  INTO v_requests
  FROM public.custom_shopping_requests r
  WHERE public.normalize_ng_phone(r.phone) = v_norm_phone
    AND LOWER(TRIM(r.email)) = v_clean_email;

  -- Fallback profile from most recent order or custom list if not yet in customers table
  IF v_profile IS NULL AND jsonb_array_length(v_orders) > 0 THEN
    v_profile := jsonb_build_object(
      'name', v_orders->0->>'customer_name',
      'phone', v_orders->0->>'customer_phone',
      'email', v_orders->0->>'customer_email',
      'address', v_orders->0->>'delivery_address',
      'district', v_orders->0->>'district',
      'landmark', v_orders->0->>'landmark',
      'deliveryInstructions', v_orders->0->>'delivery_instructions'
    );
  ELSIF v_profile IS NULL AND jsonb_array_length(v_requests) > 0 THEN
    v_profile := jsonb_build_object(
      'name', v_requests->0->>'customer_name',
      'phone', v_requests->0->>'phone',
      'email', v_requests->0->>'email',
      'address', v_requests->0->>'delivery_address',
      'district', v_requests->0->>'district'
    );
  END IF;

  RETURN jsonb_build_object(
    'found', (v_profile IS NOT NULL OR jsonb_array_length(v_orders) > 0 OR jsonb_array_length(v_requests) > 0),
    'profile', v_profile,
    'orders', v_orders,
    'custom_requests', v_requests
  );
END;
$function$;

-- 9. PAYSTACK HELPERS (edge functions only)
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
  INSERT INTO public.payment_attempts (reference, order_id, amount_kobo, channel)
  VALUES (p_reference, v_order.id, round(v_order.total * 100)::BIGINT,
          CASE WHEN p_channel IN ('web', 'mobile_app') THEN p_channel ELSE 'unknown' END);
  RETURN jsonb_build_object('ok', true, 'amountKobo', round(v_order.total * 100)::BIGINT,
    'email', LOWER(TRIM(v_order.customer_email)), 'orderNumber', v_order.order_number);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_payment_attempt(p_reference TEXT, p_status TEXT, p_message TEXT DEFAULT NULL)
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.payment_attempts
  SET status = p_status, last_message = left(p_message, 300), checks = checks + 1, last_checked_at = now()
  WHERE reference = p_reference AND status IN ('started', 'pending', 'failed') AND p_status IN ('started', 'pending', 'failed');
$$;

-- Unfinished payments to ask Paystack about again (for up to 24 hours).
CREATE OR REPLACE FUNCTION public.list_payments_to_recheck(p_limit INTEGER DEFAULT 25)
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(jsonb_agg(jsonb_build_object('reference', reference, 'orderId', order_id)), '[]'::jsonb) FROM (
    SELECT reference, order_id FROM public.payment_attempts
    WHERE status IN ('started', 'pending') AND created_at BETWEEN now() - interval '24 hours' AND now() - interval '2 minutes'
      AND (last_checked_at IS NULL OR last_checked_at < now() - CASE WHEN created_at > now() - interval '1 hour' THEN interval '4 minutes' ELSE interval '30 minutes' END)
    ORDER BY last_checked_at NULLS FIRST, created_at LIMIT LEAST(GREATEST(p_limit, 1), 50)
  ) q;
$$;

REVOKE ALL ON FUNCTION public.start_payment_attempt(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_payment_attempt(TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.list_payments_to_recheck(INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_payment_attempt(TEXT, TEXT, TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_payment_attempt(TEXT, TEXT, TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.list_payments_to_recheck(INTEGER) TO service_role;

-- 10. ADMIN: PAYMENT PROBLEMS (owner only)
CREATE OR REPLACE FUNCTION public.get_payment_problems(p_search TEXT DEFAULT '')
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_q TEXT := LOWER(TRIM(COALESCE(p_search, '')));
  v_phone TEXT := public.normalize_ng_phone(COALESCE(p_search, ''));
  v_rows JSONB;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can view payment problems.';
  END IF;
  SELECT COALESCE(jsonb_agg(r ORDER BY (r->>'status') = 'review' DESC, r->>'createdAt' DESC), '[]'::jsonb) INTO v_rows FROM (
    SELECT jsonb_build_object(
      'reference', a.reference, 'status', COALESCE(a.status, 'not_started'), 'message', a.last_message,
      'lastCheckedAt', a.last_checked_at, 'resolvedAt', a.resolved_at,
      'orderId', o.id, 'orderNumber', o.order_number, 'createdAt', COALESCE(a.created_at, o.created_at),
      'customerName', o.customer_name, 'customerPhone', o.customer_phone, 'customerEmail', o.customer_email,
      'total', o.total, 'amountReceived', CASE WHEN a.status = 'review' THEN a.amount_kobo / 100 END,
      'orderPaymentStatus', o.payment_status
    ) AS r
    FROM public.orders o
    LEFT JOIN public.payment_attempts a ON a.order_id = o.id
    WHERE (a.status = 'review' OR o.payment_status IN ('pending', 'failed'))
      AND (v_q = '' OR LOWER(o.order_number) LIKE '%' || v_q || '%' OR LOWER(o.customer_name) LIKE '%' || v_q || '%'
           OR LOWER(o.customer_email) = v_q OR LOWER(a.reference) = v_q
           OR (length(v_phone) >= 7 AND public.normalize_ng_phone(o.customer_phone) = v_phone))
    ORDER BY COALESCE(a.created_at, o.created_at) DESC LIMIT 200
  ) t;
  RETURN v_rows;
END;
$$;

CREATE OR REPLACE FUNCTION public.resolve_payment_problem(p_reference TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can close payment problems.';
  END IF;
  UPDATE public.payment_attempts SET resolved_at = now() WHERE reference = p_reference AND status = 'review';
  RETURN FOUND;
END;
$$;

-- 11. PAYING THE SHOPPER (the owner records a transfer they made themselves)
CREATE OR REPLACE FUNCTION public.create_shopper_payout(p_order_ids TEXT[], p_reference TEXT DEFAULT NULL)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids TEXT[];
  v_food INTEGER;
  v_delivery INTEGER;
  v_id TEXT;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can record money sent to the shopper.';
  END IF;
  -- Locks the rows, so the same order can never be paid out twice.
  SELECT array_agg(order_id), sum(food_due), sum(delivery_due) INTO v_ids, v_food, v_delivery FROM (
    SELECT f.order_id, f.food_due, f.delivery_due
    FROM public.order_finance f JOIN public.orders o ON o.id = f.order_id
    WHERE f.order_id = ANY(p_order_ids) AND f.payout_id IS NULL AND o.payment_status = 'paid'
    FOR UPDATE OF f
  ) q;
  IF v_ids IS NULL OR cardinality(v_ids) <> (SELECT count(DISTINCT x) FROM unnest(p_order_ids) x) THEN
    RAISE EXCEPTION 'Some of these orders were already sent or are not paid. Refresh and try again.';
  END IF;
  INSERT INTO public.shopper_payouts (food_total, delivery_total, order_count, reference)
  VALUES (v_food, v_delivery, cardinality(v_ids), NULLIF(left(TRIM(COALESCE(p_reference, '')), 120), ''))
  RETURNING id INTO v_id;
  UPDATE public.order_finance SET payout_id = v_id WHERE order_id = ANY(v_ids);
  RETURN jsonb_build_object('ok', true, 'id', v_id, 'food', v_food, 'delivery', v_delivery, 'total', v_food + v_delivery);
END;
$$;

CREATE OR REPLACE FUNCTION public.void_shopper_payout(p_payout_id TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can undo a payout record.';
  END IF;
  UPDATE public.shopper_payouts SET voided_at = now() WHERE id = p_payout_id AND voided_at IS NULL;
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.order_finance SET payout_id = NULL WHERE payout_id = p_payout_id;
  RETURN true;
END;
$$;

-- Correct what one order owes the shopper (e.g. an item was unavailable).
CREATE OR REPLACE FUNCTION public.adjust_order_dues(p_order_id TEXT, p_food_due INTEGER, p_delivery_due INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only the owner can change what the shopper is owed.';
  END IF;
  UPDATE public.order_finance SET food_due = p_food_due, delivery_due = p_delivery_due, has_estimates = false
  WHERE order_id = p_order_id AND payout_id IS NULL;
  RETURN FOUND;
END;
$$;

-- 12. THE SHOPPER'S OWN ACCOUNT. Never returns the customer's total, Paystack's
-- fee or the owner's gain.
CREATE OR REPLACE FUNCTION public.get_shopper_account(p_limit INTEGER DEFAULT 300)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can view this account.';
  END IF;
  RETURN jsonb_build_object(
    'orders', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object(
        'orderId', o.id, 'orderNumber', o.order_number, 'paidAt', f.paid_at, 'deliveryDate', o.delivery_date,
        'district', o.district, 'orderStatus', o.order_status, 
        -- A refunded order that was never sent owes the shopper nothing.
        'items', CASE WHEN c.closed THEN '[]'::jsonb ELSE f.items END,
        'foodDue', CASE WHEN c.closed THEN 0 ELSE f.food_due END,
        'deliveryDue', CASE WHEN c.closed THEN 0 ELSE f.delivery_due END,
        'hasEstimates', f.has_estimates AND NOT c.closed, 'payoutId', f.payout_id,
        'marketCost', f.shopper_market_cost
      ) AS r
      FROM public.order_finance f JOIN public.orders o ON o.id = f.order_id
      CROSS JOIN LATERAL (SELECT o.payment_status = 'refunded' AND f.payout_id IS NULL AS closed) c
      WHERE f.paid_at IS NOT NULL AND (o.payment_status IN ('paid', 'refunded') OR f.payout_id IS NOT NULL)
      ORDER BY f.paid_at DESC NULLS LAST LIMIT LEAST(GREATEST(p_limit, 1), 1000)
    ) q),
    'payouts', (SELECT COALESCE(jsonb_agg(r), '[]'::jsonb) FROM (
      SELECT jsonb_build_object('id', id, 'createdAt', created_at, 'food', food_total, 'delivery', delivery_total,
        'orders', order_count, 'reference', reference) AS r
      FROM public.shopper_payouts WHERE voided_at IS NULL ORDER BY created_at DESC LIMIT 100
    ) p)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_shopper_market_cost(p_order_id TEXT, p_market_cost INTEGER)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_shopper_or_admin() THEN
    RAISE EXCEPTION 'Only the shopper or the owner can record this.';
  END IF;
  UPDATE public.order_finance SET shopper_market_cost = p_market_cost WHERE order_id = p_order_id;
  RETURN FOUND;
END;
$$;

DO $$
DECLARE f TEXT;
BEGIN
  FOREACH f IN ARRAY ARRAY[
    'get_payment_problems(TEXT)', 'resolve_payment_problem(TEXT)', 'create_shopper_payout(TEXT[], TEXT)',
    'void_shopper_payout(TEXT)', 'adjust_order_dues(TEXT, INTEGER, INTEGER)', 'get_shopper_account(INTEGER)',
    'set_shopper_market_cost(TEXT, INTEGER)'
  ] LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC, anon', f);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO authenticated', f);
  END LOOP;
END;
$$;
