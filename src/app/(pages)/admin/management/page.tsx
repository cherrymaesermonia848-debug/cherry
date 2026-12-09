"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { SideBar } from "@/components/admin";
import { Fetch_to } from "@/utilities";
import json_route from "@/config/json_route.json";

type Admin = { email: string; name: string | null; role: "MAIN_ADMIN" | "ADMIN"; status: "active" | "inactive"; created_at: string };
type Invitation = { id: string; email: string; name: string | null; status: "pending" | "accepted" | "revoked"; created_at: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };
type ManagerData = { admins: Admin[]; invitations: Invitation[] };
const endpoint = json_route.admin.admin_management;

function dateLabel(value: string) {
  return new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export default function AdminManagementPage() {
  const router = useRouter();
  const [records, setRecords] = useState<ManagerData>({ admins: [], invitations: [] });
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    const response = await Fetch_to(endpoint, { action: "list" });
    if (!response.success) {
      setError(response.message);
      if (response.message?.includes("sign in") || response.message?.includes("Main Admin")) router.push("/admin");
    } else {
      setRecords((response.data as ManagerData) ?? { admins: [], invitations: [] });
    }
    setLoading(false);
  }, [router]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    if (!inviteOpen) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setInviteOpen(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [inviteOpen]);

  const submitInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError(""); setNotice("");
    const response = await Fetch_to(endpoint, { action: "invite", email, name });
    setBusy(false);
    if (!response.success) { setError(response.message); return; }
    setInviteOpen(false); setEmail(""); setName(""); setNotice("Invitation email sent successfully.");
    await refresh();
  };

  const actOnRecord = async (action: string, record: Admin | Invitation) => {
    const isAdmin = "role" in record;
    const target = isAdmin ? record.email : record.email;
    const prompts: Record<string, string> = {
      revoke: `Revoke the pending invitation for ${target}?`,
      deactivate: `Deactivate ${target}? They will lose access to the dashboard.`,
      reactivate: `Reactivate ${target}?`,
      remove: `Permanently remove administrator access for ${target}? This cannot be undone.`,
    };
    if (!window.confirm(prompts[action] || "Continue with this action?")) return;
    setBusy(true); setError(""); setNotice("");
    const response = await Fetch_to(endpoint, { action, ...(isAdmin ? { email: target } : { id: record.id }) });
    setBusy(false);
    if (!response.success) setError(response.message);
    else { setNotice(response.data?.message || "Updated."); await refresh(); }
  };

  return (
    <main className="min-h-screen bg-zinc-50 text-zinc-950 lg:pl-72">
      <SideBar />
      <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Admin</p>
            <h1 className="mt-1 text-3xl font-semibold">Admin Management</h1>
            <p className="mt-2 text-sm text-zinc-600">Manage dashboard administrators and invitations.</p>
          </div>
          <button type="button" onClick={() => { setError(""); setInviteOpen(true); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800">
            <span aria-hidden="true" className="text-lg leading-none">＋</span> Invite Admin
          </button>
        </header>

        {notice ? <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div> : null}
        {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div> : null}

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total Administrators", value: records.admins.length },
            { label: "Active Administrators", value: records.admins.filter((admin) => admin.status === "active").length },
            { label: "Pending Invitations", value: records.invitations.filter((invite) => invite.status === "pending" && new Date(invite.expires_at).getTime() > Date.now()).length },
          ].map((card) => <article key={card.label} className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm">
            <p className="text-sm font-medium text-zinc-600">{card.label}</p><p className="mt-2 text-3xl font-semibold text-zinc-950">{card.value}</p>
          </article>)}
        </div>

        <section className="overflow-hidden rounded-lg border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 px-5 py-4"><h2 className="font-semibold">Administrators &amp; Invitations</h2></div>
          {loading ? <p className="px-5 py-8 text-sm text-zinc-500">Loading administrators…</p> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-5 py-3">Admin Name</th><th className="px-5 py-3">Email Address</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Date Added</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead>
                <tbody className="divide-y divide-zinc-100">
                  {records.admins.map((admin) => <tr key={`admin-${admin.email}`}>
                    <td className="px-5 py-4 font-medium">{admin.name || "—"}</td><td className="px-5 py-4">{admin.email}</td><td className="px-5 py-4">{admin.role === "MAIN_ADMIN" ? "MAIN ADMIN" : "ADMIN"}</td><td className="px-5 py-4">{dateLabel(admin.created_at)}</td>
                    <td className="px-5 py-4"><Status active={admin.status === "active"} label={admin.status === "active" ? "Active" : "Inactive"} /></td>
                    <td className="px-5 py-4"><div className="flex gap-2">{admin.role === "ADMIN" ? <>
                      <button disabled={busy} onClick={() => void actOnRecord(admin.status === "active" ? "deactivate" : "reactivate", admin)} className="rounded border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50">{admin.status === "active" ? "Deactivate" : "Reactivate"}</button>
                      <button disabled={busy} onClick={() => void actOnRecord("remove", admin)} className="rounded border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Remove</button>
                    </> : <span className="text-xs text-zinc-400">Protected account</span>}</div></td>
                  </tr>)}
                  {records.invitations.filter((invite) => invite.status !== "accepted").map((invite) => {
                    const pending = invite.status === "pending" && new Date(invite.expires_at).getTime() > Date.now();
                    const canManage = invite.status === "pending";
                    const label = invite.status === "accepted" ? "Active" : invite.status === "revoked" ? "Revoked" : pending ? "Pending" : "Expired";
                    return <tr key={`invite-${invite.id}`}>
                      <td className="px-5 py-4 font-medium">{invite.name || "—"}</td><td className="px-5 py-4">{invite.email}</td><td className="px-5 py-4">ADMIN</td><td className="px-5 py-4">{dateLabel(invite.created_at)}</td>
                      <td className="px-5 py-4"><Status active={label === "Active"} label={label} /></td><td className="px-5 py-4"><div className="flex gap-2">{canManage ? <>
                        <button disabled={busy} onClick={() => void actOnRecord("resend", invite)} className="rounded border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50">Resend</button>
                        <button disabled={busy} onClick={() => void actOnRecord("revoke", invite)} className="rounded border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Revoke</button>
                      </> : <span className="text-xs text-zinc-400">—</span>}</div></td>
                    </tr>;
                  })}
                  {!records.admins.length && !records.invitations.length ? <tr><td colSpan={6} className="px-5 py-10 text-center text-zinc-500">No administrators found.</td></tr> : null}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </section>

      {inviteOpen ? <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setInviteOpen(false); }}>
        <div role="dialog" aria-modal="true" aria-labelledby="invite-admin-title" className="w-full max-w-lg rounded-xl bg-white p-6 shadow-2xl">
          <div className="mb-5 flex items-start justify-between gap-4"><div><h2 id="invite-admin-title" className="text-xl font-semibold">Invite Admin</h2><p className="mt-1 text-sm text-zinc-600">An invitation link expires after 48 hours.</p></div><button type="button" aria-label="Close" onClick={() => setInviteOpen(false)} className="rounded p-1 text-2xl leading-none text-zinc-500 hover:bg-zinc-100">×</button></div>
          <form onSubmit={submitInvite} className="grid gap-4">
            <label className="grid gap-1.5 text-sm font-medium text-zinc-700">Email Address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
            <label className="grid gap-1.5 text-sm font-medium text-zinc-700">Name <span className="font-normal text-zinc-500">(optional)</span><input value={name} onChange={(event) => setName(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100" /></label>
            {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
            <div className="mt-2 flex flex-col-reverse justify-end gap-2 sm:flex-row"><button type="button" onClick={() => setInviteOpen(false)} className="h-10 rounded-md border border-zinc-300 px-4 text-sm font-semibold hover:bg-zinc-50">Cancel</button><button disabled={busy} type="submit" className="h-10 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">{busy ? "Sending…" : "Send Invitation"}</button></div>
          </form>
        </div>
      </div> : null}
    </main>
  );
}

function Status({ active, label }: { active: boolean; label: string }) {
  const color = label === "Pending" ? "bg-amber-50 text-amber-800 ring-amber-200" : label === "Revoked" || label === "Expired" || label === "Inactive" ? "bg-zinc-100 text-zinc-600 ring-zinc-200" : active ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>{label}</span>;
}
