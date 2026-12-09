import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { supabaseServer } from "@/lib";

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const bearer = auth.startsWith("Bearer ") ? auth.slice(7) : null;
  const cookieToken = (await cookies()).get("token")?.value;
  const token = bearer || cookieToken;

  if (!token) return NextResponse.json({ success: false, error: "UnAuth" }, { status: 403 });

  try {
    const secret = process.env.JWT_SECRET;
    if (!secret) return NextResponse.json({ success: false, error: "Authentication is not configured" }, { status: 500 });
    const decoded = jwt.verify(token, secret);
    if (typeof decoded !== "object" || !decoded.email) throw new Error("Invalid session");
    const { data, error } = await supabaseServer.from("auth").select("email, role, status, name").eq("email", decoded.email).maybeSingle();
    if (error || !data || data.status !== "active") return NextResponse.json({ success: false, error: "UnAuth" }, { status: 401 });
    return NextResponse.json({ success: true, user: data }, { status: 200 });
  } catch {
    return NextResponse.json({ success: false, error: "UnAuth" }, { status: 401 });
  }
}
