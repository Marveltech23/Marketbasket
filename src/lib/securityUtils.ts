/**
 * Food Basket — Defensive Security Utilities
 * - CSV Formula Injection neutralization (OWASP CSV Injection defense)
 * - Strict attached-photo origin enforcement (blocks external tracking pixels / SSRF-adjacent leaks)
 * - CSPRNG ID generation (replaces predictable Date.now() / Math.random() identifiers)
 * - Safe URL validation
 */

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before quoting a CSV cell.
 */
export const sanitizeCsvCell = (value: string | number | boolean | null | undefined): string => {
  const str = String(value ?? '');
  const trimmedStart = str.replace(/^[\u0000-\u001f]+/, '');
  const neutralized = /^[=+\-@\t\r]/.test(trimmedStart) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
};

/**
 * Generates an unpredictable cryptographically random identifier with an optional prefix.
 */
export const generateSecureId = (prefix: string = '', byteLength: number = 8): string => {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    throw new Error('Cryptographically secure random number generator unavailable');
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return prefix ? `${prefix}-${hex}` : hex;
};

/**
 * Strict validator for customer-uploaded custom shopping list photos.
 * Permits ONLY:
 *   1. Sanitized raster Data URLs (`data:image/(jpeg|jpg|png|webp);base64,...`)
 *   2. Supabase Storage objects belonging to our own project (`https://<ref>.supabase.co/storage/v1/object/...`)
 * Blocks arbitrary external https:// URLs (prevents admin IP-tracking pixels and external phishing images).
 */
export const isSafeCustomListPhotoUrl = (rawUrl?: string | null): boolean => {
  const clean = (rawUrl || '').trim();
  if (!clean) return false;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(clean)) {
    return true;
  }
  if (/^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/(public|sign)\/(catalog-images|custom-list-photos)\/[A-Za-z0-9._/%-]+$/i.test(clean)) {
    return true;
  }
  return false;
};

/**
 * Validates that a string is a safe https:// URL or relative path (blocks javascript:, vbscript:, data:text/html).
 */
export const isSafeHttpUrl = (rawUrl?: string | null): boolean => {
  const clean = (rawUrl || '').trim();
  if (!clean) return false;
  if (clean.startsWith('/') && !clean.startsWith('//')) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

/** Maximum Naira amount allowed on any single financial field (₦50,000,000 — safe within 32-bit Postgres INTEGER). */
export const MAX_SAFE_NAIRA = 50_000_000;

/**
 * Sanitizes a Naira monetary input string into a clean non-negative integer.
 * - Strips minus signs, letters, scientific notation (e/E), decimals, and leading zeros.
 * - Never allows negative numbers, NaN, Infinity, or integer overflow.
 */
export const sanitizeNairaInput = (
  raw: string | number | null | undefined,
  max: number = MAX_SAFE_NAIRA
): number => {
  const digitsOnly = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!digitsOnly) return 0;
  const parsed = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return Math.min(parsed, max);
};

/**
 * Formats a numeric state value for controlled input display so inputs NEVER show a sticky "0" or "-1".
 * Empty string lets users type cleanly from the first digit (e.g. "3000" instead of "03000").
 */
export const formatPositiveInputValue = (value: number | null | undefined): string => {
  if (value === null || value === undefined || !Number.isFinite(value) || value <= 0) {
    return '';
  }
  return String(Math.round(value));
};

/**
 * Blocks negative signs, plus signs, scientific notation (e/E), and decimals on Naira integer fields.
 */
export const blockInvalidMoneyKeys = (e: { key: string; preventDefault: () => void }): void => {
  if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
    e.preventDefault();
  }
};

/**
 * Sanitizes custom shopping list quantity text (permits positive integers, decimals like "1.5", or fractions like "1/2").
 * Strips minus signs, leading zeros followed by digits, and script/control characters.
 */
export const sanitizeQuantityInput = (raw: string): string => {
  const withoutTags = String(raw ?? '').replace(/<[^>]*>/g, '');
  const cleaned = withoutTags
    .replace(/[^0-9./]/g, '')
    .replace(/^0+(?=[1-9])/, '')
    .slice(0, 10);
  // Prevent standalone "0", "/", or "." from locking as an invalid quantity
  if (cleaned === '0' || cleaned === '/' || cleaned === '.') return '';
  return cleaned;
};

/**
 * Safely parses a quantity text ("3", "1.5", "1/2", "2 paint bucket") into a strictly positive finite number.
 * Never returns <= 0, NaN, or Infinity.
 */
export const parsePositiveQuantity = (raw: string | number | null | undefined, fallback = 1): number => {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.min(raw, 1000) : fallback;
  }
  const str = String(raw ?? '').trim();
  const fracMatch = str.match(/^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)/);
  if (fracMatch) {
    const num = Number.parseFloat(fracMatch[1]);
    const den = Number.parseFloat(fracMatch[2]);
    if (Number.isFinite(num) && Number.isFinite(den) && num > 0 && den > 0) {
      return Math.min(Math.max(num / den, 0.1), 1000);
    }
  }
  const numMatch = str.match(/^(\d+(?:\.\d+)?)/);
  if (numMatch) {
    const val = Number.parseFloat(numMatch[1]);
    if (Number.isFinite(val) && val > 0) {
      return Math.min(val, 1000);
    }
  }
  return fallback;
};

/**
 * Strips dangerous ASCII control characters / null bytes and trims text inputs to a safe maximum length.
 */
export const sanitizePlainText = (raw: string | null | undefined, maxLength: number = 500): string => {
  return String(raw ?? '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
};
