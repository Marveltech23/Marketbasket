import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { isSupabaseLive } from '../services/supabaseService';
import { Badge, Button, FieldLabel, Input } from './ui';
import {
  ShieldCheck,
  Lock,
  Mail,
  Eye,
  EyeOff,
  ArrowLeft,
  AlertCircle,
  ShoppingBag,
  KeyRound,
} from 'lucide-react';

const LOCKOUT_STORAGE_KEY = 'mb_admin_auth_throttle_v1';

interface LockoutState {
  failedAttempts: number;
  lockoutStage: number;
  lockoutUntil: number;
}

const readLockoutState = (): LockoutState => {
  try {
    const raw = localStorage.getItem(LOCKOUT_STORAGE_KEY);
    if (!raw) return { failedAttempts: 0, lockoutStage: 0, lockoutUntil: 0 };
    const parsed = JSON.parse(raw);
    return {
      failedAttempts: Number(parsed?.failedAttempts) || 0,
      lockoutStage: Number(parsed?.lockoutStage) || 0,
      lockoutUntil: Number(parsed?.lockoutUntil) || 0,
    };
  } catch {
    return { failedAttempts: 0, lockoutStage: 0, lockoutUntil: 0 };
  }
};

const writeLockoutState = (state: LockoutState) => {
  try {
    localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage quota errors */
  }
};

export const AdminLoginGate: React.FC = () => {
  const { loginAdmin, exitAdminToStorefront } = useApp();

  const initialLock = readLockoutState();
  const initialRemaining =
    initialLock.lockoutUntil > Date.now()
      ? Math.ceil((initialLock.lockoutUntil - Date.now()) / 1000)
      : 0;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(
    initialRemaining > 0
      ? `Too many failed sign-in attempts. Please wait ${initialRemaining}s before trying again.`
      : null
  );
  const [failedAttempts, setFailedAttempts] = useState(initialLock.failedAttempts);
  const [lockoutStage, setLockoutStage] = useState(initialLock.lockoutStage);
  const [lockoutSeconds, setLockoutSeconds] = useState(initialRemaining);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      const current = readLockoutState();
      const remaining =
        current.lockoutUntil > Date.now()
          ? Math.ceil((current.lockoutUntil - Date.now()) / 1000)
          : 0;
      setLockoutSeconds(remaining);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const persisted = readLockoutState();
    if (persisted.lockoutUntil > Date.now() || lockoutSeconds > 0 || isSubmitting) {
      const rem = Math.max(1, Math.ceil((persisted.lockoutUntil - Date.now()) / 1000));
      setLockoutSeconds(rem);
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const res = await loginAdmin(email.trim(), password);
    setIsSubmitting(false);

    if (res.ok) {
      writeLockoutState({ failedAttempts: 0, lockoutStage: 0, lockoutUntil: 0 });
      setFailedAttempts(0);
      setLockoutStage(0);
      setLockoutSeconds(0);
      return;
    }

    const nextAttempts = failedAttempts + 1;
    if (nextAttempts >= 5) {
      const nextStage = Math.min(lockoutStage + 1, 3);
      const durationSec = nextStage === 1 ? 30 : nextStage === 2 ? 120 : 300;
      const lockoutUntil = Date.now() + durationSec * 1000;
      writeLockoutState({ failedAttempts: 0, lockoutStage: nextStage, lockoutUntil });
      setFailedAttempts(0);
      setLockoutStage(nextStage);
      setLockoutSeconds(durationSec);
      setErrorMessage(
        `Too many failed sign-in attempts. Please wait ${durationSec} seconds before trying again.`
      );
    } else {
      writeLockoutState({ failedAttempts: nextAttempts, lockoutStage, lockoutUntil: 0 });
      setFailedAttempts(nextAttempts);
      setErrorMessage(res.error || 'Invalid staff credentials.');
    }
    setPassword('');
  };

  const supabaseConnected = isSupabaseLive();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-canvas">
      {/* Left Brand Column (5 cols on desktop) */}
      <div className="lg:col-span-5 bg-brand text-ink-inverse p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-control bg-white/10 border border-white/15 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4" strokeWidth={1.75} />
            </div>
            <div>
              <span className="text-[18px] font-semibold tracking-[-0.02em] block leading-tight">
                Food Basket
              </span>
              <span className="block text-[12px] text-white/70">Operations Desk</span>
            </div>
          </div>

          <div className="mt-12 lg:mt-20 space-y-4 max-w-sm">
            <p className="text-[13px] font-medium text-white/75">Authorized Staff Portal</p>
            <h1 className="text-[26px] sm:text-[30px] font-semibold text-ink-inverse tracking-[-0.02em] leading-[1.15]">
              Abuja Order Fulfilment, Dispatch &amp; Catalogue Control
            </h1>
            <p className="text-[15px] text-white/80 leading-[1.55]">
              Manage live customer orders, assign Abuja dispatch riders, quote custom shopping lists, and update live storefront inventory.
            </p>
          </div>
        </div>

        <div className="pt-8 border-t border-white/15 mt-10 flex items-center justify-between text-[13px]">
          <button
            type="button"
            onClick={exitAdminToStorefront}
            className="inline-flex items-center gap-1.5 min-h-[40px] font-medium text-white/85 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" strokeWidth={1.75} />
            <span>Back to Storefront</span>
          </button>
          <span className="text-[12px] text-white/70">Abuja FCT</span>
        </div>
      </div>

      {/* Right Sign-In Column (7 cols on desktop) */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5 pb-5 border-b border-line">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[24px] font-semibold text-ink tracking-[-0.02em]">
                Staff Sign-In
              </h2>
              <Badge tone="brand">
                <ShieldCheck className="w-3 h-3" strokeWidth={1.75} />
                <span>Restricted</span>
              </Badge>
            </div>
            <p className="text-[14px] text-ink-muted">
              {supabaseConnected
                ? 'Verified via Supabase Staff Role Authentication'
                : 'Protected Operations Desk Access'}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-4 rounded-card bg-status-danger-bg border border-status-danger-border flex items-start gap-2.5 text-[14px] text-status-danger"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" strokeWidth={1.75} />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <FieldLabel htmlFor="admin-email">Staff Email Address</FieldLabel>
              <div className="relative">
                <Mail
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <Input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@getfoodbasket.com"
                  disabled={lockoutSeconds > 0 || isSubmitting}
                  className="pl-10"
                />
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="admin-password">Password</FieldLabel>
              <div className="relative">
                <KeyRound
                  className="w-4 h-4 text-ink-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.75}
                />
                <Input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your staff password"
                  disabled={lockoutSeconds > 0 || isSubmitting}
                  className="pl-10 pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink p-1.5"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" strokeWidth={1.75} />
                  ) : (
                    <Eye className="w-4 h-4" strokeWidth={1.75} />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              size="lg"
              disabled={lockoutSeconds > 0 || isSubmitting}
              className="w-full mt-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Verifying Access...</span>
                </>
              ) : lockoutSeconds > 0 ? (
                <>
                  <Lock className="w-4 h-4" strokeWidth={1.75} />
                  <span className="num">Locked — Retry in {lockoutSeconds}s</span>
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" strokeWidth={1.75} />
                  <span>Sign In to Operations Desk</span>
                </>
              )}
            </Button>
          </form>

          <p className="text-[13px] text-ink-muted leading-[1.5] pt-4 border-t border-line">
            Sessions automatically lock when this browser tab is closed. Unauthorized access attempts are logged.
          </p>
        </div>
      </div>
    </div>
  );
};
