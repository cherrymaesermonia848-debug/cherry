import { NextRequest, NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { supabaseServer } from "@/lib";
import { requireMainAdmin } from "@/lib/admin-session";
import { AdminInvitationEmailError, sendAdminEmailChange, sendAdminInvitation } from "@/lib/admin-mailer";
import { recordAdminActivity } from "@/lib/admin-audit";
import { sendAdminPasswordReset } from "@/lib/admin-mailer";

const failure = (message: string, status = 400) => NextResponse.json({ success: false, error: message }, { status });
const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
const makeToken = () => randomBytes(32).toString("base64url");

async function findAuthUserByEmail(email: string) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabaseServer.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase());
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireMainAdmin();
  if (!auth.admin) return failure(auth.status === 401 ? "Please sign in again" : "Main Admin access is required", auth.status);

  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action as string;

    if (!action || action === "list") {
      const [{ data: admins, error: adminsError }, { data: invitations, error: invitationsError }] = await Promise.all([
        supabaseServer.from("admin_profiles").select("user_id, email, name, role, status, created_at, sessions_revoked_at").order("created_at", { ascending: true }),
        supabaseServer.from("admin_invitations").select("id, email, name, status, invited_by, created_at, expires_at, accepted_at, revoked_at").order("created_at", { ascending: false }),
      ]);
      if (adminsError || invitationsError) throw new Error("Could not load administrator records");
      await Promise.all((invitations ?? [])
        .filter((invite) => invite.status === "pending" && Date.parse(invite.expires_at) <= Date.now())
        .map((invite) => recordExpiredInvitation(invite.id, invite.email)));
      const [{ data: activity }, { data: loginHistory }, { data: notifications }, { data: recentSuccessfulLogins }] = await Promise.all([
        supabaseServer.from("admin_activity_log").select("id, actor_email, target_user_id, target_email, activity_type, description, created_at").order("created_at", { ascending: false }).limit(200),
        supabaseServer.from("admin_login_history").select("id, user_id, email, event_type, user_agent, created_at").order("created_at", { ascending: false }).limit(200),
        supabaseServer.from("admin_notifications").select("id, notification_type, title, message, target_email, read_at, archived_at, created_at").order("created_at", { ascending: false }).limit(200),
        supabaseServer.from("admin_login_history").select("user_id, created_at").eq("event_type", "login_success").not("user_id", "is", null).order("created_at", { ascending: false }).limit(10000),
      ]);
      const lastLoginByUser = new Map<string, string>();
      for (const entry of recentSuccessfulLogins ?? []) {
        if (entry.user_id && !lastLoginByUser.has(entry.user_id)) lastLoginByUser.set(entry.user_id, entry.created_at);
      }
      const adminsWithLastLogin = (admins ?? []).map((admin) => ({ ...admin, last_login: lastLoginByUser.get(admin.user_id) ?? null }));
      return NextResponse.json({ success: true, admins: adminsWithLastLogin, invitations, activity: activity ?? [], loginHistory: loginHistory ?? [], notifications: notifications ?? [] });
    }

    if (action === "invite" || action === "invite_again") {
      let email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      let name = typeof body.name === "string" ? body.name.trim().slice(0, 120) || null : null;
      if (action === "invite_again") {
        const invitationId = typeof body.id === "string" ? body.id : "";
        const { data: previous, error: previousError } = await supabaseServer.from("admin_invitations")
          .select("id, email, name, status, expires_at")
          .eq("id", invitationId)
          .maybeSingle();
        if (previousError) throw previousError;
        const expiredPending = previous?.status === "pending" && new Date(previous.expires_at).getTime() <= Date.now();
        if (!previous || (previous.status !== "revoked" && !expiredPending)) return failure("Only revoked or expired invitations can be invited again.", 409);
        email = previous.email.toLowerCase();
        name = previous.name;
        if (expiredPending) {
          const { error: expireError } = await supabaseServer.from("admin_invitations")
            .update({ status: "revoked", token_hash: null, revoked_at: new Date().toISOString() })
            .eq("id", previous.id).eq("status", "pending");
          if (expireError) throw expireError;
        }
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failure("Enter a valid email address.");
      const { data: existing, error: existingError } = await supabaseServer.from("admin_profiles").select("email").ilike("email", email).maybeSingle();
      if (existingError) throw existingError;
      if (existing) return failure("An administrator account already exists for this email.", 409);
      const { data: legacyExisting, error: legacyExistingError } = await supabaseServer.from("auth").select("email").ilike("email", email).maybeSingle();
      if (legacyExistingError) throw legacyExistingError;
      if (legacyExisting) return failure("An administrator account already exists for this email.", 409);
      if (await findAuthUserByEmail(email)) return failure("A Supabase account already exists for this email.", 409);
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
      await recordAdminActivity({ actor: auth.admin, activityType: action === "invite_again" ? "invitation_created" : "invitation_created", description: `Invitation created for ${email}.`, targetEmail: email, notifyMainAdmin: true });
      return NextResponse.json({ success: true, message: "Invitation sent." });
    }

    if (action === "resend" || action === "revoke") {
      const id = typeof body.id === "string" ? body.id : "";
      const { data: invitation, error } = await supabaseServer.from("admin_invitations").select("id, email, name, status, token_hash, expires_at").eq("id", id).maybeSingle();
      if (error || !invitation || invitation.status !== "pending") return failure("Pending invitation not found.", 404);
      if (action === "revoke") {
        const { error: updateError } = await supabaseServer.from("admin_invitations").update({ status: "revoked", token_hash: null, revoked_at: new Date().toISOString() }).eq("id", id).eq("status", "pending");
        if (updateError) throw updateError;
        await recordAdminActivity({ actor: auth.admin, activityType: "invitation_revoked", description: `Invitation revoked for ${invitation.email}.`, targetEmail: invitation.email, notifyMainAdmin: true });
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
      await recordAdminActivity({ actor: auth.admin, activityType: "invitation_resent", description: `Invitation resent to ${invitation.email}.`, targetEmail: invitation.email, notifyMainAdmin: true });
      return NextResponse.json({ success: true, message: "Invitation resent." });
    }

    if (action === "update_profile") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) || null : null;
      const nextEmail = typeof body.nextEmail === "string" ? body.nextEmail.trim().toLowerCase() : email;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) return failure("Enter a valid email address.");
      const { data: target, error: targetError } = await supabaseServer.from("admin_profiles")
        .select("user_id, email, role")
        .ilike("email", email)
        .maybeSingle();
      if (targetError) throw targetError;
      if (!target || target.role !== "ADMIN") return failure("Ordinary administrator not found.", 404);

      const emailChanged = nextEmail !== target.email.toLowerCase();
      if (emailChanged) {
        const [{ data: duplicateProfile, error: profileError }, { data: duplicateLegacy, error: legacyError }] = await Promise.all([
          supabaseServer.from("admin_profiles").select("email").ilike("email", nextEmail).neq("user_id", target.user_id).maybeSingle(),
          supabaseServer.from("auth").select("email").ilike("email", nextEmail).maybeSingle(),
        ]);
        if (profileError || legacyError) throw profileError || legacyError;
        if (duplicateProfile || duplicateLegacy || await findAuthUserByEmail(nextEmail)) return failure("An administrator or Supabase account already exists for this email.", 409);
      }

      const { error: profileUpdateError } = await supabaseServer.from("admin_profiles")
        .update({ name, updated_at: new Date().toISOString() })
        .eq("user_id", target.user_id);
      if (profileUpdateError) throw profileUpdateError;
      const { error: legacyUpdateError } = await supabaseServer.from("auth")
        .update({ name })
        .ilike("email", target.email);
      if (legacyUpdateError) throw legacyUpdateError;
      const { data: authUserResult, error: authUserError } = await supabaseServer.auth.admin.getUserById(target.user_id);
      if (authUserError || !authUserResult.user) throw authUserError || new Error("Administrator Auth account not found");
      const { error: metadataError } = await supabaseServer.auth.admin.updateUserById(target.user_id, { user_metadata: { ...authUserResult.user.user_metadata, name } });
      if (metadataError) throw metadataError;

      if (emailChanged) {
        const { error: invalidateEmailTokenError } = await supabaseServer.from("admin_email_change_tokens").update({ used_at: new Date().toISOString() }).eq("user_id", target.user_id).is("used_at", null);
        if (invalidateEmailTokenError) throw invalidateEmailTokenError;
        const token = makeToken();
        const { error: tokenError } = await supabaseServer.from("admin_email_change_tokens").insert({ user_id: target.user_id, new_email: nextEmail, token_hash: sha256(token), expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() });
        if (tokenError) throw tokenError;
        const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
        try {
          await sendAdminEmailChange(nextEmail, `${origin.replace(/\/$/, "")}/auth/confirm-admin-email?token=${encodeURIComponent(token)}`);
        } catch (deliveryError) {
          await supabaseServer.from("admin_email_change_tokens").update({ used_at: new Date().toISOString() }).eq("token_hash", sha256(token));
          throw deliveryError;
        }
      }
      await recordAdminActivity({ actor: auth.admin, activityType: "administrator_profile_updated", description: `Administrator profile updated for ${target.email}${emailChanged ? `; email verification sent to ${nextEmail}` : ""}.`, targetUserId: target.user_id, targetEmail: target.email, notifyMainAdmin: true });
      return NextResponse.json({ success: true, message: emailChanged ? "Profile updated. Confirm the new email address to finish the change." : "Administrator profile updated." });
    }

    if (action === "send_password_reset") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const { data: target, error } = await supabaseServer.from("admin_profiles").select("user_id, email, role, status").ilike("email", email).maybeSingle();
      if (error) throw error;
      if (!target || target.role !== "ADMIN") return failure("Ordinary administrator not found.", 404);
      const { error: invalidateResetError } = await supabaseServer.from("admin_password_resets").update({ used_at: new Date().toISOString() }).eq("user_id", target.user_id).is("used_at", null);
      if (invalidateResetError) throw invalidateResetError;
      const token = makeToken();
      const { error: insertError } = await supabaseServer.from("admin_password_resets").insert({ user_id: target.user_id, token_hash: sha256(token), expires_at: new Date(Date.now() + 30 * 60 * 1000).toISOString() });
      if (insertError) throw insertError;
      const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
      try {
        await sendAdminPasswordReset(target.email, `${origin.replace(/\/$/, "")}/auth/reset-password?token=${encodeURIComponent(token)}`);
      } catch (deliveryError) {
        await supabaseServer.from("admin_password_resets").update({ used_at: new Date().toISOString() }).eq("token_hash", sha256(token));
        throw deliveryError;
      }
      await recordAdminActivity({ actor: auth.admin, activityType: "password_reset_requested", description: `Password reset link sent for ${target.email}.`, targetUserId: target.user_id, targetEmail: target.email, notifyMainAdmin: true });
      return NextResponse.json({ success: true, message: "Password reset email sent." });
    }

    if (action === "revoke_sessions") {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const { data: target, error } = await supabaseServer.from("admin_profiles").select("user_id, email, role").ilike("email", email).maybeSingle();
      if (error) throw error;
      if (!target || target.role !== "ADMIN") return failure("Ordinary administrator not found.", 404);
      const revokedAt = new Date().toISOString();
      const { error: revokeError } = await supabaseServer.from("admin_profiles").update({ sessions_revoked_at: revokedAt }).eq("user_id", target.user_id);
      if (revokeError) throw revokeError;
      await recordAdminActivity({ actor: auth.admin, activityType: "administrator_sessions_revoked", description: `All sessions revoked for ${target.email}.`, targetUserId: target.user_id, targetEmail: target.email, notifyMainAdmin: true });
      return NextResponse.json({ success: true, message: "All sessions for this administrator have been revoked." });
    }

    if (action === "mark_notification_read" || action === "archive_notification") {
      const id = typeof body.id === "string" ? body.id : "";
      const changes = action === "mark_notification_read"
        ? { read_at: new Date().toISOString() }
        : { archived_at: new Date().toISOString(), read_at: new Date().toISOString() };
      const { error } = await supabaseServer.from("admin_notifications").update(changes).eq("id", id);
      if (error) throw error;
      return NextResponse.json({ success: true, message: "Notification updated." });
    }

    if (action === "mark_all_notifications_read") {
      const { error } = await supabaseServer.from("admin_notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
      if (error) throw error;
      return NextResponse.json({ success: true, message: "All notifications marked as read." });
    }

    if (["deactivate", "reactivate", "remove"].includes(action)) {
      const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
      const { data: target, error } = await supabaseServer.from("admin_profiles").select("user_id, email, role").ilike("email", email).maybeSingle();
      if (error || !target) return failure("Administrator not found.", 404);
      if (target.role === "MAIN_ADMIN" || target.email.toLowerCase() === auth.admin.email.toLowerCase()) return failure("Main Admin accounts cannot be changed here.", 403);
      if (action === "remove") {
        const { data: disabled, error: disableError } = await supabaseServer.rpc("set_admin_profile_status", { p_user_id: target.user_id, p_status: "inactive" });
        if (disableError || !disabled) throw new Error("Could not disable administrator before removal");
        await recordAdminActivity({ actor: auth.admin, activityType: "administrator_removal_started", description: `Administrator removal started for ${target.email}.`, targetUserId: target.user_id, targetEmail: target.email, notifyMainAdmin: true });
        const { error: removeError } = await supabaseServer.auth.admin.deleteUser(target.user_id);
        if (removeError) throw removeError;
        const { error: legacyRemoveError } = await supabaseServer.from("auth").delete().ilike("email", target.email);
        if (legacyRemoveError) throw legacyRemoveError;
        await recordAdminActivity({ actor: auth.admin, activityType: "administrator_removed", description: `Administrator removed: ${target.email}.`, targetEmail: target.email, notifyMainAdmin: true });
      } else {
        const { error: updateError } = await supabaseServer.rpc("set_admin_profile_status", {
          p_user_id: target.user_id,
          p_status: action === "deactivate" ? "inactive" : "active",
        });
        if (updateError) throw updateError;
        if (action === "deactivate") {
          const { error: sessionsError } = await supabaseServer.from("admin_profiles")
            .update({ sessions_revoked_at: new Date().toISOString() })
            .eq("user_id", target.user_id);
          if (sessionsError) throw sessionsError;
        }
      }
      if (action !== "remove") await recordAdminActivity({
        actor: auth.admin,
        activityType: action === "remove" ? "administrator_removed" : action === "deactivate" ? "administrator_deactivated" : "administrator_activated",
        description: `${action === "remove" ? "Administrator removed" : action === "deactivate" ? "Administrator deactivated" : "Administrator activated"}: ${target.email}.`,
        targetUserId: target.user_id,
        targetEmail: target.email,
        notifyMainAdmin: true,
      });
      return NextResponse.json({ success: true, message: action === "remove" ? "Administrator access removed." : `Administrator ${action === "deactivate" ? "deactivated" : "reactivated"}.` });
    }

    return failure("Unknown administrator management action.");
  } catch (error) {
    console.error("Admin management request failed", safeErrorDetails(error));
    if (error instanceof AdminInvitationEmailError) return failure(error.message, 502);
    return failure(error instanceof Error && error.message.includes("Email delivery")
      ? error.message
      : "Administrator management could not be completed.", 500);
  }
}

async function recordExpiredInvitation(id: string, email: string) {
  const dedupeKey = sha256(`invitation-expired:${id}`);
  const description = `Administrator invitation expired for ${email}.`;
  const { error: activityError } = await supabaseServer.from("admin_activity_log").insert({
    actor_user_id: null,
    actor_email: "system",
    target_email: email,
    activity_type: "invitation_expired",
    description,
    dedupe_key: dedupeKey,
  });
  if (activityError && activityError.code !== "23505") console.error("Expired invitation activity record failed", { code: activityError.code || "unknown" });
  const { error: notificationError } = await supabaseServer.from("admin_notifications").insert({
    notification_type: "invitation_expired",
    title: "Administrator invitation expired",
    message: description,
    target_email: email,
    dedupe_key: dedupeKey,
  });
  if (notificationError && notificationError.code !== "23505") console.error("Expired invitation notification failed", { code: notificationError.code || "unknown" });
}

function safeErrorDetails(error: unknown) {
  if (!error || typeof error !== "object") return { errorType: "UnknownError" };
  const detail = error as { name?: unknown; code?: unknown; status?: unknown };
  return {
    errorType: typeof detail.name === "string" ? detail.name : "Error",
    ...(typeof detail.code === "string" ? { code: detail.code } : {}),
    ...(typeof detail.status === "number" ? { status: detail.status } : {}),
  };
}
