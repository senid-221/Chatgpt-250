'use client';

import React, { useState } from 'react';
import { Check, KeyRound, LogOut, ShieldCheck, X } from 'lucide-react';
import { AuthenticatedSubscriber } from '@/lib/types';

interface SubscriberAuthModalProps {
  isOpen: boolean;
  subscriber: AuthenticatedSubscriber | null;
  pendingTaskNotice?: boolean;
  onClose: () => void;
  onAuthenticated: (payload: { token: string; user: AuthenticatedSubscriber }) => void;
  onSignOut: () => void;
}

export default function SubscriberAuthModal({
  isOpen,
  subscriber,
  pendingTaskNotice = false,
  onClose,
  onAuthenticated,
  onSignOut,
}: SubscriberAuthModalProps) {
  const [userId, setUserId] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        ) : (
          <div className="p-6 space-y-4">
            <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#B4B4B4]">Continue with the Google account whose verified email address was registered by the administrator for your subscription. Only an exact email match can activate your subscription.</p>
            {error && <div role="alert" className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">{error}</div>}
            <a href="/api/auth/google" className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-[#D4D4D4] dark:border-[#4A4A4A] bg-white dark:bg-[#212121] px-4 py-3 text-sm font-semibold text-[#202124] dark:text-white hover:bg-[#F7F7F7] dark:hover:bg-[#2B2B2B]">
              <svg viewBox="0 0 48 48" aria-hidden="true" className="w-5 h-5"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.04 13.22l7.98 6.19C11.92 13.72 17.4 9.5 24 9.5Z"/><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.76 7.18l7.73 6C44.42 37.98 46.98 31.9 46.98 24.55Z"/><path fill="#FBBC05" d="M10.02 28.59A14.4 14.4 0 0 1 9.25 24c0-1.59.27-3.13.77-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.88.93 7.55 2.58 10.78l7.44-6.19Z"/><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.91-5.8l-7.73-6c-2.14 1.44-4.88 2.3-8.18 2.3-6.6 0-12.08-4.22-14.07-10.09l-7.98 6.19C6.51 42.62 14.62 48 24 48Z"/></svg>
              Continue with Google
            </a>
            <p className="text-[11px] leading-4 text-center text-[#737373] dark:text-[#9B9B9B]">The Google email must match the email attached to your admin-issued subscription.</p>
          </div>
        )}
      </div>
    </div>
  );
}
