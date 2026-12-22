// Paystack checkout for the website.
//
// The server (paystack-init) starts each payment, so the amount always comes
// from our database and no Paystack key is needed in the browser. The server
// also confirms every payment with Paystack before an order counts as paid.
//
// Docs: https://paystack.com/docs/developer-tools/inlinejs/

import { supabase } from './supabase';
import type { Order } from '../types';

const SDK_URL = 'https://js.paystack.co/v2/inline.js';

interface PaystackPopup {
  resumeTransaction: (
    accessCode: string,
    callbacks: { onSuccess?: () => void; onCancel?: () => void; onError?: (error: { message?: string }) => void }
  ) => void;
}

declare global {
  interface Window {
    PaystackPop?: new () => PaystackPopup;
  }
}

let sdkPromise: Promise<void> | null = null;

const loadSdk = (): Promise<void> => {
  if (window.PaystackPop) return Promise.resolve();
  sdkPromise ??= new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => (window.PaystackPop ? resolve() : reject(new Error('Paystack did not load')));
    script.onerror = () => reject(new Error('Could not load the payment window. Please check your internet and try again.'));
    document.head.appendChild(script);
  }).catch((err) => {
    sdkPromise = null;
    throw err;
  });
  return sdkPromise;
};

// supabase-js puts the body of a non-2xx answer on error.context (a Response).
const readErrorBody = async (error: unknown): Promise<{ error?: string; code?: string } | null> => {
  const ctx = (error as { context?: Response } | null)?.context;
  try {
    return ctx && typeof ctx.clone === 'function' ? await ctx.clone().json() : null;
  } catch {
    return null;
  }
};

export interface PaymentWindowHandlers {
  /** Paystack says the customer paid (still to be confirmed by our server). */
  onSuccess: (reference: string) => void;
  /** The customer closed the window; a transfer may still be on its way. */
  onClosed: (reference: string) => void;
  onError: (reference: string, message: string) => void;
}

export const openPaystackCheckout = async (order: Order, handlers: PaymentWindowHandlers): Promise<{ testMode: boolean }> => {
  if (!supabase) throw new Error('Online payment is unavailable right now.');
  const [{ data, error }] = await Promise.all([
    supabase.functions.invoke('paystack-init', {
      body: { orderId: order.id, phone: order.customer.phone, email: order.customer.email, channel: 'web' },
    }),
    loadSdk(),
  ]);
  if (error || !data?.ok) {
    const body = data ?? (await readErrorBody(error));
    throw new Error(body?.error || 'We could not start the payment. Please try again shortly.');
  }
  const reference = String(data.reference);
  new window.PaystackPop!().resumeTransaction(String(data.accessCode), {
    onSuccess: () => handlers.onSuccess(reference),
    onCancel: () => handlers.onClosed(reference),
    onError: (err) => handlers.onError(reference, err?.message || 'The payment window could not open.'),
  });
  return { testMode: Boolean(data.testMode) };
};

export type VerifyResult =
  | { status: 'paid' }
  | { status: 'pending' }
  | { status: 'review' }
  | { status: 'failed'; error: string };

/** Asks our server to confirm the payment. No answer means "pending", never "failed". */
export const verifyPaystackPayment = async (orderId: string, reference: string): Promise<VerifyResult> => {
  if (!supabase) return { status: 'pending' };
  try {
    const { data } = await supabase.functions.invoke('verify-paystack', { body: { orderId, reference } });
    if (data?.status === 'paid' || data?.status === 'review') return { status: data.status };
    if (data?.status === 'failed') return { status: 'failed', error: String(data.error || '') };
  } catch {
    /* fall through to pending */
  }
  return { status: 'pending' };
};
