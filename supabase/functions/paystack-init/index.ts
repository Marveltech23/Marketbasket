// Supabase Edge Function: start a Paystack payment for an order (web and app).
// Deploy with: supabase functions deploy paystack-init
//
// The caller sends only { orderId, phone, email, channel }. The amount and email
// come from the database (start_payment_attempt), never from the caller, and
// the attempt is saved so a late payment can always be matched to its order.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { buildReference, corsHeadersFor, getPaystackEnv, initializeTransaction } from '../_shared/paystack.ts';

const DEFAULT_REDIRECT_URL = 'https://getfoodbasket.com/payment-complete';
const STATUS: Record<string, number> = { not_found: 404, closed: 409, expired: 410, rate_limited: 429 };

serve(async (req: Request) => {
  const cors = corsHeadersFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  const env = getPaystackEnv();
  if (!env) return json({ ok: false, error: 'Online payment is not switched on yet' }, 503);

  let orderId = '', phone = '', email = '', channel = '';
  try {
    const body = await req.json();
    orderId = String(body?.orderId || '').trim();
    phone = String(body?.phone || '').trim();
    email = String(body?.email || '').trim();
    channel = String(body?.channel || '');
  } catch {
    return json({ ok: false, error: 'Invalid request body' }, 400);
  }
  if (!/^ord-[a-z0-9]{6,40}$/.test(orderId) || !phone || phone.length > 40 || !email || email.length > 200) {
    return json({ ok: false, error: 'Invalid order details' }, 400);
  }

  const reference = buildReference(orderId);
  const redirectUrl = (Deno.env.get('PAYMENT_REDIRECT_URL') || DEFAULT_REDIRECT_URL).trim();
  const { data: attempt, error } = await env.admin.rpc('start_payment_attempt', {
    p_order_id: orderId, p_phone: phone, p_email: email, p_reference: reference, p_channel: channel,
  });
  if (error) {
    console.error('start_payment_attempt failed', error.message);
    return json({ ok: false, error: 'Could not load this order. Please try again shortly.' }, 500);
  }
  if (!attempt?.ok) return json({ ok: false, code: attempt?.code, error: attempt?.error }, STATUS[attempt?.code] ?? 400);

  try {
    const tx = await initializeTransaction(env.secretKey, {
      email: attempt.email,
      amount: attempt.amountKobo,
      currency: 'NGN',
      reference,
      callback_url: redirectUrl,
      channels: ['card', 'bank_transfer', 'ussd', 'bank'],
      metadata: { order_id: orderId, order_number: attempt.orderNumber, cancel_action: `${redirectUrl}?cancelled=1` },
    });
    return json({
      ok: true, reference, redirectUrl,
      checkoutUrl: tx.authorizationUrl,
      accessCode: tx.accessCode,
      testMode: env.secretKey.startsWith('sk_test_'),
    });
  } catch {
    await env.admin.rpc('update_payment_attempt', {
      p_reference: reference, p_status: 'failed', p_message: 'Paystack could not start this payment',
    });
    return json({ ok: false, error: 'Paystack could not start this payment. Please try again shortly.' }, 502);
  }
});
