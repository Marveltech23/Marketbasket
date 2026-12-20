// Supabase Edge Function: server-side Monnify payment verification.
// Deploy with: supabase functions deploy verify-monnify
//
// Called by the web app right after the Monnify checkout reports completion.
// It NEVER trusts the browser: it looks the transaction up on Monnify's API with
// the secret key and only then marks the order paid (see _shared/monnify.ts).
// The monnify-webhook function does the same independently, so an order still
// gets confirmed if the customer closes the page before this call finishes.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getMonnifyConfig, verifyAndRecordPayment } from '../_shared/monnify.ts';

const getAllowedOrigin = (req: Request): string => {
  const origin = req.headers.get('origin') || '';
  const configured = (
    Deno.env.get('ALLOWED_ORIGINS') ||
    'https://getfoodbasket.com,https://www.getfoodbasket.com,http://localhost:5173'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (origin && configured.includes(origin.replace(/\/$/, ''))) return origin;
  return configured[0] || 'https://getfoodbasket.com';
};

serve(async (req: Request) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': getAllowedOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
  const json = (body: unknown, status: number) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const cfg = getMonnifyConfig();
  if (!cfg || !Deno.env.get('SUPABASE_URL') || !Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) {
    return json({ ok: false, error: 'Monnify verification is not enabled yet' }, 503);
  }

  let reference = '';
  let orderId = '';
  try {
    const body = await req.json();
    reference = String(body?.reference || '').trim();
    orderId = String(body?.orderId || '').trim();
  } catch {
    return json({ ok: false, error: 'Invalid request body' }, 400);
  }
  if (!reference || reference.length > 120 || !orderId || orderId.length > 64) {
    return json({ ok: false, error: 'Invalid payment reference or order ID' }, 400);
  }

  try {
    const outcome = await verifyAndRecordPayment(cfg, reference, orderId, 'verify_monnify_edge');
    if (outcome.status === 'paid') return json({ ok: true, result: outcome.result }, 200);
    if (outcome.status === 'pending') {
      // 202: not an error. Bank transfers can take a moment; the webhook will
      // confirm the order as soon as Monnify receives the money.
      return json({ ok: false, pending: true, paymentStatus: outcome.paymentStatus }, 202);
    }
    return json({ ok: false, error: outcome.error }, outcome.httpStatus);
  } catch (err) {
    const stage = err instanceof Error ? err.message.slice(0, 60) : 'unknown';
    console.error('verify-monnify failed', stage);
    return json({ ok: false, error: 'Could not reach Monnify to verify this payment', stage }, 502);
  }
});
