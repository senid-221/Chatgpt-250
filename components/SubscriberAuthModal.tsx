'use client';

import React, { useEffect, useState } from 'react';
import { Check, KeyRound, Loader2, LogOut, ShieldCheck, X } from 'lucide-react';
import { AuthenticatedSubscriber } from '@/lib/types';

interface SubscriberAuthModalProps {
  isOpen: boolean;
  subscriber: AuthenticatedSubscriber | null;
  pendingTaskNotice?: boolean;
  googleUser: { id: string; name: string; email: string; picture: string | null } | null;
  onGoogleSignIn: () => void;
  onClose: () => void;
  onAuthenticated: (payload: { token: string; user: AuthenticatedSubscriber }) => void;
  onSignOut: () => void;
}

export default function SubscriberAuthModal({
  isOpen,
  subscriber,
  pendingTaskNotice = false,
  googleUser,
  onGoogleSignIn,
  onClose,
  onAuthenticated,
  onSignOut,
}: SubscriberAuthModalProps) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [eligibilityCheckedEmail, setEligibilityCheckedEmail] = useState<string | null>(null);
  const [googleEligible, setGoogleEligible] = useState(false);
  const [eligibilityError, setEligibilityError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !googleUser) return;

    let active = true;
    const email = googleUser.email;
    fetch('/api/auth/google/eligibility', { cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok || !data.eligible) {
          throw new Error(data.error || 'This Google email is not eligible for subscriber sign-in.');
        }
        if (active) {
          setGoogleEligible(true);
          setEligibilityError(null);
          setEligibilityCheckedEmail(email);
        }
      })
      .catch((cause) => {
        if (active) {
          setGoogleEligible(false);
          setEligibilityError(cause instanceof Error ? cause.message : 'Unable to verify this Google account.');
          setEligibilityCheckedEmail(email);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, googleUser]);

  const eligibilityLoading = Boolean(
    isOpen && googleUser && eligibilityCheckedEmail !== googleUser.email
  );

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userId.trim() || !password) {
      setError('Enter both your User ID and Password.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: userId.trim(),
          password,
        }),
      });
      const data = (await resp.json()) as {
        token?: string;
        user?: AuthenticatedSubscriber;
        error?: string;
      };
      if (!resp.ok || !data.token || !data.user) {
        setError(data.error || 'Invalid User ID or Password.');
        return;
      }

      setUserId('');
      setPassword('');
      onAuthenticated({ token: data.token, user: data.user });
      onClose();
    } catch {
      setError('Unable to verify credentials right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Subscriber Sign In"
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-white dark:bg-[#212121] shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-[#EBEBEB] dark:border-[#2F2F2F]">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-5 h-5 text-[#16A34A] shrink-0" />
            <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white truncate">
              {subscriber ? 'Annual AI Subscription' : 'Sign in with User ID'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#5D5D5D] dark:text-[#B4B4B4] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
            aria-label="Close sign in dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {subscriber ? (
          <div className="p-6 space-y-5">
            <div className="rounded-xl border border-[#E5E5E5] dark:border-[#353535] bg-[#FAFAFA] dark:bg-[#262626] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Full AI Access Active</span>
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs text-[#5D5D5D] dark:text-[#B4B4B4]">
                <div className="flex items-center justify-between gap-2">
                  <span>User ID</span>
                  <span className="font-mono font-semibold text-[#0D0D0D] dark:text-white tabular-nums">
                    {subscriber.userId}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Email</span>
                  <span className="text-[#0D0D0D] dark:text-[#ECECEC] truncate">
                    {subscriber.email}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Plan</span>
                  <span className="text-[#0D0D0D] dark:text-[#ECECEC] tabular-nums">
                    {subscriber.planLabel}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Valid until</span>
                  <span className="text-[#0D0D0D] dark:text-[#ECECEC] tabular-nums">
                    {new Date(subscriber.expiresAt).toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  onSignOut();
                  onClose();
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium text-[#DC2626] dark:text-[#F87171] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323] transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign out</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90 whitespace-nowrap"
              >
                Done
              </button>
            </div>
          </div>
        ) : !googleUser ? (
          <div className="p-6 space-y-4">
            <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#B4B4B4]">
              First verify the email address registered by the developer. Continue with Google, then enter the User ID and password issued after payment.
            </p>
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-[#D4D4D4] dark:border-[#525252] bg-white dark:bg-[#2A2A2A] text-sm font-medium text-[#171717] dark:text-white hover:bg-[#F5F5F5] dark:hover:bg-[#333333]"
            >
              <span className="font-bold text-base">G</span>
              <span>Sign in with Google</span>
            </button>
            <button type="button" onClick={onClose} className="w-full px-4 py-2 text-xs text-[#737373]">Cancel</button>
          </div>
        ) : eligibilityLoading ? (
          <div className="p-8 flex items-center justify-center gap-3 text-sm text-[#5D5D5D] dark:text-[#B4B4B4]">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Checking your Google email and subscription...</span>
          </div>
        ) : !googleEligible ? (
          <div className="p-6 space-y-4">
            <div role="alert" className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-3.5 py-3 text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
              {eligibilityError || 'This Google account does not have an active paid subscriber account.'}
            </div>
            <div className="text-xs text-[#5D5D5D] dark:text-[#B4B4B4] break-all">Google email: {googleUser?.email}</div>
            <button type="button" onClick={onClose} className="w-full px-4 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium">Close</button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
            <div className="rounded-xl border border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#14291B] px-3.5 py-3">
              <div className="text-xs font-semibold text-[#166534] dark:text-[#86EFAC]">Google account verified</div>
              <div className="text-xs text-[#166534] dark:text-[#BBF7D0] mt-1 break-all">{googleUser.email}</div>
              <div className="text-[11px] text-[#15803D] dark:text-[#86EFAC] mt-1">Your User ID must belong to this exact email address.</div>
            </div>
            <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#B4B4B4]">
              {pendingTaskNotice
                ? 'Sign in with the User ID and Password issued after your 50,000 FRW / annually payment to unlock and run your task immediately.'
                : 'Enter the User ID and Password issued by the developer after your 50,000 FRW / annually payment.'}
            </p>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-3.5 py-2.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                {error}
              </div>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="subscriber-user-id"
                className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
              >
                User ID
              </label>
              <input
                id="subscriber-user-id"
                type="text"
                autoComplete="username"
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                placeholder="e.g. USR-7X4K2M"
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3.5 py-2.5 text-sm font-mono text-[#0D0D0D] dark:text-white placeholder:text-[#8E8E8E] focus:outline-none focus:border-[#0D0D0D] dark:focus:border-[#ECECEC]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="subscriber-password"
                className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
              >
                Password
              </label>
              <input
                id="subscriber-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3.5 py-2.5 text-sm text-[#0D0D0D] dark:text-white placeholder:text-[#8E8E8E] focus:outline-none focus:border-[#0D0D0D] dark:focus:border-[#ECECEC]"
              />
            </div>

            <div className="pt-1 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                data-testid="subscriber-login-submit"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>Sign in &amp; Unlock</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
