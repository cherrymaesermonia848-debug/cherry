"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError(""); setMessage("");
    const result = await Fetch_to(json_route.auth.forgot_password, { email });
    setBusy(false);
    if (result.success) setMessage(result.data?.message || "If an active administrator account matches that email, a reset link will be sent shortly.");
    else setError(result.message || "The request could not be completed.");
  };

  return <main className="flex min-h-screen items-center justify-center bg-[#eaf5ee] px-4 py-10 text-[#173624]">
    <section className="w-full max-w-lg rounded-3xl border border-white bg-white p-7 shadow-xl sm:p-10">
      <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#08743b]">Tourism SmartHeritage Pontevedra</p>
      <h1 className="mt-3 text-3xl font-black text-[#064e2b]">Reset your password</h1>
      <p className="mt-3 text-sm leading-6 text-zinc-600">Enter the email address for your administrator account. If it matches an active account, we’ll send a reset link.</p>
      <form onSubmit={submit} className="mt-7 grid gap-4">
        <label className="grid gap-2 text-sm font-semibold">Email address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 rounded-xl border border-zinc-300 px-4 outline-none focus:border-[#08743b] focus:ring-4 focus:ring-[#08743b]/10" /></label>
        <button disabled={busy} className="h-12 rounded-full bg-[#08743b] px-5 font-bold text-white transition hover:bg-[#064e2b] disabled:opacity-60">{busy ? "Sending…" : "Send Reset Link"}</button>
      </form>
      {message ? <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p> : null}
      {error ? <p role="alert" className="mt-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p> : null}
      <Link href="/auth/sign-in" className="mt-6 inline-block text-sm font-semibold text-[#08743b] underline">Back to Sign In</Link>
    </section>
  </main>;
}
