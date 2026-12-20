-- 005: Accept Monnify as the online payment gateway for the web app.
--
-- What this changes:
--   1. orders.payment_method may now also be 'monnify' (the customer picks card,
--      transfer or USSD inside Monnify's own checkout, so one value covers all).
--   2. create_verified_order and approve_quotation_and_create_order accept
--      p_payment_method = 'monnify'. Their bodies are copied unchanged from
--      001_security_hardening.sql; only the allowed-method list differs.
--
-- Orders are still created with payment_status = 'pending'. They only become
-- 'paid' through public.record_verified_payment, which is called by the
-- verify-monnify / monnify-webhook edge functions after Monnify's API confirms
-- the transaction server-side.
--
-- The old 'paystack_*' values stay allowed so existing orders (and the mobile
-- app, until it switches) keep working.

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method IN ('paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify'));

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
BEGIN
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
  IF p_payment_method NOT IN ('paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify') THEN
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

    SELECT id, name, unit, price, market_purchase_est_cost, in_stock INTO v_var
    FROM public.product_variants
    WHERE id = (v_item->>'variant_id') AND product_id = v_prod.id;

    IF NOT FOUND THEN RAISE EXCEPTION 'Invalid product measure selected for %', v_prod.name; END IF;
    IF NOT v_var.in_stock THEN RAISE EXCEPTION 'Selected measure is out of stock for %', v_prod.name; END IF;
    IF v_var.price IS NULL OR v_var.price <= 0 THEN RAISE EXCEPTION 'Invalid database price for %', v_prod.name; END IF;

    v_item_subtotal := v_var.price * v_qty;
    v_subtotal := v_subtotal + v_item_subtotal;
    v_item_market_cost := COALESCE(v_var.market_purchase_est_cost, round(v_var.price * 0.78)) * v_qty;
    v_market_cost_total := v_market_cost_total + v_item_market_cost;
  END LOOP;

  v_total := v_subtotal + v_delivery_fee;

  -- C1: Never trust frontend claim of 'paid' — server awaits verified Paystack webhook or Lead Admin confirmation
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
    SELECT id, name, unit, price, market_purchase_est_cost INTO v_var
    FROM public.product_variants WHERE id = (v_item->>'variant_id') AND product_id = v_prod.id;

    INSERT INTO public.order_items (
      id, order_id, product_id, product_name, variant_name, unit,
      unit_price, quantity, subtotal, instructions, actual_market_cost, substitution_status
    ) VALUES (
      'item-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16),
      v_order_id, v_prod.id, v_prod.name, v_var.name, v_var.unit,
      v_var.price, v_qty, v_var.price * v_qty,
      NULLIF(left(TRIM(COALESCE(v_item->>'instructions', '')), 300), ''),
      round(COALESCE(v_var.market_purchase_est_cost, v_var.price * 0.78) * v_qty),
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
    round(v_market_cost_total), 500, GREATEST(1000, v_delivery_fee - 200),
    v_delivery_fee, v_subtotal, round(v_subtotal - v_market_cost_total - 500)
  );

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

-- Hardened approve_quotation_and_create_order (C1: pending default, C3: owner phone+email check, H2: server PIN)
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
BEGIN
  IF p_payment_method NOT IN ('paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify') THEN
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
  v_total := v_calc_subtotal + COALESCE(v_quot.delivery_fee, 0);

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
    v_calc_subtotal, v_quot.delivery_fee, v_total, 'pending', p_payment_method,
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
      round(v_item_sub * 0.8),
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
    round(v_calc_subtotal * 0.8), 600, GREATEST(1000, v_quot.delivery_fee - 200),
    v_quot.delivery_fee, v_calc_subtotal, round(v_calc_subtotal * 0.2 - 600)
  );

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
