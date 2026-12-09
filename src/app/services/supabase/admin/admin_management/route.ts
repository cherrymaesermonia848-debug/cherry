import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { supabaseServer } from "@/lib";
import { requireMainAdmin } from "@/lib/admin-session";
import { sendAdminInvitation } from "@/lib/admin-mailer";

const failure = (message: string, status = 400) => NextResponse.json({ success: false, error: message }, { status });
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const makeToken = () => randomBytes(32).toString("base64url");

export async function POST(request: NextRequest) {
  const auth = await requireMainAdmin();
  if (!auth.admin) return failure(auth.status === 401 ? "Please sign in again" : "Main Admin access is required", auth.status);

  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action as string;

    if (!action || action === "list") {
      const [{ data: admins, error: adminsError }, { data: invitations, error: invitationsError }] = await Promise.all([
        supabaseServer.from("auth").select("email, name, role, status, created_at").order("created_at", { ascending: true }),
        supabaseServer.from("admin_invitations").select("id, email, name, status, invited_by, created_at, expires_at, accepted_at, revoked_at").order("created_at", { ascending: false }),
      ]);
      if (adminsError || invitationsError) throw new Error("Could not load administrator records");
      return NextResponse.json({ success: true, admins, invitations });
    }

    if (action === "invite") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) || null : null;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure("Enter a valid email address.");
      const { data: existing, error: existingError } = await supabaseServer.from("auth").select("email").ilike("email", email).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return failure("An administrator account already exists for this email.", 409);
      const { error: expireError } = await supabaseServer.from("admin_invitations").update({ status: "revoked", token_hash: null, revoked_at: new Date().toISOString() }).ilike("email", email).eq("status", "pending").lte("expires_at", new Date().toISOString());
      if (expireError) throw expireError;
      const { data: pending } = await supabaseServer.from("admin_invitations").select("id").ilike("email", email).eq("status", "pending").maybeSingle();
      if (pending) return failure("An invitation is already pending for this email.", 409);
      const token = makeToken();
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const { data: invitation, error } = await supabaseServer.from("admin_invitations").insert({
        email, name, token_hash: sha256(token), status: "pending", invited_by: auth.admin.email, expires_at: expiresAt,
      }).select("id").single();
      if (error || !invitation) return failure("Could not create the invitation. Check for a duplicate pending invitation.", 409);
      const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
      const invitationUrl = `${origin.replace(/\/$/, "")}/admin/accept-invitation?token=${encodeURIComponent(token)}`;
      try {
        await sendAdminInvitation(email, name, invitationUrl);
      } catch (emailError) {
        await supabaseServer.from("admin_invitations").update({ status: "revoked", token_hash: null, revoked_at: new Date().toISOString() }).eq("id", invitation.id);
        throw emailError;
      }
      return NextResponse.json({ success: true, message: "Invitation sent." });
    }

    if (action === "resend" || action === "revoke") {
      const id = typeof body.id === "string" ? body.id : "";
      const { data: invitation, error } = await supabaseServer.from("admin_invitations").select("id, email, name, status, token_hash, expires_at").eq("id", id).maybeSingle();
      if (error || !invitation || invitation.status !== "pending") return failure("Pending invitation not found.", 404);
      if (action === "revoke") {
        const { error: updateError } = await supabaseServer.from("admin_invitations").update({ status: "revoked", token_hash: null, revoked_at: new Date().toISOString() }).eq("id", id).eq("status", "pending");
        if (updateError) throw updateError;
        return NextResponse.json({ success: true, message: "Invitation revoked." });
      }
      const token = makeToken();
      const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000).toISOString();
      const { error: updateError } = await supabaseServer.from("admin_invitations").update({ token_hash: sha256(token), expires_at: expiresAt }).eq("id", id).eq("status", "pending");
      if (updateError) throw updateError;
      const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
      try {
        await sendAdminInvitation(invitation.email, invitation.name, `${origin.replace(/\/$/, "")}/admin/accept-invitation?token=${encodeURIComponent(token)}`);
      } catch (emailError) {
        await supabaseServer.from("admin_invitations").update({ token_hash: invitation.token_hash, expires_at: invitation.expires_at }).eq("id", id).eq("status", "pending");
        throw emailError;
      }
      return NextResponse.json({ success: true, message: "Invitation resent." });
    }

    if (["deactivate", "reactivate", "remove"].includes(action)) {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const { data: target, error } = await supabaseServer.from("auth").select("email, role").ilike("email", email).maybeSingle();
      if (error || !target) return failure("Administrator not found.", 404);
      if (target.role === "MAIN_ADMIN" || target.email.toLowerCase() === auth.admin.email.toLowerCase()) return failure("Main Admin accounts cannot be changed here.", 403);
      if (action === "remove") {
        const { error: removeError } = await supabaseServer.from("auth").delete().eq("email", target.email);
        if (removeError) throw removeError;
      } else {
        const { error: updateError } = await supabaseServer.from("auth").update({ status: action === "deactivate" ? "inactive" : "active" }).eq("email", target.email);
        if (updateError) throw updateError;
      }
      return NextResponse.json({ success: true, message: action === "remove" ? "Administrator access removed." : `Administrator ${action === "deactivate" ? "deactivated" : "reactivated"}.` });
    }

    return failure("Unknown administrator management action.");
  } catch (error) {
    console.error("Admin management error:", error);
    return failure(error instanceof Error && error.message.includes("Email delivery") ? error.message : "Administrator management could not be completed.", 500);
  }
}
