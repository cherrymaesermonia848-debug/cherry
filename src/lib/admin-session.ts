import supabaseServer from "@/lib/supabase-server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type AdminSession = {
  user_id: string;
  email: string;
  name: string | null;
  role: "MAIN_ADMIN" | "ADMIN";
  status: "active" | "inactive";
  sessions_revoked_at: string | null;
};

function isSessionsRevocationColumnMissing(error: unknown) {
  if (!error || typeof error !== "object") return false;
  const detail = error as { code?: unknown; message?: unknown; details?: unknown };
  const code = typeof detail.code === "string" ? detail.code : "";
  const message = `${typeof detail.message === "string" ? detail.message : ""} ${typeof detail.details === "string" ? detail.details : ""}`;
  return (code === "42703" || code === "PGRST204")
    && message.includes("sessions_revoked_at");
}

export async function getAdminSession(): Promise<AdminSession | null> {
  const supabase = await createSupabaseServerClient();
  try {
    const { data: claims, error: claimsError } = await supabase.auth.getClaims();
    const jwtClaims = claims?.claims;
    const userId = jwtClaims?.sub;
    if (claimsError || typeof userId !== "string") return null;

    let { data, error } = await supabaseServer
      .from("admin_profiles")
      .select("user_id, email, name, role, status, sessions_revoked_at")
      .eq("user_id", userId)
      .maybeSingle();
    // Keep active Supabase Auth sessions working during staggered deployments.
    // The revocation column is enforced as soon as the additive migration is
    // present; before then, retry with the pre-migration profile columns.
    if (error && isSessionsRevocationColumnMissing(error)) {
      const fallback = await supabaseServer
        .from("admin_profiles")
        .select("user_id, email, name, role, status")
        .eq("user_id", userId)
        .maybeSingle();
      data = fallback.data ? { ...fallback.data, sessions_revoked_at: null } : null;
      error = fallback.error;
    }
    if (error || !data || data.status !== "active") return null;
    if (data.role !== "MAIN_ADMIN" && data.role !== "ADMIN") return null;
    const issuedAt = jwtClaims?.iat;
    if (data.sessions_revoked_at && typeof issuedAt === "number"
      && issuedAt <= Math.floor(new Date(data.sessions_revoked_at).getTime() / 1000)) return null;
    return data as AdminSession;
  } catch {
    return null;
  }
}

export async function requireMainAdmin() {
  const admin = await getAdminSession();
  if (!admin) return { admin: null, status: 401 as const };
  if (admin.role !== "MAIN_ADMIN") return { admin: null, status: 403 as const };
  return { admin, status: 200 as const };
}
