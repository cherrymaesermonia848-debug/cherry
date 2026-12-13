import { beforeEach, describe, expect, it, vi } from "vitest";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import supabaseServer from "@/lib/supabase-server";
import { getAdminSession, requireMainAdmin } from "@/lib/admin-session";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), from: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createSupabaseServerClient: mocks.createClient }));
vi.mock("@/lib/supabase-server", () => ({ default: { from: mocks.from } }));

const createClient = vi.mocked(createSupabaseServerClient);
const from = vi.mocked(supabaseServer.from);
const profile = {
  user_id: "admin-user",
  email: "admin@example.test",
  name: "Admin",
  role: "ADMIN",
  status: "active",
  sessions_revoked_at: null,
};

function setProfile(data: unknown) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error: null });
  const eq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq });
  from.mockReturnValue({ select } as never);
}

describe("admin session role checks", () => {
  beforeEach(() => {
    from.mockReset();
    createClient.mockReset().mockResolvedValue({ auth: { getClaims: vi.fn().mockResolvedValue({ data: { claims: { sub: "admin-user", iat: 2_000_000_000 } }, error: null }) } } as never);
  });

  it("allows active ordinary admins for tourism routes", async () => {
    setProfile(profile);
    await expect(getAdminSession()).resolves.toMatchObject({ role: "ADMIN", status: "active" });
  });

  it("requires MAIN_ADMIN for administrator operations", async () => {
    setProfile(profile);
    await expect(requireMainAdmin()).resolves.toMatchObject({ admin: null, status: 403 });
  });

  it("allows the active MAIN_ADMIN", async () => {
    setProfile({ ...profile, role: "MAIN_ADMIN" });
    await expect(requireMainAdmin()).resolves.toMatchObject({ admin: { role: "MAIN_ADMIN" }, status: 200 });
  });

  it("rejects inactive profiles", async () => {
    setProfile({ ...profile, status: "inactive" });
    await expect(getAdminSession()).resolves.toBeNull();
  });

  it("rejects sessions issued before an account-wide revocation cutoff", async () => {
    setProfile({ ...profile, sessions_revoked_at: new Date(2_000_000_000 * 1000).toISOString() });
    await expect(getAdminSession()).resolves.toBeNull();
  });

  it("keeps existing Supabase sessions valid while the additive revocation column is not deployed", async () => {
    let lookup = 0;
    from.mockReturnValue({
      select: vi.fn().mockImplementation((columns: string) => ({
        eq: vi.fn().mockReturnValue({
          maybeSingle: vi.fn().mockImplementation(async () => {
            lookup += 1;
            if (columns.includes("sessions_revoked_at")) {
              return { data: null, error: { code: "PGRST204", message: "Could not find sessions_revoked_at in schema cache" } };
            }
            return { data: profile, error: null };
          }),
        }),
      })),
    } as never);

    await expect(getAdminSession()).resolves.toMatchObject({ role: "ADMIN", sessions_revoked_at: null });
    expect(lookup).toBe(2);
  });
});
