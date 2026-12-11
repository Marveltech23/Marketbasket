# Security Testing Guide — MarketBasket Abuja

**Test Runner:** Vitest (`npm test` / `npm run test:security`)  
**Rule:** NEVER run destructive or high-volume penetration tests against Production customer data or Production Supabase quotas. Run dynamic tests strictly against **Local** or **Staging**.

---

## 1. Automated Security Test Suites

Run locally anytime:
```bash
npm run test:security
```

### Suite A: `src/__tests__/securityControls.test.ts` (Unit & Negative Controls)
- **File Upload Magic-Byte Validation:** Tests genuine JPEG/PNG/WebP headers vs renamed HTML/XSS, SVG, PHP, PDF, Windows PE/EXE, and truncated payloads; verifies CSPRNG random filenames discard path traversal (`../../`).
- **XSS & URL Sanitization:** Rejects `javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`, `http://`, protocol-relative `//`, and external tracking-pixel URLs on custom shopping list photos.
- **CSV Formula Injection Defense:** Verifies `=CMD|...`, `+`, `-`, `@`, and `\t=` payloads are neutralized with a leading `'` while quoting commas/quotes properly.
- **Delivery PIN Integrity:** Verifies server-generated CSPRNG `order.deliveryPin` overrides any client-derivable hash.
- **Cryptographic ID Entropy & Error Masking:** Verifies CSPRNG hex IDs, `ERR-XXXXXXXX` format, and severity classification.
- **Paystack HMAC-SHA512 Verification:** Verifies valid signatures match and tampered amounts or wrong secrets fail verification.

### Suite B: `src/__tests__/schemaAndInfraSecurity.test.ts` (RLS, RBAC & Config Gates)
- Verifies **100%** of tables across `schema.sql` and `001_security_hardening.sql` enable Row Level Security.
- Verifies Lead Admin (`is_admin()`) isolation on `order_sourcing_records`, `customers`, `error_logs`, `payment_transactions`, and `order_delivery_pins`.
- Verifies `trg_protect_order_financials_and_pin` blocks non-admin total/payment/delivered/refund tampering.
- Verifies `create_verified_order` and `approve_quotation_and_create_order` default strictly to `payment_status = 'pending'`.
- Verifies owner `phone` + `email` checks on quotation RPCs and `anon` block on direct approval.
- Verifies `send-notification`, `paystack-webhook`, and `verify-paystack` Edge Function auth/CORS/HMAC controls.
- Verifies zero unsafe DOM sinks (`dangerouslySetInnerHTML`, `eval`, `innerHTML`) or hardcoded secrets in `src/`.
- Verifies Admin CRM is never written to `localStorage` and logout wipes local caches.
- Verifies `vercel.json` headers/CSP and `vite.config.ts` `sourcemap: false`.

---

## 2. Manual Negative Authorization Checklist (Run Against Staging After Migration 001)

1. **Unauthenticated (`anon`) Read Test:** `GET /rest/v1/orders`, `/customers`, `/order_sourcing_records`, `/order_delivery_pins`, `/payment_transactions`, `/error_logs` → MUST return `HTTP 401 / 403`.
2. **Cross-User Quotation IDOR Test:** Call `POST /rest/v1/rpc/customer_decide_quotation` with User A's quotation ID and User B's phone/email → MUST be rejected (`Unauthorized`). Call with `p_decision = 'approved'` as `anon` → MUST be rejected (`Forbidden`).
3. **Price/Quantity Tampering Test:** Call `create_verified_order` with `quantity: -2` or `quantity: 0.5` → MUST be rejected. Verify returned `total` equals DB catalog price + DB district fee regardless of client cart state, and `payment_status = 'pending'`.
4. **Staff Privilege Escalation Test:** Authenticate with a `dispatcher` test account JWT:
   - `GET /rest/v1/order_sourcing_records` → MUST return `[]` (RLS blocked).
   - `GET /rest/v1/customers` → MUST return `[]` (RLS blocked).
   - `GET /rest/v1/order_delivery_pins` → MUST return `[]` (RLS blocked).
   - `PATCH /rest/v1/orders` attempting `order_status: 'delivered'` or `total: 1` → MUST be rejected by trigger (`Forbidden`).
5. **Delivery PIN Lockout Test:** Call `verify_delivery_pin_and_complete` 5 times with wrong PIN `0000` as `dispatcher` → 6th attempt MUST return locked error requiring Lead Admin override.
6. **Edge Function Replay & Forgery Test:**
   - `POST /functions/v1/send-notification` with `event: 'quotation_ready'` and no staff JWT → MUST return `HTTP 401`.
   - `POST /functions/v1/paystack-webhook` with invalid `x-paystack-signature` → MUST return `HTTP 401`.
   - Valid `paystack-webhook` delivered twice with identical `reference` → 1st marks `'paid'`, 2nd returns `idempotentReplay: true` without duplicating revenue.
7. **DAST (Staging Only):** Run OWASP ZAP Baseline Scan against the Staging Vercel preview URL before major releases.
