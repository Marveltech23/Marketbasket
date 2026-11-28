// Supabase Edge Function: Automated Email Notifications for MarketBasket Abuja
// Deploy with: supabase functions deploy send-notification
// Required secrets (set in Supabase Dashboard -> Edge Functions -> Secrets):
//   RESEND_API_KEY       - API key from resend.com
//   ADMIN_ALERT_EMAIL    - Operations desk inbox (e.g. orders@marketbasket.ng)
//   FROM_EMAIL           - Verified sender (e.g. "MarketBasket Abuja <orders@marketbasket.ng>")
//   SITE_URL             - Live site URL (e.g. "https://marketbasket.ng")

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type NotificationEvent =
  | 'new_order'
  | 'new_custom_list'
  | 'quotation_ready'
  | 'rider_dispatched';

interface NotificationPayload {
  event: NotificationEvent;
  referenceNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  district?: string;
  totalNaira?: number;
  itemCount?: number;
  deliveryPin?: string;
  riderName?: string;
  riderPhone?: string;
  riderEta?: string;
  expiresAt?: string;
}

const escapeHtml = (input: string) =>
  String(input || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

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
  const adminEmail = Deno.env.get('ADMIN_ALERT_EMAIL') || '';
  const fromEmail =
    Deno.env.get('FROM_EMAIL') || 'MarketBasket Abuja <onboarding@resend.dev>';
  const siteUrl = (
    Deno.env.get('SITE_URL') || 'https://market-basket-abuja.vercel.app'
  ).replace(/\/$/, '');

  // Gracefully skip if email provider is not configured yet
  if (!resendApiKey) {
    return new Response(
      JSON.stringify({ ok: true, skipped: true, reason: 'RESEND_API_KEY not configured' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    const body = (await req.json()) as NotificationPayload;
    const ref = escapeHtml(body.referenceNumber || '');
    const name = escapeHtml(body.customerName || 'Customer');
    const district = escapeHtml(body.district || 'Abuja');
    const totalStr =
      typeof body.totalNaira === 'number'
        ? `₦${Math.round(body.totalNaira).toLocaleString('en-NG')}`
        : '';
    const trackLink = `${siteUrl}/orders`;
    const adminLink = `${siteUrl}/admin`;

    const sends: Promise<boolean>[] = [];

    if (body.event === 'new_order') {
      if (body.customerEmail) {
        sends.push(
          sendResendEmail({
            apiKey: resendApiKey,
            from: fromEmail,
            to: [body.customerEmail],
            subject: `MarketBasket Abuja Order Confirmed — #${ref}`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
                <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                  <h2 style="margin:0;font-size:18px;">MarketBasket Abuja</h2>
                  <p style="margin:4px 0 0;font-size:12px;color:#a7f3d0;">Your Market, Delivered.</p>
                </div>
                <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                  <p>Hello ${name},</p>
                  <p>Your foodstuff order <strong>#${ref}</strong> (${totalStr}) for <strong>${district}</strong> has been received.</p>
                  ${
                    body.deliveryPin
                      ? `<p style="background:#ebfae5;border:1px solid #86efac;padding:12px;border-radius:8px;">
                          <strong>Delivery Confirmation PIN: ${escapeHtml(body.deliveryPin)}</strong><br/>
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
            subject: `[NEW ORDER] #${ref} · ${totalStr} · ${district}`,
            html: `
              <p><strong>New Order Received:</strong> #${ref}</p>
              <p><strong>Customer:</strong> ${name} (${escapeHtml(body.customerPhone || '')})</p>
              <p><strong>District:</strong> ${district} · <strong>Total:</strong> ${totalStr} (${body.itemCount || 0} items)</p>
              <p><a href="${adminLink}">Open MarketBasket Operations Desk</a></p>
            `,
          })
        );
      }
    } else if (body.event === 'new_custom_list' && adminEmail) {
      sends.push(
        sendResendEmail({
          apiKey: resendApiKey,
          from: fromEmail,
          to: [adminEmail],
          subject: `[NEW CUSTOM LIST] #${ref} · ${body.itemCount || 0} items · ${district}`,
          html: `
            <p><strong>New Custom Shopping List:</strong> #${ref}</p>
            <p><strong>Customer:</strong> ${name} (${escapeHtml(body.customerPhone || '')})</p>
            <p><strong>District:</strong> ${district} · <strong>Items:</strong> ${body.itemCount || 0}</p>
            <p><a href="${adminLink}">Prepare Quotation in Operations Desk</a></p>
          `,
        })
      );
    } else if (body.event === 'quotation_ready' && body.customerEmail) {
      sends.push(
        sendResendEmail({
          apiKey: resendApiKey,
          from: fromEmail,
          to: [body.customerEmail],
          subject: `Your MarketBasket Quotation #${ref} is Ready (${totalStr})`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
              <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                <h2 style="margin:0;font-size:18px;">Itemized Quotation Ready</h2>
              </div>
              <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                <p>Hello ${name},</p>
                <p>Your quotation <strong>#${ref}</strong> for <strong>${district}</strong> is ready for review.</p>
                <p><strong>Total (including delivery): ${totalStr}</strong></p>
                <p><a href="${trackLink}" style="display:inline-block;background:#E67E22;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:bold;">Review &amp; Approve Quotation</a></p>
              </div>
            </div>
          `,
        })
      );
    } else if (body.event === 'rider_dispatched' && body.customerEmail) {
      sends.push(
        sendResendEmail({
          apiKey: resendApiKey,
          from: fromEmail,
          to: [body.customerEmail],
          subject: `Rider On The Way — MarketBasket Order #${ref}`,
          html: `
            <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;color:#1c1917;">
              <div style="background:#0f3e2e;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0;">
                <h2 style="margin:0;font-size:18px;">Your Basket Is On The Way!</h2>
              </div>
              <div style="padding:24px;border:1px solid #e7e5e4;border-top:none;border-radius:0 0 12px 12px;">
                <p>Hello ${name},</p>
                <p>Your MarketBasket Abuja order <strong>#${ref}</strong> is now out for delivery to <strong>${district}</strong>.</p>
                ${
                  body.riderName
                    ? `<p><strong>Rider:</strong> ${escapeHtml(body.riderName)} (${escapeHtml(body.riderPhone || '')})${
                        body.riderEta ? ` · ETA: ${escapeHtml(body.riderEta)}` : ''
                      }</p>`
                    : ''
                }
                ${
                  body.deliveryPin
                    ? `<p style="background:#ebfae5;border:1px solid #86efac;padding:12px;border-radius:8px;">
                        <strong>Delivery Confirmation PIN: ${escapeHtml(body.deliveryPin)}</strong>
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

    await Promise.allSettled(sends);

    return new Response(JSON.stringify({ ok: true, sent: sends.length }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ ok: false, error: (err as Error)?.message || 'Notification error' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
