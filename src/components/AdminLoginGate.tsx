import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext';
import { isSupabaseLive } from '../services/supabaseService';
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

export const AdminLoginGate: React.FC = () => {
  const { loginAdmin, exitAdminToStorefront } = useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);

  useEffect(() => {
    if (lockoutSeconds <= 0) return;
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [lockoutSeconds]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockoutSeconds > 0 || isSubmitting) return;

    setErrorMessage(null);
    setIsSubmitting(true);

    const res = await loginAdmin(email, password);
    setIsSubmitting(false);

    if (!res.ok) {
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= 5) {
        setLockoutSeconds(30);
        setFailedAttempts(0);
        setErrorMessage('Too many failed sign-in attempts. Please wait 30 seconds before trying again.');
      } else {
        setErrorMessage(res.error || 'Invalid staff credentials.');
      }
      setPassword('');
    }
  };

  const supabaseConnected = isSupabaseLive();

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[#FCFAF6]">
      {/* Left Brand Column (5 cols on desktop) */}
      <div className="lg:col-span-5 bg-[#0f3e2e] text-white p-8 sm:p-12 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-white/10 border border-white/15 flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 text-emerald-200" />
            </div>
            <div>
              <span className="text-lg font-extrabold font-display tracking-tight">Food Basket</span>
              <span className="block text-[10px] text-emerald-300/80 uppercase tracking-[0.14em] font-semibold">
                Operations Desk
              </span>
            </div>
          </div>

          <div className="mt-12 lg:mt-20 space-y-4 max-w-sm">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#F39C4F]">
              Authorized Staff Portal
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold font-display tracking-tight leading-tight">
              Abuja Order Fulfilment, Dispatch &amp; Catalogue Control
            </h1>
            <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
              Manage live customer orders, assign Abuja dispatch riders, quote custom shopping lists, and update live storefront inventory.
            </p>
          </div>
        </div>

        <div className="pt-10 border-t border-white/15 mt-10 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={exitAdminToStorefront}
            className="inline-flex items-center gap-1.5 font-semibold text-emerald-200 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Storefront</span>
          </button>
          <span className="text-[11px] text-emerald-300/70">Abuja FCT</span>
        </div>
      </div>

      {/* Right Sign-In Column (7 cols on desktop) */}
      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-md space-y-6">
          <div className="space-y-1.5 pb-5 border-b border-stone-200">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-extrabold text-[#0f3e2e] font-display">Staff Sign-In</h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#EBF4EE] text-[#0f3e2e]">
                <ShieldCheck className="w-3 h-3" />
                <span>Restricted</span>
              </span>
            </div>
            <p className="text-xs text-stone-500">
              {supabaseConnected
                ? 'Verified via Supabase Staff Role Authentication'
                : 'Protected Operations Desk Access'}
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Staff Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-email"
                  type="email"
                  required
                  autoComplete="username"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@getfoodbasket.com"
                  disabled={lockoutSeconds > 0 || isSubmitting}
                  className="w-full pl-10 pr-4 py-2.5 text-xs rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e] bg-white disabled:opacity-50"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="block text-xs font-semibold text-stone-700 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your staff password"
                  disabled={lockoutSeconds > 0 || isSubmitting}
                  className="w-full pl-10 pr-11 py-2.5 text-xs rounded-lg border border-stone-300 focus:outline-none focus:border-[#0f3e2e] bg-white disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={lockoutSeconds > 0 || isSubmitting}
              className="w-full bg-[#0f3e2e] hover:bg-[#16533f] text-white font-bold text-xs py-3 rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed mt-2"
            >
              {isSubmitting ? (
                <>
                  <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Verifying Access...</span>
                </>
              ) : lockoutSeconds > 0 ? (
                <>
                  <Lock className="w-4 h-4 text-amber-300" />
                  <span className="num">Locked — Retry in {lockoutSeconds}s</span>
                </>
              ) : (
                <>
                  <Lock className="w-3.5 h-3.5 text-emerald-200" />
                  <span>Sign In to Operations Desk</span>
                </>
              )}
            </button>
          </form>

          <p className="text-[11px] text-stone-400 leading-relaxed pt-4 border-t border-stone-200">
            Sessions automatically lock when this browser tab is closed. Unauthorized access attempts are logged.
          </p>
        </div>
      </div>
    </div>
  );
};
