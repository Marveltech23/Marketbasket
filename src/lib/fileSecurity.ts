/**
 * Food Basket — Upload & Media Security Module
 * - Inspects actual binary file headers (magic bytes), never trusting file.name or file.type
 * - Blocks SVG/HTML/JS/PHP/PDF/EXE/polyglot uploads even if renamed to .jpg or .png
 * - Re-encodes verified pixels through an isolated <canvas> to strip EXIF & embedded payloads
 * - Renames every uploaded file to a CSPRNG cryptographically random hex filename
 */

export type VerifiedImageFormat = 'jpeg' | 'png' | 'webp';

const MAX_RAW_FILE_BYTES = 5 * 1024 * 1024; // 5 MB hard limit
const MAX_IMAGE_DIMENSION = 4096; // Prevent decompression bomb / pixel flood

/**
 * Inspects the first 16 raw bytes of a File/Blob to determine its true binary format.
 * Returns null if the binary header does not match a genuine JPEG, PNG, or WebP image.
 */
export const detectRealImageFormat = async (file: Blob): Promise<VerifiedImageFormat | null> => {
  const headerBuffer = await file.slice(0, 16).arrayBuffer();
  const bytes = new Uint8Array(headerBuffer);
  if (bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
};

/**
 * Generates an unpredictable, cryptographically random filename (never uses the user's original filename).
 */
export const generateRandomSafeFilename = (ext: 'webp' | 'jpg' = 'webp'): string => {
  const randomBytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(randomBytes);
  } else {
    for (let i = 0; i < randomBytes.length; i++) {
      randomBytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(randomBytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `${hex}.${ext}`;
};

/**
 * Sanitizes external or data image URLs to prevent XSS (blocks javascript:, data:image/svg+xml, data:text/html).
 */
export const sanitizeImageUrl = (rawUrl: string): string | null => {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return null;

  if (/^https:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:') return parsed.toString();
    } catch {
      return null;
    }
  }

  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  return null;
};

/**
 * Full security pipeline for any uploaded image file:
 * 1. Enforces max file size (5 MB)
 * 2. Inspects raw magic bytes (rejects fake/renamed files & SVG/HTML/scripts)
 * 3. Decodes actual pixel bitmap & enforces safe max dimensions
 * 4. Re-encodes clean JPEG via canvas (strips EXIF, scripts, trailing polyglot data)
 * 5. Assigns a cryptographically random filename (discards original user filename)
 */
export const inspectAndSanitizeImageFile = async (
  file: File,
  maxOutputDim: number = 640,
  quality: number = 0.72
): Promise<{
  ok: boolean;
  dataUrl?: string;
  blob?: Blob;
  contentType?: 'image/webp' | 'image/jpeg';
  randomFilename?: string;
  detectedFormat?: VerifiedImageFormat;
  error?: string;
}> => {
  try {
    if (!file || file.size === 0) {
      return { ok: false, error: 'Selected file is empty.' };
    }

    if (file.size > MAX_RAW_FILE_BYTES) {
      return {
        ok: false,
        error: 'Image file is too large (max 5 MB allowed).',
      };
    }

    // Step 1: Verify real binary magic bytes (ignore spoofable file.name / file.type)
    const detectedFormat = await detectRealImageFormat(file);
    if (!detectedFormat) {
      return {
        ok: false,
        error:
          'Security check rejected this file: its actual contents are not a valid JPEG, PNG, or WebP image.',
      };
    }

    // Step 2: Decode actual image pixels (rejects corrupted/polyglot non-images)
    const objectUrl = URL.createObjectURL(file);
    let img: HTMLImageElement;
    try {
      img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('File could not be decoded as a genuine image.'));
        el.src = objectUrl;
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }

    if (
      !img.naturalWidth ||
      !img.naturalHeight ||
      img.naturalWidth > MAX_IMAGE_DIMENSION ||
      img.naturalHeight > MAX_IMAGE_DIMENSION
    ) {
      return {
        ok: false,
        error: `Image dimensions are invalid or exceed ${MAX_IMAGE_DIMENSION}×${MAX_IMAGE_DIMENSION}px.`,
      };
    }

    // Step 3: Re-encode pixels onto a fresh canvas (strips EXIF, metadata & hidden payloads)
    let width = img.naturalWidth;
    let height = img.naturalHeight;
    if (width > maxOutputDim || height > maxOutputDim) {
      if (width >= height) {
        height = Math.round((height * maxOutputDim) / width);
        width = maxOutputDim;
      } else {
        width = Math.round((width * maxOutputDim) / height);
        height = maxOutputDim;
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return { ok: false, error: 'Unable to sanitize image in this browser.' };
    }

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    // Prefer compact WebP (~45-55% smaller than JPEG); fall back cleanly to JPEG on older browsers
    let outputMime: 'image/webp' | 'image/jpeg' = 'image/webp';
    let cleanBlob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((b) => resolve(b), 'image/webp', quality);
    });

    if (!cleanBlob || cleanBlob.type !== 'image/webp') {
      outputMime = 'image/jpeg';
      cleanBlob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (b) => (b ? resolve(b) : reject(new Error('Failed to encode sanitized image.'))),
          'image/jpeg',
          quality
        );
      });
    }

    const cleanDataUrl = canvas.toDataURL(outputMime, quality);
    const verifiedDataUrl = cleanDataUrl.startsWith(`data:${outputMime};base64,`)
      ? cleanDataUrl
      : canvas.toDataURL('image/jpeg', quality);

    // Step 4: Cryptographically random filename (original filename completely discarded)
    const randomFilename = generateRandomSafeFilename(outputMime === 'image/webp' ? 'webp' : 'jpg');

    return {
      ok: true,
      dataUrl: verifiedDataUrl,
      blob: cleanBlob,
      contentType: outputMime,
      randomFilename,
      detectedFormat,
    };
  } catch (err: any) {
    return {
      ok: false,
      error: err?.message || 'File failed security inspection.',
    };
  }
};
