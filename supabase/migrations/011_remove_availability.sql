-- 011: Remove the "What Can We Get?" feature (010).
--
-- Publish the website without that page first, then apply this. Orders, prices
-- and the in_stock switches are not changed.

DROP TRIGGER IF EXISTS trg_check_new_order_availability ON public.order_items;
DROP TRIGGER IF EXISTS trg_link_order_item_variant ON public.order_items;
DROP TRIGGER IF EXISTS trg_log_stock_switch ON public.products;
DROP TRIGGER IF EXISTS trg_log_stock_switch ON public.product_variants;

-- Starting a payment works exactly as it did in 008.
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

DROP FUNCTION IF EXISTS public.get_availability_board();
DROP FUNCTION IF EXISTS public.resolve_shortage(TEXT, TEXT);
DROP FUNCTION IF EXISTS public.report_shortage(TEXT[], TEXT);
DROP FUNCTION IF EXISTS public.set_availability(JSONB);
DROP FUNCTION IF EXISTS public.log_stock_switch();
DROP FUNCTION IF EXISTS public.staff_display_name();
DROP FUNCTION IF EXISTS public.get_low_availability();
DROP FUNCTION IF EXISTS public.check_new_order_availability();
DROP FUNCTION IF EXISTS public.link_order_item_variant();
DROP FUNCTION IF EXISTS public.order_availability_problem(TEXT);
DROP FUNCTION IF EXISTS public.variant_paid_quantity(TEXT, DATE);

DROP TABLE IF EXISTS public.order_shortages;
DROP TABLE IF EXISTS public.availability_log;
DROP TABLE IF EXISTS public.variant_limits;
ALTER TABLE public.order_items DROP COLUMN IF EXISTS variant_id;
