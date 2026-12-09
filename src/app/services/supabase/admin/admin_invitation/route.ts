import { NextRequest, NextResponse } from "next/server";
import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import { supabaseServer } from "@/lib";

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const failure = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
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
    const passwordHash = await bcrypt.hash(password, 12);
    const { data, error } = await supabaseServer.rpc("accept_admin_invitation", {
      p_token_hash: tokenHash(token), p_password_hash: passwordHash, p_name: name || null,
    });
    if (error) return failure(error.message.includes("invalid, expired") ? "This invitation is invalid or has expired." : error.message.includes("already exists") ? "An administrator already exists for this email." : "Account setup could not be completed.", 400);
    return NextResponse.json({ success: true, message: "Your administrator account is ready. You can now sign in." });
  } catch (error) {
    console.error("Admin invitation error:", error);
    return failure("Account setup could not be completed.", 500);
  }
}
