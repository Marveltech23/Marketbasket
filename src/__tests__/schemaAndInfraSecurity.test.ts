import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const readText = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

const collectFiles = (dir: string, exts: string[]): string[] => {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '__tests__' || entry.name === 'dist') continue;
      results.push(...collectFiles(full, exts));
    } else if (exts.some((e) => entry.name.endsWith(e))) {
      results.push(full);
    }
  }
  return results;
};

describe('Database Schema & Migration 001 Authorization / RLS Policy Audit', () => {
  const baseSchema = readText('supabase/schema.sql');
  const migration001 = readText('supabase/migrations/001_security_hardening.sql');

  it('enables Row Level Security on every created public table', () => {
    const combined = `${baseSchema}\n${migration001}`;
    const createdTables = [...combined.matchAll(/CREATE TABLE IF NOT EXISTS public\.([a-z0-9_]+)/gi)].map(
      (m) => m[1]
    );
    expect(createdTables.length).toBeGreaterThanOrEqual(16);
    for (const tbl of new Set(createdTables)) {
      expect(combined).toContain(`ALTER TABLE public.${tbl} ENABLE ROW LEVEL SECURITY;`);
    }
  });

  it('enforces Lead Admin (is_admin) RBAC on financial margins, CRM, error logs, payments, and delivery PINs (H1)', () => {
    expect(migration001).toContain(
      'CREATE POLICY "Staff Only Sourcing Records" ON public.order_sourcing_records FOR ALL\n  USING (public.is_admin()) WITH CHECK (public.is_admin());'
    );
    expect(migration001).toContain(
      'CREATE POLICY "Staff Only Customers CRM" ON public.customers FOR ALL\n  USING (public.is_admin()) WITH CHECK (public.is_admin());'
    );
    expect(migration001).toContain(
      'CREATE POLICY "Admin Read Delivery Pins" ON public.order_delivery_pins\n  FOR SELECT USING (public.is_admin());'
    );
    expect(migration001).toContain(
      'CREATE POLICY "Admin Read Payment Transactions" ON public.payment_transactions\n  FOR SELECT USING (public.is_admin());'
    );
    expect(baseSchema).toContain(
      'CREATE POLICY "Staff Read Error Logs" ON public.error_logs FOR SELECT\n  USING (public.is_admin());'
    );
  });

  it('blocks non-admin tampering with order totals, payment status, or direct delivered updates via trigger (H1/H2)', () => {
    expect(migration001).toContain('CREATE TRIGGER trg_protect_order_financials_and_pin');
    expect(migration001).toContain("IF NEW.order_status = 'delivered' AND OLD.order_status IS DISTINCT FROM 'delivered'");
    expect(migration001).toContain("IF NEW.order_status = 'refunded' AND OLD.order_status IS DISTINCT FROM 'refunded'");
  });

  it('prevents client-asserted paid status in create_verified_order and approve_quotation_and_create_order (C1)', () => {
    const createOrderSection = migration001.slice(
      migration001.indexOf('CREATE OR REPLACE FUNCTION public.create_verified_order'),
      migration001.indexOf('CREATE OR REPLACE FUNCTION public.approve_quotation_and_create_order')
    );
    expect(createOrderSection).toContain("'pending', p_payment_method");
    expect(createOrderSection).toContain("'order_received', v_status_history");
    expect(createOrderSection).not.toContain("'paid', p_payment_method");

    const approveQuoteSection = migration001.slice(
      migration001.indexOf('CREATE OR REPLACE FUNCTION public.approve_quotation_and_create_order'),
      migration001.indexOf('CREATE OR REPLACE FUNCTION public.log_app_error')
    );
    expect(approveQuoteSection).toContain("'pending', p_payment_method");
    expect(approveQuoteSection).not.toContain("'paid', p_payment_method");
  });

  it('enforces owner phone+email checks on quotation approval/decline and blocks anon direct approval (C3)', () => {
    expect(migration001).toContain('Unauthorized: phone and email must match the quotation owner.');
    expect(migration001).toContain(
      'Forbidden: Quotations must be approved through approve_quotation_and_create_order.'
    );
  });

  it('enforces atomic idempotent payment verification restricted to service_role or is_admin (C1)', () => {
    expect(migration001).toContain("IF COALESCE(auth.role(), '') <> 'service_role' AND NOT public.is_admin()");
    expect(migration001).toContain("IF UPPER(COALESCE(p_currency, '')) <> 'NGN'");
    expect(migration001).toContain('IF p_amount_kobo < v_expected_kobo');
    expect(migration001).toContain("REVOKE ALL ON FUNCTION public.record_verified_payment");
  });

  it('isolates customer list photos in private bucket and restricts attached_photo_url origins (H3/M1)', () => {
    expect(migration001).toContain('DROP POLICY IF EXISTS "Customer Upload Custom List Photos" ON storage.objects;');
    expect(migration001).toContain("'custom-list-photos',\n  'custom-list-photos',\n  false,");
    expect(migration001).toContain('attached_photo_url ~*');
  });

  it('locks search_path on normalize_ng_phone and enforces rate_limit_events lockdown (H4/L2)', () => {
    expect(migration001).toContain('REVOKE ALL ON TABLE public.rate_limit_events FROM anon, authenticated;');
    expect(migration001).toMatch(/CREATE OR REPLACE FUNCTION public\.normalize_ng_phone[\s\S]{0,120}SET search_path = public/);
  });
});

describe('Edge Function Security Controls (C1 / C2)', () => {
  const notifyFn = readText('supabase/functions/send-notification/index.ts');
  const webhookFn = readText('supabase/functions/paystack-webhook/index.ts');
  const verifyFn = readText('supabase/functions/verify-paystack/index.ts');

  it('prevents open email relay in send-notification (no wildcard CORS, DB lookup, staff JWT gate)', () => {
    expect(notifyFn).not.toContain("'Access-Control-Allow-Origin': '*'");
    expect(notifyFn).toMatch(/adminClient\s*\.from\('orders'\)/);
    expect(notifyFn).toContain('adminClient.auth.getUser(jwt)');
    expect(notifyFn).toContain('check_rate_limit');
  });

  it('enforces constant-time HMAC-SHA512 verification in paystack-webhook', () => {
    expect(webhookFn).toContain('x-paystack-signature');
    expect(webhookFn).toContain("hash: 'SHA-512'");
    expect(webhookFn).toContain('timingSafeEqual');
    expect(webhookFn).toContain("record_verified_payment");
  });

  it('verifies transactions server-to-server with Paystack API in verify-paystack', () => {
    expect(verifyFn).toContain('https://api.paystack.co/transaction/verify/');
    expect(verifyFn).toContain("record_verified_payment");
  });
});

describe('Frontend, Session & Infrastructure Security Configuration (OWASP ASVS)', () => {
  it('contains zero unsafe DOM sinks or hardcoded secrets in src/', () => {
    const srcFiles = collectFiles(path.join(ROOT, 'src'), ['.ts', '.tsx']);
    const forbiddenPatterns = [
      /dangerouslySetInnerHTML/,
      /\.innerHTML\s*=/,
      /\beval\s*\(/,
      /new\s+Function\s*\(/,
      /VITE_ADMIN_PASSWORD/,
      /service_role/,
      /sk_live_[A-Za-z0-9]+/,
      /re_[A-Za-z0-9]{20,}/,
    ];

    for (const file of srcFiles) {
      const content = fs.readFileSync(file, 'utf8');
      for (const rx of forbiddenPatterns) {
        expect(content, `Forbidden pattern ${rx} found in ${file}`).not.toMatch(rx);
      }
    }
  });

  it('never persists Admin CRM PII to localStorage and clears admin state on logout (M2)', () => {
    const appCtx = readText('src/context/AppContext.tsx');
    expect(appCtx).not.toContain("localStorage.setItem('mb_admin_customers'");
    expect(appCtx).toContain("localStorage.removeItem('mb_admin_customers')");
    expect(appCtx).toContain("sessionStorage.removeItem('mb_admin_session')");
  });

  it('removes legacy unverified saveOrder helper from supabaseService (M5)', () => {
    const svc = readText('src/services/supabaseService.ts');
    expect(svc).not.toContain('async saveOrder(');
    expect(svc).not.toContain('export const saveOrder');
  });

  it('enforces strict HTTP security headers & CSP in vercel.json and disables prod sourcemaps in vite.config.ts (M4)', () => {
    const vercel = readText('vercel.json');
    expect(vercel).toContain('"X-Frame-Options", "value": "DENY"');
    expect(vercel).toContain('"X-Content-Type-Options", "value": "nosniff"');
    expect(vercel).toContain('"Strict-Transport-Security"');
    expect(vercel).toContain('"X-Robots-Tag", "value": "noindex, nofollow"');
    expect(vercel).toContain("object-src 'none'");
    expect(vercel).toContain("frame-ancestors 'none'");
    expect(vercel).toContain('upgrade-insecure-requests');

    const viteCfg = readText('vite.config.ts');
    expect(viteCfg).toContain('sourcemap: false');
    expect(viteCfg).toContain("deny: ['.env'");
  });

  it('ships the same security headers & CSP to Cloudflare Pages via public/_headers', () => {
    const headers = readText('public/_headers');
    expect(headers).toContain('X-Frame-Options: DENY');
    expect(headers).toContain('X-Content-Type-Options: nosniff');
    expect(headers).toContain('Strict-Transport-Security:');
    expect(headers).toMatch(/\/admin\/\*\n\s+X-Robots-Tag: noindex, nofollow/);
    expect(headers).toContain("object-src 'none'");
    expect(headers).toContain("frame-ancestors 'none'");
    expect(headers).toContain('upgrade-insecure-requests');

    // CSP must not drift between the two hosting configs during the move.
    const cspOf = (text: string) => text.match(/default-src[^"\n]*upgrade-insecure-requests;/)?.[0];
    expect(cspOf(headers)).toBeDefined();
    expect(cspOf(headers)).toBe(cspOf(readText('vercel.json')));
  });
});
