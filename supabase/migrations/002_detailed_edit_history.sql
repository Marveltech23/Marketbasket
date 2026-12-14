-- ============================================================================
-- Food Basket — Migration 002: Detailed Live Edit History & Storefront Realtime
-- ============================================================================
-- Run once in Supabase SQL Editor. Idempotent and backward-compatible.
-- 1. Upgrades customer_edit_custom_request to store complete, unclipped
--    field-by-field edit diffs in status_history (items added/removed/updated,
--    Shopper Instructions old -> new, delivery address & district changes).
-- 2. Ensures public catalog tables (products, product_variants, categories)
--    are published to supabase_realtime so storefronts update live without
--    page refresh or idle polling.
-- ============================================================================

DROP FUNCTION IF EXISTS public.customer_edit_custom_request(TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.customer_edit_custom_request(TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TEXT);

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

  -- Use client-computed detailed line-by-line diff when provided (bounded to 4000 chars),
  -- otherwise build a clear server-side summary of what changed.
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

GRANT EXECUTE ON FUNCTION public.customer_edit_custom_request(TEXT, TEXT, TEXT, JSONB, TEXT, TEXT, TEXT, TEXT) TO anon, authenticated;

-- Ensure public catalog tables emit Realtime postgres_changes events for instant storefront updates
DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.products;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.product_variants;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.categories;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
