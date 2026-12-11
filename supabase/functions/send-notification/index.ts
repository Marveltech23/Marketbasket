// Supabase Edge Function: Hardened Operational Email Notifications (OWASP API2 / API4)
// Deploy with: supabase functions deploy send-notification
// Required secrets (Supabase Dashboard -> Edge Functions -> Secrets):
//   SUPABASE_URL              - Auto-provided by Supabase
//   SUPABASE_SERVICE_ROLE_KEY - Auto-provided by Supabase (server-side DB verification ONLY)
//   RESEND_API_KEY            - API key from resend.com
//   ADMIN_ALERT_EMAIL         - Operations desk inbox
//   FROM_EMAIL                - Verified sender (e.g. "MarketBasket Abuja <orders@marketbasket.ng>")
//   SITE_URL                  - Live site URL (e.g. "https://marketbasket.ng")
//   ALLOWED_ORIGINS           - Comma-separated CORS origins (e.g. "https://marketbasket.ng,https://market-basket-abuja.vercel.app")
//
// SECURITY CONTROLS (Fixes C2):
//   1. NEVER trusts customerEmail, totalNaira, or customerName from the HTTP body — looks up real records in Postgres.
//   2. Staff-only events (`quotation_ready`, `rider_dispatched`) require a verified staff JWT (`public.profiles.role`).
//   3. Strict CORS allowlist (no wildcard `*` open relay).
//   4. Per-event rate limiting via Postgres `check_rate_limit`.

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

type NotificationEvent =
  | 'new_order'
  | 'new_custom_list'
  | 'quotation_ready'
  | 'rider_dispatched';

interface NotificationRequest {
  event: NotificationEvent;
  referenceNumber: string;
}

const escapeHtml = (input: string) =>
  String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const getAllowedOrigin = (req: Request): string | null => {
  const origin = req.headers.get('origin') || '';
  const configured = (
    Deno.env.get('ALLOWED_ORIGINS') ||
    'https://market-basket-abuja.vercel.app,http://localhost:5173'
  )
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (origin && configured.includes(origin.replace(/\/$/, ''))) {
    return origin;
  }
  return configured[0] || null;
};

const buildCorsHeaders = (allowedOrigin: string | null) => ({
  'Access-Control-Allow-Origin': allowedOrigin || 'https://market-basket-abuja.vercel.app',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  Vary: 'Origin',
});

async function sendResendEmail(params: {
  apiKey: string;
  from: string;
  to: string[];
  subject: string;
  html: string;
}) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: params.to,
      subject: params.subject,
      html: params.html,
    }),
  });
  return res.ok;
}

serve(async (req: Request) => {
  const allowedOrigin = getAllowedOrigin(req);
  const corsHeaders = buildCorsHeaders(allowedOrigin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const resendApiKey = Deno.env.get('RESEND_API_KEY') || '';
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  const adminEmail = Deno.env.get('ADMIN_ALERT_EMAIL') || '';
  const fromEmail =
    Deno.env.get('FROM_EMAIL') || 'MarketBasket Abuja <onboarding@resend.dev>';
  const siteUrl = (
    Deno.env.get('SITE_URL') || 'https://market-basket-abuja.vercel.app'
  ).replace(/\/$/, '');

  if (!resendApiKey || !supabaseUrl || !serviceRoleKey) {
    return new Response(
      JSON.stringify({ ok: true, skipped: true, reason: 'Notification secrets not configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = (await req.json()) as NotificationRequest;
    const event = body?.event;
    const refNumber = String(body?.referenceNumber || '').trim().slice(0, 64);

    if (
      !refNumber ||
      !['new_order', 'new_custom_list', 'quotation_ready', 'rider_dispatched'].includes(event)
    ) {
      return new Response(JSON.stringify({ ok: false, error: 'Invalid notification payload' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    // Staff-only events MUST present a valid Supabase Auth JWT belonging to a staff/admin profile
    if (event === 'quotation_ready' || event === 'rider_dispatched') {
      const authHeader = req.headers.get('authorization') || '';
      const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!jwt) {
        return new Response(JSON.stringify({ ok: false, error: 'Staff authorization required' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: userData, error: authErr } = await adminClient.auth.getUser(jwt);
      if (authErr || !userData?.user) {
        return new Response(JSON.stringify({ ok: false, error: 'Invalid staff session' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: profile } = await adminClient
        .from('profiles')
        .select('role')
        .eq('id', userData.user.id)
        .single();

      if (!profile || !['admin', 'staff', 'shopper', 'dispatcher'].includes(profile.role)) {
        return new Response(JSON.stringify({ ok: false, error: 'Forbidden: Staff role required' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    // Deduplicate & rate-limit per (event + referenceNumber): max 2 notifications per hour per reference
    const { data: withinLimit } = await adminClient.rpc('check_rate_limit', {
      p_bucket: `notify:${event}:${refNumber.toUpperCase()}`,
      p_max_hits: 2,
      p_window_seconds: 3600,
    });
    if (withinLimit === false) {
      return new Response(
        JSON.stringify({ ok: true, skipped: true, reason: 'Already notified recently' }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const trackLink = `${siteUrl}/orders`;
    const adminLink = `${siteUrl}/admin`;
    const sends: Promise<boolean>[] = [];

    if (event === 'new_order' || event === 'rider_dispatched') {
      // Look up authoritative order strictly from database (never trust HTTP body fields)
      const { data: order, error: ordErr } = await adminClient
        .from('orders')
        .select('id, order_number, customer_name, customer_email, customer_phone, district, total, assigned_rider, order_status')
        .eq('order_number', refNumber)
        .single();

      if (ordErr || !order) {
        return new Response(JSON.stringify({ ok: false, error: 'Order reference not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const { data: pinRow } = await adminClient
        .from('order_delivery_pins')
        .select('pin')
        .eq('order_id', order.id)
        .maybeSingle();
      const deliveryPin = pinRow?.pin || null;

      const safeRef = escapeHtml(order.order_number);
      const safeName = escapeHtml(order.customer_name);
      const safeDistrict = escapeHtml(order.district);
      const totalStr = `₦${Math.round(Number(order.total || 0)).toLocaleString('en-NG')}`;

      if (event === 'new_order') {
        if (order.customer_email) {
          sends.push(
            sendResendEmail({
              apiKey: resendApiKey,
              from: fromEmail,
              to: [order.customer_email],
              subject: `MarketBasket Abuja Order Received — #${safeRef}`,
              html: `
                <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
                  <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                    <h2 style="margin:0;font-size:18px;">MarketBasket Abuja</h2>
                    <p style="margin:4px 0 0;font-size:12px;color:#a7f3d0;">Your Market, Delivered.</p>
                  </div>
                  <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                    <p>Hello ${safeName},</p>
                    <p>Your foodstuff order <strong>#${safeRef}</strong> (${totalStr}) for <strong>${safeDistrict}</strong> has been logged.</p>
                    ${
                      deliveryPin
                        ? `<p style="background:#ebfae5;border:1px solid #86efac;padding:12px;border-radius:8px;">
                            <strong>Delivery Confirmation PIN: ${escapeHtml(deliveryPin)}</strong><br/>
                            <span style="font-size:12px;color:#3f3f46;">Share this 4-digit PIN with your rider only when your basket arrives.</span>
                          </p>`
                        : ''
                    }
                    <p><a href="${trackLink}" style="display:inline-block;background:#0f3e2e;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Track Order Live</a></p>
                  </div>
                </div>
              `,
            })
          );
        }

        if (adminEmail) {
          sends.push(
            sendResendEmail({
              apiKey: resendApiKey,
              from: fromEmail,
              to: [adminEmail],
              subject: `[NEW ORDER] #${safeRef} · ${totalStr} · ${safeDistrict}`,
              html: `
                <p><strong>New Order Received:</strong> #${safeRef}</p>
                <p><strong>Customer:</strong> ${safeName} (${escapeHtml(order.customer_phone)})</p>
                <p><strong>District:</strong> ${safeDistrict} · <strong>Total:</strong> ${totalStr}</p>
                <p><a href="${adminLink}">Open MarketBasket Operations Desk</a></p>
              `,
            })
          );
        }
      } else if (event === 'rider_dispatched' && order.customer_email) {
        const rider = order.assigned_rider as { name?: string; phone?: string; eta?: string } | null;
        sends.push(
          sendResendEmail({
            apiKey: resendApiKey,
            from: fromEmail,
            to: [order.customer_email],
            subject: `Rider On The Way — MarketBasket Order #${safeRef}`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
                <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                  <h2 style="margin:0;font-size:18px;">Your Basket Is On The Way!</h2>
                </div>
                <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                  <p>Hello ${safeName},</p>
                  <p>Your MarketBasket Abuja order <strong>#${safeRef}</strong> is now out for delivery to <strong>${safeDistrict}</strong>.</p>
                  ${
                    rider?.name
                      ? `<p><strong>Rider:</strong> ${escapeHtml(rider.name)} (${escapeHtml(rider.phone || '')})${
                          rider.eta ? ` · ETA: ${escapeHtml(rider.eta)}` : ''
                        }</p>`
                      : ''
                  }
                  ${
                    deliveryPin
                      ? `<p style="background:#ebfae5;border:1px solid #86efac;padding:12px;border-radius:8px;">
                          <strong>Delivery Confirmation PIN: ${escapeHtml(deliveryPin)}</strong>
                        </p>`
                      : ''
                  }
                  <p><a href="${trackLink}" style="display:inline-block;background:#0f3e2e;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Track Delivery Live</a></p>
                </div>
              </div>
            `,
          })
        );
      }
    } else if (event === 'new_custom_list' && adminEmail) {
      const { data: reqRow, error: reqErr } = await adminClient
        .from('custom_shopping_requests')
        .select('request_number, customer_name, phone, district, items')
        .eq('request_number', refNumber)
        .single();

      if (reqErr || !reqRow) {
        return new Response(JSON.stringify({ ok: false, error: 'Custom list not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const itemCount = Array.isArray(reqRow.items) ? reqRow.items.length : 0;
      sends.push(
        sendResendEmail({
          apiKey: resendApiKey,
          from: fromEmail,
          to: [adminEmail],
          subject: `[NEW CUSTOM LIST] #${escapeHtml(reqRow.request_number)} · ${itemCount} items · ${escapeHtml(reqRow.district)}`,
          html: `
            <p><strong>New Custom Shopping List:</strong> #${escapeHtml(reqRow.request_number)}</p>
            <p><strong>Customer:</strong> ${escapeHtml(reqRow.customer_name)} (${escapeHtml(reqRow.phone)})</p>
            <p><strong>District:</strong> ${escapeHtml(reqRow.district)} · <strong>Items:</strong> ${itemCount}</p>
            <p><a href="${adminLink}">Prepare Quotation in Operations Desk</a></p>
          `,
        })
      );
    } else if (event === 'quotation_ready') {
      const { data: quot, error: quotErr } = await adminClient
        .from('custom_quotations')
        .select('quotation_number, customer_name, email, district, total_payable')
        .eq('quotation_number', refNumber)
        .single();

      if (quotErr || !quot || !quot.email) {
        return new Response(JSON.stringify({ ok: false, error: 'Quotation not found' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const totalStr = `₦${Math.round(Number(quot.total_payable || 0)).toLocaleString('en-NG')}`;
      sends.push(
        sendResendEmail({
          apiKey: resendApiKey,
          from: fromEmail,
          to: [quot.email],
          subject: `Your MarketBasket Quotation #${escapeHtml(quot.quotation_number)} is Ready (${totalStr})`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
              <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                <h2 style="margin:0;font-size:18px;">Itemized Quotation Ready</h2>
              </div>
              <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                <p>Hello ${escapeHtml(quot.customer_name)},</p>
                <p>Your quotation <strong>#${escapeHtml(quot.quotation_number)}</strong> for <strong>${escapeHtml(quot.district)}</strong> is ready for review.</p>
                <p><strong>Total (including delivery): ${totalStr}</strong></p>
                <p><a href="${trackLink}" style="display:inline-block;background:#E67E22;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Review &amp; Approve Quotation</a></p>
              </div>
            </div>
          `,
        })
      );
    }

    await Promise.allSettled(sends);

    return new Response(JSON.stringify({ ok: true, sent: sends.length }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid notification request' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
