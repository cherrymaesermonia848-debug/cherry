import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { createClientMock } = vi.hoisted(() => ({
  createClientMock: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: createClientMock,
}));

describe("server Supabase client API key selection", () => {
  beforeEach(() => {
    vi.resetModules();
    createClientMock.mockReset();
    createClientMock.mockReturnValue({ from: vi.fn() });
    vi.stubEnv("SUPABASE_URL", "https://test-project.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("prefers SUPABASE_SECRET_KEY when both keys are configured", async () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-secret-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-legacy-key");
    const { default: supabaseServer } = await import("@/lib/supabase-server");

    void supabaseServer.from;

    expect(createClientMock).toHaveBeenCalledWith(
      "https://test-project.supabase.co",
      "test-secret-key",
      { auth: { persistSession: false } },
    );
  });

  it("falls back to SUPABASE_SERVICE_ROLE_KEY when the new key is unavailable", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "test-legacy-key");
    const { default: supabaseServer } = await import("@/lib/supabase-server");

    void supabaseServer.from;

    expect(createClientMock).toHaveBeenCalledWith(
      "https://test-project.supabase.co",
      "test-legacy-key",
      { auth: { persistSession: false } },
    );
  });

  it("throws a generic configuration error when URL and both keys are missing", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    const { default: supabaseServer } = await import("@/lib/supabase-server");

    expect(() => supabaseServer.from).toThrow("Missing Supabase environment variables");
    expect(createClientMock).not.toHaveBeenCalled();
  });
});
