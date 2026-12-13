import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/services/supabase/admin/admin_management/route";

const mocks = vi.hoisted(() => ({ from: vi.fn(), requireMainAdmin: vi.fn(), recordAdminActivity: vi.fn() }));
vi.mock("@/lib", () => ({ supabaseServer: { from: mocks.from } }));
vi.mock("@/lib/admin-session", () => ({ requireMainAdmin: mocks.requireMainAdmin }));
vi.mock("@/lib/admin-audit", () => ({ recordAdminActivity: mocks.recordAdminActivity }));
vi.mock("@/lib/admin-mailer", () => ({ AdminInvitationEmailError: class extends Error {}, sendAdminEmailChange: vi.fn(), sendAdminInvitation: vi.fn(), sendAdminPasswordReset: vi.fn() }));

function request(body: unknown) {
  return new NextRequest("https://example.test/services/supabase/admin/admin_management", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("administrator management authorization", () => {
  beforeEach(() => {
    mocks.from.mockReset();
    mocks.recordAdminActivity.mockReset().mockResolvedValue(undefined);
    mocks.requireMainAdmin.mockReset();
  });

  it("rejects ordinary admins before reading any management records", async () => {
    mocks.requireMainAdmin.mockResolvedValue({ admin: null, status: 403 });
    const response = await POST(request({ action: "list" }));
    expect(response.status).toBe(403);
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("protects the MAIN_ADMIN record from management actions", async () => {
    mocks.requireMainAdmin.mockResolvedValue({ admin: { email: "main@example.test", role: "MAIN_ADMIN" }, status: 200 });
    const maybeSingle = vi.fn().mockResolvedValue({ data: { user_id: "main-id", email: "main@example.test", role: "MAIN_ADMIN" }, error: null });
    const ilike = vi.fn().mockReturnValue({ maybeSingle });
    const select = vi.fn().mockReturnValue({ ilike });
    mocks.from.mockReturnValue({ select });

    const response = await POST(request({ action: "deactivate", email: "main@example.test" }));
    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({ success: false, error: "Main Admin accounts cannot be changed here." });
  });
});
