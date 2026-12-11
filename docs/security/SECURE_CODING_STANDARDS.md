# Secure Coding Standards — MarketBasket Abuja

All contributors to MarketBasket Abuja MUST follow these standards on every pull request.

---

## 1. Authentication & Authorization (Zero Trust)
- **Never enforce RBAC solely in React UI.** Every sensitive read or mutation MUST be enforced in PostgreSQL RLS (`is_admin()`, `is_shopper_or_admin()`, `is_dispatcher_or_admin()`) or a `SECURITY DEFINER` RPC / authenticated Edge Function.
- **Never embed passwords, private keys, or `service_role` keys** in `src/`, `index.html`, or any `VITE_*` variable (all `VITE_*` variables are publicly bundled into client JavaScript).
- **Clear sensitive state on logout:** Admin CRM/financial/PII lists must never be written to `localStorage`; always clear memory and `sessionStorage` on sign-out.

## 2. Database & SQL Safety
- Every new table in `public` MUST immediately run `ALTER TABLE public.<table> ENABLE ROW LEVEL SECURITY;` and define explicit least-privilege `GRANT` statements + RLS policies for `SELECT`, `INSERT`, `UPDATE`, and `DELETE`.
- Every `SECURITY DEFINER` function MUST declare `SET search_path = public` and validate ownership (`auth.uid()` or verified owner tuple), input length bounds, and rate limits (`check_rate_limit`).
- Never interpolate untrusted inputs into dynamic SQL (`EXECUTE`). Always use parameterized queries or `format('%I', ...)` for static allowlisted identifiers.
- Generate unpredictable IDs exclusively with `gen_random_uuid()` (SQL) or `crypto.getRandomValues()` (`generateSecureId` in TS) — never `Math.random()` or `Date.now()`.

## 3. Payment & Financial Integrity
- **Never trust frontend payment success callbacks, prices, quantities, or delivery fees.**
- Always compute totals on the server from authoritative catalog/district tables and enforce whole-integer quantities (`1..500`).
- Payment status transitions to `'paid'` MUST execute atomically through `record_verified_payment` after server-side Paystack signature verification (constant-time HMAC-SHA512) or server-to-server Paystack API verification, enforcing currency (`NGN`), exact kobo amount, and reference idempotency.

## 4. Input Validation, XSS & Export Safety
- Never use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `document.write`, `eval`, or `new Function`.
- Validate all URLs through `sanitizeImageUrl`, `isSafeCustomListPhotoUrl`, or `isSafeHttpUrl`.
- Pass every CSV export cell through `sanitizeCsvCell()` from `src/lib/securityUtils.ts` to prevent spreadsheet formula injection (`=`, `+`, `-`, `@`).

## 5. File Uploads & Storage
- Inspect true binary magic bytes (`detectRealImageFormat`), enforce size/dimension limits, re-encode pixels via `<canvas>` to strip EXIF/polyglots, and assign CSPRNG filenames (`fileSecurity.ts`).
- Keep public CDN buckets (`catalog-images`) strictly staff-write-only. Store any user-submitted documents/photos in private buckets (`custom-list-photos`, `public = false`).

## 6. Error Handling & Privacy
- Never display raw database errors, SQL hints, stack traces, or internal table names to customers. Route failures through `reportAndMaskError()` so users receive only a safe message + `ERR-XXXXXXXX`, while full details are stored in admin-only `error_logs`.
- Never log passwords, JWTs, API keys, card numbers, or unnecessary PII to console or external error monitors.
