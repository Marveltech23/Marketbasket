// Supabase Edge Function: start a Monnify checkout for an order (used by the
// Food Basket mobile app). Deploy with: supabase functions deploy monnify-init
//
// The app sends only { orderId, phone, email }. Everything that matters is read
// from the database here, never from the app:
//   - the order must exist, still be unpaid, and belong to that phone + email;
//   - the amount charged is the order total stored on the server.
// Monnify returns a hosted checkout URL that the app opens. When the customer
// finishes, the app calls verify-monnify (and monnify-webhook confirms
// independently), exactly like the website.
//
// Secrets used: MONNIFY_API_KEY, MONNIFY_SECRET_KEY (see _shared/monnify.ts) and
// MONNIFY_CONTRACT_CODE. Optional: MONNIFY_REDIRECT_URL (default below).

import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { getAccessToken, getMonnifyConfig } from '../_shared/monnify.ts';

const DEFAULT_REDIRECT_URL = 'https://getfoodbasket.com/payment-complete';
const ORDER_ID_PATTERN = /^ord-[a-z0-9]{6,40}$/;

const json = (body: unknown, status: number) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

// Same rule as public.normalize_ng_phone in the database.
export const normalizeNgPhone = (phone: string): string => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 10 && ['7', '8', '9'].includes(digits[0])) return `234${digits}`;
  if (digits.length === 11 && digits[0] === '0') return `234${digits.slice(1)}`;
  return digits;
};

const randomSuffix = (): string => {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('') + Date.now().toString(36);
};

serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const cfg = getMonnifyConfig();
  const contractCode = (Deno.env.get('MONNIFY_CONTRACT_CODE') || '').trim();
  const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!cfg || !contractCode || !supabaseUrl || !serviceRoleKey) {
    return json({ ok: false, error: 'Online payment is not switched on yet' }, 503);
  }

  let orderId = '';
  let phone = '';
  let email = '';
  try {
    const body = await req.json();
    orderId = String(body?.orderId || '').trim();
    phone = String(body?.phone || '').trim();
    email = String(body?.email || '').trim().toLowerCase();
  } catch {
    return json({ ok: false, error: 'Invalid request body' }, 400);
  }
  if (!ORDER_ID_PATTERN.test(orderId) || !phone || phone.length > 40 || !email || email.length > 120) {
    return json({ ok: false, error: 'Invalid order details' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Read through the same SECURITY DEFINER lookup the apps use (the orders
  // table itself grants no direct read access).
  const { data: tracked, error: orderErr } = await admin.rpc('get_tracked_orders', {
    p_identifiers: [orderId],
    p_phones: [phone],
  });
  const order = Array.isArray(tracked)
    ? (tracked as Array<Record<string, unknown>>).find((o) => o?.id === orderId) ?? null
    : null;

  // One answer for "no such order" and "not your order", so order IDs cannot be probed.
  const notFound = () => json({ ok: false, error: 'Order not found for these contact details' }, 404);
  if (orderErr) {
    console.error('monnify-init order lookup failed', orderErr.message);
    return json({ ok: false, error: 'Could not load this order. Please try again shortly.', stage: 'order_lookup' }, 500);
  }
  if (!order) return notFound();
  if (
    normalizeNgPhone(String(order.customer_phone || '')) !== normalizeNgPhone(phone) ||
    String(order.customer_email || '').trim().toLowerCase() !== email
  ) {
    return notFound();
  }
  if (order.payment_status !== 'pending') {
    return json({ ok: false, error: 'This order is already paid or closed', paymentStatus: order.payment_status }, 409);
  }
  const amount = Number(order.total);
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10_000_000) {
    return json({ ok: false, error: 'Invalid order amount' }, 422);
  }

  const reference = `FB_${order.id}_${randomSuffix()}`;
  const redirectUrl = (Deno.env.get('MONNIFY_REDIRECT_URL') || DEFAULT_REDIRECT_URL).trim();

  try {
    const token = await getAccessToken(cfg);
    const res = await fetch(`${cfg.baseUrl}/api/v1/merchant/transactions/init-transaction`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amount,
        customerName: String(order.customer_name || 'Food Basket customer').slice(0, 120),
        customerEmail: String(order.customer_email || '').trim().toLowerCase(),
        paymentReference: reference,
        paymentDescription: `Food Basket order ${order.order_number}`,
        currencyCode: 'NGN',
        contractCode,
        redirectUrl,
        paymentMethods: ['CARD', 'ACCOUNT_TRANSFER', 'USSD'],
        metaData: { order_id: order.id, order_number: order.order_number, channel: 'mobile_app' },
      }),
    });
    const body = await res.json().catch(() => null);
    const checkoutUrl = body?.responseBody?.checkoutUrl;
    if (!res.ok || !body?.requestSuccessful || typeof checkoutUrl !== 'string') {
      console.error('Monnify init failed', res.status, body?.responseCode, body?.responseMessage);
      return json(
        { ok: false, error: 'Monnify could not start this payment. Please try again shortly.', stage: `init_failed:${res.status}:${body?.responseCode ?? ''}` },
        502
      );
    }
    return json({ ok: true, checkoutUrl, reference, redirectUrl, amount }, 200);
  } catch (err) {
    const stage = err instanceof Error ? err.message.slice(0, 60) : 'unknown';
    console.error('monnify-init failed', stage);
    return json({ ok: false, error: 'Could not reach Monnify. Please try again shortly.', stage }, 502);
  }
});
