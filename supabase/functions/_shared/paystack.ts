// Shared Paystack helpers for the edge functions.
//
// Every "is it paid?" decision comes from Paystack's API, asked with the secret
// key that lives only in Supabase secrets (PAYSTACK_SECRET_KEY). The browser and
// the mobile app are never trusted.

import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const API = 'https://api.paystack.co';

// FB-<order id>-<random> (Paystack allows only letters, numbers and - . =). The order ID is embedded so a payment can only ever
// confirm its own order.
const REFERENCE_PATTERN = /^FB-(ord-[a-z0-9]{6,40})-[a-z0-9]{8,32}$/;

export const buildReference = (orderId: string): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `FB-${orderId}-${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
};

export const orderIdFromReference = (reference: string): string | null =>
  REFERENCE_PATTERN.exec(reference)?.[1] ?? null;

export interface PaystackEnv {
  secretKey: string;
  admin: SupabaseClient;
}

export const getPaystackEnv = (): PaystackEnv | null => {
  const secretKey = (Deno.env.get('PAYSTACK_SECRET_KEY') || '').trim();
  const url = Deno.env.get('SUPABASE_URL') || '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!/^sk_(test|live)_/.test(secretKey) || !url || !serviceKey) return null;
  return {
    secretKey,
    admin: createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } }),
  };
};

export const corsHeadersFor = (req: Request): Record<string, string> => {
  const allowed = (
    Deno.env.get('ALLOWED_ORIGINS') ||
    'https://getfoodbasket.com,https://www.getfoodbasket.com,http://localhost:5173'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const origin = (req.headers.get('origin') || '').replace(/\/$/, '');
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : allowed[0],
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
};

export const initializeTransaction = async (
  secretKey: string,
  body: Record<string, unknown>
): Promise<{ authorizationUrl: string; accessCode: string }> => {
  const res = await fetch(`${API}/transaction/initialize`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${secretKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  const data = json?.data;
  if (!res.ok || !json?.status || typeof data?.authorization_url !== 'string' || typeof data?.access_code !== 'string') {
    console.error('Paystack initialize failed', res.status, json?.message);
    throw new Error(`init_failed:${res.status}`);
  }
  return { authorizationUrl: data.authorization_url, accessCode: data.access_code };
};

export type CheckOutcome =
  | { status: 'paid' }
  | { status: 'pending' }
  | { status: 'failed'; error: string }
  | { status: 'review'; error: string };

// "abandoned" only means the customer has not finished: a bank transfer can
// still arrive, so it is treated as pending rather than failed.
const FAILED = new Set(['failed', 'reversed']);

// Asks Paystack about one payment and records the answer. Safe to call many
// times: record_verified_payment is atomic and ignores repeats.
export const checkPayment = async (env: PaystackEnv, reference: string, verifiedBy: string): Promise<CheckOutcome> => {
  const orderId = orderIdFromReference(reference);
  if (!orderId) return { status: 'failed', error: 'Unrecognised payment reference' };

  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${env.secretKey}` },
  });
  const json = await res.json().catch(() => null);
  const tx = json?.data;
  const note = async (status: 'pending' | 'failed', message: string | null) => {
    await env.admin.rpc('update_payment_attempt', { p_reference: reference, p_status: status, p_message: message });
  };

  if (res.status === 404 || (res.status === 400 && !tx)) {
    // Paystack has not seen this payment (the customer never got that far).
    await note('pending', 'Paystack has no payment for this attempt yet');
    return { status: 'pending' };
  }
  if (!res.ok || !json?.status || !tx) {
    console.error('Paystack verify failed', res.status, json?.message);
    throw new Error(`verify_failed:${res.status}`);
  }
  if (tx.reference !== reference) throw new Error('reference_mismatch');

  if (tx.status !== 'success') {
    const message = String(tx.gateway_response || tx.status || 'Not completed').slice(0, 200);
    if (FAILED.has(tx.status)) {
      await note('failed', message);
      return { status: 'failed', error: message };
    }
    await note('pending', message);
    return { status: 'pending' };
  }

  const amountKobo = Number(tx.amount);
  if (!Number.isInteger(amountKobo) || amountKobo <= 0 || String(tx.currency).toUpperCase() !== 'NGN') {
    throw new Error('bad_amount');
  }
  const { data, error } = await env.admin.rpc('record_verified_payment', {
    p_order_id: orderId,
    p_reference: reference,
    p_amount_kobo: amountKobo,
    p_currency: 'NGN',
    p_provider: 'paystack',
    p_verified_by: verifiedBy,
    p_raw_metadata: {
      channel: tx.channel ?? null,
      paid_at: tx.paid_at ?? null,
      gateway_response: tx.gateway_response ?? null,
      fees_kobo: Number.isInteger(tx.fees) ? String(tx.fees) : null,
      domain: tx.domain ?? null,
    },
  });
  if (error) {
    console.error('record_verified_payment failed', error.message);
    throw new Error('record_failed');
  }
  if (data?.review) {
    return { status: 'review', error: 'We received a payment that needs checking. Please chat with support.' };
  }
  return { status: 'paid' };
};

// --- Webhook signature: HMAC-SHA512 of the raw body, keyed with the secret key ---

export const isValidSignature = async (raw: Uint8Array, signatureHex: string, secretKey: string): Promise<boolean> => {
  const clean = signatureHex.trim().toLowerCase();
  if (!/^[0-9a-f]{128}$/.test(clean)) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secretKey),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const expected = new Uint8Array(await crypto.subtle.sign('HMAC', key, raw));
  let diff = 0;
  for (let i = 0; i < 64; i++) diff |= expected[i] ^ parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  return diff === 0;
};
