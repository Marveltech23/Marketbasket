# Security Fixes Log — MarketBasket Abuja

**Date:** 2026-12-03  
**Verification Method:** Automated Vitest security test suite (`27/27` passing), `tsc --noEmit`, `npm audit` (`0` vulnerabilities), production build with zero `.map` files.

---

## Phase A — Database, RBAC, RPC & Edge Function Hardening

1. **Additive Security Migration (`supabase/migrations/001_security_hardening.sql`):**
   - **RBAC Functions & Granular RLS (H1):** Added `current_user_role()`, `is_admin()`, `is_shopper_or_admin()`, `is_dispatcher_or_admin()`. Locked `order_sourcing_records`, `customers`, `newsletter_subscribers`, `contact_messages`, `abuja_districts` writes, `error_logs`, `payment_transactions`, and `order_delivery_pins` strictly to `public.is_admin()`. Scoped catalogue and custom-list writes to `is_shopper_or_admin()`.
   - **Order Integrity Trigger (`trg_protect_order_financials_and_pin` — H1/H2):** Blocks non-admin roles from modifying `subtotal`, `delivery_fee`, `total`, `payment_status`, `payment_method`, `payment_reference`, or transitioning directly to `'delivered'` / `'refunded'`.
   - **Zero-Trust Server Delivery PIN (`order_delivery_pins` + `verify_delivery_pin_and_complete` — H2):** Generates 4-digit CSPRNG PINs server-side in a private table invisible to dispatchers; verifies PINs server-side with a 5-attempt lockout and Lead-Admin-only audited override.
   - **Payment Integrity & Audit Trail (`payment_transactions` + `record_verified_payment` — C1):** Updated `create_verified_order` and `approve_quotation_and_create_order` to default to `payment_status = 'pending'` / `order_status = 'order_received'` (never trusting client claims of `'paid'`). Added atomic idempotent `record_verified_payment` RPC restricted to `service_role` or `is_admin()`, enforcing `NGN` currency and exact kobo amount validation.
   - **Quotation IDOR Protection (C3):** Added owner `phone` + `email` verification to `customer_decide_quotation` and `approve_quotation_and_create_order`, and blocked `anon` from invoking `customer_decide_quotation(..., 'approved')` directly.
   - **Private Storage & Photo Origin Guard (H3/M1):** Removed unauthenticated inserts on public `catalog-images`; created private `custom-list-photos` bucket (1.5 MB cap, no public listing); restricted `custom_shopping_requests.attached_photo_url` to raster Data URLs or own Supabase Storage URLs.
   - **Sliding-Window Rate Limiter & Hygiene (H4/L2–L4):** Added internal-only `rate_limit_events` + `check_rate_limit()` across public RPCs, locked `SET search_path = public` on `normalize_ng_phone`, upgraded order/item/sourcing IDs to `gen_random_uuid()`, and added B-tree indexes.

2. **Hardened Edge Functions:**
   - **`supabase/functions/send-notification/index.ts` (C2):** Replaced wildcard CORS with explicit `ALLOWED_ORIGINS`, eliminated client-body email/total trust by fetching authoritative DB rows via `service_role`, enforced staff JWT verification for `quotation_ready` and `rider_dispatched`, and applied per-reference rate limiting.
   - **`supabase/functions/paystack-webhook/index.ts` & `verify-paystack/index.ts` (C1):** Implemented constant-time HMAC-SHA512 signature validation and server-to-server Paystack API verification calling `record_verified_payment`.

---

## Phase B — Frontend, Session, CSV & Configuration Hardening

1. **Defensive Security Utilities (`src/lib/securityUtils.ts`):** Added `sanitizeCsvCell`, `generateSecureId`, `isSafeCustomListPhotoUrl`, and `isSafeHttpUrl`.
2. **Session & PII Hygiene (`src/context/AppContext.tsx` — M2):** Stopped persisting `mb_admin_customers` to `localStorage`; wiped all admin memory state and cached local keys on `logoutAdmin()`; wired CSPRNG quotation IDs, owner phone/email quotation RPC params, and server-first `verifyDeliveryPinAndDeliver`.
3. **CSV Injection & Tracking-Pixel Defense (`src/components/AdminDashboard.tsx`, `src/components/AdminErrorLogPanel.tsx`, `src/services/supabaseService.ts` — M1/M3/M5):** Applied `sanitizeCsvCell` across all CSV exports, enforced `isSafeCustomListPhotoUrl` for custom list images, stopped uploading customer list photos to public `catalog-images`, and removed legacy `saveOrder`.
4. **CSP, Build & Local Hygiene (`vercel.json`, `vite.config.ts`, `.env` — H5/M4):** Added `object-src 'none'` and `upgrade-insecure-requests` to CSP, locked `build.sourcemap: false` and `server.host: '127.0.0.1'`, and removed obsolete `VITE_ADMIN_*` entries from local `.env`.

---

## Phase C & D — Automated Testing & DevSecOps CI/CD

- Added `vitest` and 27 automated security & negative tests (`src/__tests__/securityControls.test.ts`, `src/__tests__/schemaAndInfraSecurity.test.ts`).
- Added `.github/dependabot.yml` and SHA-pinned `.github/workflows/security-ci.yml` (npm audit high/critical gate, TypeScript check, Vitest security suite, zero-sourcemap build gate, Gitleaks secret scanning, Semgrep SAST).
