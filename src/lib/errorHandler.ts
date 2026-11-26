import { supabase, isSupabaseConfigured } from './supabase';

/**
 * Generates an unpredictable, human-readable Error Reference ID (e.g. ERR-7F3A9C12).
 * Users only see this Reference ID; the full technical error is logged privately for admins.
 */
export const generateErrorId = (): string => {
  const bytes = new Uint8Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
  return `ERR-${hex}`;
};

const extractRawErrorMessage = (err: unknown): string => {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  if (err instanceof Error) return `${err.name}: ${err.message}${err.stack ? `\n${err.stack}` : ''}`;
  if (typeof err === 'object') {
    const obj = err as Record<string, unknown>;
    const parts = [
      obj.code ? `code=${String(obj.code)}` : null,
      obj.message ? String(obj.message) : null,
      obj.details ? `details=${String(obj.details)}` : null,
      obj.hint ? `hint=${String(obj.hint)}` : null,
    ].filter(Boolean);
    if (parts.length > 0) return parts.join(' | ');
    try {
      return JSON.stringify(obj);
    } catch {
      return 'Unserializable error object';
    }
  }
  return String(err);
};

/**
 * Masks technical/backend errors from end users while recording the full error privately:
 * 1. Generates a unique Reference ID (ERR-XXXXXXXX)
 * 2. Sends full raw error + context to structured console logs & private Supabase `error_logs` table
 * 3. Returns a safe, generic user-facing message containing only the Reference ID
 */
export const reportAndMaskError = (
  context: string,
  rawError: unknown,
  genericUserPrompt: string = 'Something went wrong while processing your request. Please try again.',
  metadata?: Record<string, unknown>
): { errorId: string; userMessage: string } => {
  const errorId = generateErrorId();
  const rawMessage = extractRawErrorMessage(rawError);
  const route = typeof window !== 'undefined' ? window.location.pathname : 'unknown';

  // 1. Private structured developer/server log
  console.error(`[MarketBasket ${errorId}] [${context}]`, {
    errorId,
    context,
    route,
    rawMessage,
    ...(metadata ? { metadata } : {}),
  });

  // 2. Persist full error privately to Supabase `error_logs` (staff-only readable table)
  if (isSupabaseConfigured && supabase) {
    void Promise.resolve(
      supabase.rpc('log_app_error', {
        p_error_id: errorId,
        p_context: context.slice(0, 120),
        p_raw_message: rawMessage.slice(0, 4000),
        p_details: {
          route,
          userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 200) : null,
          ...(metadata || {}),
        },
      })
    ).catch(() => {
      // Never allow error logging itself to throw or disrupt UI
    });
  }

  return {
    errorId,
    userMessage: `${genericUserPrompt} (Error ID: ${errorId})`,
  };
};
