// Supabase Edge Function: Server-Side Paystack Transaction Verification
// Deploy with: supabase functions deploy verify-paystack
// Called immediately after Paystack Popup completes on frontend (double-layered with paystack-webhook)
// NEVER trusts client success — queries Paystack's official `/transaction/verify/:reference` server-to-server!

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const getAllowedOrigin = (req: Request): string => {
  const origin = req.headers.get('origin') || '';
  const configured = (
    Deno.env.get('ALLOWED_ORIGINS') ||
    'https://market-basket-abuja.vercel.app,http://localhost:5173'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  if (origin && configured.includes(origin.replace(/\/$/, ''))) return origin;
  return configured[0] || 'https://market-basket-abuja.vercel.app';
};

serve(async (req: Request) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': getAllowedOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };

  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const secretKey = Deno.env.get('PAYSTACK_SECRET_KEY') || '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

  if (!secretKey || !supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Paystack verification is not enabled yet' }), {
      status: 503,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = await req.json();
    const reference = String(body?.reference || '').trim();
    const orderId = String(body?.orderId || '').trim();

    if (!reference || !/^[A-Za-z0-9._-]{6,120}$/.test(reference) || !orderId) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid payment reference or order ID' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Server-to-server verification directly with Paystack API
    const psRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
    });

    if (!psRes.ok) {
      return new Response(JSON.stringify({ ok: false, error: 'Could not verify transaction with Paystack' }), {
        status: 502,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const psJson = await psRes.json();
    const tx = psJson?.data;
    if (!psJson?.status || !tx || tx.status !== 'success') {
      return new Response(JSON.stringify({ ok: false, error: 'Transaction not completed on Paystack' }), {
        status: 402,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Verify metadata ownership binding if Paystack metadata includes order_id
    if (tx.metadata?.order_id && String(tx.metadata.order_id) !== orderId) {
      return new Response(JSON.stringify({ ok: false, error: 'Transaction reference belongs to a different order' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await adminClient.rpc('record_verified_payment', {
      p_order_id: orderId,
      p_reference: reference,
      p_amount_kobo: Number(tx.amount || 0),
      p_currency: String(tx.currency || '').toUpperCase(),
      p_provider: 'paystack',
      p_verified_by: 'verify_paystack_edge',
      p_raw_metadata: {
        channel: tx.channel || null,
        paid_at: tx.paid_at || null,
        gateway_response: tx.gateway_response || null,
      },
    });

    if (error) {
      return new Response(JSON.stringify({ ok: false, error: error.message }), {
        status: 422,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, result: data }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Payment verification error' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
