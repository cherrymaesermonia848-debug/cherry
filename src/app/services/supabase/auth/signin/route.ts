import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

async function verifyPassword(plainPassword: string, hashedPassword: string): Promise<boolean> {
  return bcrypt.compare(plainPassword, hashedPassword);
}

export async function POST(params: NextRequest) {
  try {
    const { email, password } = await params.json();

    if (!email || !password) {
      return NextResponse.json({ success: false, error: "Email and password are required" }, { status: 400 });
    }

    const { data, error } = await supabaseServer
      .from("auth")
      .select("email, passwd, role, status")
      .eq("email", email)
      .single();

    if (error || !data) {
      // don't reveal whether the email exists — same message either way
      return NextResponse.json({ success: false, error: "Invalid credentials" }, { status: 401 });
    }

    if (data.status !== "active") {
      return NextResponse.json({ success: false, error: "This administrator account is inactive" }, { status: 403 });
    }

    const isMatch = await verifyPassword(password, data.passwd);

    if (!isMatch) {
      return NextResponse.json({ success: false, error: "Invalid credentials" }, { status: 401 });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return NextResponse.json({ success: false, error: "Authentication is not configured" }, { status: 500 });
    }

    const token = jwt.sign({ email: data.email }, secret, { expiresIn: "12h" });
    (await cookies()).set({
      name: "token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 12,
    });

    return NextResponse.json({ success: true, message: "Logged in", user: { email: data.email, role: data.role } }, { status: 200 });

  } catch (err) {
    console.error("Unexpected error: ", err);
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }
}
