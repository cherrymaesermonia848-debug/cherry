import { NextResponse } from "next/server";

export async function POST() {
  return NextResponse.json({ success: false, error: "Sign in with an email and password" }, { status: 410 });
}
