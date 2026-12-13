"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { SideBar } from "@/components/admin";
import { Fetch_to } from "@/utilities";
import { administratorCsv } from "@/lib/admin-export";
import json_route from "@/config/json_route.json";

type Admin = { user_id: string; email: string; name: string | null; role: "MAIN_ADMIN" | "ADMIN"; status: "active" | "inactive"; created_at: string; last_login: string | null; sessions_revoked_at: string | null };
type Invitation = { id: string; email: string; name: string | null; status: "pending" | "accepted" | "revoked"; created_at: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };
type Activity = { id: number; actor_email: string; target_user_id: string | null; target_email: string | null; activity_type: string; description: string; created_at: string };
type LoginEvent = { id: number; user_id: string | null; email: string; event_type: "login_success" | "login_failed" | "logout"; user_agent: string | null; created_at: string };
type Notification = { id: string; notification_type: string; title: string; message: string; target_email: string | null; read_at: string | null; archived_at: string | null; created_at: string };
type ManagerData = { admins: Admin[]; invitations: Invitation[]; activity: Activity[]; loginHistory: LoginEvent[]; notifications: Notification[] };
type Tab = "Administrators" | "Pending Invitations" | "Invitation History" | "Activity & Login History" | "Security & Sessions" | "Notifications & Alerts";

const endpoint = json_route.admin.admin_management;
const tabs: Tab[] = ["Administrators", "Pending Invitations", "Invitation History", "Activity & Login History", "Security & Sessions", "Notifications & Alerts"];
const emptyData: ManagerData = { admins: [], invitations: [], activity: [], loginHistory: [], notifications: [] };
const dateLabel = (value: string | null) => value ? new Date(value).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "—";

export default function AdminManagementPage() {
  const [records, setRecords] = useState<ManagerData>(emptyData);
  const [tab, setTab] = useState<Tab>("Administrators");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sort, setSort] = useState("newest");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [selectedAdmin, setSelectedAdmin] = useState<Admin | null>(null);
  const [editingAdmin, setEditingAdmin] = useState<Admin | null>(null);
  const [selectedInvitation, setSelectedInvitation] = useState<Invitation | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const refresh = useCallback(async () => {
    const response = await Fetch_to(endpoint, { action: "list" });
    if (!response.success) setError(response.message);
    else setRecords({ ...emptyData, ...response.data } as ManagerData);
    setLoading(false);
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const lowerSearch = search.trim().toLowerCase();
  const filteredAdmins = useMemo(() => records.admins.filter((admin) =>
    (!lowerSearch || `${admin.name || ""} ${admin.email}`.toLowerCase().includes(lowerSearch))
    && (statusFilter === "all" || admin.status === statusFilter)
    && (!startDate || admin.created_at.slice(0, 10) >= startDate)
    && (!endDate || admin.created_at.slice(0, 10) <= endDate),
  ).sort((a, b) => sort === "name-asc" ? (a.name || a.email).localeCompare(b.name || b.email)
    : sort === "name-desc" ? (b.name || b.email).localeCompare(a.name || a.email)
        : sort === "latest-activity" ? Date.parse(b.last_login || b.created_at) - Date.parse(a.last_login || a.created_at)
          : sort === "oldest" ? Date.parse(a.created_at) - Date.parse(b.created_at)
        : Date.parse(b.created_at) - Date.parse(a.created_at)), [records.admins, lowerSearch, statusFilter, startDate, endDate, sort]);

  const pendingInvitations = records.invitations.filter((invite) => invite.status === "pending" && Date.parse(invite.expires_at) > Date.now());
  const invitationHistory = records.invitations.filter((invite) => invite.status !== "pending" || Date.parse(invite.expires_at) <= Date.now());
  const filteredInvitations = (tab === "Pending Invitations" ? pendingInvitations : invitationHistory).filter((invite) => {
    const matches = !lowerSearch || `${invite.name || ""} ${invite.email}`.toLowerCase().includes(lowerSearch);
    const status = invite.status === "pending" && Date.parse(invite.expires_at) <= Date.now() ? "expired" : invite.status;
    return matches && (statusFilter === "all" || status === statusFilter)
      && (!startDate || invite.created_at.slice(0, 10) >= startDate)
      && (!endDate || invite.created_at.slice(0, 10) <= endDate);
  }).sort((a, b) => sort === "oldest" ? Date.parse(a.created_at) - Date.parse(b.created_at) : Date.parse(b.created_at) - Date.parse(a.created_at));

  const doAction = async (action: string, record: Admin | Invitation) => {
    const isAdmin = "role" in record;
    const target = record.email;
    const prompts: Record<string, string> = {
      revoke: `Revoke the pending invitation for ${target}?`,
      invite_again: `Create a new invitation for ${target}? The old record will remain in history.`,
      deactivate: `Deactivate ${target}? They will lose access to the dashboard.`,
      reactivate: `Activate ${target}?`,
      remove: `Remove administrator access for ${target}? This cannot be undone.`,
      revoke_sessions: `Revoke all current sessions for ${target}?`,
      send_password_reset: `Send a secure password reset link to ${target}?`,
    };
    if (!window.confirm(prompts[action] || "Continue with this action?")) return;
    setBusy(true); setError(""); setNotice("");
    const result = await Fetch_to(endpoint, { action, ...(isAdmin ? { email: target } : { id: record.id }) });
    setBusy(false);
    if (!result.success) setError(result.message);
    else { setNotice(result.data?.message || "Updated."); await refresh(); }
  };

  const submitInvite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    const result = await Fetch_to(endpoint, { action: "invite", email, name });
    setBusy(false);
    if (!result.success) { setError(result.message); return; }
    setInviteOpen(false); setEmail(""); setName(""); setNotice(result.data?.message || "Invitation sent."); await refresh();
  };

  const submitProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAdmin) return;
    setBusy(true); setError(""); setNotice("");
    const result = await Fetch_to(endpoint, { action: "update_profile", email: editingAdmin.email, nextEmail: editEmail, name: editName });
    setBusy(false);
    if (!result.success) { setError(result.message); return; }
    setEditingAdmin(null); setNotice(result.data?.message || "Administrator profile updated."); await refresh();
  };

  const exportAdmins = () => {
    const rows = [["Name", "Email", "Role", "Status", "Created", "Last Login"], ...records.admins.map((admin) => [admin.name || "", admin.email, admin.role, admin.status, admin.created_at, admin.last_login || ""])] as string[][];
    const csv = administratorCsv(rows);
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `pontevedra-administrator-list-${new Date().toISOString().slice(0, 10)}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const notificationAction = async (action: "mark_notification_read" | "archive_notification" | "mark_all_notifications_read", notification?: Notification) => {
    const result = await Fetch_to(endpoint, { action, ...(notification ? { id: notification.id } : {}) });
    if (!result.success) setError(result.message); else await refresh();
  };

  const changeTab = (next: Tab) => { setTab(next); setPage(0); setSearch(""); setStatusFilter("all"); };
  const pageItems = tab === "Administrators" ? filteredAdmins : filteredInvitations;
  const visibleAdmins = filteredAdmins.slice(page * 10, page * 10 + 10);
  const visibleInvitations = filteredInvitations.slice(page * 10, page * 10 + 10);

  return <main className="min-h-screen bg-zinc-50 text-zinc-950 lg:pl-72">
    <SideBar />
    <section className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-4 py-6 sm:px-6 lg:px-8">
      <header className="flex flex-col justify-between gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-end">
        <div><p className="text-sm font-medium uppercase tracking-wide text-teal-700">Admin</p><h1 className="mt-1 text-3xl font-semibold">Admin Management</h1><p className="mt-2 text-sm text-zinc-600">Manage administrator accounts, invitations, and security records.</p></div>
        <button type="button" onClick={() => { setError(""); setInviteOpen(true); }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-teal-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-teal-800">＋ Invite Admin</button>
      </header>
      {notice ? <div role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div> : null}
      {error ? <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">{error}</div> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total Administrators", value: records.admins.length },
          { label: "Active Administrators", value: records.admins.filter((admin) => admin.status === "active").length },
          { label: "Inactive Administrators", value: records.admins.filter((admin) => admin.status === "inactive").length },
          { label: "Pending Invitations", value: pendingInvitations.length },
        ].map((card) => <article key={card.label} className="rounded-lg border border-zinc-200 bg-white p-5 shadow-sm"><p className="text-sm font-medium text-zinc-600">{card.label}</p><p className="mt-2 text-3xl font-semibold">{card.value}</p></article>)}
      </div>

      <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
        <div className="overflow-x-auto border-b border-zinc-200 px-3 pt-3"><div role="tablist" aria-label="Administrator management sections" className="flex min-w-max gap-1">
          {tabs.map((item) => <button key={item} role="tab" aria-selected={tab === item} onClick={() => changeTab(item)} className={`rounded-t-lg px-4 py-3 text-sm font-semibold transition ${tab === item ? "border-b-2 border-teal-700 text-teal-800" : "text-zinc-500 hover:bg-zinc-50 hover:text-zinc-900"}`}>{item}</button>)}
        </div></div>

        {tab === "Administrators" || tab === "Pending Invitations" || tab === "Invitation History" ? <>
          <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 xl:flex-row xl:items-center">
            <input aria-label="Search records" value={search} onChange={(event) => { setSearch(event.target.value); setPage(0); }} placeholder="Search name or email" className="h-10 min-w-48 flex-1 rounded-md border border-zinc-300 px-3 text-sm outline-none focus:border-teal-600" />
            <select aria-label="Filter status" value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(0); }} className="h-10 rounded-md border border-zinc-300 px-3 text-sm"><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="revoked">Revoked</option><option value="expired">Expired</option></select>
            <select aria-label="Sort records" value={sort} onChange={(event) => setSort(event.target.value)} className="h-10 rounded-md border border-zinc-300 px-3 text-sm"><option value="newest">Newest</option><option value="oldest">Oldest</option>{tab === "Administrators" ? <><option value="latest-activity">Latest activity</option><option value="name-asc">Name A–Z</option><option value="name-desc">Name Z–A</option></> : null}</select>
            <input aria-label="Start date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 rounded-md border border-zinc-300 px-2 text-sm" />
            <input aria-label="End date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 rounded-md border border-zinc-300 px-2 text-sm" />
            <button onClick={() => { setSearch(""); setStatusFilter("all"); setSort("newest"); setStartDate(""); setEndDate(""); setPage(0); }} className="h-10 rounded-md px-3 text-sm font-semibold text-teal-800 hover:bg-teal-50">Clear filters</button>
            <button onClick={exportAdmins} className="h-10 rounded-md border border-teal-700 px-4 text-sm font-semibold text-teal-800 hover:bg-teal-50">Export CSV</button>
          </div>
          {loading ? <p className="px-5 py-8 text-sm text-zinc-500">Loading administrator records…</p> : tab === "Administrators" ? <AdminTable admins={visibleAdmins} busy={busy} onView={setSelectedAdmin} onEdit={(admin) => { setEditingAdmin(admin); setEditName(admin.name || ""); setEditEmail(admin.email); }} onAction={doAction} />
            : <InvitationTable invitations={visibleInvitations} busy={busy} history={tab === "Invitation History"} onAction={doAction} onView={setSelectedInvitation} />}
          <Pager page={page} setPage={setPage} count={pageItems.length} />
        </> : tab === "Activity & Login History" ? <HistoryPanel activity={records.activity} loginHistory={records.loginHistory} search={search} setSearch={setSearch} startDate={startDate} setStartDate={setStartDate} endDate={endDate} setEndDate={setEndDate} />
          : tab === "Security & Sessions" ? <SecurityPanel admins={records.admins.filter((admin) => admin.role === "ADMIN")} busy={busy} onRevoke={doAction} />
            : <NotificationPanel notifications={records.notifications} onAction={notificationAction} />}
      </section>
    </section>

    {inviteOpen ? <Modal title="Invite Admin" onClose={() => setInviteOpen(false)}><p className="mb-5 text-sm text-zinc-600">An invitation link expires after 48 hours.</p><form onSubmit={submitInvite} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-medium">Email Address<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3" /></label>
      <label className="grid gap-1.5 text-sm font-medium">Name <span className="font-normal text-zinc-500">(optional)</span><input value={name} onChange={(event) => setName(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3" /></label>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}<div className="flex justify-end gap-2"><button type="button" onClick={() => setInviteOpen(false)} className="h-10 rounded-md border px-4 text-sm font-semibold">Cancel</button><button disabled={busy} className="h-10 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Sending…" : "Send Invitation"}</button></div>
    </form></Modal> : null}

    {selectedAdmin ? <Modal title="Administrator Profile" onClose={() => setSelectedAdmin(null)}><dl className="grid gap-3 text-sm sm:grid-cols-2">
      <ProfileField label="Name" value={selectedAdmin.name || "—"} /><ProfileField label="Email" value={selectedAdmin.email} /><ProfileField label="Role" value={selectedAdmin.role} /><ProfileField label="Status" value={selectedAdmin.status} /><ProfileField label="Created" value={dateLabel(selectedAdmin.created_at)} /><ProfileField label="Last Login" value={dateLabel(selectedAdmin.last_login)} />
    </dl><h3 className="mt-6 font-semibold">Recent activity</h3><ul className="mt-2 grid gap-2 text-sm text-zinc-600">{records.activity.filter((event) => event.target_user_id === selectedAdmin.user_id || event.target_email?.toLowerCase() === selectedAdmin.email.toLowerCase()).slice(0, 8).map((event) => <li key={event.id}>{dateLabel(event.created_at)} · {event.description}</li>)}{!records.activity.some((event) => event.target_user_id === selectedAdmin.user_id || event.target_email?.toLowerCase() === selectedAdmin.email.toLowerCase()) ? <li>No recorded activity.</li> : null}</ul></Modal> : null}

    {editingAdmin ? <Modal title="Edit Administrator Profile" onClose={() => setEditingAdmin(null)}><form onSubmit={submitProfile} className="grid gap-4">
      <label className="grid gap-1.5 text-sm font-medium">Name<input maxLength={120} value={editName} onChange={(event) => setEditName(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3" /></label>
      <label className="grid gap-1.5 text-sm font-medium">Email address<input required type="email" value={editEmail} onChange={(event) => setEditEmail(event.target.value)} className="h-11 rounded-md border border-zinc-300 px-3" /><span className="font-normal text-zinc-500">A changed email takes effect after confirmation.</span></label>
      {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}<div className="flex justify-end gap-2"><button type="button" onClick={() => setEditingAdmin(null)} className="h-10 rounded-md border px-4 text-sm font-semibold">Cancel</button><button disabled={busy} className="h-10 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Saving…" : "Save Profile"}</button></div>
    </form></Modal> : null}

    {selectedInvitation ? <Modal title="Invitation Details" onClose={() => setSelectedInvitation(null)}><dl className="grid gap-3 text-sm sm:grid-cols-2"><ProfileField label="Name" value={selectedInvitation.name || "—"} /><ProfileField label="Email" value={selectedInvitation.email} /><ProfileField label="Status" value={invitationStatus(selectedInvitation)} /><ProfileField label="Invited" value={dateLabel(selectedInvitation.created_at)} /><ProfileField label="Expires" value={dateLabel(selectedInvitation.expires_at)} /><ProfileField label="Accepted" value={dateLabel(selectedInvitation.accepted_at)} /></dl></Modal> : null}
  </main>;
}

function invitationStatus(invite: Invitation) {
  return invite.status === "pending" && Date.parse(invite.expires_at) <= Date.now() ? "Expired" : invite.status[0].toUpperCase() + invite.status.slice(1);
}

function AdminTable({ admins, busy, onView, onEdit, onAction }: { admins: Admin[]; busy: boolean; onView: (admin: Admin) => void; onEdit: (admin: Admin) => void; onAction: (action: string, admin: Admin) => Promise<void> }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[980px] text-left text-sm"><thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-5 py-3">Name</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Role</th><th className="px-5 py-3">Created</th><th className="px-5 py-3">Last Login</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead><tbody className="divide-y divide-zinc-100">
    {admins.map((admin) => <tr key={admin.user_id}><td className="px-5 py-4 font-medium">{admin.name || "—"}</td><td className="px-5 py-4">{admin.email}</td><td className="px-5 py-4">{admin.role === "MAIN_ADMIN" ? "MAIN ADMIN" : "ADMIN"}</td><td className="px-5 py-4">{dateLabel(admin.created_at)}</td><td className="px-5 py-4">{dateLabel(admin.last_login)}</td><td className="px-5 py-4"><Status active={admin.status === "active"} label={admin.status === "active" ? "Active" : "Inactive"} /></td><td className="px-5 py-4"><div className="flex flex-wrap gap-2">
      <details className="relative"><summary aria-label={`Actions for ${admin.email}`} className="flex size-8 cursor-pointer list-none items-center justify-center rounded border text-lg hover:bg-zinc-50">⋮</summary><div className="absolute right-0 z-20 mt-1 grid min-w-44 gap-1 rounded-lg border border-zinc-200 bg-white p-1.5 shadow-xl">
        <button onClick={() => onView(admin)} className="rounded px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-50">View Profile</button>{admin.role === "ADMIN" ? <><button onClick={() => onEdit(admin)} className="rounded px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-50">Edit Profile</button><button disabled={busy} onClick={() => void onAction(admin.status === "active" ? "deactivate" : "reactivate", admin)} className="rounded px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50">{admin.status === "active" ? "Deactivate Account" : "Activate Account"}</button>{admin.status === "active" ? <button disabled={busy} onClick={() => void onAction("send_password_reset", admin)} className="rounded px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50">Send Reset Link</button> : null}<button disabled={busy} onClick={() => void onAction("revoke_sessions", admin)} className="rounded px-3 py-2 text-left text-xs font-semibold hover:bg-zinc-50 disabled:opacity-50">Revoke All Sessions</button><button disabled={busy} onClick={() => void onAction("remove", admin)} className="rounded px-3 py-2 text-left text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50">Remove Administrator</button></> : <span className="px-3 py-2 text-xs text-zinc-500">Protected account</span>}
      </div></details>
    </div></td></tr>)}
    {!admins.length ? <tr><td colSpan={7} className="px-5 py-10 text-center text-zinc-500">No administrators match these filters.</td></tr> : null}
  </tbody></table></div>;
}

function InvitationTable({ invitations, busy, history, onAction, onView }: { invitations: Invitation[]; busy: boolean; history: boolean; onAction: (action: string, invite: Invitation) => Promise<void>; onView: (invite: Invitation) => void }) {
  return <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-zinc-50 text-xs uppercase tracking-wide text-zinc-500"><tr><th className="px-5 py-3">Invitee</th><th className="px-5 py-3">Email</th><th className="px-5 py-3">Invited</th><th className="px-5 py-3">Expires</th><th className="px-5 py-3">Accepted</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead><tbody className="divide-y divide-zinc-100">
    {invitations.map((invite) => { const status = invitationStatus(invite); const pending = status === "Pending"; return <tr key={invite.id}><td className="px-5 py-4 font-medium">{invite.name || "—"}</td><td className="px-5 py-4">{invite.email}</td><td className="px-5 py-4">{dateLabel(invite.created_at)}</td><td className="px-5 py-4">{dateLabel(invite.expires_at)}</td><td className="px-5 py-4">{dateLabel(invite.accepted_at)}</td><td className="px-5 py-4"><Status active={status === "Accepted"} label={status} /></td><td className="px-5 py-4"><div className="flex gap-2"><button onClick={() => onView(invite)} className="rounded border px-2.5 py-1.5 text-xs font-semibold">Details</button>{pending ? <><button disabled={busy} onClick={() => void onAction("resend", invite)} className="rounded border px-2.5 py-1.5 text-xs font-semibold disabled:opacity-50">Resend</button><button disabled={busy} onClick={() => void onAction("revoke", invite)} className="rounded border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:opacity-50">Revoke</button></> : history && status !== "Accepted" ? <button disabled={busy} onClick={() => void onAction("invite_again", invite)} className="rounded border border-teal-700 px-2.5 py-1.5 text-xs font-semibold text-teal-800 disabled:opacity-50">Invite Again</button> : null}</div></td></tr>; })}
    {!invitations.length ? <tr><td colSpan={7} className="px-5 py-10 text-center text-zinc-500">No invitations match these filters.</td></tr> : null}
  </tbody></table></div>;
}

function HistoryPanel({ activity, loginHistory, search, setSearch, startDate, setStartDate, endDate, setEndDate }: { activity: Activity[]; loginHistory: LoginEvent[]; search: string; setSearch: (value: string) => void; startDate: string; setStartDate: (value: string) => void; endDate: string; setEndDate: (value: string) => void }) {
  const [eventType, setEventType] = useState("all");
  const [adminFilter, setAdminFilter] = useState("all");
  const [order, setOrder] = useState("newest");
  const administrators = [...new Set([...activity.flatMap((item) => [item.actor_email, item.target_email || ""]), ...loginHistory.map((item) => item.email)].filter(Boolean))].sort();
  const matchesDate = (date: string) => (!startDate || date.slice(0, 10) >= startDate) && (!endDate || date.slice(0, 10) <= endDate);
  const filteredActivity = activity.filter((event) => (!search || `${event.description} ${event.target_email || ""} ${event.activity_type}`.toLowerCase().includes(search.toLowerCase())) && matchesDate(event.created_at) && (eventType === "all" || event.activity_type === eventType) && (adminFilter === "all" || event.actor_email === adminFilter || event.target_email === adminFilter)).sort((a, b) => order === "oldest" ? Date.parse(a.created_at) - Date.parse(b.created_at) : Date.parse(b.created_at) - Date.parse(a.created_at));
  const filteredLogins = loginHistory.filter((event) => (!search || event.email.toLowerCase().includes(search.toLowerCase())) && matchesDate(event.created_at) && (eventType === "all" || event.event_type === eventType) && (adminFilter === "all" || event.email === adminFilter)).sort((a, b) => order === "oldest" ? Date.parse(a.created_at) - Date.parse(b.created_at) : Date.parse(b.created_at) - Date.parse(a.created_at));
  const activityTypes = [...new Set([...activity.map((item) => item.activity_type), ...loginHistory.map((item) => item.event_type)])].sort();
  return <div className="grid gap-6 p-4">
    <div className="flex flex-col gap-3 sm:flex-row"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search activity or email" className="h-10 flex-1 rounded-md border border-zinc-300 px-3 text-sm" /><select aria-label="Filter activity type" value={eventType} onChange={(event) => setEventType(event.target.value)} className="h-10 rounded-md border px-2 text-sm"><option value="all">All event types</option>{activityTypes.map((type) => <option key={type} value={type}>{type.replaceAll("_", " ")}</option>)}</select><select aria-label="Filter administrator" value={adminFilter} onChange={(event) => setAdminFilter(event.target.value)} className="h-10 max-w-56 rounded-md border px-2 text-sm"><option value="all">All administrators</option>{administrators.map((admin) => <option key={admin} value={admin}>{admin}</option>)}</select><select aria-label="Sort history" value={order} onChange={(event) => setOrder(event.target.value)} className="h-10 rounded-md border px-2 text-sm"><option value="newest">Newest</option><option value="oldest">Oldest</option></select><input aria-label="From date" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="h-10 rounded-md border px-2 text-sm" /><input aria-label="To date" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="h-10 rounded-md border px-2 text-sm" /></div>
    <div><h2 className="font-semibold">Administrator activity</h2><ol className="mt-3 grid gap-3 border-l-2 border-teal-100 pl-4">{filteredActivity.map((event) => <li key={event.id} className="relative rounded-lg bg-zinc-50 p-3 before:absolute before:-left-[1.38rem] before:top-4 before:size-2 before:rounded-full before:bg-teal-700"><p className="font-medium">{event.description}</p><p className="mt-1 text-xs text-zinc-500">{event.actor_email} · {dateLabel(event.created_at)}</p></li>)}{!filteredActivity.length ? <li className="text-sm text-zinc-500">No recorded activity for these filters.</li> : null}</ol></div>
    <div><h2 className="font-semibold">Login history</h2><div className="mt-3 overflow-x-auto"><table className="w-full min-w-[620px] text-left text-sm"><thead className="bg-zinc-50 text-xs uppercase text-zinc-500"><tr><th className="px-3 py-2">Email</th><th className="px-3 py-2">Event</th><th className="px-3 py-2">Time</th><th className="px-3 py-2">Browser</th></tr></thead><tbody className="divide-y">{filteredLogins.map((event) => <tr key={event.id}><td className="px-3 py-2">{event.email}</td><td className="px-3 py-2">{event.event_type.replaceAll("_", " ")}</td><td className="px-3 py-2">{dateLabel(event.created_at)}</td><td className="max-w-xs truncate px-3 py-2">{event.user_agent || "—"}</td></tr>)}{!filteredLogins.length ? <tr><td colSpan={4} className="px-3 py-6 text-center text-zinc-500">No login records for these filters.</td></tr> : null}</tbody></table></div></div>
  </div>;
}

function SecurityPanel({ admins, busy, onRevoke }: { admins: Admin[]; busy: boolean; onRevoke: (action: string, admin: Admin) => Promise<void> }) {
  return <div className="p-5"><p className="mb-4 text-sm text-zinc-600">This integration can invalidate all sessions for an administrator. It does not expose or list raw Supabase session tokens or per-device sessions.</p><div className="grid gap-3">{admins.map((admin) => <article key={admin.user_id} className="flex flex-col justify-between gap-3 rounded-lg border p-4 sm:flex-row sm:items-center"><div><p className="font-semibold">{admin.name || admin.email}</p><p className="text-sm text-zinc-600">{admin.email} · {admin.status}</p><p className="text-xs text-zinc-500">All sessions last revoked: {dateLabel(admin.sessions_revoked_at)}</p></div><button disabled={busy} onClick={() => void onRevoke("revoke_sessions", admin)} className="h-10 rounded-md border border-red-200 px-4 text-sm font-semibold text-red-700 disabled:opacity-50">Revoke all sessions</button></article>)}</div>{!admins.length ? <p className="text-sm text-zinc-500">No ordinary administrators.</p> : null}</div>;
}

function NotificationPanel({ notifications, onAction }: { notifications: Notification[]; onAction: (action: "mark_notification_read" | "archive_notification" | "mark_all_notifications_read", notification?: Notification) => Promise<void> }) {
  const visible = notifications.filter((notification) => !notification.archived_at);
  return <div className="grid gap-3 p-4">{visible.some((item) => !item.read_at) ? <div className="flex justify-end"><button onClick={() => void onAction("mark_all_notifications_read")} className="rounded border px-3 py-2 text-xs font-semibold">Mark all as read</button></div> : null}{visible.map((notification) => <article key={notification.id} className={`rounded-lg border p-4 ${notification.read_at ? "border-zinc-200 bg-white" : "border-teal-200 bg-teal-50/60"}`}><div className="flex flex-col justify-between gap-3 sm:flex-row"><div><h3 className="font-semibold">{notification.title}</h3><p className="mt-1 text-sm text-zinc-700">{notification.message}</p><p className="mt-2 text-xs text-zinc-500">{notification.target_email ? `${notification.target_email} · ` : ""}{dateLabel(notification.created_at)}</p></div><div className="flex shrink-0 gap-2">{!notification.read_at ? <button onClick={() => void onAction("mark_notification_read", notification)} className="rounded border px-3 py-2 text-xs font-semibold">Mark as read</button> : null}<button onClick={() => void onAction("archive_notification", notification)} className="rounded border px-3 py-2 text-xs font-semibold">Archive</button></div></div></article>)}{!visible.length ? <p className="py-8 text-center text-sm text-zinc-500">No notifications. New administrator events will appear here.</p> : null}</div>;
}

function Pager({ page, setPage, count }: { page: number; setPage: (page: number) => void; count: number }) {
  const pages = Math.ceil(count / 10);
  if (pages <= 1) return null;
  return <div className="flex items-center justify-between border-t px-4 py-3 text-sm"><span>Page {page + 1} of {pages} · {count} records</span><div className="flex gap-2"><button disabled={page === 0} onClick={() => setPage(page - 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Previous</button><button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="rounded border px-3 py-1.5 disabled:opacity-40">Next</button></div></div>;
}

function Modal({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-zinc-950/50 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section role="dialog" aria-modal="true" aria-label={title} className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-start justify-between gap-4"><h2 className="text-xl font-semibold">{title}</h2><button type="button" aria-label="Close" onClick={onClose} className="rounded px-2 text-2xl leading-none text-zinc-500 hover:bg-zinc-100">×</button></div>{children}</section></div>;
}

function ProfileField({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-zinc-50 p-3"><dt className="text-xs font-semibold uppercase text-zinc-500">{label}</dt><dd className="mt-1 break-words font-medium">{value}</dd></div>;
}

function Status({ active, label }: { active: boolean; label: string }) {
  const color = label === "Pending" ? "bg-amber-50 text-amber-800 ring-amber-200" : label === "Revoked" || label === "Expired" || label === "Inactive" ? "bg-zinc-100 text-zinc-600 ring-zinc-200" : active ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-zinc-100 text-zinc-600 ring-zinc-200";
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${color}`}>{label}</span>;
}
