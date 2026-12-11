# Incident Response Procedure — MarketBasket Abuja

**Regulatory Context:** Nigeria Data Protection Act (NDPA) 2023 (72-hour breach notification requirement to NDPC where high risk to data subjects exists).  
**Incident Commander:** Lead Operations Owner (`marvity23@gmail.com`)

---

## Severity Levels
- **SEV-1 (Critical — Immediate < 15 min response):** Active database/admin breach, leaked `SUPABASE_SERVICE_ROLE_KEY` or `PAYSTACK_SECRET_KEY`, unauthorized payment/refund manipulation, mass customer PII exposure.
- **SEV-2 (High — < 1 hour response):** Brute-force attack on `/admin`, Edge Function abuse, Storage quota flooding, repeated checkout/RPC failures.
- **SEV-3 (Medium — < 24 hours response):** Single isolated app error (`ERR-XXXXXXXX`), suspicious single-IP scraping, moderate dependency advisory.

---

## 7-Step Response Playbook

### 1. Detection
- **Admin Error Logs (`/admin` → Error Logs):** Monitor Critical/Open error alerts and `ERR-XXXXXXXX` customer reports.
- **Supabase Dashboard → Logs & Usage:** Watch for abnormal spikes in Auth failures, PostgREST 401/403/500 responses, Database Egress, or `payment_transactions` mismatches.
- **Paystack Dashboard & Email Alerts:** Reconcile `charge.success` settlements against `public.payment_transactions`.
- **GitHub Security Alerts:** Dependabot and Gitleaks CI alerts on PRs/commits.

### 2. Containment (Stop the Bleeding First)
- **Compromised Staff Account:** Immediately ban/delete the user in **Supabase → Authentication → Users** and demote `public.profiles.role = 'customer'`.
- **Leaked API/Webhook Secret:** Immediately revoke/rotate the compromised secret (see Step 5 below) before investigating further.
- **Active API/Storage Abuse:** Tighten `check_rate_limit` thresholds or temporarily disable the targeted Edge Function in Supabase Dashboard without taking down core reads if possible.
- **Critical Frontend Vulnerability:** Roll back to the last known-good deployment in **Vercel → Deployments → Instant Rollback**.

### 3. Investigation
- Preserve evidence before cleaning records: export `public.error_logs`, `public.payment_transactions`, and Supabase Auth/Postgres/Edge Function logs for the incident window.
- Identify root cause, exact entry vector, affected tables/customers, and exposure start/end timestamps.
- Check `public.profiles` for unauthorized role escalations (`SELECT id, name, role, created_at FROM public.profiles WHERE role <> 'customer';`).

### 4. Recovery
- Apply and test the patch via PR passing `.github/workflows/security-ci.yml`.
- Deploy database migrations (`supabase/migrations/`) to Staging first, then Production.
- Verify live controls (RLS policies, negative unauthorized test calls, clean error logs) before declaring incident closed.
- If data integrity was harmed, restore from Supabase Point-in-Time / daily backup and reconcile orders/payments.

### 5. Credential Rotation Checklist
- **Supabase `service_role` / JWT Secret:** Rotate in Supabase Project Settings → API, then update Edge Function secrets & redeploy.
- **Paystack Secret Key:** Regenerate in Paystack Dashboard → Settings → API Keys & Webhooks, update `PAYSTACK_SECRET_KEY` secret in Supabase Edge Functions, verify webhook signature delivery.
- **Resend API Key:** Revoke old key in Resend, generate new key, update `RESEND_API_KEY` in Supabase Edge Functions.
- **Staff Passwords:** Force password reset for all staff accounts and enable TOTP MFA.

### 6. Customer & Regulatory Notification (NDPA 2023)
- If personal data (names, phones, Abuja residential addresses, emails) was accessed without authorization:
  1. Document exact affected data fields and count of affected individuals.
  2. Notify the **Nigeria Data Protection Commission (NDPC)** within **72 hours** of becoming aware of a high-risk personal data breach.
  3. Notify affected customers promptly via email/WhatsApp explaining what occurred, what was protected (e.g., card details are never stored by MarketBasket), and protective steps taken.

### 7. Post-Incident Review (Within 5 Business Days)
- Write a blameless post-mortem capturing timeline, root cause, detection gap, and permanent preventive actions.
- Add a regression test to `src/__tests__/` and update `VULNERABILITY_REPORT.md` so the vulnerability can never recur.
