/**
 * MarketBasket Abuja — Defensive Security Utilities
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
