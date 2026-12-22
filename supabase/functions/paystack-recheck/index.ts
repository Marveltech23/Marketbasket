// Supabase Edge Function: ask Paystack again about unfinished payments.
// Deploy with: supabase functions deploy paystack-recheck --no-verify-jwt
//
// Two callers are allowed:
//   - the 5-minute schedule from migration 009 (x-recheck-key header);
//   - the signed-in owner pressing "Check with Paystack" for one payment.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { checkPayment, corsHeadersFor, getPaystackEnv, orderIdFromReference } from '../_shared/paystack.ts';

serve(async (req: Request) => {
  const cors = corsHeadersFor(req);
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);
  const env = getPaystackEnv();
  if (!env) return json({ ok: false, error: 'Online payment is not switched on yet' }, 503);

  const scheduleKey = req.headers.get('x-recheck-key') || '';
  if (scheduleKey) {
    const { data: valid } = await env.admin.rpc('check_recheck_key', { p_key: scheduleKey });
    if (valid !== true) return json({ ok: false, error: 'Not allowed' }, 401);
    const { data: list } = await env.admin.rpc('list_payments_to_recheck', { p_limit: 25 });
    const counts: Record<string, number> = {};
    for (const item of (Array.isArray(list) ? list : []) as { reference: string }[]) {
      try {
        const outcome = await checkPayment(env, item.reference, 'paystack_recheck');
        counts[outcome.status] = (counts[outcome.status] || 0) + 1;
      } catch {
        counts.error = (counts.error || 0) + 1;
      }
    }
    return json({ ok: true, counts });
  }

  // Owner: the database decides who the owner is, using their own sign-in.
  const authorization = req.headers.get('authorization') || '';
  const asUser = createClient(Deno.env.get('SUPABASE_URL') || '', Deno.env.get('SUPABASE_ANON_KEY') || '', {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: isOwner } = await asUser.rpc('is_admin');
  if (isOwner !== true) return json({ ok: false, error: 'Not allowed' }, 401);

  const body = await req.json().catch(() => null);
  const reference = String(body?.reference || '').trim();
  if (!orderIdFromReference(reference)) return json({ ok: false, error: 'Invalid payment reference' }, 400);
  try {
    return json({ ok: true, ...(await checkPayment(env, reference, 'owner_recheck')) });
  } catch {
    return json({ ok: false, error: 'Paystack did not answer. Please try again shortly.' }, 502);
  }
});
