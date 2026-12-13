import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/admin-session";

export async function POST() {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ success: false, error: "UnAuth" }, { status: 401 });
  return NextResponse.json({ success: true, user: admin });
}
