import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import { recordSystemAdminActivity } from "@/lib/admin-audit";

const failure = (message: string, status = 400) => NextResponse.json({ success: false, error: message }, { status });
const sha256 = (token: string) => createHash("sha256").update(token).digest("hex");

export async function POST(request: NextRequest) {
  const parsed = await request.json().catch(() => null);
  const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  const token = typeof body.token === "string" ? body.token : "";
  if (token.length < 30 || token.length > 200) return failure("This email confirmation link is invalid or expired.", 404);

  const { data, error } = await supabaseServer.rpc("consume_admin_email_change", { p_token_hash: sha256(token) });
  const change = Array.isArray(data) ? data[0] : null;
  if (error || !change?.user_id || typeof change.new_email !== "string") return failure("This email confirmation link is invalid or expired.", 404);

  const { error: updateError } = await supabaseServer.auth.admin.updateUserById(change.user_id, { email: change.new_email, email_confirm: true });
  if (updateError) return failure("The email address could not be updated. Ask the Main Admin to send a new confirmation.", 409);

  await recordSystemAdminActivity({
    activityType: "administrator_email_changed",
    description: `Administrator email address confirmed as ${change.new_email}.`,
    targetUserId: change.user_id,
    targetEmail: change.new_email,
  });
  return NextResponse.json({ success: true, message: "Email address confirmed and updated. You can sign in with the new address." });
}
