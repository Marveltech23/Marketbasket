-- ==========================================================
-- MarketBasket Abuja — Supabase PostgreSQL Database Schema
-- ==========================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. PROFILES (Extends Supabase Auth users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  name TEXT,
  phone TEXT,
  role TEXT DEFAULT 'customer' CHECK (role IN ('customer', 'staff', 'admin')),
  delivery_address TEXT,
  district TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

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
  ADD COLUMN IF NOT EXISTS linked_order_number TEXT;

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
      AND role IN ('admin', 'staff')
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

-- Orders: customers can insert & view their own; staff can view & manage all
DROP POLICY IF EXISTS "Customer View Own Orders" ON public.orders;
CREATE POLICY "Customer View Own Orders" ON public.orders FOR SELECT 
  USING (auth.uid() = customer_id OR public.is_staff());

DROP POLICY IF EXISTS "Customer Insert Orders" ON public.orders;
CREATE POLICY "Customer Insert Orders" ON public.orders FOR INSERT 
  WITH CHECK (true);

DROP POLICY IF EXISTS "Staff Manage Orders" ON public.orders;
CREATE POLICY "Staff Manage Orders" ON public.orders FOR UPDATE
  USING (public.is_staff()) WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "Insert Order Items" ON public.order_items;
CREATE POLICY "Insert Order Items" ON public.order_items FOR INSERT
  WITH CHECK (true);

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
  WITH CHECK (true);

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
  WHERE o.id = ANY(p_identifiers) OR UPPER(o.order_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x);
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
  WHERE r.id = ANY(p_identifiers) OR UPPER(r.request_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x);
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
BEGIN
  IF p_decision = 'approved' THEN
    UPDATE public.custom_quotations
    SET status = 'approved_and_paid'
    WHERE id = p_quotation_id AND request_id = p_request_id;

    UPDATE public.custom_shopping_requests
    SET
      status = 'approved',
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
    WHERE id = p_quotation_id AND request_id = p_request_id;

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
BEGIN
  v_norm_phone := public.normalize_ng_phone(p_phone);
  v_clean_email := LOWER(TRIM(COALESCE(p_email, '')));
  IF v_norm_phone = '' THEN
    RETURN FALSE;
  END IF;

  INSERT INTO public.customers (
    normalized_phone, name, phone, email, district, address, landmark, delivery_instructions,
    total_orders, total_spent, custom_lists_count, marketing_opt_in, source,
    first_seen_at, last_activity_at
  )
  VALUES (
    v_norm_phone,
    TRIM(COALESCE(p_name, 'Customer')),
    TRIM(p_phone),
    v_clean_email,
    COALESCE(p_district, ''),
    COALESCE(p_address, ''),
    p_landmark,
    p_delivery_instructions,
    CASE WHEN p_is_order THEN 1 ELSE 0 END,
    CASE WHEN p_is_order THEN COALESCE(p_order_amount, 0) ELSE 0 END,
    CASE WHEN p_is_custom_list THEN 1 ELSE 0 END,
    COALESCE(p_marketing_opt_in, true),
    COALESCE(p_source, 'checkout'),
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
    total_orders = public.customers.total_orders + CASE WHEN p_is_order THEN 1 ELSE 0 END,
    total_spent = public.customers.total_spent + CASE WHEN p_is_order THEN COALESCE(p_order_amount, 0) ELSE 0 END,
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
      'linked_order_number', r.linked_order_number, 'items', r.items,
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
-- OWNER SETUP NOTE:
-- After creating your admin user in Supabase Auth -> Users,
-- run this once in SQL Editor (replace with your user UUID):
--
-- INSERT INTO public.profiles (id, name, role)
-- VALUES ('YOUR-AUTH-USER-UUID', 'MarketBasket Owner', 'admin')
-- ON CONFLICT (id) DO UPDATE SET role = 'admin';
-- ==========================================================
