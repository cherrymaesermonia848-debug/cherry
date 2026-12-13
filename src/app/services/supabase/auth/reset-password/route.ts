import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { getClientIp } from "@/lib/rate_limit";
import { recordSystemAdminActivity } from "@/lib/admin-audit";

const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");
const failure = (message: string, status = 400) => NextResponse.json({ success: false, error: message }, { status });

export async function POST(request: NextRequest) {
  const rateKey = sha256(`admin-password-complete:${getClientIp(request)}`);
  const { data: rateResult, error: rateError } = await supabaseServer.rpc("check_admin_password_reset_rate_limit", {
    p_bucket_key: rateKey,
    p_window_seconds: 15 * 60,
    p_max_requests: 10,
  });
  const rate = Array.isArray(rateResult) ? rateResult[0] : null;
  if (rateError || !rate) return failure("Password reset is temporarily unavailable.", 503);
  if (!rate.allowed) return NextResponse.json({ success: false, error: "Too many requests. Please try again later." }, { status: 429, headers: { "Retry-After": String(Math.max(1, rate.retry_after_seconds)) } });

  const parsed = await request.json().catch(() => null);
  const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  const token = typeof body.token === "string" ? body.token : "";
  if (token.length < 30 || token.length > 200) return failure("This reset link is invalid or expired.", 404);
  const tokenHash = sha256(token);

  const { data: reset, error: resetError } = await supabaseServer.from("admin_password_resets")
    .select("user_id, expires_at, used_at")
    .eq("token_hash", tokenHash)
    .maybeSingle();
  if (resetError || !reset || reset.used_at || new Date(reset.expires_at).getTime() <= Date.now()) {
    return failure("This reset link is invalid or expired.", 404);
  }

  if (body.action === "inspect") return NextResponse.json({ success: true });
  if (body.action !== "reset") return failure("Unknown password reset action.");
  const password = typeof body.password === "string" ? body.password : "";
  const confirmPassword = typeof body.confirmPassword === "string" ? body.confirmPassword : "";
  if (password.length < 8) return failure("Password must contain at least 8 characters.");
  if (password !== confirmPassword) return failure("Passwords do not match.");

  const { data: profile, error: profileError } = await supabaseServer.from("admin_profiles")
    .select("user_id, email, status")
    .eq("user_id", reset.user_id)
    .maybeSingle();
  if (profileError || !profile) return failure("This reset link is invalid or expired.", 404);

  const { data: consumedUserId, error: consumeError } = await supabaseServer.rpc("consume_admin_password_reset", { p_token_hash: tokenHash });
  if (consumeError || consumedUserId !== profile.user_id) return failure("This reset link is invalid or expired.", 404);

  const { data: legacyAccount, error: legacyReadError } = await supabaseServer.from("auth")
    .select("passwd")
    .ilike("email", profile.email)
    .maybeSingle();
  if (legacyReadError) return failure("Password could not be updated. Request a new reset link.", 500);

  const newHash = await bcrypt.hash(password, 12);
  if (legacyAccount) {
    const { error } = await supabaseServer.from("auth").update({ passwd: newHash }).ilike("email", profile.email);
    if (error) return failure("Password could not be updated. Request a new reset link.", 500);
  }

  const { error: authError } = await supabaseServer.auth.admin.updateUserById(profile.user_id, { password });
  if (authError) {
    if (legacyAccount) {
      const { error: rollbackError } = await supabaseServer.from("auth").update({ passwd: legacyAccount.passwd }).ilike("email", profile.email);
      if (rollbackError) console.error("Legacy password rollback failed after reset error", { code: rollbackError.code || "unknown" });
    }
    return failure("Password could not be updated. Request a new reset link.", 500);
  }

  // The cutoff is checked against each authenticated request's signed iat.
  // Account status is deliberately left unchanged, including inactive status.
  const { error: sessionError } = await supabaseServer.from("admin_profiles")
    .update({ sessions_revoked_at: new Date().toISOString() })
    .eq("user_id", profile.user_id);
  if (sessionError) console.error("Admin sessions could not be revoked after reset", { code: sessionError.code || "unknown" });

  await recordSystemAdminActivity({
    activityType: "password_changed",
    description: `Password reset completed for ${profile.email}.`,
    targetUserId: profile.user_id,
    targetEmail: profile.email,
  });
  return NextResponse.json({ success: true, message: "Password updated. Sign in with your new password." });
}
