-- 007: Security hardening of public lookups (security review, 2026-12-21)
--
-- Fixes:
--  1. get_tracked_custom_requests: request numbers (REQ-ABJ-XXXXXX) have only
--     ~16.7M combinations and the lookup had no rate limit, so a script could
--     enumerate every custom list with its owner's name/phone/email/address.
--     Now personal details are returned only when the caller also supplies
--     the owner's phone number; otherwise a status-only view is returned.
--  2. get_tracked_orders: same rule (no PII or delivery PIN without the
--     customer's phone). Trusted internal callers (order creation RPCs,
--     staff, service_role edge functions) still get the full row.
--  3. check_rate_limit was callable by anyone, letting an attacker burn the
--     shared tracking quota for all customers. Execute is revoked from the
--     public roles, and lookups now use per-visitor (per-IP) buckets plus a
--     generous global ceiling.
--  4. restore_customer_history: rate limited per visitor.
--  5. upsert_customer_from_activity: anonymous callers can no longer
--     overwrite an existing customer's saved details unless the email matches.
--  6. contact_messages / newsletter_subscribers: per-visitor spam limit.

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Best-effort visitor IP from the PostgREST request headers. Cloudflare sets
-- cf-connecting-ip itself, so clients cannot spoof it.
CREATE OR REPLACE FUNCTION public.request_client_ip()
RETURNS TEXT
LANGUAGE plpgsql
STABLE
SET search_path = public
AS $$
DECLARE
  v_headers JSON;
  v_ip TEXT;
BEGIN
  BEGIN
    v_headers := NULLIF(current_setting('request.headers', true), '')::json;
  EXCEPTION WHEN others THEN
    v_headers := NULL;
  END;
  IF v_headers IS NULL THEN
    RETURN 'internal';
  END IF;
  v_ip := COALESCE(
    NULLIF(TRIM(v_headers->>'cf-connecting-ip'), ''),
    NULLIF(TRIM(v_headers->>'x-real-ip'), ''),
    NULLIF(TRIM(split_part(COALESCE(v_headers->>'x-forwarded-for', ''), ',', 1)), ''),
    'unknown'
  );
  RETURN left(v_ip, 64);
END;
$$;

-- True when the caller is trusted to see full customer details.
CREATE OR REPLACE FUNCTION public.is_trusted_lookup_caller()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (current_setting('app.internal_rpc', true) = 'true')
      OR COALESCE(auth.role(), '') = 'service_role'
      OR public.is_staff();
$$;

-- Normalised, de-duplicated, non-empty phone list (max 5).
CREATE OR REPLACE FUNCTION public.normalize_phone_list(p_phones TEXT[])
RETURNS TEXT[]
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(DISTINCT n), ARRAY[]::TEXT[])
  FROM (
    SELECT public.normalize_ng_phone(x) AS n
    FROM unnest((COALESCE(p_phones, ARRAY[]::TEXT[]))[1:5]) AS x
  ) s
  WHERE length(COALESCE(n, '')) >= 7;
$$;

-- Per-visitor + global rate limit. Returns FALSE when either is exceeded.
CREATE OR REPLACE FUNCTION public.check_visitor_rate_limit(
  p_name TEXT,
  p_per_visitor INTEGER,
  p_global INTEGER,
  p_window_seconds INTEGER DEFAULT 60
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_trusted_lookup_caller() THEN
    RETURN TRUE;
  END IF;

  -- Occasionally prune stale per-visitor buckets so the table stays small.
  IF random() < 0.02 THEN
    DELETE FROM public.rate_limit_events WHERE created_at < now() - interval '1 hour';
  END IF;

  IF NOT public.check_rate_limit(p_name || ':ip:' || public.request_client_ip(), p_per_visitor, p_window_seconds) THEN
    RETURN FALSE;
  END IF;
  RETURN public.check_rate_limit(p_name || ':global', p_global, p_window_seconds);
END;
$$;

-- ---------------------------------------------------------------------------
-- Lock down internal helpers
-- ---------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.check_rate_limit(TEXT, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.check_visitor_rate_limit(TEXT, INTEGER, INTEGER, INTEGER) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.request_client_ip() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_trusted_lookup_caller() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1 + 2. Tracking lookups: full details only with the owner's phone
-- ---------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.get_tracked_orders(TEXT[]);

CREATE FUNCTION public.get_tracked_orders(p_identifiers TEXT[], p_phones TEXT[] DEFAULT NULL)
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

GRANT EXECUTE ON FUNCTION public.get_tracked_orders(TEXT[], TEXT[]) TO anon, authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_tracked_custom_requests(TEXT[]);

CREATE FUNCTION public.get_tracked_custom_requests(p_identifiers TEXT[], p_phones TEXT[] DEFAULT NULL)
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
  IF NOT public.check_visitor_rate_limit('rpc:get_tracked_custom_requests', 60, 1500, 60) THEN
    RAISE EXCEPTION 'Rate limit exceeded. Please wait a moment and try again.';
  END IF;

  SELECT COALESCE(
    jsonb_agg(
      CASE WHEN v_trusted OR public.normalize_ng_phone(r.phone) = ANY(v_phones) THEN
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
          'limited', false,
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
      ELSE
        -- Status-only view. status_history is left out because edit notes can
        -- quote old and new delivery addresses.
        jsonb_build_object(
          'id', r.id,
          'request_number', r.request_number,
          'created_at', r.created_at,
          'district', r.district,
          'status', r.status,
          'linked_order_number', r.linked_order_number,
          'last_edited_at', r.last_edited_at,
          'edit_count', r.edit_count,
          'items', r.items,
          'limited', true,
          'custom_quotations', COALESCE(
            (SELECT jsonb_agg(
              jsonb_build_object(
                'id', q.id,
                'quotation_number', q.quotation_number,
                'request_id', q.request_id,
                'created_at', q.created_at,
                'expires_at', q.expires_at,
                'district', q.district,
                'items_subtotal', q.items_subtotal,
                'delivery_fee', q.delivery_fee,
                'total_payable', q.total_payable,
                'status', q.status,
                'items', q.items
              )
            ) FROM public.custom_quotations q WHERE q.request_id = r.id),
            '[]'::jsonb
          )
        )
      END
      ORDER BY r.created_at DESC
    ),
    '[]'::jsonb
  ) INTO v_result
  FROM public.custom_shopping_requests r
  WHERE COALESCE(array_length(p_identifiers, 1), 0) BETWEEN 1 AND 30
    AND (r.id = ANY(p_identifiers) OR UPPER(r.request_number) = ANY(SELECT UPPER(x) FROM unnest(p_identifiers) x));

  RETURN v_result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_tracked_custom_requests(TEXT[], TEXT[]) TO anon, authenticated, service_role;

-- customer_edit_custom_request: return the full row to the verified owner
CREATE OR REPLACE FUNCTION public.customer_edit_custom_request(p_request_id text, p_phone text, p_email text, p_items jsonb, p_additional_instructions text DEFAULT NULL::text, p_delivery_address text DEFAULT NULL::text, p_district text DEFAULT NULL::text, p_change_summary text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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

  SELECT (public.get_tracked_custom_requests(ARRAY[v_req.id], ARRAY[v_req.phone]))->0 INTO v_result;
  RETURN v_result;
END;
$function$;

-- ---------------------------------------------------------------------------
-- 4. restore_customer_history: per-visitor rate limit
-- ---------------------------------------------------------------------------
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
$function$;

-- ---------------------------------------------------------------------------
-- 5. upsert_customer_from_activity: no overwriting other people's details
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.upsert_customer_from_activity(p_name text, p_phone text, p_email text, p_district text DEFAULT ''::text, p_address text DEFAULT ''::text, p_landmark text DEFAULT NULL::text, p_delivery_instructions text DEFAULT NULL::text, p_order_amount numeric DEFAULT 0, p_is_order boolean DEFAULT false, p_is_custom_list boolean DEFAULT false, p_marketing_opt_in boolean DEFAULT true, p_source text DEFAULT 'checkout'::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
  IF NOT v_trusted_caller AND NOT public.check_visitor_rate_limit('rpc:upsert_customer', 20, 600, 60) THEN
    RETURN FALSE;
  END IF;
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
    email = CASE WHEN EXCLUDED.email <> '' AND (v_trusted_caller OR COALESCE(public.customers.email, '') = '') THEN EXCLUDED.email ELSE public.customers.email END,
    district = CASE WHEN EXCLUDED.district <> '' THEN EXCLUDED.district ELSE public.customers.district END,
    address = CASE WHEN EXCLUDED.address <> '' THEN EXCLUDED.address ELSE public.customers.address END,
    landmark = COALESCE(NULLIF(EXCLUDED.landmark, ''), public.customers.landmark),
    delivery_instructions = COALESCE(NULLIF(EXCLUDED.delivery_instructions, ''), public.customers.delivery_instructions),
    total_orders = public.customers.total_orders + CASE WHEN v_safe_is_order THEN 1 ELSE 0 END,
    total_spent = public.customers.total_spent + CASE WHEN v_safe_is_order THEN v_safe_order_amount ELSE 0 END,
    custom_lists_count = public.customers.custom_lists_count + CASE WHEN p_is_custom_list THEN 1 ELSE 0 END,
    marketing_opt_in = COALESCE(p_marketing_opt_in, public.customers.marketing_opt_in),
    last_activity_at = now()
  -- Anonymous callers may only refresh a saved customer whose email matches
  -- (or who has no email yet); strangers cannot overwrite someone's details.
  WHERE v_trusted_caller
     OR COALESCE(public.customers.email, '') = ''
     OR LOWER(TRIM(public.customers.email)) = v_clean_email;

  RETURN TRUE;
END;
$function$;

-- ---------------------------------------------------------------------------
-- 6. Spam limit on the public contact and newsletter forms
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.limit_public_form_inserts()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.check_visitor_rate_limit('form:' || TG_TABLE_NAME, 5, 200, 600) THEN
    RAISE EXCEPTION 'Too many submissions. Please try again later.';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.limit_public_form_inserts() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_limit_contact_messages ON public.contact_messages;
CREATE TRIGGER trg_limit_contact_messages
  BEFORE INSERT ON public.contact_messages
  FOR EACH ROW EXECUTE FUNCTION public.limit_public_form_inserts();

DROP TRIGGER IF EXISTS trg_limit_newsletter_subscribers ON public.newsletter_subscribers;
CREATE TRIGGER trg_limit_newsletter_subscribers
  BEFORE INSERT ON public.newsletter_subscribers
  FOR EACH ROW EXECUTE FUNCTION public.limit_public_form_inserts();
