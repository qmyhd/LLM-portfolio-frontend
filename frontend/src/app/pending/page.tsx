'use client';

import { useState } from 'react';
import { signOut, useSession } from 'next-auth/react';
import { LiveBackdrop } from '@/components/ui/LiveBackdrop';
import { checkAgain, signedInLabel } from '@/lib/check-again';

/**
 * Waiting-for-approval page. Shown to signed-in accounts the owner has not
 * approved yet. Calls no /api data route (they all answer 403 until approval).
 * "Check again" asks the server to re-read the role; when it ranks 1 or more
 * we reload fully so the middleware sees the new cookie.
 */

const MESSAGE_STILL_PENDING = 'Not approved yet. Try again later.';
const MESSAGE_FAILED = "Couldn't check right now. Try again in a moment.";

const BUTTON = 'min-h-[44px] w-full sm:w-auto aria-disabled:cursor-not-allowed aria-disabled:opacity-60';

export default function PendingPage() {
  const { data: session, update } = useSession();
  const [checking, setChecking] = useState(false);
  const [message, setMessage] = useState('');

  const who = signedInLabel(session?.user);

  async function onCheckAgain() {
    // aria-disabled keeps keyboard focus on the button, so guard here.
    if (checking) return;
    setChecking(true);
    setMessage('');
    const step = await checkAgain(update);
    if (step === 'enter') {
      // Full reload so the middleware sees the refreshed cookie.
      window.location.assign('/');
      return;
    }
    setMessage(step === 'still-pending' ? MESSAGE_STILL_PENDING : MESSAGE_FAILED);
    setChecking(false);
  }

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center px-4 py-10">
      <LiveBackdrop />
      <div className="relative w-full max-w-md space-y-6">
          <p className="text-center font-serif text-5xl" aria-hidden="true">QQQ</p>

          <div className="card space-y-5 p-6 sm:p-8">
            <h1 className="text-center text-xl font-semibold sm:text-2xl">Waiting for approval</h1>

            <p className="text-foreground text-base leading-relaxed text-center">
              Thanks for signing in. This is a private site, and the owner approves each
              account by hand. You&apos;ll get in as soon as that&apos;s done.
            </p>

            {who && (
              <p className="text-foreground-muted text-sm text-center break-words">
                Signed in as {who}
              </p>
            )}

            <p
              role="status"
              aria-live="polite"
              className="min-h-[1.25rem] text-sm text-center text-foreground-muted"
            >
              {message}
            </p>

            <div className="flex flex-col sm:flex-row sm:justify-center gap-3">
              <button
                type="button"
                onClick={onCheckAgain}
                aria-disabled={checking}
                className={`btn-primary ${BUTTON}`}
              >
                {checking ? 'Checking…' : 'Check again'}
              </button>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: '/login' })}
                className={`btn-secondary ${BUTTON}`}
              >
                Sign out
              </button>
            </div>
          </div>
      </div>
    </main>
  );
}
