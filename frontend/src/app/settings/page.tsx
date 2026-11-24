'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import {
  Cog6ToothIcon,
  LinkIcon,
  ExclamationTriangleIcon,
  CheckCircleIcon,
  XCircleIcon,
  UsersIcon,
  ChevronRightIcon,
} from '@heroicons/react/24/outline';
import useSWR, { useSWRConfig } from 'swr';
import type { ConnectionsResponse, MinUsd, UsersResponse } from '@/types/api';
import { BUCKET_NAMES, BUCKET_LABELS, type BucketName } from '@/lib/bucket';
import { usePrivacy } from '@/hooks/usePrivacy';
import { Skeleton } from '@/components/ui/Skeleton';
import { USERS_KEY, fetchUsers } from '@/components/settings/usersApi';

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const STATUS_CONFIG = {
  connected: {
    color: 'bg-gain/10 text-gain',
    icon: CheckCircleIcon,
    label: 'Connected',
  },
  disconnected: {
    color: 'bg-status-warning/10 text-status-warning',
    icon: ExclamationTriangleIcon,
    label: 'Disconnected',
  },
  error: {
    color: 'bg-loss/10 text-loss',
    icon: XCircleIcon,
    label: 'Error',
  },
  deleted: {
    color: 'bg-foreground-muted/10 text-foreground-muted',
    icon: XCircleIcon,
    label: 'Deleted',
  },
} as const;

const MIN_USD_URL = '/api/owner-settings/trade-story-min-usd';
const MIN_USD_MAX = 1_000_000; // same bounds as the backend

/** Owner only: trades smaller than this many dollars are left out of the trade stories. */
function TradeStoriesSection() {
  const { data, mutate } = useSWR<MinUsd>(MIN_USD_URL, fetcher, { revalidateOnFocus: false });
  const { mutate: mutateAll } = useSWRConfig();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (typeof data?.value === 'number') setText(String(data.value));
  }, [data?.value]);

  const handleSave = async () => {
    const value = Number(text);
    if (text.trim() === '' || !Number.isFinite(value) || value < 0 || value > MIN_USD_MAX) {
      setError(`Enter an amount from $0 to $${MIN_USD_MAX.toLocaleString('en-US')}.`);
      setSaved(false);
      return;
    }
    setSaving(true);
    setError('');
    setSaved(false);
    try {
      const res = await fetch(MIN_USD_URL, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ value }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Update failed (${res.status})`);
      }
      await mutate();
      // any mounted trade story was built with the old threshold
      await mutateAll((key) => typeof key === 'string' && /^\/api\/stocks\/[^/?]+\/story(\?|$)/.test(key));
      setSaved(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to save the threshold');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-8">
      <h2 className="text-lg font-semibold text-foreground mb-4">Trade stories</h2>
      <div className="card p-4">
        <label htmlFor="story-min-usd" className="block text-sm font-medium text-foreground">
          Smallest trade to show
        </label>
        <p className="mt-0.5 text-xs text-foreground-muted">
          Trades below this dollar amount are left out of the trade stories. Set 0 to include all.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <span className="text-sm text-foreground-muted">$</span>
            <input
              id="story-min-usd"
              type="number"
              inputMode="decimal"
              min={0}
              max={MIN_USD_MAX}
              step="any"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setSaved(false);
              }}
              disabled={saving}
              className="w-32 min-h-[40px] rounded-md border border-border bg-background-tertiary px-3 py-1.5 text-sm text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
            />
          </div>
          <button
            onClick={handleSave}
            disabled={saving}
            className="min-h-[40px] rounded-md bg-primary px-4 py-1.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
          {saved && !error && <span className="text-xs text-gain">Saved</span>}
        </div>
        {error && <p className="mt-2 text-xs text-loss">{error}</p>}
      </div>
    </section>
  );
}

export default function SettingsPage() {
  const { isOwner } = usePrivacy();
  const { status: sessionStatus } = useSession();
  // Owner only: a guest or family member never fires either request.
  const { data, error, isLoading, mutate } = useSWR<ConnectionsResponse>(
    isOwner ? '/api/connections' : null,
    fetcher,
  );
  const { data: usersData } = useSWR<UsersResponse>(
    isOwner ? USERS_KEY : null,
    fetchUsers,
  );
  const pendingCount = usersData?.pendingCount ?? 0;

  // Track per-account bucket-update state so we can show a spinner / error
  // inline next to the dropdown.
  const [updating, setUpdating] = useState<Record<string, boolean>>({});
  const [updateError, setUpdateError] = useState<Record<string, string>>({});

  const handleReconnect = async () => {
    try {
      const res = await fetch('/api/connections/portal', { method: 'POST' });
      const json = await res.json();
      if (json.redirectUri) {
        window.open(json.redirectUri, '_blank');
      }
    } catch (e) {
      console.error('Failed to open connection portal:', e);
    }
  };

  const handleBucketChange = async (accountId: string, bucket: BucketName) => {
    setUpdating((s) => ({ ...s, [accountId]: true }));
    setUpdateError((s) => ({ ...s, [accountId]: '' }));

    // Optimistic update — patch the local SWR cache so the dropdown reflects
    // the chosen value immediately. Roll back on error.
    const prev = data;
    if (prev) {
      const next: ConnectionsResponse = {
        connections: prev.connections.map((c) =>
          c.accountId === accountId ? { ...c, bucket } : c,
        ),
      };
      mutate(next, { revalidate: false });
    }

    try {
      const res = await fetch('/api/connections', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, bucket }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || `Update failed (${res.status})`);
      }
      // Revalidate from server so we pick up any normalization.
      mutate();
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to update bucket';
      setUpdateError((s) => ({ ...s, [accountId]: msg }));
      // Roll back optimistic update.
      if (prev) mutate(prev, { revalidate: false });
    } finally {
      setUpdating((s) => ({ ...s, [accountId]: false }));
    }
  };

  return (
    <div className="flex h-screen">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center gap-3 mb-8">
              <Cog6ToothIcon className="h-8 w-8 text-foreground-muted" />
              <h1 className="text-2xl font-bold text-foreground">Settings</h1>
            </div>

            {sessionStatus === 'loading' && <Skeleton.Card />}

            {sessionStatus !== 'loading' && !isOwner && (
              <p className="text-sm text-foreground-muted">
                Settings are managed by the site owner.
              </p>
            )}

            {isOwner && (
              <>
            {/* Users and access */}
            <section className="mb-8">
              <Link
                href="/settings/users"
                className="card flex items-center gap-3 p-4 transition-colors hover:border-border-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[56px]"
              >
                <UsersIcon className="h-6 w-6 flex-shrink-0 text-foreground-muted" />
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">Users and access</p>
                  <p className="text-sm text-foreground-muted">
                    Approve sign-ins and manage who can see the site.
                  </p>
                </div>
                {pendingCount > 0 && (
                  <span className="inline-flex flex-shrink-0 items-center px-2 py-0.5 rounded-full text-xs font-medium bg-status-warning/10 text-status-warning">
                    {pendingCount} waiting
                  </span>
                )}
                <ChevronRightIcon className="h-4 w-4 flex-shrink-0 text-foreground-subtle" />
              </Link>
            </section>

            {/* Brokerage Connections */}
            <section className="mb-8">
              <h2 className="text-lg font-semibold text-foreground mb-4">
                Brokerage Connections
              </h2>

              {isLoading && (
                <p className="text-foreground-muted text-sm">
                  Loading connections...
                </p>
              )}

              {error && (
                <p className="text-loss text-sm">Failed to load connections.</p>
              )}

              {data?.connections?.map((conn) => {
                const config =
                  STATUS_CONFIG[conn.connectionStatus] ??
                  STATUS_CONFIG.connected;
                const StatusIcon = config.icon;
                const isUpdating = !!updating[conn.accountId];
                const rowError = updateError[conn.accountId];

                return (
                  <div
                    key={conn.accountId}
                    className="card flex flex-col sm:flex-row sm:items-center sm:justify-between p-4 mb-2 gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-foreground truncate">
                        {conn.institutionName || 'Unknown Brokerage'}
                      </p>
                      <p className="text-sm text-foreground-muted truncate">
                        {conn.name || conn.accountId}
                      </p>
                      {conn.errorMessage && (
                        <p className="text-xs text-loss flex items-center gap-1 mt-1">
                          <ExclamationTriangleIcon className="h-3 w-3 flex-shrink-0" />
                          <span className="truncate">{conn.errorMessage}</span>
                        </p>
                      )}
                      {conn.lastSync && (
                        <p className="text-xs text-foreground-muted mt-0.5">
                          Last sync: {new Date(conn.lastSync).toLocaleString()}
                        </p>
                      )}
                      {rowError && (
                        <p className="text-xs text-loss mt-1">{rowError}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:ml-4 sm:flex-shrink-0">
                      <label className="flex items-center gap-2 text-xs text-foreground-muted">
                        Bucket
                        <select
                            // Default to 'other' if the backend returns a
                            // null/missing bucket (shouldn't happen with the
                            // server-side COALESCE, but be defensive).
                            value={conn.bucket ?? 'other'}
                            disabled={isUpdating}
                            onChange={(e) =>
                              handleBucketChange(
                                conn.accountId,
                                e.target.value as BucketName,
                              )
                            }
                            className="bg-background-secondary border border-border rounded-md px-2 py-1 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary disabled:opacity-60"
                          >
                            {BUCKET_NAMES.map((b) => (
                              <option key={b} value={b}>
                                {BUCKET_LABELS[b]}
                              </option>
                            ))}
                          </select>
                      </label>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${config.color}`}
                      >
                        <StatusIcon className="h-3 w-3" />
                        {config.label}
                      </span>
                      {conn.connectionStatus !== 'connected' && (
                        <button
                          onClick={handleReconnect}
                          className="text-xs text-primary hover:underline flex items-center gap-1"
                        >
                          <LinkIcon className="h-3 w-3" />
                          Reconnect
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              <p className="mt-3 text-xs text-foreground-muted">
                Buckets classify accounts by trading strategy. Filters on positions,
                trades, risk, and analysis are applied per bucket. Reassigning is
                retroactive — past data immediately re-labels to the new bucket.
              </p>

              {!isLoading && !data?.connections?.length && !error && (
                <button
                  onClick={handleReconnect}
                  className="w-full p-4 border border-dashed border-border rounded-lg text-foreground-muted hover:border-primary hover:text-primary transition"
                >
                  + Connect a Brokerage
                </button>
              )}

            </section>

            <TradeStoriesSection />
              </>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
