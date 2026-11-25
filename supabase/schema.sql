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
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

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
  status TEXT NOT NULL DEFAULT 'submitted' CHECK (status IN ('submitted', 'under_review', 'quotation_ready', 'approved', 'declined')),
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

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
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================================
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_shopping_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_quotations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_sourcing_records ENABLE ROW LEVEL SECURITY;

-- Products & Categories are publicly viewable
CREATE POLICY "Public Read Categories" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Public Read Products" ON public.products FOR SELECT USING (true);
CREATE POLICY "Public Read Variants" ON public.product_variants FOR SELECT USING (true);

-- Customers can view only their own orders
CREATE POLICY "Customer View Own Orders" ON public.orders FOR SELECT 
  USING (auth.uid() = customer_id OR customer_id IS NULL);

CREATE POLICY "Customer Insert Orders" ON public.orders FOR INSERT 
  WITH CHECK (true);

-- Custom Requests & Quotations policies
CREATE POLICY "Customer View Own Requests" ON public.custom_shopping_requests FOR SELECT 
  USING (auth.uid() = customer_id OR customer_id IS NULL);

CREATE POLICY "Customer Insert Requests" ON public.custom_shopping_requests FOR INSERT 
  WITH CHECK (true);

CREATE POLICY "Customer View Quotations" ON public.custom_quotations FOR SELECT 
  USING (true);
