"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") || "";
  const [valid, setValid] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    let active = true;
    if (!token) { setMessage("This reset link is missing its token."); return; }
    void Fetch_to(json_route.auth.reset_password, { action: "inspect", token }).then((result) => {
      if (!active) return;
      setValid(result.success);
      if (!result.success) setMessage(result.message || "This reset link is invalid or expired.");
    });
    return () => { active = false; };
  }, [token]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setMessage("");
    const result = await Fetch_to(json_route.auth.reset_password, { action: "reset", token, password, confirmPassword });
    setBusy(false);
    if (!result.success) { setMessage(result.message || "Password could not be updated."); return; }
    setMessage(result.data?.message || "Password updated. Sign in with your new password.");
    window.setTimeout(() => router.push("/auth/sign-in"), 1300);
  };

  return <main className="flex min-h-screen items-center justify-center bg-[#eaf5ee] px-4 py-10 text-[#173624]">
    <section className="w-full max-w-lg rounded-3xl border border-white bg-white p-7 shadow-xl sm:p-10">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#08743b]">Tourism SmartHeritage Pontevedra</p>
      <h1 className="mt-3 text-3xl font-black text-[#064e2b]">Choose a new password</h1>
      {!valid ? <p role="status" className="mt-5 text-sm text-red-800">{message || "Checking reset link…"}</p> : <form onSubmit={submit} className="mt-7 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">New password<input required minLength={8} autoComplete="new-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} className="h-12 rounded-xl border border-zinc-300 px-4 outline-none focus:border-[#08743b] focus:ring-4 focus:ring-[#08743b]/10" /></label>
        <label className="grid gap-2 text-sm font-semibold">Confirm new password<input required minLength={8} autoComplete="new-password" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-12 rounded-xl border border-zinc-300 px-4 outline-none focus:border-[#08743b] focus:ring-4 focus:ring-[#08743b]/10" /></label>
        <label className="flex items-center gap-2 text-sm text-zinc-600"><input type="checkbox" checked={showPassword} onChange={(event) => setShowPassword(event.target.checked)} />Show passwords</label>
        <button disabled={busy} className="h-12 rounded-full bg-[#08743b] px-5 font-bold text-white transition hover:bg-[#064e2b] disabled:opacity-60">{busy ? "Updating…" : "Reset Password"}</button>
        {message ? <p role="status" className="text-sm text-zinc-700">{message}</p> : null}
      </form>}
      <Link href="/auth/sign-in" className="mt-6 inline-block text-sm font-semibold text-[#08743b] underline">Back to Sign In</Link>
    </section>
  </main>;
}

export default function ResetPasswordPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#eaf5ee]">Checking reset link…</main>}><ResetPasswordForm /></Suspense>;
}
