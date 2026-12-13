import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import supabaseServer from "@/lib/supabase-server";
import { getAdminSession } from "@/lib/admin-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ success: false, error: "Please sign in again" }, { status: 401 });

  const parsed = await request.json().catch(() => null);
  const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
  const password = typeof body.password === "string" ? body.password : "";
  const confirmPassword = typeof body.c_password === "string" ? body.c_password : "";

  if (password !== confirmPassword) return NextResponse.json({ success: false, error: "Password Not Match" }, { status: 400 });
  if (password.length < 8) return NextResponse.json({ success: false, error: "Password must contain at least 8 characters" }, { status: 400 });

  const { data: legacyAccount, error: legacyReadError } = await supabaseServer
    .from("auth")
    .select("passwd")
    .ilike("email", admin.email)
    .maybeSingle();
  if (legacyReadError || !legacyAccount) {
    return NextResponse.json({ success: false, error: "Password could not be updated" }, { status: 500 });
  }

  const legacyPasswordHash = await bcrypt.hash(password, 12);
  const { error: legacyUpdateError } = await supabaseServer
    .from("auth")
    .update({ passwd: legacyPasswordHash })
    .ilike("email", admin.email);
  if (legacyUpdateError) return NextResponse.json({ success: false, error: "Password could not be updated" }, { status: 500 });

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    const { error: rollbackError } = await supabaseServer
      .from("auth")
      .update({ passwd: legacyAccount.passwd })
      .ilike("email", admin.email);
    if (rollbackError) console.error("Legacy password rollback failed after Auth update error");
    return NextResponse.json({ success: false, error: "Password could not be updated" }, { status: 400 });
  }

  return NextResponse.json({ success: true, message: "Password updated successfully" });
}
