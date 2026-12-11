# Production Security Checklist — MarketBasket Abuja

Complete and sign off every item before launching to public Abuja traffic or running paid ads.

---

## 1. Database & Supabase Security
- [ ] Run `supabase/migrations/001_security_hardening.sql` in Production Supabase SQL Editor.
- [ ] Run `supabase/prelaunch_cleanup.sql` to wipe QA test orders/lists while keeping catalog & districts intact.
- [ ] Verify RLS is enabled on **all** public tables (`0` unrestricted tables in Supabase Table Editor / Security Advisor).
- [ ] Verify Supabase Security Advisor reports **0 Critical/Error warnings** (including `function_search_path_mutable`).
- [ ] Confirm `catalog-images` allows staff-only writes and `custom-list-photos` is **Private** (`public = false`).
- [ ] Enable **daily automated backups** (Supabase Pro recommended once taking paid commercial orders; verify restore drill quarterly).
- [ ] Confirm MarketBasket runs in its **own dedicated Supabase Organization** isolated from any other apps (e.g., Invoice-naija).

## 2. Authentication & Staff Access
- [ ] Enable **TOTP Multi-Factor Authentication (MFA)** for the Lead Admin account (`marvity23@gmail.com`).
- [ ] Verify every staff user in `public.profiles` has the **minimum role needed** (`shopper` or `dispatcher`; only the owner has `admin`).
- [ ] Verify no historical/default passwords are used on any Supabase Auth account.
- [ ] Verify `AdminLoginGate` rejects non-staff customer accounts cleanly.

## 3. Payment Security (Required Before Automated Online Card Payments)
- [ ] Deploy `supabase/functions/paystack-webhook` (`--no-verify-jwt`) and `supabase/functions/verify-paystack`.
- [ ] Store **only** `PAYSTACK_SECRET_KEY` in Supabase Edge Function Secrets (NEVER in Vercel `VITE_*` variables or frontend code!).
- [ ] Configure Paystack Live Webhook URL pointing to `https://<project-ref>.supabase.co/functions/v1/paystack-webhook`.
- [ ] Verify a live ₦100 test transaction:
  - Order starts `payment_status = 'pending'`.
  - Webhook validates `x-paystack-signature` (HMAC-SHA512), transitions order to `'paid'` / `'payment_confirmed'`, and writes 1 row to `payment_transactions`.
  - Replaying the same webhook returns `idempotentReplay: true` without double-crediting CRM totals.
  - Forged signature returns `HTTP 401`.

## 4. Edge Functions & Notifications
- [ ] Deploy hardened `supabase/functions/send-notification` with `ALLOWED_ORIGINS`, `SITE_URL`, `ADMIN_ALERT_EMAIL`, `FROM_EMAIL`, and `RESEND_API_KEY`.
- [ ] Verify unauthenticated POST to `send-notification` with `event: 'quotation_ready'` returns `HTTP 401`.

## 5. Frontend, Vercel & Domain Security
- [ ] Set real Abuja business contact env vars in Vercel Production (`VITE_SUPPORT_PHONE_DISPLAY`, `VITE_SUPPORT_PHONE_E164`, `VITE_WHATSAPP_NUMBER`, `VITE_SUPPORT_EMAIL`, `VITE_SITE_URL`).
- [ ] Confirm production build contains **0 `.map` source map files**.
- [ ] Verify live response headers via browser DevTools / SecurityHeaders.com (`HSTS`, `CSP` with `object-src 'none'`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `X-Robots-Tag: noindex` on `/admin`).
- [ ] Connect custom HTTPS domain (`marketbasket.ng`) and enable DNSSEC + CAA + SPF/DKIM/DMARC records (protects Resend transactional emails from spoofing).

## 6. CI/CD, Monitoring & Operations
- [ ] Enable **GitHub Branch Protection** on `main` requiring `.github/workflows/security-ci.yml` to pass before merging.
- [ ] Enable **GitHub Secret Scanning** and **Dependabot Security Updates** in Repository Settings → Code Security.
- [ ] Set up external uptime monitor (e.g., UptimeRobot / Better Stack) pinging `/` every 5 minutes.
- [ ] Review `/admin` → **Error Logs** daily during launch week.
