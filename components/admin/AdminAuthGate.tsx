'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { ArrowLeft, Loader2, Lock, LogOut, MailCheck, ShieldAlert } from 'lucide-react';
import { auth, googleProvider } from '@/lib/firebase';
import { ADMIN_EMAIL } from '@/lib/story-utils';

interface AdminAuthGateProps {
  children: (user: User, onSignOut: () => Promise<void>) => React.ReactNode;
}

export default function AdminAuthGate({ children }: AdminAuthGateProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verificationSent, setVerificationSent] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      if (nextUser && nextUser.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setUser(null);
        setError('Access denied. This account is not authorized for admin access.');
        setAuthReady(true);
        return;
      }
      setUser(nextUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const handleSignOut = async () => {
    setError(null);
    setVerificationSent(false);
    await signOut(auth);
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your admin email and password.');
      return;
    }

    if (trimmedEmail.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
      setError('Access denied. Only the authorized administrator account may sign in.');
      return;
    }

    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
      setPassword('');
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console. Use Google Sign-In below or enable Email/Password in Firebase Authentication.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setError('Invalid credentials or account not created in Firebase Auth. You can also sign in with Google.');
      } else if (code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please wait a moment and try again.');
      } else {
        setError('Sign-in failed. Please verify your credentials or use Google Sign-In.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
        await signOut(auth);
        setError('Access denied. Please sign in with the authorized administrator Google account.');
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code: string }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user') {
        setError('Google sign-in could not be completed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendVerification = async () => {
    if (!user) return;
    setError(null);
    try {
      await sendEmailVerification(user);
      setVerificationSent(true);
    } catch {
      setError('Unable to send verification email right now. Please try signing in with Google.');
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#081226] text-white flex items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-sky-400" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  // Signed in as admin email, but email not verified yet (Firestore rules require email_verified == true)
  if (user && !user.emailVerified) {
    return (
      <div className="min-h-screen bg-[#081226] text-white flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-[#101f3e] border border-[#1d3461] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <MailCheck className="w-6 h-6 text-sky-400 shrink-0" />
            <h1 className="text-lg font-semibold text-white">Verify Administrator Email</h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">
            Your session ({user.email}) needs a verified email before Firestore allows admin writes.
            Verify your inbox or sign in with Google for immediate verified access.
          </p>
          {error && <p className="text-xs text-rose-300">{error}</p>}
          {verificationSent && (
            <p className="text-xs text-emerald-300">
              Verification email sent. Check your inbox, verify, then reload this page.
            </p>
          )}
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={handleSendVerification}
              className="w-full h-11 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white transition-colors"
            >
              Send Verification Email
            </button>
            <button
              type="button"
              onClick={handleGoogleLogin}
              className="w-full h-11 rounded-lg bg-[#162b54] hover:bg-[#1d376b] text-sm font-medium text-white transition-colors"
            >
              Continue with Google
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="w-full h-10 rounded-lg text-xs text-slate-300 hover:text-white inline-flex items-center justify-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#081226] text-white flex flex-col">
        <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-slate-300 hover:text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Site</span>
          </Link>
          <span className="bg-[#040a16] border border-[#1d325b] px-3 py-1 text-xs font-medium tracking-[0.18em] text-white">
            WALA KATHA
          </span>
        </div>

        <main className="flex-1 flex items-center justify-center px-4 py-10">
          <div className="w-full max-w-md bg-[#101f3e] border border-[#1d3461] rounded-xl p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 text-slate-300 text-xs font-medium">
                <Lock className="w-4 h-4 text-sky-400" />
                <span>Restricted Route</span>
              </div>
              <h1 className="text-xl font-semibold text-white">Admin Sign In</h1>
              <p className="text-sm text-slate-300">
                Sign in with the authorized administrator account to manage stories, categories, and SEO.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200"
              >
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={submitting}
              className="w-full h-11 rounded-lg bg-white text-[#081226] hover:bg-slate-100 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              Sign in with Google
            </button>

            <div className="relative flex items-center justify-center">
              <div className="w-full border-t border-[#1c3361]" />
              <span className="px-3 bg-[#101f3e] text-xs text-slate-400 whitespace-nowrap">
                or email &amp; password
              </span>
              <div className="w-full border-t border-[#1c3361]" />
            </div>

            <form onSubmit={handleEmailLogin} className="space-y-4" noValidate>
              <div>
                <label htmlFor="admin-email" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Admin Email
                </label>
                <input
                  id="admin-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@example.com"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <div>
                <label htmlFor="admin-password" className="block text-xs font-medium text-slate-200 mb-1.5">
                  Password
                </label>
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter password"
                  required
                  className="w-full h-11 px-3.5 rounded-lg bg-[#081226] border border-[#1d3461] text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full h-11 rounded-lg bg-[#2563eb] hover:bg-[#1d4ed8] text-sm font-medium text-white transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Sign In</span>
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  return <>{children(user, handleSignOut)}</>;
}
