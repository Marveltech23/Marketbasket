-- ==========================================================
-- MARKETBASKET ABUJA — PRE-LAUNCH QA TEST DATA CLEANUP
-- ==========================================================
-- Run this ONCE in Supabase SQL Editor right before going live
-- so your Operations Desk starts cleanly at ₦0 revenue and 0 test orders.
--
-- SAFE BY DESIGN:
--   PRESERVES: products, product_variants, categories,
--              abuja_districts, and staff profiles.
--   CLEARS:    QA test orders, custom shopping lists, quotations,
--              test customers, inquiries, subscribers & error logs.
-- ==========================================================

BEGIN;

DELETE FROM public.order_sourcing_records;
DELETE FROM public.order_items;
DELETE FROM public.orders;

DELETE FROM public.custom_quotations;
DELETE FROM public.custom_shopping_requests;

DELETE FROM public.contact_messages;
DELETE FROM public.newsletter_subscribers;
DELETE FROM public.customers;
DELETE FROM public.error_logs;

COMMIT;

-- Verify clean zero counts while catalog & staff remain intact:
SELECT
  (SELECT count(*) FROM public.products) AS live_products,
  (SELECT count(*) FROM public.categories) AS live_categories,
  (SELECT count(*) FROM public.abuja_districts) AS live_districts,
  (SELECT count(*) FROM public.profiles WHERE role IN ('admin','staff','shopper','dispatcher')) AS staff_accounts,
  (SELECT count(*) FROM public.orders) AS remaining_orders,
  (SELECT count(*) FROM public.custom_shopping_requests) AS remaining_custom_lists;

-- Egress Health Check: find any Product or Category rows storing raw base64 data:image/ strings.
-- After running the `catalog-images` bucket SQL in schema.sql, re-upload any listed item's photo
-- via Admin -> Catalogue so it is served as a tiny CDN URL instead of a heavy database column.
SELECT 'product' AS kind, id, name, length(image) AS image_bytes
FROM public.products
WHERE image LIKE 'data:image/%'
UNION ALL
SELECT 'category' AS kind, id, name, length(image) AS image_bytes
FROM public.categories
WHERE image LIKE 'data:image/%';
