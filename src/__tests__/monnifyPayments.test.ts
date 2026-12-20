import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildMonnifyReference } from '../lib/monnify';

const ROOT = path.resolve(__dirname, '../..');
const readText = (relPath: string) => fs.readFileSync(path.join(ROOT, relPath), 'utf8');

const collectFiles = (dir: string): string[] => {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      out.push(...collectFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
};

const shared = readText('supabase/functions/_shared/monnify.ts');
const webhook = readText('supabase/functions/monnify-webhook/index.ts');
const verifyFn = readText('supabase/functions/verify-monnify/index.ts');

describe('Monnify payments', () => {
  it('builds payment references that the server accepts and ties to the right order', () => {
    const source = shared.match(/const REFERENCE_PATTERN = (\/.*\/);/)?.[1];
    expect(source).toBeDefined();
    const pattern = new RegExp(source!.slice(1, -1));

    const orderId = 'ord-1a2b3c4d5e6f7a8b';
    const refs = new Set<string>();
    for (let i = 0; i < 50; i++) {
      const ref = buildMonnifyReference(orderId);
      expect(ref.length).toBeLessThanOrEqual(120);
      const match = pattern.exec(ref);
      expect(match?.[1]).toBe(orderId);
      refs.add(ref);
    }
    // Monnify rejects a reused reference, so every attempt must be unique.
    expect(refs.size).toBe(50);
  });

  it('never ships the Monnify secret key to the browser', () => {
    for (const file of collectFiles(path.join(ROOT, 'src'))) {
      const text = fs.readFileSync(file, 'utf8');
      expect(text, file).not.toMatch(/MONNIFY_SECRET|SK_(TEST|PROD)_|secretKey/);
    }
    expect(shared).toContain("Deno.env.get('MONNIFY_SECRET_KEY')");
  });

  it('confirms payments with Monnify server-side before recording them', () => {
    expect(shared).toContain('/api/v1/auth/login');
    expect(shared).toContain('/api/v2/merchant/transactions/query?paymentReference=');
    expect(shared).toContain("new Set(['PAID', 'OVERPAID'])");
    expect(shared).toContain("rpc('record_verified_payment'");
    expect(shared).toContain("p_provider: 'monnify'");
    // Both entry points go through the same verified path.
    expect(verifyFn).toContain('verifyAndRecordPayment(');
    expect(webhook).toContain('verifyAndRecordPayment(');
  });

  it('rejects unsigned or badly signed webhooks in live mode', () => {
    expect(webhook).toContain("req.headers.get('monnify-signature')");
    expect(webhook).toMatch(/else if \(!cfg\.isSandbox\)[\s\S]*Missing webhook signature/);
    expect(shared).toContain("hash: 'SHA-512'");
    expect(shared).toContain('timingSafeEqual');
    expect(webhook).toContain("eventType !== 'SUCCESSFUL_TRANSACTION'");
  });

  it('lets the database accept Monnify orders without weakening other checks', () => {
    const migration = readText('supabase/migrations/005_monnify_payments.sql');
    expect(migration).toContain(
      "CHECK (payment_method IN ('paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify'))"
    );
    expect(migration.match(/NOT IN \('paystack_card', 'paystack_transfer', 'paystack_ussd', 'monnify'\)/g)).toHaveLength(2);
    // New orders still start unpaid; only record_verified_payment marks them paid.
    expect(migration).toContain("'pending', p_payment_method");
    expect(migration).not.toMatch(/'paid', p_payment_method/);
  });

  it('allows the Monnify checkout in the Content-Security-Policy on both hosts', () => {
    for (const file of ['public/_headers', 'vercel.json']) {
      const text = readText(file);
      expect(text).toMatch(/script-src [^;]*https:\/\/sdk\.monnify\.com/);
      expect(text).toMatch(/frame-src https:\/\/sdk\.monnify\.com https:\/\/sandbox\.sdk\.monnify\.com;/);
      expect(text).toMatch(/connect-src [^;]*https:\/\/api\.monnify\.com https:\/\/sandbox\.monnify\.com/);
      expect(text).not.toContain('unsafe-eval');
    }
  });
});

describe('monnify-init (mobile app checkout start)', () => {
  const initFn = readText('supabase/functions/monnify-init/index.ts');

  it('charges the order total stored in the database, never an amount from the app', () => {
    expect(initFn).toContain("admin.rpc('get_tracked_orders'");
    expect(initFn).toContain('const amount = Number(order.total);');
    expect(initFn).not.toMatch(/body\?\.amount/);
  });

  it('only starts a payment for the unpaid order of the matching phone and email', () => {
    expect(initFn).toContain("normalizeNgPhone(String(order.customer_phone || '')) !== normalizeNgPhone(phone)");
    expect(initFn).toContain("String(order.customer_email || '').trim().toLowerCase() !== email");
    expect(initFn).toContain("order.payment_status !== 'pending'");
  });

  it('uses the FB_<orderId>_ reference format that verify-monnify and the webhook accept', () => {
    expect(initFn).toContain('const reference = `FB_${order.id}_${randomSuffix()}`;');
    const source = shared.match(/const REFERENCE_PATTERN = (\/.*\/);/)?.[1];
    const pattern = new RegExp(source!.slice(1, -1));
    // randomSuffix(): 8 base-36 chars + Date.now() in base 36.
    expect(pattern.exec(`FB_ord-1a2b3c4d5e6f7a8b_a1b2c3d4${Date.now().toString(36)}`)?.[1]).toBe('ord-1a2b3c4d5e6f7a8b');
  });

  it('keeps the Monnify secret key on the server', () => {
    expect(initFn).not.toMatch(/MK_(TEST|PROD)_[A-Z0-9]+/);
    expect(initFn).toContain('getAccessToken(cfg)');
  });
});
