// Supabase Edge Function: confirm a payment with Paystack.
// Deploy with: supabase functions deploy verify-paystack
//
// Called by the website and app when the payment window closes. It never trusts
// the caller: it asks Paystack's API and only then marks the order paid.
// paystack-webhook and paystack-recheck do the same independently.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { checkPayment, corsHeadersFor, getPaystackEnv, orderIdFromReference } from '../_shared/paystack.ts';

serve(async (req: Request) => {
  const cors = corsHeadersFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ status: 'failed', error: 'Method not allowed' }, 405);
  const env = getPaystackEnv();
  if (!env) return json({ status: 'failed', error: 'Online payment is not switched on yet' }, 503);

  let reference = '', orderId = '';
  try {
    const body = await req.json();
    reference = String(body?.reference || '').trim();
    orderId = String(body?.orderId || '').trim();
  } catch {
    return json({ status: 'failed', error: 'Invalid request body' }, 400);
  }
  if (!orderId || orderIdFromReference(reference) !== orderId) {
    return json({ status: 'failed', error: 'Invalid payment reference or order ID' }, 400);
  }
  try {
    return json(await checkPayment(env, reference, 'verify_paystack_edge'));
  } catch (err) {
    // We could not get an answer, which is not the same as a failed payment.
    console.error('verify-paystack', err instanceof Error ? err.message : 'unknown');
    return json({ status: 'pending' });
  }
});
