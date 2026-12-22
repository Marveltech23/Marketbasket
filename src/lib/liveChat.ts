// Live chat with support, through tawk.to. The owner answers from the tawk.to
// phone app. Both IDs are public (they ship in tawk.to's own website snippet).
// Without them, "Chat with support" opens WhatsApp instead.
//
//   VITE_TAWK_PROPERTY_ID   and   VITE_TAWK_WIDGET_ID
//   from the widget link: https://embed.tawk.to/<property>/<widget>

import { getSupportWhatsAppHref } from './businessConfig';

interface TawkApi {
  onLoad?: () => void;
  maximize?: () => void;
  addEvent?: (name: string, data: Record<string, string>, done?: (error?: unknown) => void) => void;
}

declare global {
  interface Window {
    Tawk_API?: TawkApi;
    Tawk_LoadStart?: Date;
  }
}

const ID = /^[a-z0-9]{6,40}$/i;
const propertyId = (import.meta.env.VITE_TAWK_PROPERTY_ID || '').trim();
const widgetId = (import.meta.env.VITE_TAWK_WIDGET_ID || '').trim();

export const isLiveChatConfigured = (): boolean => ID.test(propertyId) && ID.test(widgetId);

let loading: Promise<void> | null = null;

/** Adds tawk.to's chat bubble to the page (once). */
export const loadLiveChat = (): Promise<void> => {
  if (!isLiveChatConfigured()) return Promise.reject(new Error('Live chat is not set up'));
  loading ??= new Promise<void>((resolve, reject) => {
    window.Tawk_API = window.Tawk_API || {};
    window.Tawk_LoadStart = new Date();
    window.Tawk_API.onLoad = () => resolve();
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://embed.tawk.to/${propertyId}/${widgetId}`;
    script.crossOrigin = '*';
    script.onerror = () => reject(new Error('Live chat could not load'));
    document.head.appendChild(script);
  }).catch((err) => {
    loading = null;
    throw err;
  });
  return loading;
};

/** Opens the chat. Only the order number is shared with the chat service. */
export const openSupportChat = async (orderNumber?: string): Promise<void> => {
  const whatsApp = getSupportWhatsAppHref(
    orderNumber ? `Hello Food Basket! I need help with the payment for order #${orderNumber}.` : undefined
  );
  if (!isLiveChatConfigured()) {
    window.open(whatsApp, '_blank', 'noopener');
    return;
  }
  try {
    await loadLiveChat();
    if (orderNumber) window.Tawk_API?.addEvent?.('payment-help', { order: orderNumber }, () => undefined);
    window.Tawk_API?.maximize?.();
  } catch {
    window.location.href = whatsApp;
  }
};
