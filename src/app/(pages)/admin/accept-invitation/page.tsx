"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

const invitationEndpoint = json_route.admin.admin_invitation;

function AcceptInvitationForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") || "";
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState("");
  const [valid, setValid] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function inspectInvitation() {
      const response = await Fetch_to(invitationEndpoint, { action: "inspect", token });
      if (!active) return;
      if (response.success) {
        setEmail(response.data.invitation.email);
        setName(response.data.invitation.name || "");
        setValid(true);
      } else setMessage(response.message || "This invitation link is invalid or expired.");
      setLoading(false);
    }
    if (token) void inspectInvitation();
    else { setMessage("This invitation link is missing its token."); setLoading(false); }
    return () => { active = false; };
  }, [token]);

  const accept = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setLoading(true); setMessage("");
    const response = await Fetch_to(invitationEndpoint, { action: "accept", token, name, password, confirmPassword });
    setLoading(false);
    if (response.success) {
      setMessage("Your administrator account is ready. Redirecting to sign in…");
      window.setTimeout(() => router.push("/auth/sign-in"), 1600);
    } else setMessage(response.message || "Account setup could not be completed.");
  };

  return <main className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-10 text-zinc-950">
    <section className="w-full max-w-lg rounded-xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
      <p className="text-sm font-semibold uppercase tracking-wide text-teal-700">Pontevedra Admin</p>
      <h1 className="mt-2 text-2xl font-semibold">Set up your account</h1>
      {loading && !valid ? <p className="mt-5 text-sm text-zinc-600">Checking invitation…</p> : valid ? <>
        <p className="mt-2 text-sm text-zinc-600">Create your password to activate administrator access for <strong>{email}</strong>.</p>
        <form onSubmit={accept} className="mt-6 grid gap-4">
          <label className="grid gap-1.5 text-sm font-medium text-zinc-700">Name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
          <label className="grid gap-1.5 text-sm font-medium text-zinc-700">Password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
          <label className="grid gap-1.5 text-sm font-medium text-zinc-700">Confirm Password<input required minLength={8} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
          <button type="submit" disabled={loading} className="mt-2 h-11 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">{loading ? "Setting up…" : "Create Admin Account"}</button>
        </form>
      </> : <p className="mt-5 text-sm text-red-700">{message}</p>}
      {message && valid ? <p role="status" className="mt-4 text-sm text-zinc-700">{message}</p> : null}
      {!valid && !loading ? <Link href="/auth/sign-in" className="mt-5 inline-block text-sm font-semibold text-teal-700 underline">Return to sign in</Link> : null}
    </section>
  </main>;
}

export default function AcceptInvitationPage() {
  return <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-600">Loading invitation…</main>}><AcceptInvitationForm /></Suspense>;
}
