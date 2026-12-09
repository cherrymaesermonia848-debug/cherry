import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import bcrypt from "bcrypt";
import { getAdminSession } from "@/lib/admin-session";

async function hashPassword(plainPassword: string): Promise<string> {
  const saltRounds = 10; // higher = slower but more secure; 10-12 is typical
  const hashedPassword = await bcrypt.hash(plainPassword, saltRounds);
  return hashedPassword;
}

export async function POST(params: NextRequest) {
  const admin = await getAdminSession();
  if (!admin) return NextResponse.json({ success: false, error: "Please sign in again" }, { status: 401 });
  const { password, c_password } = await params.json();

  if (password !== c_password) return NextResponse.json({ success: false, error: "Password Not Match" }, { status: 402 });
  if (typeof password !== "string" || password.length < 8) return NextResponse.json({ success: false, error: "Password must contain at least 8 characters" }, { status: 400 });

  const { error } = await supabaseServer
  .from("auth")
  .update({ passwd: await hashPassword(password) })
  .eq("email", admin.email);

  if (error) {
    console.error("Supabase Query Error: ", error);
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }

  return NextResponse.json({ success: true, message: "Update Successfully" }, { status: 200 });

}
