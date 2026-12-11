# Security Deployment & Environment Guide — MarketBasket Abuja

---

## 1. Environment Separation Model (Phase 8)

| Environment | Hosting | Database | Payments | Purpose |
|---|---|---|---|---|
| **Development** | `http://127.0.0.1:5173` (localhost only) | Dedicated Dev Supabase project (or Staging) | Simulator / Paystack Test Keys | Feature development & unit/security tests |
| **Staging** | Vercel Preview / `staging` branch | **Separate Staging Supabase project** | Paystack Test Mode (`sk_test_*`) | End-to-end QA, migration dry-runs, OWASP ZAP baseline scan |
| **Production** | Custom HTTPS domain (`marketbasket.ng` / Vercel Prod) | **Dedicated Production Supabase project** (`gwkirywuejlnynvudzhf`) | Paystack Live Mode (`sk_live_*` in Edge Function secrets ONLY) | Real Abuja customers — NEVER run destructive security tests here |

**Golden Rule:** Never share a Supabase Organization between separate live products (e.g., keep MarketBasket isolated from Invoice-naija) and never copy Production customer PII into Development/Staging.

---

## 2. Applying Security Migration 001 to Supabase

1. Open **Supabase Dashboard → SQL Editor → New Query**.
2. Paste and execute **`supabase/migrations/001_security_hardening.sql`** in full.
3. Also apply the Error Log status/delete policies from `supabase/schema.sql` lines 1422–1443 if not yet run.
4. Open **Supabase → Database → Advisors (Security)** and confirm zero RLS or `search_path` errors.
5. Open **Supabase → Storage** and confirm:
   - `catalog-images` is Public Read / Staff Write Only.
   - `custom-list-photos` is **Private** (`public = false`).

---

## 3. Deploying Hardened Supabase Edge Functions

Using the Supabase CLI (`supabase login && supabase link --project-ref <ref>`):

```bash
# 1. Set secrets (NEVER put these in Vercel VITE_* or git!)
supabase secrets set \
  RESEND_API_KEY="re_..." \
  ADMIN_ALERT_EMAIL="orders@marketbasket.ng" \
  FROM_EMAIL="MarketBasket Abuja <orders@marketbasket.ng>" \
  SITE_URL="https://marketbasket.ng" \
  ALLOWED_ORIGINS="https://marketbasket.ng,https://market-basket-abuja.vercel.app"

# When ready to activate live Paystack payments:
supabase secrets set PAYSTACK_SECRET_KEY="sk_live_..."

# 2. Deploy Edge Functions
supabase functions deploy send-notification
supabase functions deploy verify-paystack
supabase functions deploy paystack-webhook --no-verify-jwt
```

*(Note: `--no-verify-jwt` is required ONLY on `paystack-webhook` because Paystack authenticates via the HMAC-SHA512 `x-paystack-signature` header rather than a Supabase user JWT.)*

---

## 4. Vercel Environment Variables (Frontend-Safe Only)

Only public, non-secret variables may ever use the `VITE_` prefix:
- `VITE_SUPABASE_URL` — Base Supabase URL (`https://<ref>.supabase.co`, without `/rest/v1/`)
- `VITE_SUPABASE_ANON_KEY` — Public publishable/anon key (protected by Postgres RLS & GRANTs)
- `VITE_SUPPORT_PHONE_DISPLAY`, `VITE_SUPPORT_PHONE_E164`, `VITE_WHATSAPP_NUMBER`, `VITE_SUPPORT_EMAIL`, `VITE_SITE_URL`

**NEVER set in Vercel frontend env:** `SUPABASE_SERVICE_ROLE_KEY`, `PAYSTACK_SECRET_KEY`, `RESEND_API_KEY`, or any staff password.

---

## 5. Production Backup & Recovery Verification
- Upgrade to **Supabase Pro** before scaling paid commercial traffic to unlock automated daily backups + Point-in-Time Recovery (PITR).
- On Free Tier during early pilot, schedule a weekly encrypted local schema/data backup (`pg_dump --format=custom`) stored offline securely.
- Test restoration into your **Staging** project at least once per quarter to confirm Recovery Time Objective (RTO < 1 hour).
