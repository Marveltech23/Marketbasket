/**
 * Live Audio & Device Vibration Feedback Engine
 * - Unlocks Web Audio API automatically on the first user gesture (mobile & desktop browsers)
 * - Generates crisp chimes with zero external audio downloads (0 KB bandwidth/egress)
 * - Triggers haptic vibration on supported devices (Android / mobile browsers)
 */

export type LiveAlertKind = 'admin_update' | 'catalog_update' | 'staff_alert';

const STOREFRONT_ALERTS_KEY = 'mb_storefront_live_alerts';

let sharedAudioCtx: AudioContext | null = null;
let audioUnlockInstalled = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    try {
      sharedAudioCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  return sharedAudioCtx;
}

/**
 * Call once at app startup so the user's first tap/click unlocks Web Audio playback
 * for subsequent asynchronous live updates from the Admin desk.
 */
export function initLiveAlertAudioUnlock(): void {
  if (typeof window === 'undefined' || audioUnlockInstalled) return;
  audioUnlockInstalled = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  };

  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('touchstart', unlock, { passive: true });
  window.addEventListener('keydown', unlock, { passive: true });
  window.addEventListener('click', unlock, { passive: true });
}

export function isStorefrontAlertsEnabled(): boolean {
  try {
    return localStorage.getItem(STOREFRONT_ALERTS_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setStorefrontAlertsEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STOREFRONT_ALERTS_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage failures in private browsing
  }
}

export function triggerDeviceVibration(pattern: number | number[]): boolean {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      return navigator.vibrate(pattern);
    }
  } catch {
    // Some browsers block vibration before user gesture
  }
  return false;
}

export function playNotificationChime(kind: LiveAlertKind = 'admin_update'): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const scheduleNotes = () => {
      const now = ctx.currentTime + 0.01;
      const sequence: Array<{ freq: number; delay: number; duration: number; gain: number }> =
        kind === 'admin_update'
          ? [
              // Distinct, unmistakable 3-note rising chime for live Admin -> Customer updates
              { freq: 587.33, delay: 0, duration: 0.24, gain: 0.14 }, // D5
              { freq: 783.99, delay: 0.12, duration: 0.26, gain: 0.15 }, // G5
              { freq: 1046.5, delay: 0.24, duration: 0.36, gain: 0.16 }, // C6
            ]
          : kind === 'catalog_update'
            ? [
                // Crisp 2-note storefront catalog/price refresh chime
                { freq: 659.25, delay: 0, duration: 0.22, gain: 0.11 }, // E5
                { freq: 880.0, delay: 0.13, duration: 0.3, gain: 0.12 }, // A5
              ]
            : [
                // Operations Desk 2-note staff chime
                { freq: 587.33, delay: 0, duration: 0.26, gain: 0.13 }, // D5
                { freq: 880.0, delay: 0.14, duration: 0.3, gain: 0.13 }, // A5
              ];

      for (const note of sequence) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(note.freq, now + note.delay);
        gain.gain.setValueAtTime(0.0001, now + note.delay);
        gain.gain.exponentialRampToValueAtTime(note.gain, now + note.delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.delay);
        osc.stop(now + note.delay + note.duration + 0.02);
      }
    };

    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(scheduleNotes)
        .catch(() => {});
    } else {
      scheduleNotes();
    }
  } catch {
    // Ignore Web Audio errors when autoplay is blocked prior to user interaction
  }
}

/**
 * Triggers BOTH device vibration and notification sound together for live updates.
 */
export function playLiveAlertFeedback(
  kind: LiveAlertKind = 'admin_update',
  options?: { force?: boolean }
): void {
  if (!options?.force && kind !== 'staff_alert' && !isStorefrontAlertsEnabled()) {
    return;
  }

  const vibrationPattern =
    kind === 'admin_update'
      ? [150, 70, 220, 70, 150] // Strong, clear triple pulse for Admin order/quote live updates
      : kind === 'catalog_update'
        ? [100, 50, 120] // Gentle double pulse for live catalog/price updates
        : [140, 60, 180]; // Staff alert vibration on mobile operations desk

  triggerDeviceVibration(vibrationPattern);
  playNotificationChime(kind);
}
