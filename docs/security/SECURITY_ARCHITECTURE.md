# Security Architecture — MarketBasket Abuja

**Standard Alignment:** OWASP ASVS 5.0 · OWASP Top 10 · OWASP API Security Top 10 · Zero Trust · Least Privilege · Defense in Depth  
**Last Updated:** 2026-12-03

---

## 1. System Topology

```text
[Customer Browser / Mobile Web] ──HTTPS──▶ [Vercel Edge CDN + Security Headers]
                                                │
                                                ├── Public Storefront (/, /shop, /custom-list, /orders, /contact, /privacy, /terms)
                                                │     • Zero Realtime WebSockets, Zero Staff Auth checks
                                                │     • Read-only catalog via PostgREST (RLS public read)
                                                │     • Guest orders, live edits & tracking strictly via SECURITY DEFINER RPCs
                                                │
                                                └── Private Operations Desk (/admin — code-split lazy chunk, X-Robots-Tag: noindex)
                                                      • Authenticated via Supabase Auth JWT + public.profiles.role
                                                      • Scoped Realtime channel (orders, requests, crm, catalog)
                                                      • Granular Postgres RBAC (admin / shopper / dispatcher)

[Supabase Project (PostgreSQL + Auth + Storage + Edge Functions)]
  ├── Public Tables (RLS Enabled on 100% of tables + Explicit Least-Privilege GRANTs)
  │     ├── Public Read: categories, products, product_variants, abuja_districts
  │     ├── Admin Only: order_sourcing_records, customers, newsletter_subscribers, contact_messages,
  │     │                 error_logs, payment_transactions, order_delivery_pins
  │     ├── Shopper/Admin: custom_shopping_requests, custom_quotations, products, categories, variants
  │     └── Internal Only (REVOKE ALL): rate_limit_events
  ├── Storage Buckets
  │     ├── catalog-images (Public Read CDN, Shopper/Admin Write Only, 5 MB, JPEG/PNG/WebP)
  │     └── custom-list-photos (Private Bucket, No Public Listing, Staff Read / Admin Delete, 1.5 MB)
  └── Edge Functions (Deno)
        ├── send-notification (Strict CORS allowlist, DB lookup via service_role, staff JWT gate, rate-limited)
        ├── paystack-webhook (Constant-time HMAC-SHA512 signature verification, atomic idempotent RPC)
        └── verify-paystack (Server-to-server Paystack /transaction/verify + atomic idempotent RPC)
```

---

## 2. Trust Boundaries & Zero-Trust Guarantees

1. **Browser → Database Pricing Boundary:** The frontend never supplies prices, delivery fees, or totals to `create_verified_order` or `approve_quotation_and_create_order`. PostgreSQL calculates every line subtotal and Abuja zone delivery fee from authoritative tables (`product_variants`, `abuja_districts`, `custom_quotations`).
2. **Browser → Payment Boundary:** The client can never self-assert `payment_status = 'paid'`. Unverified orders default to `payment_status = 'pending'` and `order_status = 'order_received'`. Only `record_verified_payment` (callable strictly by `service_role` Edge Functions or Lead Admin) can transition an order to `paid` after verifying currency (`NGN`), exact kobo amount, and reference idempotency in `payment_transactions`.
3. **Staff Role Isolation (Database-Enforced RBAC):**
   - `admin` (Lead Manager): Full operational, financial (`order_sourcing_records`), CRM (`customers`), refund, PIN override, and `error_logs` management.
   - `shopper`: Catalogue, custom shopping lists, quotations, and picking/packing stages. Cannot read/modify financial margins, CRM exports, refunds, or delivery PINs.
   - `dispatcher`: Rider assignment and delivery status progression. Cannot read `order_delivery_pins`, cannot alter order totals/payments, and cannot set `order_status = 'delivered'` directly (blocked by `trg_protect_order_financials_and_pin` — must verify the customer's 4-digit PIN through `verify_delivery_pin_and_complete`).
4. **Proof-of-Delivery Integrity:** Random 4-digit CSPRNG PINs are generated server-side inside `order_delivery_pins`. Customers retrieve their PIN via `get_tracked_orders`; dispatchers verify via `verify_delivery_pin_and_complete` with a 5-attempt server lockout.
5. **Upload & Media Boundary:** Client-side binary magic-byte inspection (`fileSecurity.ts`) + isolated `<canvas>` pixel re-encoding strips EXIF and polyglots; server-side `CHECK` constraints block external tracking-pixel URLs on customer requests; customer photos never enter public buckets.
6. **Session Hygiene:** Admin staff credentials authenticate strictly via Supabase Auth JWTs (zero embedded frontend passwords). Admin CRM records are held solely in React memory (never persisted to `localStorage`), and all cached operational state is wiped on `logoutAdmin()`.
