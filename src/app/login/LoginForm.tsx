"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeNext } from "@/lib/safe-next";
import { IconBack } from "@/components/icons";

export default function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const supabase = useMemo(() => createClient(), []);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(params.get("error") ? "Sign-in didn't complete. Please try again." : null);
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true";

  async function google() {
    setError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (error) setError("Couldn't start Google sign-in. Please try again.");
  }

  async function sendCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        // the email carries a 6-digit code once the template includes it; the link works either way
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      },
    });
    setBusy(false);
    if (error) return setError(error.status === 429 ? "Too many tries. Wait a minute, then try again." : "Couldn't send the code. Check the email address.");
    setStep("code");
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: "email" });
    setBusy(false);
    if (error) return setError("That code didn't work. Check it, or send a new one.");
    router.replace(next);
    router.refresh();
  }

  return (
    <main className="flex flex-1 flex-col gap-6 px-5 py-5">
      <Link href={next} aria-label="Back" className="flex h-11 w-11 items-center justify-center rounded-full border border-line">
        <IconBack />
      </Link>
      <div>
        <h1 className="font-display text-[28px] font-bold">Sign in to PullUp</h1>
        <p className="mt-1.5 text-sm text-muted">To comment, save bars, or manage your bar. No password needed.</p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/10 p-3 text-sm">{error}</p>}

      {googleEnabled && step === "email" && (
        <>
          <button onClick={google} className="flex min-h-[52px] items-center justify-center gap-3 rounded-2xl bg-white px-5 font-semibold text-[#1f1f1f]">
            <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.3-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.3-.4-3.5z"/></svg>
            Continue with Google
          </button>
          <div className="flex items-center gap-3 text-xs text-faint">
            <span className="h-px flex-1 bg-line" /> or get a code by email <span className="h-px flex-1 bg-line" />
          </div>
        </>
      )}

      {step === "email" ? (
        <form onSubmit={sendCode} className="flex flex-col gap-4">
          <div>
            <label htmlFor="email" className="label">Email (Gmail or any email)</label>
            <input id="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@gmail.com" className="field" />
          </div>
          <button type="submit" disabled={busy} className="btn-primary">{busy ? "Sending…" : "Email me a code"}</button>
        </form>
      ) : (
        <form onSubmit={verify} className="flex flex-col gap-4">
          <p className="text-sm text-[#d6d6dc]">
            We sent an email to <b>{email}</b>. Enter the 6-digit code from it, or tap the sign-in link in the email on this phone. It can take a minute, so check your spam folder too.
          </p>
          <div>
            <label htmlFor="code" className="label">Code</label>
            <input
              id="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
              value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="field text-center font-display text-2xl tracking-[0.4em]"
            />
          </div>
          <button type="submit" disabled={busy || code.length !== 6} className="btn-primary">{busy ? "Checking…" : "Sign in"}</button>
          <button type="button" onClick={() => { setStep("email"); setCode(""); }} className="text-sm font-semibold text-muted">
            Use a different email or resend
          </button>
        </form>
      )}
    </main>
  );
}
