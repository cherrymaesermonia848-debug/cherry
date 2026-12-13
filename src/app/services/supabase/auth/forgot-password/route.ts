import { createHash, randomBytes } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { getClientIp } from "@/lib/rate_limit";
import { sendAdminPasswordReset } from "@/lib/admin-mailer";
import { recordSystemAdminActivity } from "@/lib/admin-audit";

const genericMessage = "If an active administrator account matches that email, a reset link will be sent shortly.";
const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");

export async function POST(request: NextRequest) {
  const bucketKey = sha256(`admin-password-reset:${getClientIp(request)}`);
  const { data: limitResult, error: limitError } = await supabaseServer.rpc("check_admin_password_reset_rate_limit", {
    p_bucket_key: bucketKey,
    p_window_seconds: 15 * 60,
    p_max_requests: 5,
  });
  const limit = Array.isArray(limitResult) ? limitResult[0] : null;
  if (limitError || !limit) {
    console.error("Password reset rate limit check failed", { code: limitError?.code || "unknown" });
    return NextResponse.json({ success: false, error: "Password reset is temporarily unavailable." }, { status: 503 });
  }
  if (!limit.allowed) {
    return NextResponse.json({ success: false, error: "Too many requests. Please try again later." }, {
      status: 429,
      headers: { "Retry-After": String(Math.max(1, limit.retry_after_seconds)) },
    });
  }

  const parsed = await request.json().catch(() => null);
  const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ success: false, error: "Enter a valid email address." }, { status: 400 });

  const { data: profile } = await supabaseServer.from("admin_profiles")
    .select("user_id, email, status")
    .ilike("email", email)
    .maybeSingle();
  if (!profile) return NextResponse.json({ success: true, message: genericMessage });

  const now = new Date();
  const { error: invalidateError } = await supabaseServer.from("admin_password_resets")
    .update({ used_at: now.toISOString() })
    .eq("user_id", profile.user_id)
    .is("used_at", null);
  if (invalidateError) {
    console.error("Existing admin password reset links could not be invalidated", { code: invalidateError.code || "unknown" });
    return NextResponse.json({ success: true, message: genericMessage });
  }

  const token = randomBytes(32).toString("base64url");
  const { error: insertError } = await supabaseServer.from("admin_password_resets").insert({
    user_id: profile.user_id,
    token_hash: sha256(token),
    expires_at: new Date(now.getTime() + 30 * 60 * 1000).toISOString(),
  });
  if (insertError) {
    console.error("Admin password reset request failed", { code: insertError.code || "unknown" });
    return NextResponse.json({ success: true, message: genericMessage });
  }

  const origin = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const resetUrl = `${origin.replace(/\/$/, "")}/auth/reset-password?token=${encodeURIComponent(token)}`;
  try {
    await sendAdminPasswordReset(profile.email, resetUrl);
    await recordSystemAdminActivity({
      activityType: "password_reset_requested",
      description: `Password reset requested for ${profile.email}.`,
      targetUserId: profile.user_id,
      targetEmail: profile.email,
    });
  } catch (error) {
    console.error("Admin password reset email could not be sent", { errorType: error instanceof Error ? error.name : "UnknownError" });
  }
  return NextResponse.json({ success: true, message: genericMessage });
}
