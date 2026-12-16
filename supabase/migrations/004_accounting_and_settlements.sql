-- 004_accounting_and_settlements.sql
-- Adds explicit Marvab Technology vs. OBM Foods (Shopper) accounting fields,
-- Stand-Alone Delivery provider tracking (Bolt / inDrive / Rider),
-- and a shared OBM -> Marvab transfer settlement log.
-- Safe & idempotent: can be re-run without affecting existing orders or products.

-- 1. Product Variants: store OBM Shopper Supply Price & Marvab Tiered Markup
ALTER TABLE public.product_variants
  ADD COLUMN IF NOT EXISTS obm_supply_price INTEGER,
  ADD COLUMN IF NOT EXISTS marvab_markup INTEGER;

-- 2. Order Sourcing Records: separate OBM Shopper Earnings, Marvab Earnings, and Stand-Alone Delivery
ALTER TABLE public.order_sourcing_records
  ADD COLUMN IF NOT EXISTS delivery_provider TEXT DEFAULT 'Bolt',
  ADD COLUMN IF NOT EXISTS obm_supply_total INTEGER,
  ADD COLUMN IF NOT EXISTS obm_earnings INTEGER,
  ADD COLUMN IF NOT EXISTS marvab_earnings INTEGER,
  ADD COLUMN IF NOT EXISTS marvab_settlement_status TEXT DEFAULT 'unsettled'
    CHECK (marvab_settlement_status IN ('unsettled', 'transfer_logged', 'settled')),
  ADD COLUMN IF NOT EXISTS marvab_settlement_ref TEXT,
  ADD COLUMN IF NOT EXISTS marvab_settled_at TIMESTAMPTZ;

-- 3. Shared OBM -> Marvab Settlement Transfers Log (Moniepoint references)
CREATE TABLE IF NOT EXISTS public.marvab_settlements (
  id TEXT PRIMARY KEY,
  amount INTEGER NOT NULL CHECK (amount > 0),
  moniepoint_reference TEXT NOT NULL,
  order_ids TEXT[] NOT NULL DEFAULT '{}',
  order_numbers TEXT[] NOT NULL DEFAULT '{}',
  note TEXT,
  logged_by TEXT NOT NULL DEFAULT 'OBM Foods',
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
