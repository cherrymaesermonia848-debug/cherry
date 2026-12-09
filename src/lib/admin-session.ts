import { cookies } from "next/headers";
import jwt from "jsonwebtoken";
import supabaseServer from "@/lib/supabase-server";

export type AdminSession = {
  email: string;
  name: string | null;
  role: "MAIN_ADMIN" | "ADMIN";
  status: "active" | "inactive";
};

export async function getAdminSession(): Promise<AdminSession | null> {
  const token = (await cookies()).get("token")?.value;
  const secret = process.env.JWT_SECRET;
  if (!token || !secret) return null;
  try {
    const decoded = jwt.verify(token, secret);
    if (typeof decoded !== "object" || typeof decoded.email !== "string") return null;
    const { data, error } = await supabaseServer
      .from("auth")
      .select("email, name, role, status")
      .eq("email", decoded.email)
      .maybeSingle();
    if (error || !data || data.status !== "active") return null;
    if (data.role !== "MAIN_ADMIN" && data.role !== "ADMIN") return null;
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
