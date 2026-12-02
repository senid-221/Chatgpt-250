'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  Mail,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Store,
  Package,
  FileCheck2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { AuthenticatedSubscriber } from '@/lib/types';

interface AccessRequestItem {
  id: string;
  email: string;
  taskSummary: string;
  status: 'pending' | 'provisioned';
  createdAt: number;
}

type MarketplaceProfileReview = {
  profile_id: string; category_id: string; display_name: string; business_name?: string | null;
  email: string; phone: string; whatsapp: string; district?: string | null; sector?: string | null;
  profile_photo_url?: string | null; verification_status?: string; created_at: number | string;
};
type MarketplaceListingReview = {
  listing_id: string; profile_id: string; category_id: string; listing_kind: string;
  title: string; description?: string | null; price_frw?: number | string | null;
  created_at: number | string; display_name: string; email: string;
};
type MarketplaceCredentialReview = {
  credential_id: string; profile_id: string; credential_type: string; issuer?: string | null;
  credential_number?: string | null; document_url: string; created_at: number | string;
};
type MarketplacePendingData = {
  profiles: MarketplaceProfileReview[];
  listings: MarketplaceListingReview[];
  credentials: MarketplaceCredentialReview[];
};

interface IssuedCredentialNotice {
  userId: string;
  plainPassword: string;
  email: string;
  expiresAt: number;
  label: string;
}

export default function AdminDashboard() {
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [adminConfigured, setAdminConfigured] = useState<boolean>(true);
  const [authPassword, setAuthPassword] = useState('');
  const [authConfirmPassword, setAuthConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Dashboard data
  const [subscribers, setSubscribers] = useState<AuthenticatedSubscriber[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequestItem[]>([]);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [referenceNow, setReferenceNow] = useState<number>(() => Date.now());

  // Create user form
  const [newEmail, setNewEmail] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newUserId, setNewUserId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [issuedNotice, setIssuedNotice] = useState<IssuedCredentialNotice | null>(null);
  const [copiedNotice, setCopiedNotice] = useState(false);

  // Table filter
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [busyUserId, setBusyUserId] = useState<string | null>(null);
  const [marketplacePending, setMarketplacePending] = useState<MarketplacePendingData>({ profiles: [], listings: [], credentials: [] });
  const [marketplaceLoading, setMarketplaceLoading] = useState(false);
  const [marketplaceError, setMarketplaceError] = useState<string | null>(null);
  const [marketplaceNotice, setMarketplaceNotice] = useState<string | null>(null);
  const [busyModerationId, setBusyModerationId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const restoreAdminSession = async () => {
      try {
        const savedToken = window.sessionStorage.getItem('hoziana_admin_token');
        const response = await fetch('/api/admin/auth', {
          headers: savedToken ? { Authorization: `Bearer ${savedToken}` } : {},
          cache: 'no-store',
        });
        const data = (await response.json()) as { configured?: boolean; authenticated?: boolean };
        if (cancelled) return;
        setAdminConfigured(Boolean(data.configured));
        if (savedToken && data.authenticated) {
          setAdminToken(savedToken);
        } else {
          window.sessionStorage.removeItem('hoziana_admin_token');
        }
      } catch {
        if (!cancelled) {
          window.sessionStorage.removeItem('hoziana_admin_token');
          setAuthError('Unable to verify the admin session. Please sign in again.');
        }
      } finally {
        if (!cancelled) setAuthStatusLoading(false);
      }
    };
    void restoreAdminSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const loadAdminData = useCallback(async (token: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const resp = await fetch('/api/admin/users', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (resp.status === 401) {
        window.sessionStorage.removeItem('hoziana_admin_token');
        setAdminToken(null);
        return;
      }
      const data = (await resp.json().catch(() => ({}))) as {
        subscribers?: AuthenticatedSubscriber[];
        accessRequests?: AccessRequestItem[];
        error?: string;
      };
      if (!resp.ok) {
        setDataError(data.error || 'Failed to load subscribers.');
        return;
      }
      setSubscribers(data.subscribers || []);
      setAccessRequests(data.accessRequests || []);
      setReferenceNow(Date.now());
    } catch {
      setDataError('Unable to load dashboard data.');
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!adminToken) {
      window.sessionStorage.removeItem('hoziana_admin_token');
      return;
    }
    window.sessionStorage.setItem('hoziana_admin_token', adminToken);
    let active = true;
    void Promise.resolve().then(() => {
      if (active) return loadAdminData(adminToken);
      return undefined;
    });
    return () => {
      active = false;
    };
  }, [adminToken, loadAdminData]);

  const handleAdminAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!adminConfigured) {
      if (authPassword.trim().length < 6) {
        setAuthError('Admin password must be at least 6 characters.');
        return;
      }
      if (authPassword !== authConfirmPassword) {
        setAuthError('Passwords do not match.');
        return;
      }
    } else if (!authPassword.trim()) {
      setAuthError('Enter the admin password.');
      return;
    }

    setAuthSubmitting(true);
    try {
      const resp = await fetch('/api/admin/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: adminConfigured ? 'login' : 'bootstrap',
          password: authPassword,
        }),
      });
      const data = (await resp.json()) as { token?: string; error?: string };
      if (!resp.ok || !data.token) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setAdminConfigured(true);
      setAuthPassword('');
      setAuthConfirmPassword('');
      setAdminToken(data.token);
    } catch {
      setAuthError('Unable to reach server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleCreateSubscriber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    setCreateError(null);
    setCreating(true);
    try {
      const resp = await fetch('/api/admin/users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          email: newEmail.trim(),
          fullName: newFullName.trim(),
          userId: newUserId.trim() || undefined,
          password: newPassword.trim() || undefined,
        }),
      });
      const data = (await resp.json()) as {
        subscriber?: AuthenticatedSubscriber;
        plainPassword?: string;
        error?: string;
      };
      if (!resp.ok || !data.subscriber || !data.plainPassword) {
        setCreateError(data.error || 'Could not create subscriber.');
        return;
      }

      setIssuedNotice({
        userId: data.subscriber.userId,
        plainPassword: data.plainPassword,
        email: data.subscriber.email,
        expiresAt: data.subscriber.expiresAt,
        label: 'Account Created (50,000 FRW / annually)',
      });
      setCopiedNotice(false);
      setNewEmail('');
      setNewFullName('');
      setNewUserId('');
      setNewPassword('');
      await loadAdminData(adminToken);
    } catch {
      setCreateError('Network error while creating subscriber.');
    } finally {
      setCreating(false);
    }
  };

  const handlePatchSubscriber = async (
    userId: string,
    patch: { status?: 'active' | 'revoked'; extendOneYear?: boolean; resetPassword?: boolean }
  ) => {
    if (!adminToken) return;
    setBusyUserId(userId);
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify(patch),
      });
      const data = (await resp.json()) as {
        subscriber?: AuthenticatedSubscriber;
        newPlainPassword?: string;
      };
      if (resp.ok && data.subscriber) {
        if (data.newPlainPassword) {
          setIssuedNotice({
            userId: data.subscriber.userId,
            plainPassword: data.newPlainPassword,
            email: data.subscriber.email,
            expiresAt: data.subscriber.expiresAt,
            label: 'Password Reset',
          });
          setCopiedNotice(false);
        }
        await loadAdminData(adminToken);
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteSubscriber = async (userId: string) => {
    if (!adminToken) return;
    setBusyUserId(userId);
    try {
      const resp = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (resp.ok) {
        await loadAdminData(adminToken);
      }
    } finally {
      setBusyUserId(null);
    }
  };

  const handleDeleteRequest = async (id: string) => {
    if (!adminToken) return;
    await fetch(`/api/admin/requests/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    await loadAdminData(adminToken);
  };

  const loadMarketplaceModeration = useCallback(async (token: string) => {
    setMarketplaceLoading(true);
    setMarketplaceError(null);
    try {
      const response = await fetch('/api/admin/marketplace', {
        headers: { Authorization: 'Bearer ' + token }, cache: 'no-store',
      });
      const data = await response.json().catch(() => ({})) as MarketplacePendingData & { error?: string };
      if (response.status === 401) {
        window.sessionStorage.removeItem('hoziana_admin_token');
        setAdminToken(null);
        return;
      }
      if (!response.ok) {
        setMarketplaceError(data.error || 'Could not load Marketplace moderation queue.');
        return;
      }
      setMarketplacePending({
        profiles: Array.isArray(data.profiles) ? data.profiles : [],
        listings: Array.isArray(data.listings) ? data.listings : [],
        credentials: Array.isArray(data.credentials) ? data.credentials : [],
      });
    } catch {
      setMarketplaceError('Unable to load Marketplace moderation queue.');
    } finally {
      setMarketplaceLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!adminToken) {
      setMarketplacePending({ profiles: [], listings: [], credentials: [] });
      return;
    }
    void loadMarketplaceModeration(adminToken);
  }, [adminToken, loadMarketplaceModeration]);

  const handleMarketplaceModeration = async (
    type: 'profile' | 'listing' | 'credential',
    id: string,
    action: 'approve' | 'reject' | 'suspend',
  ) => {
    if (!adminToken) return;
    const key = type + ':' + id;
    setBusyModerationId(key);
    setMarketplaceError(null);
    setMarketplaceNotice(null);
    try {
      const response = await fetch('/api/admin/marketplace', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + adminToken },
        body: JSON.stringify({ type, id, action }),
      });
      const data = await response.json().catch(() => ({})) as { ok?: boolean; error?: string };
      if (!response.ok || !data.ok) {
        setMarketplaceError(data.error || 'Marketplace moderation action failed.');
        return;
      }
      setMarketplaceNotice(type + ' ' + (action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'suspended') + ' successfully.');
      await loadMarketplaceModeration(adminToken);
    } catch {
      setMarketplaceError('Network error while updating Marketplace moderation.');
    } finally {
      setBusyModerationId(null);
    }
  };

  const filteredSubscribers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscribers.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (!q) return true;
      return (
        s.userId.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q)
      );
    });
  }, [subscribers, searchQuery, statusFilter]);

  const activeCount = useMemo(
    () => subscribers.filter((s) => s.status === 'active' && s.expiresAt > referenceNow).length,
    [subscribers, referenceNow]
  );
  const pendingRequestsCount = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending').length,
    [accessRequests]
  );

  if (authStatusLoading) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#171717] flex items-center justify-center p-6">
        <Loader2 className="w-6 h-6 animate-spin text-[#5D5D5D]" />
      </div>
    );
  }

  if (!adminToken) {
    return (
      <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#171717] text-[#0D0D0D] dark:text-[#ECECEC] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-7 shadow-sm space-y-5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#16A34A]">
              <KeyRound className="w-4 h-4" />
              <span>Developer Subscription Admin</span>
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-[#0D0D0D] dark:text-white">
              {adminConfigured ? 'Sign in to Admin Console' : 'Claim Initial Admin Password'}
            </h1>
            <p className="text-xs leading-5 text-[#5D5D5D] dark:text-[#A3A3A3]">
              {adminConfigured
                ? 'Enter the admin password to provision User IDs and passwords for paid 50,000 FRW / annually subscribers.'
                : 'No admin password is configured yet. Create your admin password once to secure /admin.'}
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-3.5 py-2.5 text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
            >
              {authError}
            </div>
          )}

          <form onSubmit={(e) => void handleAdminAuthSubmit(e)} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-password-input"
                className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
              >
                {adminConfigured ? 'Admin Password' : 'New Admin Password (min 6 chars)'}
              </label>
              <input
                id="admin-password-input"
                type="password"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
                placeholder="Enter admin password"
                className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3.5 py-2.5 text-sm text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-[#ECECEC]"
              />
            </div>

            {!adminConfigured && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-password-confirm"
                  className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                >
                  Confirm Admin Password
                </label>
                <input
                  id="admin-password-confirm"
                  type="password"
                  value={authConfirmPassword}
                  onChange={(e) => setAuthConfirmPassword(e.target.value)}
                  placeholder="Re-enter admin password"
                  className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3.5 py-2.5 text-sm text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-[#ECECEC]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              data-testid="admin-auth-submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-sm font-medium hover:opacity-90 disabled:opacity-60 transition-opacity"
            >
              {authSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>{adminConfigured ? 'Sign in to Admin' : 'Save & Open Admin Console'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAFAFA] dark:bg-[#171717] text-[#0D0D0D] dark:text-[#ECECEC]">
      {/* 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121]">
        <div className="max-w-6xl mx-auto h-16 px-6 flex items-center justify-between gap-8">
          <span className="text-lg font-semibold tracking-tight text-[#0D0D0D] dark:text-white whitespace-nowrap shrink-0">
            Developer Admin
          </span>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#5D5D5D] dark:text-[#A3A3A3]">
            <a
              href="#provision"
              className="hover:text-[#0D0D0D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Provision Account
            </a>
            <a
              href="#requests"
              className="hover:text-[#0D0D0D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Email Requests
            </a>
            <a
              href="#subscribers"
              className="hover:text-[#0D0D0D] dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Subscribers
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => void loadAdminData(adminToken)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminToken(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0D0D0D] dark:bg-white text-white dark:text-[#0D0D0D] text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-4 space-y-1">
            <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">Total Subscribers</div>
            <div className="text-2xl font-semibold tabular-nums">{subscribers.length}</div>
          </div>
          <div className="rounded-xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-4 space-y-1">
            <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">Active Annual Plans</div>
            <div className="text-2xl font-semibold text-[#16A34A] tabular-nums">{activeCount}</div>
          </div>
          <div className="rounded-xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-4 space-y-1">
            <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">Pending Requests</div>
            <div className="text-2xl font-semibold tabular-nums">{pendingRequestsCount}</div>
          </div>
          <div className="rounded-xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-4 space-y-1">
            <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">Annual Plan Price</div>
            <div className="text-2xl font-semibold tabular-nums">50,000 FRW</div>
          </div>
        </section>

        {dataError && (
          <div
            role="alert"
            className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-4 py-3 text-sm text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {dataError}
          </div>
        )}

        {/* Issued Credentials Banner */}
        {issuedNotice && (
          <section
            data-testid="issued-credentials-panel"
            className="rounded-2xl border border-[#BBF7D0] dark:border-[#166534] bg-[#F0FDF4] dark:bg-[#14291D] p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{issuedNotice.label}</span>
                </div>
                <p className="text-xs text-[#166534] dark:text-[#86EFAC]">
                  Share these login details with <strong>{issuedNotice.email}</strong>. The password is shown only once.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssuedNotice(null)}
                className="text-xs font-medium text-[#166534] dark:text-[#86EFAC] hover:underline"
              >
                Dismiss
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-[#DCFCE7] dark:border-[#1F3F2B] bg-white dark:bg-[#1B2E22] p-3">
                <div className="text-[#5D5D5D] dark:text-[#9CA3AF]">User ID</div>
                <div
                  data-testid="issued-user-id"
                  className="mt-1 font-mono text-sm font-semibold text-[#0D0D0D] dark:text-white"
                >
                  {issuedNotice.userId}
                </div>
              </div>
              <div className="rounded-xl border border-[#DCFCE7] dark:border-[#1F3F2B] bg-white dark:bg-[#1B2E22] p-3">
                <div className="text-[#5D5D5D] dark:text-[#9CA3AF]">Password</div>
                <div
                  data-testid="issued-password"
                  className="mt-1 font-mono text-sm font-semibold text-[#0D0D0D] dark:text-white"
                >
                  {issuedNotice.plainPassword}
                </div>
              </div>
              <div className="rounded-xl border border-[#DCFCE7] dark:border-[#1F3F2B] bg-white dark:bg-[#1B2E22] p-3">
                <div className="text-[#5D5D5D] dark:text-[#9CA3AF]">Valid Until (50,000 FRW/yr)</div>
                <div className="mt-1 text-sm font-semibold tabular-nums text-[#0D0D0D] dark:text-white">
                  {new Date(issuedNotice.expiresAt).toLocaleDateString()}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={async () => {
                  const text = `Annual AI Access (50,000 FRW/year)\nEmail: ${issuedNotice.email}\nUser ID: ${issuedNotice.userId}\nPassword: ${issuedNotice.plainPassword}\nValid until: ${new Date(issuedNotice.expiresAt).toLocaleDateString()}`;
                  await navigator.clipboard.writeText(text);
                  setCopiedNotice(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-medium whitespace-nowrap"
              >
                {copiedNotice ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedNotice ? 'Copied Credentials' : 'Copy Credentials'}</span>
              </button>
            </div>
          </section>
        )}

        {/* Create User ID & Password + Pending Requests */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Create Subscriber Form */}
          <section
            id="provision"
            className="lg:col-span-5 rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-6 space-y-4"
          >
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white">
                Create Real User ID &amp; Password
              </h2>
              <p className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">
                After receiving the user&apos;s email and 50,000 FRW annual payment, issue their login credentials here.
              </p>
            </div>

            {createError && (
              <div
                role="alert"
                className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#2C1515] px-3.5 py-2 text-xs text-[#B91C1C] dark:text-[#FCA5A5]"
              >
                {createError}
              </div>
            )}

            <form onSubmit={(e) => void handleCreateSubscriber(e)} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="create-email"
                  className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                >
                  User Email *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="create-email"
                    type="email"
                    required
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    placeholder="client@example.com"
                    className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] pl-9 pr-3.5 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="create-fullname"
                  className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                >
                  Full Name (optional)
                </label>
                <input
                  id="create-fullname"
                  type="text"
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="e.g. Jean Paul Mugisha"
                  className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3.5 py-2 text-sm text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="create-userid"
                    className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                  >
                    User ID (auto if blank)
                  </label>
                  <input
                    id="create-userid"
                    type="text"
                    value={newUserId}
                    onChange={(e) => setNewUserId(e.target.value)}
                    placeholder="Auto: USR-XXXXXX"
                    className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3 py-2 text-sm font-mono text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="create-password"
                    className="block text-xs font-medium text-[#0D0D0D] dark:text-[#ECECEC]"
                  >
                    Password (auto if blank)
                  </label>
                  <input
                    id="create-password"
                    type="text"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Auto-generated"
                    className="w-full rounded-xl border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] px-3 py-2 text-sm font-mono text-[#0D0D0D] dark:text-white focus:outline-none focus:border-[#0D0D0D] dark:focus:border-white"
                  />
                </div>
              </div>

              <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3] flex items-center justify-between pt-1">
                <span>Subscription Plan</span>
                <span className="font-semibold text-[#0D0D0D] dark:text-white tabular-nums">
                  50,000 FRW / annually
                </span>
              </div>

              <button
                type="submit"
                disabled={creating}
                data-testid="admin-create-user-submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-medium transition-colors disabled:opacity-60"
              >
                {creating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Plus className="w-4 h-4" />
                )}
                <span>Create User ID &amp; Password</span>
              </button>
            </form>
          </section>

          {/* Pending Email Requests */}
          <section
            id="requests"
            className="lg:col-span-7 rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white">
                  Incoming Email Requests
                </h2>
                <p className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3]">
                  Users who entered their email and initiated 50,000 FRW WhatsApp payment.
                </p>
              </div>
              <span className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3] tabular-nums">
                {accessRequests.length} total
              </span>
            </div>

            {accessRequests.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#737373] dark:text-[#9B9B9B]">
                No incoming email requests yet. Users submitting their email in chat will appear here.
              </div>
            ) : (
              <div className="divide-y divide-[#EBEBEB] dark:divide-[#2F2F2F]">
                {accessRequests.map((req) => (
                  <div
                    key={req.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 text-sm font-medium text-[#0D0D0D] dark:text-white">
                        <span className="truncate">{req.email}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`text-xs ${
                            req.status === 'provisioned'
                              ? 'text-[#16A34A]'
                              : 'text-[#D97706]'
                          }`}
                        >
                          {req.status === 'provisioned' ? 'Provisioned' : 'Pending'}
                        </span>
                      </div>
                      <div className="text-xs text-[#5D5D5D] dark:text-[#A3A3A3] truncate max-w-md">
                        {req.taskSummary || 'Annual AI access request'}
                        {' · '}
                        <span className="tabular-nums">
                          {new Date(req.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setNewEmail(req.email)}
                        className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] text-xs font-medium hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] whitespace-nowrap"
                      >
                        Use Email
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteRequest(req.id)}
                        aria-label={`Remove request from ${req.email}`}
                        className="p-1.5 rounded-lg text-[#737373] hover:text-[#DC2626] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323]"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Marketplace Moderation */}
        <section id="marketplace-moderation" className="rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <img src="https://cdn-icons-png.flaticon.com/512/3275/3275287.png" alt="" className="h-9 w-9 object-contain" />
              <div>
                <h2 className="text-base font-semibold">Marketplace Moderation</h2>
                <p className="text-xs text-[#737373]">Review seller profiles, products, services and submitted credentials.</p><p className="mt-1 text-[10px] text-[#8A8A8A]">Seller icon designed by <a href="https://www.flaticon.com/free-icons/seller" target="_blank" rel="noreferrer" className="underline">Freepik on Flaticon</a>.</p>
              </div>
            </div>
            <button type="button" onClick={() => adminToken && void loadMarketplaceModeration(adminToken)} disabled={marketplaceLoading} className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs disabled:opacity-60">
              <RefreshCw className={'w-3.5 h-3.5 ' + (marketplaceLoading ? 'animate-spin' : '')} /> Refresh queue
            </button>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-xl bg-[#F7F7F7] dark:bg-[#292929] p-3"><div className="text-xs text-[#737373]">Seller profiles</div><div className="text-xl font-semibold">{marketplacePending.profiles.length}</div></div>
            <div className="rounded-xl bg-[#F7F7F7] dark:bg-[#292929] p-3"><div className="text-xs text-[#737373]">Products / services</div><div className="text-xl font-semibold">{marketplacePending.listings.length}</div></div>
            <div className="rounded-xl bg-[#F7F7F7] dark:bg-[#292929] p-3"><div className="text-xs text-[#737373]">Credentials</div><div className="text-xl font-semibold">{marketplacePending.credentials.length}</div></div>
          </div>
          {marketplaceError && <div role="alert" className="rounded-xl border border-[#FCA5A5] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">{marketplaceError}</div>}
          {marketplaceNotice && <div role="status" className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]">{marketplaceNotice}</div>}
          {marketplaceLoading && <div className="flex items-center gap-2 text-xs text-[#737373]"><Loader2 className="w-4 h-4 animate-spin" /> Loading moderation queue...</div>}

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Users className="w-4 h-4" /> Seller profiles awaiting review</h3>
            {marketplacePending.profiles.length === 0 ? <p className="rounded-xl bg-[#F7F7F7] p-4 text-xs text-[#737373]">No seller profiles pending review.</p> : marketplacePending.profiles.map((p) => {
              const key = 'profile:' + p.profile_id, busy = busyModerationId === key;
              return <article key={p.profile_id} className="rounded-xl border border-[#E5E5E5] dark:border-[#383838] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0">
                  <div className="font-semibold text-sm">{p.display_name}{p.business_name ? ' · ' + p.business_name : ''}</div>
                  <div className="text-xs text-[#737373] break-all">{p.email} · {p.phone} · WhatsApp {p.whatsapp}</div>
                  <div className="text-xs text-[#737373]">{[p.district, p.sector].filter(Boolean).join(', ') || 'Location not provided'} · Verification: {p.verification_status || 'pending'}</div>
                </div><span className="text-[11px] text-[#737373]">{new Date(Number(p.created_at)).toLocaleDateString()}</span></div>
                {p.profile_photo_url && <a href={p.profile_photo_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">View profile photo</a>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('profile', p.profile_id, 'approve')} className="rounded-lg bg-[#15803D] px-3 py-2 text-xs font-medium text-white disabled:opacity-50">Approve seller</button>
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('profile', p.profile_id, 'reject')} className="rounded-lg border border-[#DC2626] px-3 py-2 text-xs text-[#DC2626] disabled:opacity-50">Reject</button>
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('profile', p.profile_id, 'suspend')} className="rounded-lg border border-[#D97706] px-3 py-2 text-xs text-[#D97706] disabled:opacity-50">Suspend</button>
                  {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
                </div>
              </article>;
            })}
          </div>

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><Package className="w-4 h-4" /> Products and services awaiting review</h3>
            {marketplacePending.listings.length === 0 ? <p className="rounded-xl bg-[#F7F7F7] p-4 text-xs text-[#737373]">No products or services pending review.</p> : marketplacePending.listings.map((item) => {
              const key = 'listing:' + item.listing_id, busy = busyModerationId === key;
              return <article key={item.listing_id} className="rounded-xl border border-[#E5E5E5] dark:border-[#383838] p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0">
                  <div className="font-semibold text-sm">{item.title}</div>
                  <div className="text-xs text-[#737373]">{item.listing_kind} · Seller: {item.display_name} ({item.email})</div>
                  {item.description && <p className="mt-1 text-xs text-[#5D5D5D] whitespace-pre-wrap">{item.description}</p>}
                  {item.price_frw != null && <div className="mt-1 text-xs font-medium">{Number(item.price_frw).toLocaleString()} FRW</div>}
                </div><span className="text-[11px] text-[#737373]">{new Date(Number(item.created_at)).toLocaleDateString()}</span></div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('listing', item.listing_id, 'approve')} className="rounded-lg bg-[#15803D] px-3 py-2 text-xs font-medium text-white disabled:opacity-50">Approve &amp; publish</button>
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('listing', item.listing_id, 'reject')} className="rounded-lg border border-[#DC2626] px-3 py-2 text-xs text-[#DC2626] disabled:opacity-50">Reject</button>
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('listing', item.listing_id, 'suspend')} className="rounded-lg border border-[#D97706] px-3 py-2 text-xs text-[#D97706] disabled:opacity-50">Suspend / archive</button>
                  {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
                </div>
              </article>;
            })}
          </div>

          <div className="space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-semibold"><FileCheck2 className="w-4 h-4" /> Seller credentials awaiting review</h3>
            {marketplacePending.credentials.length === 0 ? <p className="rounded-xl bg-[#F7F7F7] p-4 text-xs text-[#737373]">No credentials pending review.</p> : marketplacePending.credentials.map((item) => {
              const key = 'credential:' + item.credential_id, busy = busyModerationId === key;
              return <article key={item.credential_id} className="rounded-xl border border-[#E5E5E5] dark:border-[#383838] p-4 space-y-3">
                <div><div className="font-semibold text-sm">{item.credential_type}</div><div className="text-xs text-[#737373]">{item.issuer || 'Issuer not specified'} · {item.credential_number || 'No reference number'}</div><div className="text-[11px] text-[#737373]">{new Date(Number(item.created_at)).toLocaleDateString()}</div></div>
                <a href={item.document_url} target="_blank" rel="noreferrer" className="text-xs text-blue-600 underline">Open submitted document ↗</a>
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('credential', item.credential_id, 'approve')} className="rounded-lg bg-[#15803D] px-3 py-2 text-xs font-medium text-white disabled:opacity-50">Verify credential</button>
                  <button type="button" disabled={busy} onClick={() => void handleMarketplaceModeration('credential', item.credential_id, 'reject')} className="rounded-lg border border-[#DC2626] px-3 py-2 text-xs text-[#DC2626] disabled:opacity-50">Reject credential</button>
                  {busy && <Loader2 className="h-4 w-4 animate-spin self-center" />}
                </div>
              </article>;
            })}
          </div>
        </section>

        {/* Subscribers Table */}
        <section
          id="subscribers"
          className="rounded-2xl border border-[#E5E5E5] dark:border-[#2F2F2F] bg-white dark:bg-[#212121] p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-[#16A34A]" />
              <h2 className="text-base font-semibold text-[#0D0D0D] dark:text-white">
                Provisioned Subscribers
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#737373] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search User ID or Email..."
                  aria-label="Search subscribers"
                  className="rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] bg-[#FAFAFA] dark:bg-[#2A2A2A] pl-8 pr-3 py-1.5 text-xs text-[#0D0D0D] dark:text-white focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-1 p-1 rounded-lg bg-[#F4F4F4] dark:bg-[#2A2A2A]">
                {(['all', 'active', 'revoked'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusFilter(tab)}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                      statusFilter === tab
                        ? 'bg-white dark:bg-[#212121] text-[#0D0D0D] dark:text-white shadow-sm'
                        : 'text-[#5D5D5D] dark:text-[#A3A3A3]'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredSubscribers.length === 0 ? (
            <div className="py-12 text-center text-xs text-[#737373] dark:text-[#9B9B9B]">
              {subscribers.length === 0
                ? 'No subscriber accounts created yet. Use the form above to issue a User ID and Password.'
                : 'No subscribers match your filter.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E5E5E5] dark:border-[#2F2F2F] text-[#5D5D5D] dark:text-[#A3A3A3]">
                    <th className="py-2.5 pr-4 font-medium">User ID</th>
                    <th className="py-2.5 pr-4 font-medium">Email</th>
                    <th className="py-2.5 pr-4 font-medium">Plan</th>
                    <th className="py-2.5 pr-4 font-medium">Status</th>
                    <th className="py-2.5 pr-4 font-medium">Expires</th>
                    <th className="py-2.5 pr-4 font-medium">Last Login</th>
                    <th className="py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F0F0] dark:divide-[#2A2A2A]">
                  {filteredSubscribers.map((sub) => {
                    const isExpired = sub.expiresAt <= referenceNow;
                    const isBusy = busyUserId === sub.userId;
                    return (
                      <tr key={sub.userId} data-testid="subscriber-row">
                        <td className="py-3 pr-4 font-mono font-semibold text-[#0D0D0D] dark:text-white whitespace-nowrap">
                          {sub.userId}
                        </td>
                        <td className="py-3 pr-4 text-[#0D0D0D] dark:text-[#ECECEC]">
                          <div>{sub.email}</div>
                          {sub.fullName && (
                            <div className="text-[11px] text-[#737373]">{sub.fullName}</div>
                          )}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap text-[#5D5D5D] dark:text-[#B4B4B4]">
                          {sub.planLabel}
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">
                          {sub.status === 'revoked' ? (
                            <span className="inline-flex items-center gap-1 text-[#DC2626] dark:text-[#F87171] font-medium">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Revoked</span>
                            </span>
                          ) : isExpired ? (
                            <span className="inline-flex items-center gap-1 text-[#D97706] font-medium">
                              <ShieldAlert className="w-3.5 h-3.5" />
                              <span>Expired</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#16A34A] font-medium">
                              <ShieldCheck className="w-3.5 h-3.5" />
                              <span>Active</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap text-[#5D5D5D] dark:text-[#B4B4B4]">
                          {new Date(sub.expiresAt).toLocaleDateString()}
                        </td>
                        <td className="py-3 pr-4 tabular-nums whitespace-nowrap text-[#5D5D5D] dark:text-[#B4B4B4]">
                          {sub.lastLoginAt
                            ? new Date(sub.lastLoginAt).toLocaleDateString()
                            : 'Never'}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handlePatchSubscriber(sub.userId, { resetPassword: true })
                              }
                              className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] font-medium"
                            >
                              Reset Password
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handlePatchSubscriber(sub.userId, { extendOneYear: true })
                              }
                              className="px-2.5 py-1 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F] font-medium"
                            >
                              +1 Year
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() =>
                                void handlePatchSubscriber(sub.userId, {
                                  status: sub.status === 'active' ? 'revoked' : 'active',
                                })
                              }
                              aria-label={
                                sub.status === 'active'
                                  ? `Revoke ${sub.userId}`
                                  : `Activate ${sub.userId}`
                              }
                              className="p-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] hover:bg-[#F4F4F4] dark:hover:bg-[#2F2F2F]"
                              title={sub.status === 'active' ? 'Revoke access' : 'Activate access'}
                            >
                              {sub.status === 'active' ? (
                                <UserX className="w-3.5 h-3.5 text-[#D97706]" />
                              ) : (
                                <UserCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteSubscriber(sub.userId)}
                              aria-label={`Delete ${sub.userId}`}
                              className="p-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#3A3A3A] hover:bg-[#FEF2F2] dark:hover:bg-[#3B2323]"
                              title="Delete subscriber"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-[#DC2626]" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
