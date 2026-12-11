import { supabase, isSupabaseConfigured } from './supabase';
import { ErrorLogSeverity, SystemErrorLog } from '../types';

const LOCAL_ERROR_LOG_KEY = 'mb_local_error_logs';
const LOCAL_RESOLVED_STATE_KEY = 'mb_resolved_error_states';
const MAX_LOCAL_ERRORS = 40;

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

export const inferErrorSeverity = (context: string, rawMessage: string): ErrorLogSeverity => {
  const hay = `${context} ${rawMessage}`.toLowerCase();
  if (
    hay.includes('render_boundary') ||
    hay.includes('checkout') ||
    hay.includes('create_verified_order') ||
    hay.includes('approve_quotation') ||
    hay.includes('payment') ||
    hay.includes('uncaught') ||
    hay.includes('permission denied')
  ) {
    return 'critical';
  }
  if (hay.includes('diagnostic.test') || hay.includes('warning') || hay.includes('timeout')) {
    return 'warning';
  }
  return 'error';
};

export const categorizeErrorContext = (
  context: string
): 'checkout' | 'auth' | 'database' | 'upload' | 'runtime' | 'other' => {
  const c = (context || '').toLowerCase();
  if (c.includes('order') || c.includes('checkout') || c.includes('quotation') || c.includes('refund')) {
    return 'checkout';
  }
  if (c.includes('auth') || c.includes('login') || c.includes('staff') || c.includes('profile')) {
    return 'auth';
  }
  if (c.includes('db') || c.includes('supabase') || c.includes('sync') || c.includes('rpc') || c.includes('product') || c.includes('category')) {
    return 'database';
  }
  if (c.includes('upload') || c.includes('image') || c.includes('photo') || c.includes('file')) {
    return 'upload';
  }
  if (c.includes('react') || c.includes('window') || c.includes('promise') || c.includes('runtime')) {
    return 'runtime';
  }
  return 'other';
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

// Resilient local ring-buffer so even offline / DB-outage errors appear in Admin -> Error Logs
export const getLocalErrorLogs = (): SystemErrorLog[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_ERROR_LOG_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

const saveLocalErrorLog = (entry: SystemErrorLog): void => {
  if (typeof window === 'undefined') return;
  try {
    const existing = getLocalErrorLogs().filter((e) => e.errorId !== entry.errorId);
    const next = [entry, ...existing].slice(0, MAX_LOCAL_ERRORS);
    localStorage.setItem(LOCAL_ERROR_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
};

export const removeLocalErrorLog = (errorId: string): void => {
  if (typeof window === 'undefined') return;
  try {
    const next = getLocalErrorLogs().filter((e) => e.errorId !== errorId);
    localStorage.setItem(LOCAL_ERROR_LOG_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
};

export const clearLocalErrorLogs = (mode: 'resolved' | 'all' = 'all'): void => {
  if (typeof window === 'undefined') return;
  try {
    if (mode === 'all') {
      localStorage.removeItem(LOCAL_ERROR_LOG_KEY);
    } else {
      const states = getLocalResolvedStates();
      const remaining = getLocalErrorLogs().filter(
        (e) => (states[e.errorId]?.status || e.status || 'open') !== 'resolved'
      );
      localStorage.setItem(LOCAL_ERROR_LOG_KEY, JSON.stringify(remaining));
    }
  } catch {
    // Ignore
  }
};

export const getLocalResolvedStates = (): Record<
  string,
  { status: 'open' | 'resolved'; resolvedAt?: string; resolutionNote?: string }
> => {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(LOCAL_RESOLVED_STATE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const saveLocalResolvedState = (
  errorId: string,
  status: 'open' | 'resolved',
  resolutionNote?: string
): void => {
  if (typeof window === 'undefined') return;
  try {
    const states = getLocalResolvedStates();
    states[errorId] = {
      status,
      resolvedAt: status === 'resolved' ? new Date().toISOString() : undefined,
      resolutionNote: resolutionNote?.trim() || undefined,
    };
    localStorage.setItem(LOCAL_RESOLVED_STATE_KEY, JSON.stringify(states));
  } catch {
    // Ignore
  }
};

/**
 * Masks technical/backend errors from end users while recording the full error privately:
 * 1. Generates a unique Reference ID (ERR-XXXXXXXX)
 * 2. Persists to local ring-buffer AND private Supabase `error_logs` table (admin-only readable)
 * 3. Returns a safe, generic user-facing message containing only the Reference ID
 */
export const reportAndMaskError = (
  context: string,
  rawError: unknown,
  genericUserPrompt: string = 'Something went wrong while processing your request. Please try again.',
  metadata?: Record<string, unknown>,
  explicitSeverity?: ErrorLogSeverity
): { errorId: string; userMessage: string; entry: SystemErrorLog } => {
  const errorId = generateErrorId();
  const rawMessage = extractRawErrorMessage(rawError);
  const route = typeof window !== 'undefined' ? window.location.pathname : 'unknown';
  const severity = explicitSeverity || inferErrorSeverity(context, rawMessage);
  const createdAt = new Date().toISOString();

  const detailsPayload: Record<string, unknown> = {
    severity,
    route,
    viewport:
      typeof window !== 'undefined' ? `${window.innerWidth}x${window.innerHeight}` : null,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 200) : null,
    ...(metadata || {}),
  };

  const entry: SystemErrorLog = {
    errorId,
    context: context.slice(0, 120),
    rawMessage: rawMessage.slice(0, 4000),
    details: detailsPayload,
    createdAt,
    severity,
    status: 'open',
    source: 'local',
  };

  // 1. Private structured developer/server log
  console.error(`[MarketBasket ${errorId}] [${context}]`, {
    errorId,
    severity,
    context,
    route,
    rawMessage,
    ...(metadata ? { metadata } : {}),
  });

  // 2. Store in local fallback buffer immediately (survives DB outages & shows instantly in Admin)
  saveLocalErrorLog(entry);

  // 3. Persist full error privately to Supabase `error_logs` (admin-only readable table)
  if (isSupabaseConfigured && supabase) {
    void Promise.resolve(
      supabase.rpc('log_app_error', {
        p_error_id: errorId,
        p_context: entry.context,
        p_raw_message: entry.rawMessage,
        p_details: detailsPayload,
      })
    ).catch(() => {
      // Never allow error logging itself to throw or disrupt UI
    });
  }

  return {
    errorId,
    userMessage: `${genericUserPrompt} (Error ID: ${errorId})`,
    entry,
  };
};

// Global browser runtime & unhandled promise error capture (deduplicated so noisy flaps never spam DB)
let globalListenersInstalled = false;
const recentFingerprints = new Map<string, number>();

const shouldCaptureFingerprint = (fingerprint: string): boolean => {
  const now = Date.now();
  const last = recentFingerprints.get(fingerprint) || 0;
  if (now - last < 15_000) return false;
  recentFingerprints.set(fingerprint, now);
  if (recentFingerprints.size > 50) {
    const oldest = recentFingerprints.keys().next().value;
    if (oldest) recentFingerprints.delete(oldest);
  }
  return true;
};

export const installGlobalErrorListeners = (): void => {
  if (typeof window === 'undefined' || globalListenersInstalled) return;
  globalListenersInstalled = true;

  window.addEventListener('error', (event) => {
    // Ignore third-party script noise with no useful details (e.g. browser extensions, ResizeObserver)
    const message = event.message || '';
    if (
      !message ||
      message === 'Script error.' ||
      message.includes('ResizeObserver loop') ||
      (event.filename && event.filename.startsWith('chrome-extension://'))
    ) {
      return;
    }

    const fingerprint = `window:${message}:${event.lineno || 0}`;
    if (!shouldCaptureFingerprint(fingerprint)) return;

    reportAndMaskError(
      'window.uncaught_error',
      event.error || message,
      'An unexpected application error occurred.',
      {
        filename: event.filename || undefined,
        lineno: event.lineno || undefined,
        colno: event.colno || undefined,
      },
      'critical'
    );
  });

  window.addEventListener('unhandledrejection', (event) => {
    const rawMsg = extractRawErrorMessage(event.reason);
    if (!rawMsg || rawMsg.includes('AbortError')) return;

    const fingerprint = `promise:${rawMsg.slice(0, 140)}`;
    if (!shouldCaptureFingerprint(fingerprint)) return;

    reportAndMaskError(
      'window.unhandled_promise',
      event.reason,
      'An unexpected background operation failed.',
      undefined,
      'error'
    );
  });
};
