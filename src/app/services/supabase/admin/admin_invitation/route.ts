import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import { supabaseServer } from "@/lib";
import { recordSystemAdminActivity } from "@/lib/admin-audit";

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const failure = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

async function findInvitationUser(email: string, invitationId: string) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabaseServer.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const user = data.users.find((candidate) =>
      candidate.email?.toLowerCase() === email.toLowerCase()
      && candidate.app_metadata?.admin_invitation_id === invitationId,
    );
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await request.json().catch(() => null);
    const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
    const token = typeof body.token === "string" ? body.token : "";
    if (token.length < 30 || token.length > 200) return failure("This invitation link is invalid.");

    if (body.action === "inspect") {
      const { data, error } = await supabaseServer.from("admin_invitations")
        .select("email, name, expires_at, status, accepted_at, revoked_at")
        .eq("token_hash", tokenHash(token)).maybeSingle();
      if (error || !data || data.status !== "pending" || data.accepted_at || data.revoked_at || new Date(data.expires_at).getTime() <= Date.now()) {
        return failure("This invitation is invalid or has expired.", 404);
      }
      return NextResponse.json({ success: true, invitation: { email: data.email, name: data.name, expires_at: data.expires_at } });
    }

    if (body.action !== "accept") return failure("Unknown invitation action.");
    const password = typeof body.password === "string" ? body.password : "";
    const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    if (password.length < 8) return failure("Password must contain at least 8 characters.");
    if (password !== confirmPassword) return failure("Passwords do not match.");

    const hashedToken = tokenHash(token);
    const { data: invitation, error: invitationError } = await supabaseServer
      .from("admin_invitations")
      .select("id, email, name, status, expires_at")
      .eq("token_hash", hashedToken)
      .maybeSingle();

    if (invitationError || !invitation) return failure("This invitation is invalid or has expired.", 404);
    if (invitation.status !== "pending" || new Date(invitation.expires_at).getTime() <= Date.now()) {
      return failure("This invitation is invalid or has expired.", 404);
    }

    let user = await findInvitationUser(invitation.email, invitation.id);

    if (!user) {
      const { data, error } = await supabaseServer.auth.admin.createUser({
        email: invitation.email,
        password,
        email_confirm: true,
        user_metadata: { name: name || invitation.name },
        app_metadata: { admin_invitation_id: invitation.id },
      });

      if (error || !data.user) {
        // Recover a request that created the Auth account but failed before
        // completing the profile/invitation transaction.
        user = await findInvitationUser(invitation.email, invitation.id);
        if (!user) {
          return failure(error?.message.toLowerCase().includes("already")
            ? "A Supabase account already exists for this email. Contact the Main Admin."
            : "Account setup could not be completed.", error?.message.toLowerCase().includes("already") ? 409 : 400);
        }
      } else {
        user = data.user;
      }
    } else {
      const { error } = await supabaseServer.auth.admin.updateUserById(user.id, { password });
      if (error) return failure("Account setup could not be completed.", 400);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const { error } = await supabaseServer.rpc("complete_admin_invitation", {
      p_token_hash: hashedToken,
      p_auth_user_id: user.id,
      p_name: name || invitation.name,
      p_password_hash: passwordHash,
    });
    if (error) return failure(error.message.toLowerCase().includes("invalid") || error.message.toLowerCase().includes("expired")
      ? "This invitation is invalid or has expired."
      : "Account setup could not be completed.", 400);

    await recordSystemAdminActivity({
      activityType: "invitation_accepted",
      description: `Administrator invitation accepted for ${invitation.email}.`,
      targetUserId: user.id,
      targetEmail: invitation.email,
    });
    return NextResponse.json({ success: true, message: "Your administrator account is ready. You can now sign in." });
  } catch (error) {
    console.error("Admin invitation request failed", safeErrorDetails(error));
    return failure("Account setup could not be completed.", 500);
  }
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
