import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { supabaseServer } from "@/lib";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { POST } from "@/app/services/supabase/auth/signin/route";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  createSupabaseServerClient: vi.fn(),
}));

vi.mock("@/lib", () => ({ supabaseServer: { from: mocks.from } }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.createSupabaseServerClient }));

const mockServerClient = vi.mocked(createSupabaseServerClient);
const mockFrom = vi.mocked(supabaseServer.from);
const signInWithPassword = vi.fn();
const signOut = vi.fn();

function post(body: unknown) {
  return new NextRequest("http://localhost/services/supabase/auth/signin", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function setProfileResult(data: unknown, error: unknown = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  const insert = vi.fn().mockResolvedValue({ error: null });
  mockFrom.mockReturnValue({ select, insert } as never);
}

describe("POST /services/supabase/auth/signin", () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
    signOut.mockReset().mockResolvedValue({ error: null });
    mockFrom.mockReset();
    mockServerClient.mockReset().mockResolvedValue({
      auth: { signInWithPassword, signOut },
    } as never);
  });

  it("returns 400 for malformed JSON or missing credentials", async () => {
    const malformed = await POST(new NextRequest("http://localhost/signin", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: "{",
    }));
    const missing = await POST(post({ email: "admin@example.test", password: "" }));

    expect(malformed.status).toBe(400);
    expect(missing.status).toBe(400);
    expect(mockServerClient).not.toHaveBeenCalled();
  });

  it("returns 401 when Supabase rejects the credentials", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: null }, error: { message: "Invalid login" } });

    const response = await POST(post({ email: "admin@example.test", password: "bad-password" }));

    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ success: false, error: "Invalid email or password" });
    expect(mockFrom).toHaveBeenCalledWith("admin_login_history");
  });

  it("signs out an authenticated user without an active admin profile", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: "user-1" } }, error: null });
    setProfileResult({ email: "admin@example.test", role: "ADMIN", status: "inactive" });

    const response = await POST(post({ email: "admin@example.test", password: "correct-password" }));

    expect(response.status).toBe(403);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("signs out when the profile query fails", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: "user-2" } }, error: null });
    setProfileResult(null, { message: "database unavailable" });

    const response = await POST(post({ email: "admin@example.test", password: "correct-password" }));

    expect(response.status).toBe(403);
    expect(signOut).toHaveBeenCalledWith({ scope: "local" });
  });

  it("returns only the authorized admin profile fields on success", async () => {
    signInWithPassword.mockResolvedValue({ data: { user: { id: "user-3" } }, error: null });
    setProfileResult({ email: "admin@example.test", role: "ADMIN", status: "active" });

    const response = await POST(post({ email: " admin@example.test ", password: "correct-password" }));

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      success: true,
      user: { email: "admin@example.test", role: "ADMIN" },
    });
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "admin@example.test", password: "correct-password" });
    expect(signOut).not.toHaveBeenCalled();
  });

  it("returns 500 when the auth client throws", async () => {
    mockServerClient.mockRejectedValue(new Error("service unavailable"));

    const response = await POST(post({ email: "admin@example.test", password: "correct-password" }));

    expect(response.status).toBe(500);
    expect(await response.json()).toMatchObject({ success: false, error: "Something went wrong" });
  });
});
