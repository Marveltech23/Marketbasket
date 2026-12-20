// Monnify web checkout + server-side verification client.
//
// The browser only ever holds the PUBLIC API key and contract code (both are
// designed to be public, like Monnify's own examples). The secret key lives
// only in the Supabase edge functions (verify-monnify, monnify-webhook), which
// confirm every payment with Monnify's API before an order is marked paid.
//
// Set in Cloudflare Pages (and .env.local for development):
//   VITE_MONNIFY_API_KEY        MK_TEST_... for sandbox, MK_PROD_... for live
//   VITE_MONNIFY_CONTRACT_CODE  from Monnify dashboard -> Developers / Contracts
//
// Docs: https://developers.monnify.com/docs/collections/one-time-payments/checkout-page

import { supabase } from './supabase';

const SDK_URL = 'https://sdk.monnify.com/plugin/monnify.js';

const cleanEnv = (val?: string) => (val || '').trim().replace(/^['"]|['"]$/g, '').trim();

export const monnifyConfig = {
  apiKey: cleanEnv(import.meta.env.VITE_MONNIFY_API_KEY),
  contractCode: cleanEnv(import.meta.env.VITE_MONNIFY_CONTRACT_CODE),
};

export const isMonnifyConfigured = (): boolean =>
  Boolean(monnifyConfig.apiKey && monnifyConfig.contractCode);

export const isMonnifySandbox = (): boolean => monnifyConfig.apiKey.startsWith('MK_TEST_');

// Must match REFERENCE_PATTERN in supabase/functions/_shared/monnify.ts.
// The order ID is embedded so a payment can only ever confirm its own order,
// and the random suffix makes every attempt unique (Monnify rejects reuse).
export const buildMonnifyReference = (orderId: string): string => {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toLowerCase();
  return `FB_${orderId}_${suffix}`;
};

interface MonnifyInitOptions {
  amount: number;
  currency: 'NGN';
  reference: string;
  customerFullName: string;
  customerEmail: string;
  apiKey: string;
  contractCode: string;
  paymentDescription: string;
  metadata?: Record<string, string>;
  onLoadStart?: () => void;
  onLoadComplete?: () => void;
  onComplete: (response: MonnifyCompleteResponse) => void;
  onClose: (data: MonnifyCloseResponse) => void;
}

export interface MonnifyCompleteResponse {
  paymentReference?: string;
  transactionReference?: string;
  paymentStatus?: string;
  amountPaid?: number;
  status?: string;
}

export interface MonnifyCloseResponse {
  paymentStatus?: string;
  responseCode?: string;
  responseMessage?: string;
}

declare global {
  interface Window {
    MonnifySDK?: { initialize: (options: MonnifyInitOptions) => void };
  }
}

let sdkPromise: Promise<void> | null = null;

export const loadMonnifySdk = (): Promise<void> => {
  if (window.MonnifySDK) return Promise.resolve();
  if (sdkPromise) return sdkPromise;
  sdkPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = SDK_URL;
    script.async = true;
    script.onload = () => (window.MonnifySDK ? resolve() : reject(new Error('Monnify SDK did not load')));
    script.onerror = () => reject(new Error('Could not load the Monnify payment window'));
    document.head.appendChild(script);
  }).catch((err) => {
    sdkPromise = null;
    throw err;
  });
  return sdkPromise;
};

export interface OpenMonnifyCheckoutParams {
  orderId: string;
  orderNumber: string;
  amountNaira: number;
  customerName: string;
  customerEmail: string;
  onComplete: (reference: string, response: MonnifyCompleteResponse) => void;
  onClose: (data: MonnifyCloseResponse) => void;
}

// Opens Monnify's checkout (card, bank transfer, USSD, phone number).
// Returns the payment reference used for this attempt.
export const openMonnifyCheckout = async (params: OpenMonnifyCheckoutParams): Promise<string> => {
  if (!isMonnifyConfigured()) {
    throw new Error('Online payment is not set up yet. Please contact support to pay for this order.');
  }
  await loadMonnifySdk();
  const reference = buildMonnifyReference(params.orderId);
  window.MonnifySDK!.initialize({
    amount: params.amountNaira,
    currency: 'NGN',
    reference,
    customerFullName: params.customerName,
    customerEmail: params.customerEmail,
    apiKey: monnifyConfig.apiKey,
    contractCode: monnifyConfig.contractCode,
    paymentDescription: `Food Basket order ${params.orderNumber}`,
    metadata: { order_id: params.orderId, order_number: params.orderNumber },
    onComplete: (response) => params.onComplete(reference, response),
    onClose: (data) => params.onClose(data || {}),
  });
  return reference;
};

export type MonnifyVerifyResult =
  | { status: 'paid' }
  | { status: 'pending' }
  | { status: 'failed'; error: string };

// Asks our verify-monnify edge function to confirm the payment with Monnify.
export const verifyMonnifyPayment = async (
  orderId: string,
  reference: string
): Promise<MonnifyVerifyResult> => {
  if (!supabase) return { status: 'failed', error: 'Payment verification is unavailable right now.' };
  try {
    const { data, error } = await supabase.functions.invoke('verify-monnify', {
      body: { orderId, reference },
    });
    if (data?.ok) return { status: 'paid' };
    if (data?.pending) return { status: 'pending' };
    let message = typeof data?.error === 'string' ? data.error : '';
    // supabase-js puts non-2xx bodies on error.context (a Response).
    const ctx = (error as { context?: Response } | null)?.context;
    if (!message && ctx && typeof ctx.json === 'function') {
      try {
        const body = await ctx.clone().json();
        if (body?.pending) return { status: 'pending' };
        if (typeof body?.error === 'string') message = body.error;
      } catch {
        /* ignore */
      }
    }
    return { status: 'failed', error: message || 'We could not confirm this payment yet.' };
  } catch {
    return { status: 'failed', error: 'We could not confirm this payment yet.' };
  }
};
