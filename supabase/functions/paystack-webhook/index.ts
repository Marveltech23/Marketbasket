// Supabase Edge Function: Production Paystack Webhook Handler (HMAC-SHA512 + Idempotent)
// Deploy with: supabase functions deploy paystack-webhook --no-verify-jwt
// Required secrets (Supabase Dashboard -> Edge Functions -> Secrets):
//   PAYSTACK_SECRET_KEY       - Live or Test Paystack Secret Key (NEVER placed in frontend!)
//   SUPABASE_URL              - Auto-provided
//   SUPABASE_SERVICE_ROLE_KEY - Auto-provided
//
// SECURITY CONTROLS (Fixes C1 for Live Paystack):
//   1. Constant-time HMAC-SHA512 validation of `x-paystack-signature` over raw request bytes.
//   2. Verifies event === 'charge.success', status === 'success', currency === 'NGN'.
//   3. Calls atomic idempotent `public.record_verified_payment` RPC (validates exact kobo amount against DB order total, prevents replay).

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const hexToBytes = (hex: string): Uint8Array | null => {
  const clean = hex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length % 2 !== 0) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
};

const timingSafeEqual = (a: Uint8Array, b: Uint8Array): boolean => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
};

async function verifyPaystackSignature(rawBody: Uint8Array, signatureHeader: string, secretKey: string): Promise<boolean> {
  const sigBytes = hexToBytes(signatureHeader);
  if (!sigBytes) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secretKey),
    { name: 'HMAC', hash: 'SHA-512' },
    false,
    ['sign']
  );
  const expectedMac = new Uint8Array(await crypto.subtle.sign('HMAC', key, rawBody));
  return timingSafeEqual(expectedMac, sigBytes);
}

serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const secretKey = Deno.env.get('PAYSTACK_SECRET_KEY') || '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!secretKey || !supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Paystack webhook not configured' }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const signature = req.headers.get('x-paystack-signature') || '';
  const rawBytes = new Uint8Array(await req.arrayBuffer());

  const valid = await verifyPaystackSignature(rawBytes, signature, secretKey);
  if (!valid) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid webhook signature' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const payload = JSON.parse(new TextDecoder().decode(rawBytes));
    if (payload?.event !== 'charge.success') {
      return new Response(JSON.stringify({ ok: true, ignored: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const tx = payload.data || {};
    const reference = String(tx.reference || '').trim();
    const orderId = String(tx.metadata?.order_id || '').trim();
    const amountKobo = Number(tx.amount || 0);
    const currency = String(tx.currency || '').toUpperCase();

    if (!reference || !orderId || tx.status !== 'success' || currency !== 'NGN' || !Number.isInteger(amountKobo) || amountKobo <= 0) {
      return new Response(JSON.stringify({ ok: false, error: 'Incomplete or invalid transaction payload' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await adminClient.rpc('record_verified_payment', {
      p_order_id: orderId,
      p_reference: reference,
      p_amount_kobo: amountKobo,
      p_currency: currency,
      p_provider: 'paystack',
      p_verified_by: 'paystack_webhook',
      p_raw_metadata: {
        channel: tx.channel || null,
        paid_at: tx.paid_at || null,
        gateway_response: tx.gateway_response || null,
      },
    });

    if (error) {
      return new Response(JSON.stringify({ ok: false, error: error.message }), {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, result: data }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Malformed webhook body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
