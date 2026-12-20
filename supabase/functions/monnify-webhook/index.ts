// Supabase Edge Function: Monnify transaction-completion webhook.
// Deploy with: supabase functions deploy monnify-webhook --no-verify-jwt
// Then set it in the Monnify dashboard (Developers -> Webhook URLs ->
// Transaction Completion):
//   https://<project-ref>.supabase.co/functions/v1/monnify-webhook
//
// SECURITY:
//   1. Live mode: requires a valid `monnify-signature` header, an HMAC-SHA512 of
//      the raw body keyed with MONNIFY_SECRET_KEY, compared in constant time.
//      (Monnify only signs production webhooks; sandbox ones arrive unsigned.)
//   2. Whatever the payload says, the transaction is looked up again on
//      Monnify's API before anything is recorded, so a forged or replayed body
//      can never mark an order paid.
//   3. record_verified_payment is idempotent and checks the paid amount against
//      the order total stored in the database.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { getMonnifyConfig, verifyAndRecordPayment, verifyWebhookSignature } from '../_shared/monnify.ts';

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const cfg = getMonnifyConfig();
  if (!cfg || !Deno.env.get('SUPABASE_URL') || !Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')) {
    return json({ ok: false, error: 'Monnify webhook not configured' }, 503);
  }

  const rawBytes = new Uint8Array(await req.arrayBuffer());
  const signature = req.headers.get('monnify-signature') || '';

  if (signature) {
    if (!(await verifyWebhookSignature(rawBytes, signature, cfg.secretKey))) {
      return json({ ok: false, error: 'Invalid webhook signature' }, 401);
    }
  } else if (!cfg.isSandbox) {
    return json({ ok: false, error: 'Missing webhook signature' }, 401);
  }

  let payload: { eventType?: string; eventData?: { paymentReference?: string } };
  try {
    payload = JSON.parse(new TextDecoder().decode(rawBytes));
  } catch {
    return json({ ok: false, error: 'Malformed webhook body' }, 400);
  }

  // Only completed collections matter here. Acknowledge everything else so
  // Monnify does not keep retrying events we deliberately ignore.
  if (payload?.eventType !== 'SUCCESSFUL_TRANSACTION') {
    return json({ ok: true, ignored: true }, 200);
  }

  const reference = String(payload.eventData?.paymentReference || '').trim();
  if (!reference || reference.length > 120) {
    return json({ ok: true, ignored: true, reason: 'no payment reference' }, 200);
  }

  try {
    const outcome = await verifyAndRecordPayment(cfg, reference, null, 'monnify_webhook');
    if (outcome.status === 'paid') return json({ ok: true, result: outcome.result }, 200);
    if (outcome.status === 'pending') {
      // Not settled yet according to Monnify's API: ask Monnify to retry later.
      return json({ ok: false, pending: true, paymentStatus: outcome.paymentStatus }, 409);
    }
    // A payment that is not ours (e.g. a reference from another integration on
    // the same Monnify account) is acknowledged so it is not retried forever.
    if (outcome.httpStatus === 400) return json({ ok: true, ignored: true, reason: outcome.error }, 200);
    return json({ ok: false, error: outcome.error }, outcome.httpStatus);
  } catch {
    // Monnify unreachable from here: a non-2xx makes Monnify resend later.
    return json({ ok: false, error: 'Verification temporarily unavailable' }, 502);
  }
});
