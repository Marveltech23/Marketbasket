# Comprehensive Security Audit — MarketBasket Abuja

**Audit Scope:** Full-stack discovery and security assessment (React/TypeScript SPA, Supabase PostgreSQL schema, RLS policies, SECURITY DEFINER RPCs, Storage buckets, Deno Edge Functions, Vercel HTTP headers/CSP, Vite build config, dependencies, git history).  
**Standards Applied:** OWASP ASVS 5.0, OWASP Top 10 (2021), OWASP API Security Top 10 (2023), OWASP WSTG.  
**Audit Date:** 2026-12-03

---

## Audit Coverage Summary

| Domain | Scope Inspected | Pre-Remediation Status | Post-Remediation Status |
|---|---|---|---|
| **A. Authentication** | Supabase Auth, `AdminLoginGate`, session storage, logout cleanup, git history | Medium Risk (client-only lockout, obsolete local `.env` entries, CRM persisted after logout) | Hardened (memory-only CRM, full state wipe on logout, `.env` cleaned, TOTP MFA documented for Lead Admin) |
| **B. Authorization & RBAC** | All 14+ tables, `is_staff()` / `is_admin()`, quotation & order RPCs | **Critical / High Risk** (IDOR on quotation RPCs, over-broad `is_staff()` exposing margins & CRM to dispatchers/shoppers) | **Hardened** (granular `is_admin` / `is_shopper_or_admin` / `is_dispatcher_or_admin`, owner checks on quotation RPCs, order financial trigger) |
| **C. Database Security** | Every table, policy, `GRANT`, constraint, trigger, and `SECURITY DEFINER` function | **High Risk** (client-derivable PIN, missing rate limits, mutable `search_path` on `normalize_ng_phone`, missing indexes) | **Hardened** (`001_security_hardening.sql`: private `order_delivery_pins`, `rate_limit_events`, `payment_transactions`, locked `search_path`, B-tree indexes) |
| **D. API & Edge Functions** | PostgREST endpoints, `send-notification`, `paystack-webhook`, `verify-paystack` | **Critical Risk** (unauthenticated wildcard CORS email relay in `send-notification`) | **Hardened** (strict CORS allowlist, DB-verified lookups via `service_role`, staff JWT check, per-ref rate limits) |
| **E. Payment Security** | `create_verified_order`, `approve_quotation_and_create_order`, Paystack webhook/verify | **Critical Risk** (RPCs defaulted directly to `payment_status = 'paid'` without server verification) | **Hardened** (RPCs default to `'pending'`, atomic idempotent `record_verified_payment`, HMAC-SHA512 `paystack-webhook` & `verify-paystack` ready) |
| **F. Frontend Security** | All 24 React components, `fileSecurity.ts`, `securityUtils.ts`, `vercel.json`, `vite.config.ts` | Medium Risk (CSV formula injection, external tracking pixel URLs, missing `object-src 'none'`, implicit sourcemap config) | **Hardened** (CSV neutralization, strict photo origin allowlist, tightened CSP, explicit `sourcemap: false`, 0 unsafe DOM sinks) |
| **G. File & Storage** | `catalog-images`, `custom-list-photos`, `fileSecurity.ts` | **High Risk** (unauthenticated public inserts into `catalog-images/custom-lists`, public listing) | **Hardened** (staff-only writes on `catalog-images`, private `custom-list-photos` bucket with 1.5 MB cap) |
| **H. Infrastructure & CI/CD** | Vercel headers, GitHub Actions, Dependabot, `npm audit` | Low/Medium Risk (no CI gates, no automated tests, no Dependabot) | **Hardened** (0 npm vulnerabilities, 27 automated security tests, SHA-pinned GitHub Actions CI + Dependabot + Semgrep + Gitleaks) |

## Verification Note on Live Database
Code-level and migration fixes are verified via automated Vitest security suites, strict TypeScript checking, and production builds. **Production database enforcement requires applying `supabase/migrations/001_security_hardening.sql` in the live Supabase SQL Editor** (documented in `SECURITY_DEPLOYMENT_GUIDE.md`).
