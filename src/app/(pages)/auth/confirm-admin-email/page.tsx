"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

function ConfirmEmailForm() {
  const token = useSearchParams().get("token") || "";
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [completed, setCompleted] = useState(false);

  const confirm = async () => {
    setBusy(true); setMessage("");
    const result = await Fetch_to(json_route.auth.confirm_admin_email, { token });
    setBusy(false);
    setMessage(result.success ? result.data?.message : result.message || "This email confirmation link is invalid or expired.");
    setCompleted(result.success);
  };

  return <main className="flex min-h-screen items-center justify-center bg-[#eaf5ee] px-4 py-10 text-[#173624]"><section className="w-full max-w-lg rounded-3xl bg-white p-8 shadow-xl sm:p-10">
    <p className="text-sm font-bold uppercase tracking-[0.14em] text-[#08743b]">Tourism SmartHeritage Pontevedra</p><h1 className="mt-3 text-3xl font-black text-[#064e2b]">Confirm administrator email</h1>
    {!token ? <p className="mt-5 text-sm text-red-800">This confirmation link is missing its token.</p> : <p className="mt-4 text-sm leading-6 text-zinc-600">Confirm the new email address for your administrator account. This link can only be used once.</p>}
    {token && !completed ? <button disabled={busy} onClick={() => void confirm()} className="mt-6 h-12 w-full rounded-full bg-[#08743b] px-5 font-bold text-white hover:bg-[#064e2b] disabled:opacity-60">{busy ? "Confirming…" : "Confirm Email Address"}</button> : null}
    {message ? <p role="status" className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p> : null}
    <Link href="/auth/sign-in" className="mt-6 inline-block text-sm font-semibold text-[#08743b] underline">Return to Sign In</Link>
  </section></main>;
}

export default function ConfirmAdminEmailPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-[#eaf5ee]">Loading…</main>}><ConfirmEmailForm /></Suspense>;
}
