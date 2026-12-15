-- ============================================================================
-- Food Basket — Migration 003: Safe Database Storage & Egress Hygiene RPC
-- ============================================================================
-- Run once in Supabase SQL Editor. Idempotent & Lead-Admin-only.
-- Keeps the 500 MB Free Postgres DB lean without ever deleting orders,
-- customers, typed shopping lists, quotations, or financial records:
--   1. Clears heavy handwritten paper list photo blobs ONLY on completed
--      (delivered/cancelled/refunded) or declined lists older than N days
--      (default 30 days, enforced minimum 7 days).
--   2. Prunes expired rate_limit_events older than 24 hours.
--   3. Prunes resolved error_logs older than 30 days.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.run_storage_hygiene(
  p_photo_retention_days INTEGER DEFAULT 30
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_days INTEGER := GREATEST(7, COALESCE(p_photo_retention_days, 30));
  v_cleared_photos INTEGER := 0;
  v_pruned_rate_limits INTEGER := 0;
  v_pruned_errors INTEGER := 0;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Lead Admin privileges required.';
  END IF;

  -- 1. Clear heavy base64 paper-list photos ONLY on finished/declined requests older than v_days
  --    (Typed items, customer info, quotations, prices & activity history stay intact forever!)
  WITH eligible AS (
    SELECT r.id
    FROM public.custom_shopping_requests r
    LEFT JOIN public.orders o ON o.order_number = r.linked_order_number
    WHERE r.attached_photo_url IS NOT NULL
      AND r.created_at < now() - make_interval(days => v_days)
      AND (
        r.status = 'declined'
        OR (
          r.status = 'approved'
          AND (o.id IS NULL OR o.order_status IN ('delivered', 'cancelled', 'refunded'))
        )
      )
  )
  UPDATE public.custom_shopping_requests
  SET attached_photo_url = NULL
  WHERE id IN (SELECT id FROM eligible);

  GET DIAGNOSTICS v_cleared_photos = ROW_COUNT;

  -- 2. Prune expired rate-limit entries older than 24 hours
  IF to_regclass('public.rate_limit_events') IS NOT NULL THEN
    DELETE FROM public.rate_limit_events
    WHERE created_at < now() - interval '24 hours';
    GET DIAGNOSTICS v_pruned_rate_limits = ROW_COUNT;
  END IF;

  -- 3. Prune resolved error logs older than 30 days
  IF to_regclass('public.error_logs') IS NOT NULL THEN
    DELETE FROM public.error_logs
    WHERE status = 'resolved'
      AND created_at < now() - interval '30 days';
    GET DIAGNOSTICS v_pruned_errors = ROW_COUNT;
  END IF;

  RETURN jsonb_build_object(
    'cleared_old_list_photos', v_cleared_photos,
    'pruned_rate_limits', v_pruned_rate_limits,
    'pruned_resolved_errors', v_pruned_errors,
    'retention_days', v_days
  );
END;
$$;

REVOKE ALL ON FUNCTION public.run_storage_hygiene(INTEGER) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.run_storage_hygiene(INTEGER) TO authenticated;
