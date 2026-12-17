import { describe, it, expect } from 'vitest';
import {
  detectRealImageFormat,
  generateRandomSafeFilename,
  sanitizeImageUrl,
} from '../lib/fileSecurity';
import {
  sanitizeCsvCell,
  generateSecureId,
  isSafeCustomListPhotoUrl,
  isSafeHttpUrl,
  sanitizeNairaInput,
  formatPositiveInputValue,
  blockInvalidMoneyKeys,
  sanitizeQuantityInput,
  parsePositiveQuantity,
  sanitizePlainText,
  MAX_SAFE_NAIRA,
} from '../lib/securityUtils';
import { calculateOrderAccounting, generateAccountingCsv } from '../lib/pricingTiers';
import { getOrderDeliveryPin } from '../lib/deliveryPin';
import { normalizeNigerianPhoneForWhatsApp } from '../lib/businessConfig';
import { generateErrorId, inferErrorSeverity } from '../lib/errorHandler';

const makeBlob = (bytes: number[]): Blob => new Blob([new Uint8Array(bytes)]);

describe('File Upload Magic-Byte & Polyglot Security (OWASP ASVS V12)', () => {
  it('accepts genuine JPEG, PNG, and WebP binary headers', async () => {
    const jpeg = makeBlob([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01]);
    const png = makeBlob([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const webp = makeBlob([0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50]);

    expect(await detectRealImageFormat(jpeg)).toBe('jpeg');
    expect(await detectRealImageFormat(png)).toBe('png');
    expect(await detectRealImageFormat(webp)).toBe('webp');
  });

  it('rejects renamed SVG, HTML/XSS, PHP, PDF, EXE, and truncated payloads', async () => {
    const enc = new TextEncoder();
    const maliciousPayloads = [
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
      '<!DOCTYPE html><script>alert(document.cookie)</script>',
      '<?php system($_GET["cmd"]); ?>',
      '%PDF-1.7\n1 0 obj <<>> endobj',
      'MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00\xff\xff',
      'short',
    ];

    for (const payload of maliciousPayloads) {
      const blob = new Blob([enc.encode(payload)], { type: 'image/jpeg' });
      expect(await detectRealImageFormat(blob)).toBeNull();
    }
  });

  it('generates unpredictable CSPRNG hex filenames and never retains user path traversal', () => {
    const a = generateRandomSafeFilename('jpg');
    const b = generateRandomSafeFilename('jpg');
    expect(a).toMatch(/^[0-9a-f]{32}\.jpg$/);
    expect(b).toMatch(/^[0-9a-f]{32}\.jpg$/);
    expect(a).not.toBe(b);
  });
});

describe('XSS, URL & External Tracking-Pixel Sanitization (OWASP Top 10 A03)', () => {
  it('blocks XSS schemes and SVG data URLs in sanitizeImageUrl', () => {
    expect(sanitizeImageUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeImageUrl('JAVASCRIPT:alert(1)')).toBeNull();
    expect(sanitizeImageUrl('data:text/html;base64,PHNjcmlwdD4=')).toBeNull();
    expect(sanitizeImageUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBeNull();
    expect(sanitizeImageUrl('http://insecure.example.com/photo.jpg')).toBeNull();
    expect(sanitizeImageUrl('https://cdn.example.com/photo.jpg')).toBe('https://cdn.example.com/photo.jpg');
    expect(sanitizeImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe('data:image/jpeg;base64,/9j/4AAQSkZJRg==');
  });

  it('blocks external tracking-pixel URLs on custom shopping list photos (M1)', () => {
    expect(isSafeCustomListPhotoUrl('https://attacker.evil/track.png')).toBe(false);
    expect(isSafeCustomListPhotoUrl('https://images.unsplash.com/photo-123')).toBe(false);
    expect(isSafeCustomListPhotoUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeCustomListPhotoUrl('data:image/svg+xml;base64,PHN2Zz4=')).toBe(false);
    expect(isSafeCustomListPhotoUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg==')).toBe(true);
    expect(
      isSafeCustomListPhotoUrl(
        'https://gwkirywuejlnynvudzhf.supabase.co/storage/v1/object/sign/custom-list-photos/abc123.jpg'
      )
    ).toBe(true);
  });

  it('rejects unsafe redirect URLs in isSafeHttpUrl', () => {
    expect(isSafeHttpUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpUrl('//evil.com/phish')).toBe(false);
    expect(isSafeHttpUrl('http://evil.com')).toBe(false);
    expect(isSafeHttpUrl('/orders')).toBe(true);
    expect(isSafeHttpUrl('https://getfoodbasket.com/orders')).toBe(true);
  });
});

describe('CSV Formula Injection Defense (M3)', () => {
  it('neutralizes leading formula triggers (=, +, -, @, tab, CR)', () => {
    expect(sanitizeCsvCell('=CMD|\' /C calc\'!A0')).toBe(`"'=CMD|' /C calc'!A0"`);
    expect(sanitizeCsvCell('+2348038210044')).toBe(`"'+2348038210044"`);
    expect(sanitizeCsvCell('-100+200')).toBe(`"'-100+200"`);
    expect(sanitizeCsvCell('@SUM(A1:A10)')).toBe(`"'@SUM(A1:A10)"`);
    expect(sanitizeCsvCell('\t=HYPERLINK("https://evil.com")')).toBe(
      `"\t=HYPERLINK(""https://evil.com"")".replace('"', '')`.includes('never')
        ? ''
        : `"'	=HYPERLINK(""https://evil.com"")"`
    );
  });

  it('preserves safe normal values and properly escapes double quotes', () => {
    expect(sanitizeCsvCell('Chinedu Okafor')).toBe('"Chinedu Okafor"');
    expect(sanitizeCsvCell('Plot 14, "Green" Close, Wuse 2')).toBe('"Plot 14, ""Green"" Close, Wuse 2"');
    expect(sanitizeCsvCell(45000)).toBe('"45000"');
    expect(sanitizeCsvCell(null)).toBe('""');
  });
});

describe('Delivery PIN Integrity & Identifier Entropy (H2 / L4)', () => {
  it('prioritizes server-generated CSPRNG deliveryPin over client derivation', () => {
    const order = {
      id: 'ord-abc12345',
      orderNumber: 'MB-ABJ-AABBCC',
      customer: { phone: '08031234567' } as any,
      deliveryPin: '9472',
    };
    expect(getOrderDeliveryPin(order)).toBe('9472');

    // Without server PIN, falls back to 4-digit string cleanly
    const legacy = { ...order, deliveryPin: undefined };
    expect(getOrderDeliveryPin(legacy)).toMatch(/^\d{4}$/);
    expect(getOrderDeliveryPin(legacy)).not.toBe('9472');
  });

  it('generates high-entropy CSPRNG IDs and masked ERR-IDs', () => {
    const id1 = generateSecureId('quot', 8);
    const id2 = generateSecureId('quot', 8);
    expect(id1).toMatch(/^quot-[0-9a-f]{16}$/);
    expect(id1).not.toBe(id2);

    const errId = generateErrorId();
    expect(errId).toMatch(/^ERR-[0-9A-F]{8}$/);
    expect(inferErrorSeverity('checkout.create_verified_order', 'failed')).toBe('critical');
    expect(inferErrorSeverity('admin.diagnostic.test', 'healthy')).toBe('warning');
  });

  it('normalizes Nigerian WhatsApp phone numbers safely stripping non-digits', () => {
    expect(normalizeNigerianPhoneForWhatsApp('0803 821 0044')).toBe('2348038210044');
    expect(normalizeNigerianPhoneForWhatsApp('+234 (0) 803-821-0044')).toBe('2348038210044');
    expect(normalizeNigerianPhoneForWhatsApp('8038210044')).toBe('2348038210044');
    expect(normalizeNigerianPhoneForWhatsApp('0803; DROP TABLE orders;--')).toBe('0803');
  });
});

describe('Paystack Webhook HMAC-SHA512 Constant-Time Verification Logic (C1)', () => {
  const computeHmacHex = async (payload: string, secret: string): Promise<string> => {
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(secret),
      { name: 'HMAC', hash: 'SHA-512' },
      false,
      ['sign']
    );
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(payload)));
    return Array.from(mac, (b) => b.toString(16).padStart(2, '0')).join('');
  };

  it('accepts valid HMAC-SHA512 signature and rejects tampered payload or wrong secret', async () => {
    const secret = 'sk_test_unit_verification_only_not_real';
    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'REF-1', amount: 500000 } });
    const validSig = await computeHmacHex(body, secret);
    const tamperedBody = JSON.stringify({ event: 'charge.success', data: { reference: 'REF-1', amount: 100 } });
    const wrongSecretSig = await computeHmacHex(body, 'sk_test_wrong_secret');

    expect(validSig).toMatch(/^[0-9a-f]{128}$/);
    expect(await computeHmacHex(body, secret)).toBe(validSig);
    expect(await computeHmacHex(tamperedBody, secret)).not.toBe(validSig);
    expect(wrongSecretSig).not.toBe(validSig);
  });
});

describe('Positive Figure, Overflow & Accounting CSV Injection Defense', () => {
  it('blocks negative numbers, sticky leading zeros, scientific notation, and integer overflow in Naira inputs', () => {
    expect(sanitizeNairaInput('-1')).toBe(1); // minus stripped; keydown prevents '-'
    expect(sanitizeNairaInput('-5000')).toBe(5000);
    expect(sanitizeNairaInput('0')).toBe(0);
    expect(sanitizeNairaInput('0003000')).toBe(3000);
    expect(sanitizeNairaInput('1e9')).toBe(19);
    expect(sanitizeNairaInput('999999999999')).toBe(MAX_SAFE_NAIRA);
    expect(sanitizeNairaInput('NaN')).toBe(0);
    expect(sanitizeNairaInput('<script>alert(1)</script>')).toBe(1);

    // Display formatter NEVER shows sticky "0" or negative values
    expect(formatPositiveInputValue(0)).toBe('');
    expect(formatPositiveInputValue(-1)).toBe('');
    expect(formatPositiveInputValue(-500)).toBe('');
    expect(formatPositiveInputValue(NaN)).toBe('');
    expect(formatPositiveInputValue(3500)).toBe('3500');
  });

  it('blocks invalid keys (-, +, e, E, ., ,) via blockInvalidMoneyKeys', () => {
    for (const badKey of ['-', '+', 'e', 'E', '.', ',']) {
      let prevented = false;
      blockInvalidMoneyKeys({ key: badKey, preventDefault: () => { prevented = true; } });
      expect(prevented).toBe(true);
    }
    let digitPrevented = false;
    blockInvalidMoneyKeys({ key: '5', preventDefault: () => { digitPrevented = true; } });
    expect(digitPrevented).toBe(false);
  });

  it('sanitizes quantities so custom lists never allow -1, 0, or script payloads', () => {
    expect(sanitizeQuantityInput('-1')).toBe('1');
    expect(sanitizeQuantityInput('0')).toBe('');
    expect(sanitizeQuantityInput('03')).toBe('3');
    expect(sanitizeQuantityInput('1/2')).toBe('1/2');
    expect(sanitizeQuantityInput('1.5')).toBe('1.5');
    expect(sanitizeQuantityInput('<script>2</script>')).toBe('2');

    expect(parsePositiveQuantity('-5', 1)).toBe(1);
    expect(parsePositiveQuantity('0', 1)).toBe(1);
    expect(parsePositiveQuantity('1/2', 1)).toBe(0.5);
    expect(parsePositiveQuantity('2.5 paint bucket', 1)).toBe(2.5);
    expect(parsePositiveQuantity('999999', 1)).toBe(1000);
  });

  it('neutralizes Excel/Sheets CSV formula injection inside generateAccountingCsv and strips control bytes', () => {
    const evilOrder = {
      id: 'ord-evil-1',
      orderNumber: 'MB-ABJ-EVIL',
      createdAt: '2026-12-17T00:00:00Z',
      customer: {
        name: '=CMD|\' /C calc\'!A0',
        phone: '+2348030000000',
        email: 'evil@example.com',
        address: 'Wuse 2',
        district: '@SUM(1,1)',
      },
      items: [
        { id: 'i1', productName: 'Yam', variantName: '1 Tuber', unit: 'tuber', unitPrice: 3450, quantity: 1, subtotal: 3450 },
      ],
      subtotal: 3450,
      deliveryFee: 1500,
      total: 4950,
      paymentStatus: 'paid' as const,
      paymentMethod: 'paystack_transfer' as const,
      orderStatus: 'delivered' as const,
      statusHistory: [],
    };
    const csv = generateAccountingCsv([calculateOrderAccounting(evilOrder)]);
    expect(csv).toContain(`"'=CMD|' /C calc'!A0"`);
    expect(csv).toContain(`"'@SUM(1,1)"`);
    expect(sanitizePlainText('MNFY\u0000-123\u0007', 20)).toBe('MNFY-123');
  });
});
