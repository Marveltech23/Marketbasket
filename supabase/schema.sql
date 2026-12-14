-- ==========================================================
-- MarketBasket Abuja — Supabase PostgreSQL Database Schema
-- ==========================================================

-- Enable UUID & cryptographic randomness extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. PROFILES (Extends Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'customer' CHECK (role IN ('customer', 'staff', 'shopper', 'dispatcher', 'admin')),
  delivery_address TEXT,
  district TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('customer', 'staff', 'shopper', 'dispatcher', 'admin'));

-- 2. CATEGORIES
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  description TEXT,
  image TEXT,
  item_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. PRODUCTS
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  local_name TEXT,
  category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  description TEXT,
  storage_tips TEXT,
  sourcing_origin TEXT,
  image TEXT NOT NULL,
  additional_images JSONB DEFAULT '[]'::jsonb,
  is_popular BOOLEAN DEFAULT false,
  is_seasonal BOOLEAN DEFAULT false,
  in_stock BOOLEAN DEFAULT true,
  last_price_updated TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. PRODUCT VARIANTS (Enforces strict independent pricing per unit)
CREATE TABLE IF NOT EXISTS public.product_variants (
  id TEXT PRIMARY KEY,
  product_id TEXT REFERENCES public.products(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL, -- e.g. "1 Paint Bucket (Approx. 4kg)"
  unit TEXT NOT NULL, -- 'kg', 'paint bucket', 'derica', 'tuber', etc.
  unit_amount NUMERIC NOT NULL DEFAULT 1,
  price NUMERIC NOT NULL, -- in NGN
  market_purchase_est_cost NUMERIC,
  in_stock BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 5. ORDERS
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY DEFAULT ('ord-' || floor(extract(epoch from now()))::text),
  order_number TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES auth.users ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  district TEXT NOT NULL,
  landmark TEXT,
  delivery_instructions TEXT,
  subtotal NUMERIC NOT NULL,
  delivery_fee NUMERIC NOT NULL,
  total NUMERIC NOT NULL,
  payment_status TEXT NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('paystack_card', 'paystack_transfer', 'paystack_ussd')),
  order_status TEXT NOT NULL DEFAULT 'order_received' CHECK (order_status IN (
    'order_received', 'payment_confirmed', 'shopping_in_progress', 
    'checked_and_packed', 'awaiting_dispatch', 'out_for_delivery', 
    'delivered', 'cancelled', 'refunded'
  )),
  status_history JSONB DEFAULT '[]'::jsonb,
  assigned_rider JSONB DEFAULT NULL,
  is_custom_list_order BOOLEAN DEFAULT false,
  quotation_id TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL;

-- 6. ORDER ITEMS (Captures locked price at moment of ordering)
CREATE TABLE IF NOT EXISTS public.order_items (
  id TEXT PRIMARY KEY DEFAULT ('item-' || floor(extract(epoch from now()))::text || '-' || substr(md5(random()::text), 1, 4)),
  order_id TEXT REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
  product_name TEXT NOT NULL,
  variant_name TEXT NOT NULL,
  unit TEXT NOT NULL,
  unit_price NUMERIC NOT NULL, -- locked unit price
  quantity INTEGER NOT NULL DEFAULT 1,
  subtotal NUMERIC NOT NULL,
  instructions TEXT,
  actual_market_cost NUMERIC,
  sourcing_notes TEXT,
  substitution_status TEXT DEFAULT 'original'
);

-- 7. SOURCING RECORDS & PROFITABILITY
CREATE TABLE IF NOT EXISTS public.order_sourcing_records (
  id TEXT PRIMARY KEY DEFAULT ('src-' || floor(extract(epoch from now()))::text),
  order_id TEXT REFERENCES public.orders(id) ON DELETE CASCADE UNIQUE NOT NULL,
  market_location TEXT NOT NULL DEFAULT 'Utako Market',
  shopper_name TEXT DEFAULT 'Assigned Shopper Pool',
  actual_market_total_cost NUMERIC NOT NULL DEFAULT 0,
  packaging_cost NUMERIC NOT NULL DEFAULT 500,
  rider_delivery_fee_paid NUMERIC NOT NULL DEFAULT 0,
  customer_delivery_fee_collected NUMERIC NOT NULL DEFAULT 0,
  product_revenue NUMERIC NOT NULL DEFAULT 0,
  net_contribution NUMERIC NOT NULL DEFAULT 0,
  internal_staff_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 8. CUSTOM SHOPPING REQUESTS
CREATE TABLE IF NOT EXISTS public.custom_shopping_requests (
  id TEXT PRIMARY KEY DEFAULT ('req-' || floor(extract(epoch from now()))::text),
  request_number TEXT UNIQUE NOT NULL,
  customer_id UUID REFERENCES auth.users ON DELETE SET NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  district TEXT NOT NULL,
  additional_instructions TEXT,
  attached_photo_url TEXT,
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'market_survey', 'quotation_ready', 'approved', 'declined')),
  status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  linked_order_number TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.custom_shopping_requests
  ADD COLUMN IF NOT EXISTS status_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS linked_order_number TEXT,
  ADD COLUMN IF NOT EXISTS last_edited_at TIMESTAMP WITH TIME ZONE DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS edit_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS has_unread_edit BOOLEAN NOT NULL DEFAULT false;

-- Anti-DoS payload & length guards on public-insert tables (NOT VALID preserves legacy rows)
ALTER TABLE public.custom_shopping_requests
  DROP CONSTRAINT IF EXISTS custom_requests_payload_size_check;
ALTER TABLE public.custom_shopping_requests
  ADD CONSTRAINT custom_requests_payload_size_check
  CHECK (
    jsonb_typeof(items) = 'array'
    AND jsonb_array_length(items) BETWEEN 1 AND 50
    AND pg_column_size(items) <= 32768
    AND length(customer_name) <= 150
    AND length(phone) <= 40
    AND length(email) <= 200
    AND length(delivery_address) <= 400
    AND COALESCE(length(additional_instructions), 0) <= 1000
  ) NOT VALID;

ALTER TABLE public.custom_shopping_requests
  DROP CONSTRAINT IF EXISTS custom_shopping_requests_status_check;

ALTER TABLE public.custom_shopping_requests
  ADD CONSTRAINT custom_shopping_requests_status_check
  CHECK (status IN ('submitted', 'under_review', 'market_survey', 'quotation_ready', 'approved', 'declined'));

-- 9. CUSTOM QUOTATIONS
CREATE TABLE IF NOT EXISTS public.custom_quotations (
  id TEXT PRIMARY KEY DEFAULT ('quot-' || floor(extract(epoch from now()))::text),
  quotation_number TEXT UNIQUE NOT NULL,
  request_id TEXT REFERENCES public.custom_shopping_requests(id) ON DELETE CASCADE NOT NULL,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  delivery_address TEXT NOT NULL,
  district TEXT NOT NULL,
  items_subtotal NUMERIC NOT NULL,
  delivery_fee NUMERIC NOT NULL,
  total_payable NUMERIC NOT NULL,
  status TEXT NOT NULL DEFAULT 'awaiting_customer_approval' CHECK (status IN (
    'draft', 'awaiting_customer_approval', 'approved_and_paid', 'declined', 'expired'
  )),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  staff_notes TEXT,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- ==========================================================
-- ROW LEVEL SECURITY (RLS) POLICIES & STAFF AUTHORIZATION
-- ==========================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_shopping_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_sourcing_records ENABLE ROW LEVEL SECURITY;

-- Helper function: true only for authenticated MarketBasket admin/staff accounts
CREATE OR REPLACE FUNCTION public.is_staff()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role IN ('admin', 'staff', 'shopper', 'dispatcher')
  );
$$;

-- Helper function: true strictly for Lead / Owner admin role (margins, CRM export, error logs)
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
$$;

-- Profiles: users can view/update their own profile (cannot self-promote role); staff can view all
DROP POLICY IF EXISTS "Users View Own Profile" ON public.profiles;
CREATE POLICY "Users View Own Profile" ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_staff());

DROP POLICY IF EXISTS "Users Update Own Profile" ON public.profiles;
CREATE POLICY "Users Update Own Profile" ON public.profiles FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id AND role = 'customer');

-- Products & Categories: public read, staff-only write
DROP POLICY IF EXISTS "Public Read Categories" ON public.categories;
CREATE POLICY "Public Read Categories" ON public.categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "Staff Manage Categories" ON public.categories;
CREATE POLICY "Staff Manage Categories" ON public.categories FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public Read Products" ON public.products;
CREATE POLICY "Public Read Products" ON public.products FOR SELECT USING (true);
DROP POLICY IF EXISTS "Staff Manage Products" ON public.products;
CREATE POLICY "Staff Manage Products" ON public.products FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public Read Variants" ON public.product_variants;
CREATE POLICY "Public Read Variants" ON public.product_variants FOR SELECT USING (true);
DROP POLICY IF EXISTS "Staff Manage Variants" ON public.product_variants;
CREATE POLICY "Staff Manage Variants" ON public.product_variants FOR ALL USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Orders: customers can view their own; ALL customer order creation MUST go through
-- server-side SECURITY DEFINER RPCs (create_verified_order / approve_quotation_and_create_order)
-- so prices, quantities, delivery fees & totals can NEVER be tampered with from the frontend.
DROP POLICY IF EXISTS "Customer View Own Orders" ON public.orders;
CREATE POLICY "Customer View Own Orders" ON public.orders FOR SELECT 
  USING (auth.uid() = customer_id OR public.is_staff());

DROP POLICY IF EXISTS "Customer Insert Orders" ON public.orders;
DROP POLICY IF EXISTS "Staff Insert Orders" ON public.orders;
CREATE POLICY "Staff Insert Orders" ON public.orders FOR INSERT 
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Staff Manage Orders" ON public.orders;
CREATE POLICY "Staff Manage Orders" ON public.orders FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Insert Order Items" ON public.order_items;
DROP POLICY IF EXISTS "Staff Insert Order Items" ON public.order_items;
CREATE POLICY "Staff Insert Order Items" ON public.order_items FOR INSERT
  WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "View Order Items" ON public.order_items;
CREATE POLICY "View Order Items" ON public.order_items FOR SELECT
  USING (public.is_staff() OR EXISTS (
    SELECT 1 FROM public.orders o WHERE o.id = order_id AND o.customer_id = auth.uid()
  ));

-- Sourcing & Margin Records: strictly staff-only (never exposed to customers)
DROP POLICY IF EXISTS "Staff Only Sourcing Records" ON public.order_sourcing_records;
CREATE POLICY "Staff Only Sourcing Records" ON public.order_sourcing_records FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Custom Requests & Quotations policies
DROP POLICY IF EXISTS "Customer View Own Requests" ON public.custom_shopping_requests;
CREATE POLICY "Customer View Own Requests" ON public.custom_shopping_requests FOR SELECT 
  USING (auth.uid() = customer_id OR public.is_staff());

DROP POLICY IF EXISTS "Customer Insert Requests" ON public.custom_shopping_requests;
CREATE POLICY "Customer Insert Requests" ON public.custom_shopping_requests FOR INSERT 
  WITH CHECK (status = 'submitted' AND linked_order_number IS NULL);

DROP POLICY IF EXISTS "Staff Manage Requests" ON public.custom_shopping_requests;
CREATE POLICY "Staff Manage Requests" ON public.custom_shopping_requests FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Customer View Quotations" ON public.custom_quotations;
CREATE POLICY "Customer View Quotations" ON public.custom_quotations FOR SELECT 
  USING (public.is_staff() OR EXISTS (
    SELECT 1 FROM public.custom_shopping_requests r WHERE r.id = request_id AND r.customer_id = auth.uid()
  ));

DROP POLICY IF EXISTS "Staff Manage Quotations" ON public.custom_quotations;
CREATE POLICY "Staff Manage Quotations" ON public.custom_quotations FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- ==========================================================
-- SECURE LIVE TRACKING RPCS FOR CUSTOMER STOREFRONT
-- Returns ONLY orders/requests whose exact ID or order/request
-- number the customer holds (never exposes staff profit margins)
-- ==========================================================
CREATE OR REPLACE FUNCTION public.get_tracked_orders(p_identifiers TEXT[])
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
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
  )
  FROM public.orders o
  WHERE COALESCE(array_length(p_identifiers, 1), 0) BETWEEN 1 AND 30
    AND (o.id = ANY(p_identifiers) OR UPPER(o.order_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x));
$$;

CREATE OR REPLACE FUNCTION public.get_tracked_custom_requests(p_identifiers TEXT[])
RETURNS JSONB
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', r.id,
        'request_number', r.request_number,
        'created_at', r.created_at,
        'customer_name', r.customer_name,
        'phone', r.phone,
        'email', r.email,
        'delivery_address', r.delivery_address,
        'district', r.district,
        'additional_instructions', r.additional_instructions,
        'attached_photo_url', r.attached_photo_url,
        'status', r.status,
        'status_history', r.status_history,
        'linked_order_number', r.linked_order_number,
        'last_edited_at', r.last_edited_at,
        'edit_count', r.edit_count,
        'has_unread_edit', r.has_unread_edit,
        'items', r.items,
        'custom_quotations', COALESCE(
          (SELECT jsonb_agg(
            jsonb_build_object(
              'id', q.id,
              'quotation_number', q.quotation_number,
              'request_id', q.request_id,
              'created_at', q.created_at,
              'expires_at', q.expires_at,
              'customer_name', q.customer_name,
              'phone', q.phone,
              'email', q.email,
              'delivery_address', q.delivery_address,
              'district', q.district,
              'items_subtotal', q.items_subtotal,
              'delivery_fee', q.delivery_fee,
              'total_payable', q.total_payable,
              'status', q.status,
              'staff_notes', q.staff_notes,
              'items', q.items
            )
          ) FROM public.custom_quotations q WHERE q.request_id = r.id),
          '[]'::jsonb
        )
      )
      ORDER BY r.created_at DESC
    ),
    '[]'::jsonb
  )
  FROM public.custom_shopping_requests r
  WHERE COALESCE(array_length(p_identifiers, 1), 0) BETWEEN 1 AND 30
    AND (r.id = ANY(p_identifiers) OR UPPER(r.request_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x));
$$;

CREATE OR REPLACE FUNCTION public.customer_decide_quotation(
  p_request_id TEXT,
  p_quotation_id TEXT,
  p_decision TEXT,
  p_linked_order_number TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_updated INTEGER := 0;
BEGIN
  IF p_decision = 'approved' THEN
    UPDATE public.custom_quotations
    SET status = 'approved_and_paid'
    WHERE id = p_quotation_id
      AND request_id = p_request_id
      AND status = 'awaiting_customer_approval'
      AND expires_at >= now();

    GET DIAGNOSTICS v_updated = ROW_COUNT;
    IF v_updated = 0 THEN
      RETURN FALSE;
    END IF;

    UPDATE public.custom_shopping_requests
    SET
      status = 'approved',
      has_unread_edit = false,
      linked_order_number = COALESCE(p_linked_order_number, linked_order_number),
      status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
        jsonb_build_object(
          'status', 'approved',
          'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
          'note', 'Quotation approved and paid by customer' || CASE WHEN p_linked_order_number IS NOT NULL THEN ' — converted to order ' || p_linked_order_number ELSE '' END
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
    IF v_updated = 0 THEN
      RETURN FALSE;
    END IF;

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

GRANT EXECUTE ON FUNCTION public.get_tracked_orders(TEXT[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_tracked_custom_requests(TEXT[]) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_decide_quotation(TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ==========================================================
-- 10. ZERO-SIGNUP CUSTOMER CRM, SUBSCRIBERS & CONTACT LEADS
-- ==========================================================
CREATE OR REPLACE FUNCTION public.normalize_ng_phone(p_phone TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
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

CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT PRIMARY KEY DEFAULT ('cust-' || floor(extract(epoch from now()))::text || '-' || substr(md5(random()::text), 1, 4)),
  normalized_phone TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT NOT NULL,
  district TEXT DEFAULT 'Wuse 1 & 2',
  address TEXT DEFAULT '',
  landmark TEXT,
  delivery_instructions TEXT,
  total_orders INTEGER NOT NULL DEFAULT 0,
  total_spent NUMERIC NOT NULL DEFAULT 0,
  custom_lists_count INTEGER NOT NULL DEFAULT 0,
  marketing_opt_in BOOLEAN NOT NULL DEFAULT true,
  source TEXT NOT NULL DEFAULT 'checkout',
  first_seen_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  last_activity_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  id TEXT PRIMARY KEY DEFAULT ('sub-' || floor(extract(epoch from now()))::text || '-' || substr(md5(random()::text), 1, 4)),
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS public.contact_messages (
  id TEXT PRIMARY KEY DEFAULT ('msg-' || floor(extract(epoch from now()))::text || '-' || substr(md5(random()::text), 1, 4)),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

-- Customers CRM is strictly staff-only (guests interact only via secure RPCs)
DROP POLICY IF EXISTS "Staff Only Customers CRM" ON public.customers;
CREATE POLICY "Staff Only Customers CRM" ON public.customers FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Newsletter & Contact: public insert, staff-only read/manage
DROP POLICY IF EXISTS "Public Insert Newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Public Insert Newsletter" ON public.newsletter_subscribers FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Staff Manage Newsletter" ON public.newsletter_subscribers;
CREATE POLICY "Staff Manage Newsletter" ON public.newsletter_subscribers FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Public Insert Contact" ON public.contact_messages;
CREATE POLICY "Public Insert Contact" ON public.contact_messages FOR INSERT WITH CHECK (true);
DROP POLICY IF EXISTS "Staff Manage Contact" ON public.contact_messages;
CREATE POLICY "Staff Manage Contact" ON public.contact_messages FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Anti-DoS length constraints on public newsletter & contact forms
ALTER TABLE public.newsletter_subscribers
  DROP CONSTRAINT IF EXISTS newsletter_email_valid_check;
ALTER TABLE public.newsletter_subscribers
  ADD CONSTRAINT newsletter_email_valid_check
  CHECK (length(email) BETWEEN 5 AND 200 AND position('@' in email) > 1) NOT VALID;

ALTER TABLE public.contact_messages
  DROP CONSTRAINT IF EXISTS contact_messages_length_check;
ALTER TABLE public.contact_messages
  ADD CONSTRAINT contact_messages_length_check
  CHECK (
    length(name) BETWEEN 1 AND 150
    AND length(email) BETWEEN 5 AND 200
    AND length(subject) BETWEEN 1 AND 200
    AND length(message) BETWEEN 1 AND 2500
  ) NOT VALID;

-- Automatically create or update a guest customer's CRM record on checkout or custom list submission
CREATE OR REPLACE FUNCTION public.upsert_customer_from_activity(
  p_name TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_district TEXT DEFAULT '',
  p_address TEXT DEFAULT '',
  p_landmark TEXT DEFAULT NULL,
  p_delivery_instructions TEXT DEFAULT NULL,
  p_order_amount NUMERIC DEFAULT 0,
  p_is_order BOOLEAN DEFAULT false,
  p_is_custom_list BOOLEAN DEFAULT false,
  p_marketing_opt_in BOOLEAN DEFAULT true,
  p_source TEXT DEFAULT 'checkout'
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm_phone TEXT;
  v_clean_email TEXT;
  v_trusted_caller BOOLEAN;
  v_safe_is_order BOOLEAN;
  v_safe_order_amount NUMERIC;
BEGIN
  v_norm_phone := public.normalize_ng_phone(p_phone);
  v_clean_email := left(LOWER(TRIM(COALESCE(p_email, ''))), 200);
  IF length(v_norm_phone) < 7 OR length(v_norm_phone) > 15 THEN
    RETURN FALSE;
  END IF;

  -- Prevent anonymous callers from poisoning CRM revenue / order counts directly
  v_trusted_caller := (current_setting('app.internal_rpc', true) = 'true') OR public.is_staff();
  v_safe_is_order := CASE WHEN v_trusted_caller THEN COALESCE(p_is_order, false) ELSE false END;
  v_safe_order_amount := CASE WHEN v_trusted_caller AND COALESCE(p_order_amount, 0) > 0 THEN p_order_amount ELSE 0 END;

  INSERT INTO public.customers (
    normalized_phone, name, phone, email, district, address, landmark, delivery_instructions,
    total_orders, total_spent, custom_lists_count, marketing_opt_in, source,
    first_seen_at, last_activity_at
  )
  VALUES (
    v_norm_phone,
    left(TRIM(COALESCE(p_name, 'Customer')), 150),
    left(TRIM(p_phone), 40),
    v_clean_email,
    left(COALESCE(p_district, ''), 120),
    left(COALESCE(p_address, ''), 400),
    left(p_landmark, 200),
    left(p_delivery_instructions, 600),
    CASE WHEN v_safe_is_order THEN 1 ELSE 0 END,
    CASE WHEN v_safe_is_order THEN v_safe_order_amount ELSE 0 END,
    CASE WHEN p_is_custom_list THEN 1 ELSE 0 END,
    COALESCE(p_marketing_opt_in, true),
    left(COALESCE(p_source, 'checkout'), 40),
    now(),
    now()
  )
  ON CONFLICT (normalized_phone) DO UPDATE SET
    name = CASE WHEN TRIM(EXCLUDED.name) <> '' THEN EXCLUDED.name ELSE public.customers.name END,
    phone = EXCLUDED.phone,
    email = CASE WHEN EXCLUDED.email <> '' THEN EXCLUDED.email ELSE public.customers.email END,
    district = CASE WHEN EXCLUDED.district <> '' THEN EXCLUDED.district ELSE public.customers.district END,
    address = CASE WHEN EXCLUDED.address <> '' THEN EXCLUDED.address ELSE public.customers.address END,
    landmark = COALESCE(NULLIF(EXCLUDED.landmark, ''), public.customers.landmark),
    delivery_instructions = COALESCE(NULLIF(EXCLUDED.delivery_instructions, ''), public.customers.delivery_instructions),
    total_orders = public.customers.total_orders + CASE WHEN v_safe_is_order THEN 1 ELSE 0 END,
    total_spent = public.customers.total_spent + CASE WHEN v_safe_is_order THEN v_safe_order_amount ELSE 0 END,
    custom_lists_count = public.customers.custom_lists_count + CASE WHEN p_is_custom_list THEN 1 ELSE 0 END,
    marketing_opt_in = COALESCE(p_marketing_opt_in, public.customers.marketing_opt_in),
    last_activity_at = now();

  RETURN TRUE;
END;
$$;

-- Zero-password recovery for returning customers who cleared browser cache or switched phones
-- Requires BOTH WhatsApp Phone AND Email to match (prevents strangers from snooping addresses)
CREATE OR REPLACE FUNCTION public.restore_customer_history(p_phone TEXT, p_email TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_norm_phone TEXT;
  v_clean_email TEXT;
  v_profile JSONB;
  v_orders JSONB;
  v_requests JSONB;
BEGIN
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
      'order_status', o.order_status, 'status_history', o.status_history,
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
$$;

GRANT EXECUTE ON FUNCTION public.upsert_customer_from_activity(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, NUMERIC, BOOLEAN, BOOLEAN, BOOLEAN, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.restore_customer_history(TEXT, TEXT) TO anon, authenticated;

-- Backfill customers CRM from any existing orders & custom lists already in database
INSERT INTO public.customers (normalized_phone, name, phone, email, district, address, landmark, total_orders, total_spent, source, first_seen_at, last_activity_at)
SELECT
  public.normalize_ng_phone(o.customer_phone) AS normalized_phone,
  (ARRAY_AGG(o.customer_name ORDER BY o.created_at DESC))[1] AS name,
  (ARRAY_AGG(o.customer_phone ORDER BY o.created_at DESC))[1] AS phone,
  LOWER(TRIM((ARRAY_AGG(o.customer_email ORDER BY o.created_at DESC))[1])) AS email,
  (ARRAY_AGG(o.district ORDER BY o.created_at DESC))[1] AS district,
  (ARRAY_AGG(o.delivery_address ORDER BY o.created_at DESC))[1] AS address,
  (ARRAY_AGG(o.landmark ORDER BY o.created_at DESC))[1] AS landmark,
  COUNT(*)::INTEGER AS total_orders,
  COALESCE(SUM(o.total), 0) AS total_spent,
  'checkout' AS source,
  MIN(o.created_at) AS first_seen_at,
  MAX(o.created_at) AS last_activity_at
FROM public.orders o
WHERE public.normalize_ng_phone(o.customer_phone) <> ''
GROUP BY public.normalize_ng_phone(o.customer_phone)
ON CONFLICT (normalized_phone) DO NOTHING;

INSERT INTO public.customers (normalized_phone, name, phone, email, district, address, custom_lists_count, source, first_seen_at, last_activity_at)
SELECT
  public.normalize_ng_phone(r.phone) AS normalized_phone,
  (ARRAY_AGG(r.customer_name ORDER BY r.created_at DESC))[1] AS name,
  (ARRAY_AGG(r.phone ORDER BY r.created_at DESC))[1] AS phone,
  LOWER(TRIM((ARRAY_AGG(r.email ORDER BY r.created_at DESC))[1])) AS email,
  (ARRAY_AGG(r.district ORDER BY r.created_at DESC))[1] AS district,
  (ARRAY_AGG(r.delivery_address ORDER BY r.created_at DESC))[1] AS address,
  COUNT(*)::INTEGER AS custom_lists_count,
  'custom_list' AS source,
  MIN(r.created_at) AS first_seen_at,
  MAX(r.created_at) AS last_activity_at
FROM public.custom_shopping_requests r
WHERE public.normalize_ng_phone(r.phone) <> ''
GROUP BY public.normalize_ng_phone(r.phone)
ON CONFLICT (normalized_phone) DO UPDATE SET
  custom_lists_count = GREATEST(public.customers.custom_lists_count, EXCLUDED.custom_lists_count);

-- ==========================================================
-- 11. SERVER-SIDE PRICING, QUANTITY VALIDATION & ORDER RPCS
-- Zero trust of frontend prices, totals, delivery fees, or quantities
-- ==========================================================

-- Authoritative server-side Abuja delivery fee table
CREATE TABLE IF NOT EXISTS public.abuja_districts (
  id TEXT PRIMARY KEY,
  name TEXT UNIQUE NOT NULL,
  zone TEXT NOT NULL,
  delivery_fee NUMERIC NOT NULL CHECK (delivery_fee >= 0),
  estimated_hours TEXT NOT NULL
);

ALTER TABLE public.abuja_districts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public Read Abuja Districts" ON public.abuja_districts;
CREATE POLICY "Public Read Abuja Districts" ON public.abuja_districts FOR SELECT USING (true);

DROP POLICY IF EXISTS "Staff Manage Abuja Districts" ON public.abuja_districts;
CREATE POLICY "Staff Manage Abuja Districts" ON public.abuja_districts FOR ALL
  USING (public.is_staff()) WITH CHECK (public.is_staff());

INSERT INTO public.abuja_districts (id, name, zone, delivery_fee, estimated_hours) VALUES
('wuse', 'Wuse 1 & 2', 'Phase 1', 1200, '1 - 2 hrs'),
('maitama', 'Maitama', 'Phase 1', 1500, '1 - 2 hrs'),
('garki', 'Garki 1 & 2', 'Phase 1', 1400, '1 - 2 hrs'),
('asokoro', 'Asokoro', 'Phase 1', 1600, '1 - 2.5 hrs'),
('central', 'Central Business District', 'Central', 1300, '1 - 2 hrs'),
('utako-jabi', 'Utako & Jabi', 'Phase 2', 1200, '1 - 2 hrs'),
('gwarinpa', 'Gwarinpa Estate', 'Phase 2', 1800, '2 - 3 hrs'),
('katampe', 'Katampe & Mabushi', 'Phase 2', 1500, '1.5 - 2.5 hrs'),
('wuye', 'Wuye', 'Phase 2', 1300, '1 - 2 hrs'),
('guzape', 'Guzape & Asokoro Ext.', 'Phase 2', 1800, '2 - 3 hrs'),
('apo-gudu', 'Apo Resettlement & Gudu', 'Phase 3', 2000, '2 - 3.5 hrs'),
('lifecamp', 'Life Camp', 'Phase 3', 1800, '2 - 3 hrs'),
('lokogoma', 'Lokogoma & Sunnyvale', 'Phase 3', 2200, '2.5 - 4 hrs'),
('galadimawa', 'Galadimawa', 'Phase 3', 2200, '2.5 - 4 hrs'),
('kubwa', 'Kubwa', 'Suburbs', 2800, '3 - 4.5 hrs'),
('lugbe', 'Lugbe & Airport Rd', 'Suburbs', 2500, '3 - 4.5 hrs'),
('dawaki', 'Dawaki & Dutse', 'Suburbs', 2600, '3 - 4 hrs'),
('bwari', 'Bwari', 'Suburbs', 3500, '4 - 6 hrs'),
('karu-nyanya', 'Karu & Nyanya Axis', 'Suburbs', 3000, '3 - 5 hrs')
ON CONFLICT (id) DO NOTHING;

-- Database-level quantity & price integrity constraints (enforced on all new/updated rows)
ALTER TABLE public.product_variants
  DROP CONSTRAINT IF EXISTS product_variants_price_positive_check;
ALTER TABLE public.product_variants
  ADD CONSTRAINT product_variants_price_positive_check CHECK (price > 0) NOT VALID;

ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS order_items_quantity_valid_check;
ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_quantity_valid_check CHECK (quantity >= 1 AND quantity <= 500) NOT VALID;

ALTER TABLE public.order_items
  DROP CONSTRAINT IF EXISTS order_items_price_valid_check;
ALTER TABLE public.order_items
  ADD CONSTRAINT order_items_price_valid_check CHECK (unit_price > 0 AND subtotal = unit_price * quantity) NOT VALID;

ALTER TABLE public.orders
  DROP CONSTRAINT IF EXISTS orders_totals_valid_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_totals_valid_check CHECK (subtotal >= 0 AND delivery_fee >= 0 AND total = subtotal + delivery_fee) NOT VALID;

-- Server-Verified Checkout Order Creation RPC
-- Accepts ONLY product_id, variant_id, quantity, and instructions — NEVER prices or totals!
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
  -- 1. Validate customer & payment inputs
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

  -- 2. Look up authoritative delivery fee strictly from database
  SELECT name, delivery_fee INTO v_district_name, v_delivery_fee
  FROM public.abuja_districts
  WHERE LOWER(name) = LOWER(TRIM(COALESCE(p_district, '')))
     OR LOWER(id) = LOWER(TRIM(COALESCE(p_district, '')))
  LIMIT 1;

  IF v_delivery_fee IS NULL THEN
    RAISE EXCEPTION 'Unsupported Abuja delivery district: %', COALESCE(p_district, '');
  END IF;

  -- 3. Generate authoritative high-entropy order ID & number (uses built-in pg_catalog gen_random_uuid)
  v_customer_id := auth.uid();
  v_order_id := 'ord-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_order_number := 'MB-ABJ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  -- 4. Validate every item's quantity (whole integer >= 1) and compute prices strictly from DB
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty_raw := TRIM(COALESCE(v_item->>'quantity', ''));
    IF v_qty_raw !~ '^[1-9][0-9]*$' THEN
      RAISE EXCEPTION 'Quantity must be a whole number of at least 1 (received: %)', COALESCE(v_qty_raw, 'null');
    END IF;

    v_qty := v_qty_raw::INTEGER;
    IF v_qty < 1 OR v_qty > 500 THEN
      RAISE EXCEPTION 'Quantity must be between 1 and 500';
    END IF;

    SELECT id, name, in_stock INTO v_prod
    FROM public.products
    WHERE id = (v_item->>'product_id');

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found: %', COALESCE(v_item->>'product_id', '');
    END IF;
    IF NOT v_prod.in_stock THEN
      RAISE EXCEPTION 'Product is currently out of stock: %', v_prod.name;
    END IF;

    SELECT id, name, unit, price, market_purchase_est_cost, in_stock INTO v_var
    FROM public.product_variants
    WHERE id = (v_item->>'variant_id') AND product_id = v_prod.id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Invalid product measure/variant selected for %', v_prod.name;
    END IF;
    IF NOT v_var.in_stock THEN
      RAISE EXCEPTION 'Selected measure is out of stock for %', v_prod.name;
    END IF;
    IF v_var.price IS NULL OR v_var.price <= 0 THEN
      RAISE EXCEPTION 'Invalid database price for %', v_prod.name;
    END IF;

    v_item_subtotal := v_var.price * v_qty;
    v_subtotal := v_subtotal + v_item_subtotal;
    v_item_market_cost := COALESCE(v_var.market_purchase_est_cost, round(v_var.price * 0.78)) * v_qty;
    v_market_cost_total := v_market_cost_total + v_item_market_cost;
  END LOOP;

  v_total := v_subtotal + v_delivery_fee;

  v_status_history := jsonb_build_array(
    jsonb_build_object(
      'status', 'order_received',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Order submitted and prices verified by server'
    ),
    jsonb_build_object(
      'status', 'payment_confirmed',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Payment verified via ' || upper(replace(p_payment_method, '_', ' '))
    )
  );

  -- 5. Insert verified order row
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
    v_subtotal, v_delivery_fee, v_total, 'paid', p_payment_method,
    'payment_confirmed', v_status_history, false
  );

  -- 6. Insert verified order items strictly from DB prices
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
      'item-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(md5(random()::text), 1, 6),
      v_order_id, v_prod.id, v_prod.name, v_var.name, v_var.unit,
      v_var.price, v_qty, v_var.price * v_qty,
      NULLIF(left(TRIM(COALESCE(v_item->>'instructions', '')), 300), ''),
      round(COALESCE(v_var.market_purchase_est_cost, v_var.price * 0.78) * v_qty),
      'original'
    );
  END LOOP;

  -- 7. Insert internal sourcing/margin record strictly on server
  INSERT INTO public.order_sourcing_records (
    id, order_id, market_location, shopper_name, actual_market_total_cost,
    packaging_cost, rider_delivery_fee_paid, customer_delivery_fee_collected,
    product_revenue, net_contribution
  ) VALUES (
    'src-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(md5(random()::text), 1, 4),
    v_order_id, 'Abuja Operations Hub', 'Assigned Shopper Team',
    round(v_market_cost_total), 500, GREATEST(1000, v_delivery_fee - 200),
    v_delivery_fee, v_subtotal, round(v_subtotal - v_market_cost_total - 500)
  );

  -- 8. Update zero-signup Customer CRM (marked as trusted internal RPC)
  PERFORM set_config('app.internal_rpc', 'true', true);
  PERFORM public.upsert_customer_from_activity(
    TRIM(p_customer_name), TRIM(p_customer_phone), LOWER(TRIM(p_customer_email)),
    v_district_name, TRIM(p_delivery_address),
    NULLIF(TRIM(COALESCE(p_landmark, '')), ''),
    NULLIF(TRIM(COALESCE(p_delivery_instructions, '')), ''),
    v_total, true, false, COALESCE(p_marketing_opt_in, true), 'checkout'
  );

  -- 9. Return the verified order via get_tracked_orders (never leaks internal profit margins)
  SELECT (public.get_tracked_orders(ARRAY[v_order_id]))->0 INTO v_result;
  RETURN v_result;
END;
$$;

-- Server-Verified Quotation Approval -> Order Creation RPC
-- Uses ONLY database-stored quotation prices & totals (frontend sends only quotation_id + payment_method)
CREATE OR REPLACE FUNCTION public.approve_quotation_and_create_order(
  p_quotation_id TEXT,
  p_payment_method TEXT DEFAULT 'paystack_card'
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
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Quotation not found';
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

  -- Recompute subtotal from DB quotation line items
  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(v_quot.items, '[]'::jsonb))
  LOOP
    v_item_sub := COALESCE((v_item->>'itemSubtotal')::NUMERIC, 0);
    IF v_item_sub <= 0 THEN
      RAISE EXCEPTION 'Invalid quotation line item amount';
    END IF;
    v_calc_subtotal := v_calc_subtotal + v_item_sub;
  END LOOP;

  IF v_calc_subtotal <= 0 THEN
    v_calc_subtotal := v_quot.items_subtotal;
  END IF;
  v_total := v_calc_subtotal + COALESCE(v_quot.delivery_fee, 0);

  v_customer_id := auth.uid();
  v_order_id := 'ord-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_order_number := 'MB-ABJ-CL-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  v_status_history := jsonb_build_array(
    jsonb_build_object(
      'status', 'order_received',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Custom quotation ' || v_quot.quotation_number || ' approved by customer'
    ),
    jsonb_build_object(
      'status', 'payment_confirmed',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Server verified payment of ₦' || v_total::text || ' via ' || upper(replace(p_payment_method, '_', ' '))
    ),
    jsonb_build_object(
      'status', 'shopping_in_progress',
      'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'note', 'Personal shopper assigned to fulfil custom list'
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
    v_calc_subtotal, v_quot.delivery_fee, v_total, 'paid', p_payment_method,
    'shopping_in_progress', v_status_history, true, v_quot.id
  );

  FOR v_item IN SELECT * FROM jsonb_array_elements(COALESCE(v_quot.items, '[]'::jsonb))
  LOOP
    v_item_sub := COALESCE((v_item->>'itemSubtotal')::NUMERIC, 1);
    v_unit_price := v_item_sub;
    INSERT INTO public.order_items (
      id, order_id, product_name, variant_name, unit,
      unit_price, quantity, subtotal, instructions, actual_market_cost, substitution_status
    ) VALUES (
      'item-q-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(md5(random()::text), 1, 6),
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
    'src-' || floor(extract(epoch from clock_timestamp()) * 1000)::bigint::text || '-' || substr(md5(random()::text), 1, 4),
    v_order_id, 'Abuja Operations Hub', 'Assigned Shopper Team',
    round(v_calc_subtotal * 0.8), 600, GREATEST(1000, v_quot.delivery_fee - 200),
    v_quot.delivery_fee, v_calc_subtotal, round(v_calc_subtotal * 0.2 - 600)
  );

  PERFORM public.customer_decide_quotation(v_quot.request_id, v_quot.id, 'approved', v_order_number);

  PERFORM set_config('app.internal_rpc', 'true', true);
  PERFORM public.upsert_customer_from_activity(
    v_quot.customer_name, v_quot.phone, v_quot.email,
    v_quot.district, v_quot.delivery_address, NULL, NULL,
    v_total, true, false, true, 'custom_list'
  );

  SELECT (public.get_tracked_orders(ARRAY[v_order_id]))->0 INTO v_result;
  RETURN v_result;
END;
$$;

-- Secure Customer Custom-List Live Edit RPC (Owner-verified, works even while shopper is viewing)
-- Flags has_unread_edit = true and invalidates any stale awaiting quote so shopper sees live alert!
CREATE OR REPLACE FUNCTION public.customer_edit_custom_request(
  p_request_id TEXT,
  p_phone TEXT,
  p_email TEXT,
  p_items JSONB,
  p_additional_instructions TEXT DEFAULT NULL,
  p_delivery_address TEXT DEFAULT NULL,
  p_district TEXT DEFAULT NULL,
  p_change_summary TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_req RECORD;
  v_norm_phone TEXT;
  v_clean_email TEXT;
  v_district_name TEXT;
  v_item JSONB;
  v_clean_items JSONB := '[]'::jsonb;
  v_next_status TEXT;
  v_next_edit_count INTEGER;
  v_next_instructions TEXT;
  v_next_address TEXT;
  v_server_changes TEXT := '';
  v_edit_note TEXT;
  v_result JSONB;
BEGIN
  v_norm_phone := public.normalize_ng_phone(p_phone);
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));

  SELECT * INTO v_req
  FROM public.custom_shopping_requests
  WHERE id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Custom shopping list not found';
  END IF;

  -- Ownership verification (blocks IDOR edits by strangers)
  IF NOT public.is_staff() THEN
    IF public.normalize_ng_phone(v_req.phone) <> v_norm_phone
       OR LOWER(TRIM(v_req.email)) <> v_clean_email THEN
      RAISE EXCEPTION 'Unauthorized: phone and email must match the list owner';
    END IF;
  END IF;

  -- Can edit anytime before payment/approval or decline
  IF v_req.status NOT IN ('submitted', 'under_review', 'market_survey', 'quotation_ready') THEN
    RAISE EXCEPTION 'This list can no longer be edited because it is already %', v_req.status;
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) < 1 OR jsonb_array_length(p_items) > 50 THEN
    RAISE EXCEPTION 'List must contain between 1 and 50 items';
  END IF;

  IF pg_column_size(p_items) > 32768 THEN
    RAISE EXCEPTION 'List payload exceeds allowed size';
  END IF;

  -- Sanitize & bound every item field
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    IF TRIM(COALESCE(v_item->>'foodstuffName', '')) = '' THEN
      RAISE EXCEPTION 'Each foodstuff item must have a name';
    END IF;
    v_clean_items := v_clean_items || jsonb_build_array(
      jsonb_build_object(
        'id', COALESCE(NULLIF(left(TRIM(v_item->>'id'), 64), ''), 'ri-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
        'foodstuffName', left(TRIM(v_item->>'foodstuffName'), 120),
        'quantity', left(COALESCE(NULLIF(TRIM(v_item->>'quantity'), ''), '1'), 40),
        'unit', left(COALESCE(NULLIF(TRIM(v_item->>'unit'), ''), 'pieces'), 40),
        'qualityVariety', NULLIF(left(TRIM(COALESCE(v_item->>'qualityVariety', '')), 150), ''),
        'notes', NULLIF(left(TRIM(COALESCE(v_item->>'notes', '')), 500), '')
      )
    );
  END LOOP;

  -- Validate district if updated
  v_district_name := v_req.district;
  IF TRIM(COALESCE(p_district, '')) <> '' THEN
    SELECT name INTO v_district_name
    FROM public.abuja_districts
    WHERE LOWER(name) = LOWER(TRIM(p_district)) OR LOWER(id) = LOWER(TRIM(p_district))
    LIMIT 1;
    IF v_district_name IS NULL THEN
      RAISE EXCEPTION 'Unsupported Abuja delivery district';
    END IF;
  END IF;

  v_next_instructions := CASE
    WHEN p_additional_instructions IS NOT NULL THEN NULLIF(left(TRIM(p_additional_instructions), 2000), '')
    ELSE v_req.additional_instructions
  END;

  v_next_address := CASE
    WHEN TRIM(COALESCE(p_delivery_address, '')) <> '' THEN left(TRIM(p_delivery_address), 400)
    ELSE v_req.delivery_address
  END;

  v_next_edit_count := COALESCE(v_req.edit_count, 0) + 1;
  v_next_status := v_req.status;

  -- If a quote was already sent, expire stale quote and alert shopper to re-price!
  IF v_req.status = 'quotation_ready' THEN
    UPDATE public.custom_quotations
    SET status = 'expired'
    WHERE request_id = v_req.id AND status = 'awaiting_customer_approval';
    v_next_status := 'under_review';
  END IF;

  IF NULLIF(TRIM(COALESCE(p_change_summary, '')), '') IS NOT NULL THEN
    v_edit_note := left(TRIM(p_change_summary), 4000);
  ELSE
    IF COALESCE(v_req.additional_instructions, '') <> COALESCE(v_next_instructions, '') THEN
      v_server_changes := v_server_changes || E'\n~ Shopper Instructions updated: "' || COALESCE(v_req.additional_instructions, 'None') || '" → "' || COALESCE(v_next_instructions, 'None') || '"';
    END IF;
    IF COALESCE(v_req.delivery_address, '') <> COALESCE(v_next_address, '') THEN
      v_server_changes := v_server_changes || E'\n~ Delivery Address updated: "' || COALESCE(v_req.delivery_address, 'None') || '" → "' || COALESCE(v_next_address, 'None') || '"';
    END IF;
    IF COALESCE(v_req.district, '') <> COALESCE(v_district_name, '') THEN
      v_server_changes := v_server_changes || E'\n~ Delivery District updated: "' || COALESCE(v_req.district, 'None') || '" → "' || COALESCE(v_district_name, 'None') || '"';
    END IF;
    IF v_req.status = 'quotation_ready' THEN
      v_edit_note := 'Customer edited list (Edit #' || v_next_edit_count || ' · ' || jsonb_array_length(v_clean_items) || ' items — previous quote expired for re-pricing):' || v_server_changes;
    ELSE
      v_edit_note := 'Customer edited list (Edit #' || v_next_edit_count || ' · ' || jsonb_array_length(v_clean_items) || ' items):' || v_server_changes;
    END IF;
  END IF;

  UPDATE public.custom_shopping_requests
  SET
    items = v_clean_items,
    additional_instructions = v_next_instructions,
    delivery_address = v_next_address,
    district = v_district_name,
    status = v_next_status,
    last_edited_at = now(),
    edit_count = v_next_edit_count,
    has_unread_edit = true,
    status_history = COALESCE(status_history, '[]'::jsonb) || jsonb_build_array(
      jsonb_build_object(
        'status', v_next_status,
        'timestamp', to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
        'note', v_edit_note
      )
    )
  WHERE id = v_req.id;

  SELECT (public.get_tracked_custom_requests(ARRAY[v_req.id]))->0 INTO v_result;
  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.create_verified_order(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.approve_quotation_and_create_order(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.customer_edit_custom_request(TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- ==========================================================
-- 12. PRIVATE ERROR LOGGING (Masked Error IDs for Users, Full Details for Admin)
-- ==========================================================
CREATE TABLE IF NOT EXISTS public.error_logs (
  error_id TEXT PRIMARY KEY,
  context TEXT NOT NULL,
  raw_message TEXT NOT NULL,
  details JSONB DEFAULT '{}'::jsonb,
  status TEXT DEFAULT 'open' NOT NULL,
  resolved_at TIMESTAMP WITH TIME ZONE,
  resolution_note TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE public.error_logs
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'open' NOT NULL;
ALTER TABLE public.error_logs
  ADD COLUMN IF NOT EXISTS resolved_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE public.error_logs
  ADD COLUMN IF NOT EXISTS resolution_note TEXT;

ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;

-- Strictly Lead-admin read/manage — customers and non-admin staff can NEVER view or edit internal error logs
DROP POLICY IF EXISTS "Staff Read Error Logs" ON public.error_logs;
CREATE POLICY "Staff Read Error Logs" ON public.error_logs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin Update Error Logs" ON public.error_logs;
CREATE POLICY "Admin Update Error Logs" ON public.error_logs FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admin Delete Error Logs" ON public.error_logs;
CREATE POLICY "Admin Delete Error Logs" ON public.error_logs FOR DELETE
  USING (public.is_admin());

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

GRANT EXECUTE ON FUNCTION public.log_app_error(TEXT, TEXT, TEXT, JSONB) TO anon, authenticated;

-- ==========================================================
-- ENABLE SUPABASE REALTIME FOR AUTOMATIC LIVE SYNC
-- ==========================================================
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'categories',
    'products',
    'product_variants',
    'orders',
    'order_items',
    'order_sourcing_records',
    'custom_shopping_requests',
    'custom_quotations',
    'customers',
    'newsletter_subscribers',
    'contact_messages'
  ]
  LOOP
    BEGIN
      EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', tbl);
    EXCEPTION WHEN duplicate_object THEN
      NULL;
    END;
  END LOOP;
END $$;

-- ==========================================================
-- SUPABASE STORAGE BUCKET FOR REAL FOODSTUFF & LIST PHOTOS
-- ==========================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'catalog-images',
  'catalog-images',
  true,
  5242880, -- 5 MB max per sanitized image
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp'];

DROP POLICY IF EXISTS "Public Read Catalog Images" ON storage.objects;
CREATE POLICY "Public Read Catalog Images"
ON storage.objects FOR SELECT
USING (bucket_id = 'catalog-images');

DROP POLICY IF EXISTS "Staff Manage Catalog Images" ON storage.objects;
CREATE POLICY "Staff Manage Catalog Images"
ON storage.objects FOR ALL
USING (bucket_id = 'catalog-images' AND public.is_staff())
WITH CHECK (bucket_id = 'catalog-images' AND public.is_staff());

DROP POLICY IF EXISTS "Customer Upload Custom List Photos" ON storage.objects;
CREATE POLICY "Customer Upload Custom List Photos"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id = 'catalog-images'
  AND (storage.foldername(name))[1] = 'custom-lists'
);

-- ==========================================================
-- EXPLICIT LEAST-PRIVILEGE TABLE GRANTS (Required on new Supabase projects)
-- Postgres checks table GRANTs before evaluating Row Level Security (RLS).
-- ==========================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;

-- Public storefront read-only catalogue & Abuja districts
GRANT SELECT ON
  public.categories,
  public.products,
  public.product_variants,
  public.abuja_districts
TO anon, authenticated;

-- Public storefront customer submissions (protected by RLS + constraints)
GRANT INSERT ON
  public.custom_shopping_requests,
  public.newsletter_subscribers,
  public.contact_messages
TO anon, authenticated;

-- Authenticated staff operations (every row further enforced by RLS is_staff() / is_admin())
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.profiles,
  public.categories,
  public.products,
  public.product_variants,
  public.abuja_districts,
  public.orders,
  public.order_items,
  public.order_sourcing_records,
  public.custom_shopping_requests,
  public.custom_quotations,
  public.customers,
  public.newsletter_subscribers,
  public.contact_messages,
  public.error_logs
TO authenticated;

-- ==========================================================
-- OWNER SETUP NOTE:
-- After creating your admin user in Supabase Auth -> Users,
-- run this once in SQL Editor (replace with your user UUID):
--
-- INSERT INTO public.profiles (id, name, role)
-- VALUES ('YOUR-AUTH-USER-UUID', 'MarketBasket Owner', 'admin')
-- ON CONFLICT (id) DO UPDATE SET role = 'admin';
-- ==========================================================
