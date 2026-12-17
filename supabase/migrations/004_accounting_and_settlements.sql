-- 004_accounting_and_settlements.sql
-- Adds explicit Marvab Technology vs. OBM Foods (Shopper) accounting fields,
-- Stand-Alone Delivery provider tracking (Bolt / inDrive / Rider),
-- strict non-negative financial CHECK constraints, and a shared OBM -> Marvab settlement log.
-- Safe & idempotent: can be re-run without affecting existing orders or products.

-- 1. Product Variants: store OBM Shopper Supply Price & Marvab Tiered Markup (strictly non-negative, <= ₦50M)
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS obm_supply_price INTEGER CHECK (obm_supply_price IS NULL OR (obm_supply_price >= 0 AND obm_supply_price <= 50000000)),
  ADD COLUMN IF NOT EXISTS marvab_markup INTEGER CHECK (marvab_markup IS NULL OR (marvab_markup >= 0 AND marvab_markup <= 50000000));

-- 2. Order Sourcing Records: separate OBM Shopper Earnings, Marvab Earnings, and Stand-Alone Delivery
ALTER TABLE public.order_sourcing_records
  ADD COLUMN IF NOT EXISTS delivery_provider TEXT DEFAULT 'Bolt'
    CHECK (delivery_provider IN ('Bolt', 'inDrive', 'Bike Rider', 'Logistics Company', 'Pay Driver on Arrival')),
  ADD COLUMN IF NOT EXISTS obm_supply_total INTEGER CHECK (obm_supply_total IS NULL OR (obm_supply_total >= 0 AND obm_supply_total <= 50000000)),
  ADD COLUMN IF NOT EXISTS obm_earnings INTEGER CHECK (obm_earnings IS NULL OR (obm_earnings >= -50000000 AND obm_earnings <= 50000000)),
  ADD COLUMN IF NOT EXISTS marvab_earnings INTEGER CHECK (marvab_earnings IS NULL OR (marvab_earnings >= 0 AND marvab_earnings <= 50000000)),
  ADD COLUMN IF NOT EXISTS marvab_settlement_status TEXT DEFAULT 'unsettled'
    CHECK (marvab_settlement_status IN ('unsettled', 'transfer_logged', 'settled')),
  ADD COLUMN IF NOT EXISTS marvab_settlement_ref TEXT CHECK (marvab_settlement_ref IS NULL OR char_length(marvab_settlement_ref) <= 120),
  ADD COLUMN IF NOT EXISTS marvab_settled_at TIMESTAMPTZ;

-- 3. Shared OBM -> Marvab Settlement Transfers Log (Moniepoint references)
CREATE TABLE IF NOT EXISTS public.marvab_settlements (
  id TEXT PRIMARY KEY,
  amount INTEGER NOT NULL CHECK (amount > 0 AND amount <= 50000000),
  moniepoint_reference TEXT NOT NULL CHECK (char_length(trim(moniepoint_reference)) >= 3 AND char_length(moniepoint_reference) <= 120),
  order_ids TEXT[] NOT NULL DEFAULT '{}',
  order_numbers TEXT[] NOT NULL DEFAULT '{}',
  note TEXT CHECK (note IS NULL OR char_length(note) <= 500),
  logged_by TEXT NOT NULL DEFAULT 'OBM Foods' CHECK (logged_by IN ('OBM Foods', 'Marvab Technology')),
  status TEXT NOT NULL DEFAULT 'pending_confirmation'
    CHECK (status IN ('pending_confirmation', 'confirmed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

ALTER TABLE public.marvab_settlements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage marvab_settlements" ON public.marvab_settlements;
CREATE POLICY "Admins can manage marvab_settlements"
  ON public.marvab_settlements
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'lead', 'shopper')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = auth.uid() AND p.role IN ('admin', 'lead', 'shopper')
    )
  );

-- 4. Storefront Photo Upload Hardening: cap attached_photo_url length (<= 350 KB base64) to prevent DB storage flood attacks
DROP POLICY IF EXISTS "Customer Insert Requests" ON public.custom_shopping_requests;
CREATE POLICY "Customer Insert Requests" ON public.custom_shopping_requests FOR INSERT
  WITH CHECK (
    status = 'submitted'
    AND linked_order_number IS NULL
    AND COALESCE(edit_count, 0) = 0
    AND COALESCE(has_unread_edit, false) = false
    AND (
      attached_photo_url IS NULL
      OR (
        char_length(attached_photo_url) <= 350000
        AND (
          attached_photo_url ~* '^data:image/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$'
          OR attached_photo_url ~* '^https://[a-z0-9-]+\.supabase\.co/storage/v1/object/(public|sign)/(catalog-images|custom-list-photos)/'
        )
      )
    )
  );
