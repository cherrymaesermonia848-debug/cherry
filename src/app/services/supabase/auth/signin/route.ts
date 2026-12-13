import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcrypt";
import { supabaseServer } from "@/lib";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { recordAdminLogin } from "@/lib/admin-audit";

async function findAuthUser(email: string) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabaseServer.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    const user = data.users.find((candidate) => candidate.email?.toLowerCase() === email.toLowerCase());
    if (user) return user;
    if (data.users.length < 1000) return null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const parsed = await request.json().catch(() => null);
    const body = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : {};
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "Email and password are required" }, { status: 400 });
    }

    const supabase = await createSupabaseServerClient();
    let { data, error } = await supabase.auth.signInWithPassword({ email, password });

    // For accounts retained during the migration, permit a one-time password
    // upgrade only when the submitted password matches the old bcrypt hash.
    if (error && (error.code === "invalid_credentials" || error.status === 400)) {
      const authUser = await findAuthUser(email);
      if (authUser?.email_confirmed_at) {
        const [{ data: legacyAdmin }, { data: profile }] = await Promise.all([
          supabaseServer.from("auth").select("email, passwd, role, status").ilike("email", email).maybeSingle(),
          supabaseServer.from("admin_profiles").select("role, status").eq("user_id", authUser.id).maybeSingle(),
        ]);

        const validAdmin = legacyAdmin
          && profile
          && legacyAdmin.status === "active"
          && profile.status === "active"
          && legacyAdmin.role === profile.role
          && (profile.role === "MAIN_ADMIN" || profile.role === "ADMIN");

        if (validAdmin && await bcrypt.compare(password, legacyAdmin.passwd)) {
          const { error: updateError } = await supabaseServer.auth.admin.updateUserById(authUser.id, { password });
          if (!updateError) {
            const migratedSignIn = await supabase.auth.signInWithPassword({ email, password });
            data = migratedSignIn.data;
            error = migratedSignIn.error;
          }
        }
      }
    }

    if (error || !data.user) {
      await recordAdminLogin({ email, eventType: "login_failed", userAgent: request.headers.get("user-agent") });
      return NextResponse.json({ success: false, error: "Invalid email or password" }, { status: 401 });
    }

    const { data: profile, error: profileError } = await supabaseServer
      .from("admin_profiles")
      .select("email, role, status")
      .eq("user_id", data.user.id)
      .maybeSingle();

    if (profileError || !profile || profile.status !== "active" || !["MAIN_ADMIN", "ADMIN"].includes(profile.role)) {
      await supabase.auth.signOut({ scope: "local" });
      await recordAdminLogin({ email: profile?.email ?? email, userId: data.user.id, eventType: "login_failed", userAgent: request.headers.get("user-agent") });
      return NextResponse.json({ success: false, error: "This account is not authorized or is inactive" }, { status: 403 });
    }

    await recordAdminLogin({ email: profile.email, userId: data.user.id, eventType: "login_success", userAgent: request.headers.get("user-agent") });

    return NextResponse.json({
      success: true,
      message: "Logged in",
      user: { email: profile.email, role: profile.role },
    });
  } catch {
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }
}
