-- ==========================================================
-- Migration 001: Production Security Hardening (OWASP ASVS 5.0)
-- MarketBasket Abuja — Additive, Backward-Compatible Migration
-- ==========================================================
-- Fixes addressed:
--   C1: Server-side payment_transactions audit table + pending default on unverified orders + atomic record_verified_payment RPC
--   C3: Ownership verification (phone + email) on customer_decide_quotation & approve_quotation_and_create_order; block anon direct approval
--   H1: Granular Postgres RBAC (is_admin, is_shopper_or_admin, is_dispatcher_or_admin) + order financial protection trigger
--   H2: Server-side CSPRNG 4-digit delivery_pin + verify_delivery_pin_and_complete RPC with lockout
--   H3: Separate private bucket `custom-list-photos`; restrict `catalog-images` writes to staff only
--   H4: Postgres-native sliding-window rate limiting on public RPCs + lookup indexes
--   M1: Strict attached_photo_url origin check (blocks external tracking pixels) + insert field locking
--   L2-L4: Lock search_path on normalize_ng_phone, CSPRNG IDs via gen_random_uuid(), B-tree lookup indexes
-- ==========================================================

-- 1. GRANULAR ROLE-BASED ACCESS CONTROL (RBAC) HELPERS
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS TEXT
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shopper_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'staff', 'shopper')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_dispatcher_or_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'staff', 'dispatcher')
  );
$$;

-- Fix L2: Lock search_path on normalize_ng_phone
CREATE OR REPLACE FUNCTION public.normalize_ng_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  digits TEXT;
BEGIN
  digits := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
  IF length(digits) = 10 AND left(digits, 1) IN ('7', '8', '9') THEN
    RETURN '234' || digits;
  ELSIF length(digits) = 11 AND left(digits, 1) = '0' THEN
    RETURN '234' || substr(digits, 2);
  ELSIF length(digits) = 14 AND left(digits, 4) = '2340' THEN
    RETURN '234' || substr(digits, 5);
  END IF;
  RETURN digits;
END;
$$;

-- 2. LIGHTWEIGHT POSTGRES-NATIVE SLIDING-WINDOW RATE LIMITER (H4)
CREATE TABLE IF NOT EXISTS public.rate_limit_events (
  id BIGSERIAL PRIMARY KEY,
  bucket TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_bucket_time
  ON public.rate_limit_events (bucket, created_at DESC);

ALTER TABLE public.rate_limit_events ENABLE ROW LEVEL SECURITY;
-- Zero client policies: accessible strictly via internal SECURITY DEFINER functions
REVOKE ALL ON TABLE public.rate_limit_events FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_bucket TEXT,
  p_max_hits INTEGER,
  p_window_seconds INTEGER
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_hits INTEGER;
BEGIN
  -- Prune expired events opportunistically to keep table tiny
  DELETE FROM public.rate_limit_events
  WHERE bucket = p_bucket
    AND created_at < now() - make_interval(secs => GREATEST(p_window_seconds, 60));

  SELECT COUNT(*)::INTEGER INTO v_hits
  FROM public.rate_limit_events
  WHERE bucket = p_bucket
    AND created_at >= now() - make_interval(secs => p_window_seconds);

  IF v_hits >= p_max_hits THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.rate_limit_events (bucket) VALUES (p_bucket);
  RETURN TRUE;
END;
$$;

-- 3. ZERO-TRUST SERVER-GENERATED CSPRNG 4-DIGIT DELIVERY PIN TABLE (H2)
-- Stored in a separate private table so dispatchers CANNOT query delivery_pin via `SELECT * FROM orders`!
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS pin_verified_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS payment_reference TEXT DEFAULT NULL;

CREATE TABLE IF NOT EXISTS public.order_delivery_pins (
  order_id TEXT PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  pin TEXT NOT NULL CHECK (pin ~ '^[0-9]{4}$'),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.order_delivery_pins ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_delivery_pins FROM anon, authenticated;
GRANT SELECT ON public.order_delivery_pins TO authenticated;

-- Strictly Lead Admin may inspect PINs for support overrides; dispatchers/shoppers get ZERO direct SELECT!
DROP POLICY IF EXISTS "Admin Read Delivery Pins" ON public.order_delivery_pins;
CREATE POLICY "Admin Read Delivery Pins" ON public.order_delivery_pins
  FOR SELECT USING (public.is_admin());

-- Backfill CSPRNG 4-digit PINs for any existing orders missing one
INSERT INTO public.order_delivery_pins (order_id, pin)
SELECT
  o.id,
  lpad((1000 + ((('x' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))::bit(32)::bigint % 9000 + 9000) % 9000))::text, 4, '0')
FROM public.orders o
WHERE NOT EXISTS (SELECT 1 FROM public.order_delivery_pins p WHERE p.order_id = o.id)
ON CONFLICT (order_id) DO NOTHING;

-- 4. PAYMENT TRANSACTIONS AUDIT TABLE (C1 — Atomic Idempotent Paystack Verification)
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id TEXT PRIMARY KEY DEFAULT ('txn-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)),
  reference TEXT UNIQUE NOT NULL,
  order_id TEXT REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  provider TEXT NOT NULL DEFAULT 'paystack',
  amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
  currency TEXT NOT NULL DEFAULT 'NGN',
  status TEXT NOT NULL CHECK (status IN ('initialized', 'verified', 'failed', 'refunded')),
  verified_by TEXT NOT NULL DEFAULT 'webhook',
  raw_metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  verified_at TIMESTAMP WITH TIME ZONE DEFAULT NULL
);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order_id
  ON public.payment_transactions (order_id);

ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin Read Payment Transactions" ON public.payment_transactions;
CREATE POLICY "Admin Read Payment Transactions" ON public.payment_transactions
  FOR SELECT USING (public.is_admin());

GRANT SELECT ON public.payment_transactions TO authenticated;

-- 5. TIGHTEN GRANULAR RLS POLICIES (H1 & M1)
-- Profiles: allow user to update own non-role fields safely without self-promotion
DROP POLICY IF EXISTS "Users Update Own Profile" ON public.profiles;
CREATE POLICY "Users Update Own Profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = public.current_user_role());

-- Catalogue (Categories, Products, Variants): Shopper & Admin only (Dispatchers cannot change prices or delete items)
DROP POLICY IF EXISTS "Staff Manage Categories" ON public.categories;
CREATE POLICY "Staff Manage Categories" ON public.categories FOR ALL
  USING (public.is_shopper_or_admin()) WITH CHECK (public.is_shopper_or_admin());

DROP POLICY IF EXISTS "Staff Manage Products" ON public.products;
CREATE POLICY "Staff Manage Products" ON public.products FOR ALL
  USING (public.is_shopper_or_admin()) WITH CHECK (public.is_shopper_or_admin());

DROP POLICY IF EXISTS "Staff Manage Variants" ON public.product_variants;
CREATE POLICY "Staff Manage Variants" ON public.product_variants FOR ALL
  USING (public.is_shopper_or_admin()) WITH CHECK (public.is_shopper_or_admin());

-- Delivery Zones: Lead Admin only
DROP POLICY IF EXISTS "Staff Manage Abuja Districts" ON public.abuja_districts;
CREATE POLICY "Staff Manage Abuja Districts" ON public.abuja_districts FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Financial Sourcing & Profit Margins: Strictly Lead Admin only (H1)
DROP POLICY IF EXISTS "Staff Only Sourcing Records" ON public.order_sourcing_records;
CREATE POLICY "Staff Only Sourcing Records" ON public.order_sourcing_records FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Customer CRM, Subscribers & Contact Inquiries: Strictly Lead Admin only (H1)
DROP POLICY IF EXISTS "Staff Only Customers CRM" ON public.customers;
CREATE POLICY "Staff Only Customers CRM" ON public.customers FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Staff Manage Newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Staff Manage Newsletter" ON public.newsletter_subscribers FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Staff Manage Contact" ON public.contact_messages;
CREATE POLICY "Staff Manage Contact" ON public.contact_messages FOR ALL
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Custom Requests & Quotations: Shopper & Admin only (Dispatchers have no write access)
DROP POLICY IF EXISTS "Staff Manage Requests" ON public.custom_shopping_requests;
CREATE POLICY "Staff Manage Requests" ON public.custom_shopping_requests FOR UPDATE
  USING (public.is_shopper_or_admin()) WITH CHECK (public.is_shopper_or_admin());

DROP POLICY IF EXISTS "Staff Manage Quotations" ON public.custom_quotations;
CREATE POLICY "Staff Manage Quotations" ON public.custom_quotations FOR ALL
  USING (public.is_shopper_or_admin()) WITH CHECK (public.is_shopper_or_admin());

-- M1: Lock public INSERT on custom_shopping_requests so anon cannot spoof edit counts, linked orders, or external tracking pixels
DROP POLICY IF EXISTS "Customer Insert Requests" ON public.custom_shopping_requests;
CREATE POLICY "Customer Insert Requests" ON public.custom_shopping_requests FOR INSERT
  WITH CHECK (
    status = 'submitted'
    AND linked_order_number IS NULL
    AND COALESCE(edit_count, 0) = 0
    AND COALESCE(has_unread_edit, false) = false
    AND (
      attached_photo_url IS NULL
      OR attached_photo_url ~* '^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$'
      OR attached_photo_url ~* '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/(public|sign)/(catalog-images|custom-list-photos)/'
    )
  );

-- 6. SERVER-SIDE ORDER INTEGRITY TRIGGER (Blocks non-admin price/payment/PIN tampering & enforces PIN RPC for delivery!)
CREATE OR REPLACE FUNCTION public.protect_order_financials_and_pin()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Trusted internal SECURITY DEFINER RPCs or Lead Admin bypass non-admin restrictions
  IF current_setting('app.internal_rpc', true) = 'true' OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  -- Non-admin staff (shopper / dispatcher) may NEVER alter totals, payment status, or payment reference
  IF NEW.subtotal IS DISTINCT FROM OLD.subtotal
     OR NEW.delivery_fee IS DISTINCT FROM OLD.delivery_fee
     OR NEW.total IS DISTINCT FROM OLD.total
     OR NEW.payment_status IS DISTINCT FROM OLD.payment_status
     OR NEW.payment_method IS DISTINCT FROM OLD.payment_method
     OR NEW.payment_reference IS DISTINCT FROM OLD.payment_reference THEN
    RAISE EXCEPTION 'Forbidden: Only Lead Admin or verified payment webhooks may modify order financial fields.';
  END IF;

  -- Non-admin staff MUST use verify_delivery_pin_and_complete RPC to mark an order delivered (H2)
  IF NEW.order_status = 'delivered' AND OLD.order_status IS DISTINCT FROM 'delivered' THEN
    RAISE EXCEPTION 'Forbidden: Delivery completion requires 4-digit PIN verification via verify_delivery_pin_and_complete.';
  END IF;

  -- Non-admin staff cannot issue refunds
  IF NEW.order_status = 'refunded' AND OLD.order_status IS DISTINCT FROM 'refunded' THEN
    RAISE EXCEPTION 'Forbidden: Only Lead Admin may process refunds.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_order_financials_and_pin ON public.orders;
CREATE TRIGGER trg_protect_order_financials_and_pin
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_order_financials_and_pin();

-- 7. SERVER-SIDE 4-DIGIT DELIVERY PIN VERIFICATION RPC (H2 — Zero-Trust against order_delivery_pins)
CREATE OR REPLACE FUNCTION public.verify_delivery_pin_and_complete(
  p_order_id TEXT,
  p_pin TEXT DEFAULT NULL,
  p_override_reason TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order RECORD;
  v_pin_row RECORD;
  v_clean_pin TEXT;
  v_is_lead BOOLEAN;
  v_note TEXT;
  v_next_history JSONB;
BEGIN
  IF NOT public.is_dispatcher_or_admin() THEN
    RAISE EXCEPTION 'Unauthorized: Dispatch or Admin privileges required.';
  END IF;

  v_is_lead := public.is_admin();

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  IF v_order.order_status = 'delivered' THEN
    RETURN jsonb_build_object('ok', true, 'alreadyDelivered', true);
  END IF;

  IF v_order.order_status IN ('cancelled', 'refunded') THEN
    RAISE EXCEPTION 'Cannot deliver a cancelled or refunded order.';
  END IF;

  SELECT * INTO v_pin_row FROM public.order_delivery_pins WHERE order_id = v_order.id FOR UPDATE;

  v_clean_pin := regexp_replace(COALESCE(p_pin, ''), '\D', '', 'g');

  IF TRIM(COALESCE(p_override_reason, '')) <> '' THEN
    IF NOT v_is_lead THEN
      RAISE EXCEPTION 'Unauthorized: Only Lead Admin may override Delivery Confirmation PIN.';
    END IF;
    v_note := 'Delivered via Lead Manager override (' || left(TRIM(p_override_reason), 240) || ')';
  ELSE
    IF COALESCE(v_pin_row.failed_attempts, 0) >= 5 AND NOT v_is_lead THEN
      RAISE EXCEPTION 'PIN locked after 5 failed attempts. Lead Admin override required.';
    END IF;

    IF length(v_clean_pin) <> 4 OR v_pin_row.pin IS NULL OR v_clean_pin <> v_pin_row.pin THEN
      IF v_pin_row.order_id IS NOT NULL THEN
        UPDATE public.order_delivery_pins
        SET failed_attempts = failed_attempts + 1
        WHERE order_id = v_order.id;
      END IF;

      RETURN jsonb_build_object(
        'ok', false,
        'error', 'Incorrect 4-digit Delivery PIN. Ask the customer to read the code from their order tracker.',
        'failedAttempts', COALESCE(v_pin_row.failed_attempts, 0) + 1
      );
    END IF;

    v_note := 'Delivery PIN verified on server & basket handed over safely to customer' ||
      CASE WHEN v_order.assigned_rider IS NOT NULL AND (v_order.assigned_rider->>'name') IS NOT NULL
        THEN ' by ' || (v_order.assigned_rider->>'name')
        ELSE ''
      END;
  END IF;

  v_next_history := COALESCE(v_order.status_history, '[]'::jsonb) || jsonb_build_array(
    jsonb_build_object(
      'status', 'delivered',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', v_note
    )
  );

  PERFORM set_config('app.internal_rpc', 'true', true);
  UPDATE public.order_delivery_pins
  SET verified_at = now()
  WHERE order_id = v_order.id;

  UPDATE public.orders
  SET
    order_status = 'delivered',
    pin_verified_at = now(),
    status_history = v_next_history,
    updated_at = now()
  WHERE id = v_order.id;

  RETURN jsonb_build_object('ok', true, 'note', v_note);
END;
$$;

GRANT EXECUTE ON FUNCTION public.verify_delivery_pin_and_complete(TEXT, TEXT, TEXT) TO authenticated;

-- 8. ATOMIC IDEMPOTENT PAYMENT VERIFICATION RPC (C1 — Paystack Webhook / Lead Admin)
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
    RETURN jsonb_build_object('ok', true, 'idempotentReplay', true, 'orderId', v_existing_txn.order_id);
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for payment verification.';
  END IF;

  v_expected_kobo := ROUND(v_order.total * 100)::BIGINT;
  IF p_amount_kobo < v_expected_kobo THEN
    INSERT INTO public.payment_transactions (
      reference, order_id, provider, amount_kobo, currency, status, verified_by, raw_metadata
    ) VALUES (
      TRIM(p_reference), v_order.id, left(COALESCE(p_provider, 'paystack'), 40),
      p_amount_kobo, 'NGN', 'failed', left(COALESCE(p_verified_by, 'webhook'), 60),
      COALESCE(p_raw_metadata, '{}'::jsonb) || jsonb_build_object('expected_kobo', v_expected_kobo, 'reason', 'underpaid')
    )
    ON CONFLICT (reference) DO NOTHING;
    RAISE EXCEPTION 'Payment amount mismatch: received % kobo, expected % kobo.', p_amount_kobo, v_expected_kobo;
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
    updated_at = now()
  WHERE id = v_order.id;

  -- Credit CRM customer spend ONLY once payment is truly verified!
  PERFORM public.upsert_customer_from_activity(
    v_order.customer_name, v_order.customer_phone, v_order.customer_email,
    v_order.district, v_order.delivery_address, v_order.landmark, v_order.delivery_instructions,
    v_order.total, true, false, true, 'verified_payment'
  );

  RETURN jsonb_build_object('ok', true, 'idempotentReplay', false, 'orderId', v_order.id);
END;
$$;

REVOKE ALL ON FUNCTION public.record_verified_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_verified_payment(TEXT, TEXT, BIGINT, TEXT, TEXT, TEXT, JSONB) TO authenticated, service_role;

-- 9. HARDEN PUBLIC RPCs: OWNERSHIP CHECKS (C3), RATE LIMITS (H4), PENDING PAYMENT DEFAULT (C1) & SERVER PIN (H2)
CREATE OR REPLACE FUNCTION public.get_tracked_orders(p_identifiers TEXT[])
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.check_rate_limit('rpc:get_tracked_orders', 120, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait a moment and try again.';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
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
        'status_history', o.status_history,
        'assigned_rider', o.assigned_rider,
        'delivery_pin', (SELECT p.pin FROM public.order_delivery_pins p WHERE p.order_id = o.id),
        'is_custom_list_order', o.is_custom_list_order,
        'quotation_id', o.quotation_id,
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

-- Hardened customer_decide_quotation (C3: requires owner phone + email; blocks anon from faking 'approved')
CREATE OR REPLACE FUNCTION public.customer_decide_quotation(
  p_request_id TEXT,
  p_quotation_id TEXT,
  p_decision TEXT,
  p_linked_order_number TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL,
  p_email TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_quot RECORD;
  v_trusted_internal BOOLEAN;
  v_updated INTEGER := 0;
BEGIN
  v_trusted_internal := (current_setting('app.internal_rpc', true) = 'true') OR public.is_admin();

  SELECT * INTO v_quot
  FROM public.custom_quotations
  WHERE id = p_quotation_id AND request_id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN FALSE;
  END IF;

  -- C3: Ownership verification (blocks IDOR quotation tampering)
  IF NOT v_trusted_internal THEN
    IF public.normalize_ng_phone(COALESCE(p_phone, '')) <> public.normalize_ng_phone(v_quot.phone)
       OR LOWER(TRIM(COALESCE(p_email, ''))) <> LOWER(TRIM(v_quot.email)) THEN
      RAISE EXCEPTION 'Unauthorized: phone and email must match the quotation owner.';
    END IF;
  END IF;

  IF p_decision = 'approved' THEN
    -- C3: Anonymous callers can NEVER directly mark a quotation approved without creating a verified order
    IF NOT v_trusted_internal THEN
      RAISE EXCEPTION 'Forbidden: Quotations must be approved through approve_quotation_and_create_order.';
    END IF;

    UPDATE public.custom_quotations
    SET status = 'approved_and_paid'
    WHERE id = p_quotation_id
      AND request_id = p_request_id
      AND status = 'awaiting_customer_approval'
      AND expires_at >= now();

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated = 0 THEN RETURN FALSE; END IF;

    UPDATE public.custom_shopping_requests
    SET
      status = 'approved',
      has_unread_edit = false,
      linked_order_number = COALESCE(p_linked_order_number, linked_order_number),
      status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
          'status', 'approved',
          'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
          'note', 'Quotation approved by customer' || CASE WHEN p_linked_order_number IS NOT NULL THEN ' — converted to order ' || p_linked_order_number ELSE '' END
        )
      )
    WHERE id = p_request_id;
    RETURN TRUE;

  ELSIF p_decision = 'declined' THEN
    UPDATE public.custom_quotations
    SET status = 'declined'
    WHERE id = p_quotation_id
      AND request_id = p_request_id
      AND status = 'awaiting_customer_approval';

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated = 0 THEN RETURN FALSE; END IF;

    UPDATE public.custom_shopping_requests
    SET
      status = 'declined',
      status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
          'status', 'declined',
          'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
          'note', 'Quotation declined or adjustment requested by customer'
        )
      )
    WHERE id = p_request_id;
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

-- Revoke legacy 4-arg signature if present and grant hardened 6-arg signature
DROP FUNCTION IF EXISTS public.customer_decide_quotation(TEXT, TEXT, TEXT, TEXT);
GRANT EXECUTE ON FUNCTION public.customer_decide_quotation(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Hardened create_verified_order (C1: payment_status='pending', H2: CSPRNG delivery_pin, H4: rate limit, L4: CSPRNG IDs)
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
  IF p_payment_method NOT IN ('paystack_card', 'paystack_transfer', 'paystack_ussd') THEN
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
  IF p_payment_method NOT IN ('paystack_card', 'paystack_transfer', 'paystack_ussd') THEN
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

DROP FUNCTION IF EXISTS public.approve_quotation_and_create_order(TEXT, TEXT);
GRANT EXECUTE ON FUNCTION public.approve_quotation_and_create_order(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- H4: Rate-limit log_app_error to prevent error_logs storage DoS
CREATE OR REPLACE FUNCTION public.log_app_error(
  p_error_id TEXT,
  p_context TEXT,
  p_raw_message TEXT,
  p_details JSONB DEFAULT '{}'::jsonb
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TRIM(COALESCE(p_error_id, '')) = '' OR length(p_error_id) > 40 THEN
    RETURN FALSE;
  END IF;

  -- Global burst cap: max 60 error log writes per minute across public visitors
  IF NOT public.check_rate_limit('rpc:log_app_error', 60, 60) THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.error_logs (error_id, context, raw_message, details)
  VALUES (
    TRIM(p_error_id),
    left(TRIM(COALESCE(p_context, 'unknown')), 120),
    left(COALESCE(p_raw_message, 'Unknown error'), 4000),
    CASE
      WHEN p_details IS NOT NULL AND pg_column_size(p_details) <= 8192 THEN p_details
      ELSE jsonb_build_object('truncated', true)
    END
  )
  ON CONFLICT (error_id) DO NOTHING;

  RETURN TRUE;
END;
$$;

-- 10. STORAGE HARDENING (H3): Staff-only writes on public `catalog-images`; private bucket for `custom-list-photos`
DROP POLICY IF EXISTS "Customer Upload Custom List Photos" ON storage.objects;

DROP POLICY IF EXISTS "Staff Manage Catalog Images" ON storage.objects;
CREATE POLICY "Staff Manage Catalog Images"
ON storage.objects FOR ALL
USING (bucket_id = 'catalog-images' AND public.is_shopper_or_admin())
WITH CHECK (bucket_id = 'catalog-images' AND public.is_shopper_or_admin());

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'custom-list-photos',
  'custom-list-photos',
  false, -- PRIVATE bucket: no public listing or unauthenticated downloads
  1572864, -- 1.5 MB max for sanitized customer list photo
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = false,
    file_size_limit = 1572864,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Staff Read Private Custom List Photos" ON storage.objects;
CREATE POLICY "Staff Read Private Custom List Photos"
ON storage.objects FOR SELECT
USING (bucket_id = 'custom-list-photos' AND public.is_shopper_or_admin());

DROP POLICY IF EXISTS "Staff Delete Private Custom List Photos" ON storage.objects;
CREATE POLICY "Staff Delete Private Custom List Photos"
ON storage.objects FOR DELETE
USING (bucket_id = 'custom-list-photos' AND public.is_admin());

-- 11. LOOKUP & PERFORMANCE INDEXES (L3)
CREATE INDEX IF NOT EXISTS idx_orders_order_number_upper ON public.orders (UPPER(order_number));
CREATE INDEX IF NOT EXISTS idx_orders_created_at_desc ON public.orders (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_custom_requests_number_upper ON public.custom_shopping_requests (UPPER(request_number));
CREATE INDEX IF NOT EXISTS idx_custom_requests_created_at_desc ON public.custom_shopping_requests (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_created_at_desc ON public.error_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items (order_id);
CREATE INDEX IF NOT EXISTS idx_custom_quotations_request_id ON public.custom_quotations (request_id);
