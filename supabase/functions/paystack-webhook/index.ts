// Supabase Edge Function: Paystack webhook.
// Deploy with: supabase functions deploy paystack-webhook --no-verify-jwt
// In Paystack: Settings -> API Keys & Webhooks -> Webhook URL
//
// 1. Rejects anything not signed with our secret key (HMAC-SHA512).
// 2. Uses the message only as a hint, then asks Paystack's API for the truth.
// 3. A 5xx answer makes Paystack send the message again later.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { checkPayment, getPaystackEnv, isValidSignature, orderIdFromReference } from '../_shared/paystack.ts';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  const env = getPaystackEnv();
  if (!env) return json({ ok: false, error: 'Paystack webhook not configured' }, 503);

  const raw = new Uint8Array(await req.arrayBuffer());
  if (!(await isValidSignature(raw, req.headers.get('x-paystack-signature') || '', env.secretKey))) {
    return json({ ok: false, error: 'Invalid webhook signature' }, 401);
  }

  let event = '', reference = '';
  try {
    const payload = JSON.parse(new TextDecoder().decode(raw));
    event = String(payload?.event || '');
    reference = String(payload?.data?.reference || '').trim();
  } catch {
    return json({ ok: false, error: 'Malformed webhook body' }, 400);
  }
  if (event !== 'charge.success' || !orderIdFromReference(reference)) return json({ ok: true, ignored: true });

  try {
    const outcome = await checkPayment(env, reference, 'paystack_webhook');
    return json({ ok: true, status: outcome.status });
  } catch (err) {
    console.error('paystack-webhook', err instanceof Error ? err.message : 'unknown');
    return json({ ok: false, error: 'Temporary problem, please retry' }, 500);
  }
});
