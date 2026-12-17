'use client';

import { useEffect, useRef, useState } from 'react';
import { signIn, signOut, useSession } from 'next-auth/react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import { UserIcon, LockClosedIcon } from '@heroicons/react/24/outline';
import { QQQLoader } from '@/components/ui/QQQLoader';
import { LiveBackdrop } from '@/components/ui/LiveBackdrop';
import { buildCredentials, loginErrorMessage } from '@/lib/login-form';

/**
 * The sign-in page. The form paints at once; the moving background joins
 * later, on machines that can spare it.
 */

function SigninIntroContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const callbackUrl = searchParams.get('callbackUrl') || '/';
  const error = searchParams.get('error');

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // A cookie with no user id (issued before ids existed, or after a failed
  // backend sync) can never work. Clear it once so signing in starts clean.
  const { data: session, status } = useSession();
  const clearedStale = useRef(false);
  useEffect(() => {
    if (status === 'authenticated' && !session?.user?.id && !clearedStale.current) {
      clearedStale.current = true;
      void signOut({ redirect: false });
    }
  }, [status, session]);

  return (
    <main className="relative flex min-h-[100dvh] items-center justify-center px-4 py-10">
      <LiveBackdrop />
      <div className="relative w-full max-w-md space-y-6">
          <div className="text-center">
            <p className="font-serif text-6xl" aria-hidden="true">QQQ</p>
            <p className="mt-1 text-foreground-muted">LLM Journal</p>
          </div>

          {/* Error Messages */}
          {error && (
            <div role="alert" className="card tint-down p-4 text-center">
              {error === 'AccessDenied' ? (
                <>
                  <p className="font-semibold">Access Denied</p>
                  <p className="text-sm mt-1">
                    Your account is not authorized to access this dashboard.
                  </p>
                </>
              ) : error === 'CredentialsSignin' ? (
                <p>Invalid username or password.</p>
              ) : (
                <p>An error occurred during sign in. Please try again.</p>
              )}
            </div>
          )}

          <div className="card space-y-5 p-6 sm:p-8">
            <div className="text-center">
              <h1 className="text-xl font-semibold">
                Sign in to continue
              </h1>
            </div>

            {/* Credentials Form */}
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!username.trim() || !password || isSubmitting) return;
                setLoginError('');
                setIsSubmitting(true);
                try {
                  const result = await signIn('credentials', {
                    ...buildCredentials(username, password),
                    redirect: false,
                  });
                  if (result?.error) {
                    setLoginError(loginErrorMessage(result.code));
                  } else if (result?.ok) {
                    router.push(callbackUrl);
                  }
                } catch {
                  setLoginError('Something went wrong. Please try again.');
                } finally {
                  setIsSubmitting(false);
                }
              }}
              className="space-y-4"
            >
              {/* Username */}
              <div className="relative">
                <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-foreground-subtle" />
                <input
                  type="text"
                  placeholder="Username"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setLoginError('');
                  }}
                  autoComplete="username"
                  autoFocus
                  aria-label="Username"
                  className="input h-12 !pl-11 pr-4"
                />
              </div>

              {/* Password */}
              <div className="relative">
                <LockClosedIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-foreground-subtle" />
                <input
                  type="password"
                  placeholder="Password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setLoginError('');
                  }}
                  autoComplete="current-password"
                  aria-label="Password"
                  className="input h-12 !pl-11 pr-4"
                />
              </div>

              {/* Inline error */}
              {loginError && (
                <p className="text-loss text-sm text-center">{loginError}</p>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={isSubmitting || !username.trim() || !password}
                className="btn-primary h-12 w-full"
              >
                {isSubmitting ? (
                  <span className="flex items-center justify-center gap-2">
                    <svg
                      className="w-4 h-4 animate-spin"
                      viewBox="0 0 24 24"
                      fill="none"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                      />
                    </svg>
                    Signing in...
                  </span>
                ) : (
                  'Sign In'
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center my-1">
              <div className="flex-1 border-t border-white/20" />
              <span className="px-3 text-xs text-foreground-muted">or continue with</span>
              <div className="flex-1 border-t border-white/20" />
            </div>

            {/* Google Sign In Button */}
            <button
              onClick={() => signIn('google', { callbackUrl })}
              className="btn-secondary h-12 w-full gap-3"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              <span>Continue with Google</span>
            </button>
            <p className="text-center text-xs text-foreground-muted">
              New here? Sign in with Google, then the owner approves your account.
            </p>
          </div>

          <p className="text-center text-gray-600 text-xs">
            LLM Portfolio &copy; {new Date().getFullYear()}
          </p>
      </div>
    </main>
  );
}

export default function SigninIntro() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[100dvh] items-center justify-center">
          <QQQLoader size="md" />
        </div>
      }
    >
      <SigninIntroContent />
    </Suspense>
  );
}
