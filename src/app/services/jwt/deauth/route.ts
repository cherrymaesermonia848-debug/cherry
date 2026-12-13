import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getAdminSession } from "@/lib/admin-session";
import { recordAdminLogin } from "@/lib/admin-audit";

export async function POST() {
  const admin = await getAdminSession();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) return NextResponse.json({ success: false, error: "Could not sign out" }, { status: 500 });
  if (admin) await recordAdminLogin({ email: admin.email, userId: admin.user_id, eventType: "logout" });
  return NextResponse.json({ success: true, message: "Logged out" });
}
