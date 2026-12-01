/**
 * The reveal route accepted a browser session or a key of the playbook itself.
 * A client that reads several playbooks with one user key (a collaborator's
 * key with playbooks:read) therefore needed a second, playbook-scoped key just
 * to fetch the credentials its own environment has to carry.
 *
 * A collaborator's user key with secrets:read is now accepted as well. It is
 * still a key, so the per-secret reveal flag and expiry apply to it exactly as
 * to a playbook key, and an auditor's key reveals nothing.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app/api/_shared/auth", () => ({
  getAuthenticatedUser: vi.fn(async () => null),
  validateApiKey: vi.fn(async () => null),
  validateUserApiKey: vi.fn(async () => null),
  storedDisplayPrefix: vi.fn(async () => "apb_live_usr"),
}));
vi.mock("@/app/api/_shared/guards", () => ({
  getPlaybookByGuid: vi.fn(),
  getPlaybookAccessRole: vi.fn(async () => null),
}));
vi.mock("@/app/api/_shared/supabase", () => ({ getServiceSupabase: vi.fn() }));
vi.mock("@/lib/crypto", () => ({
  decryptSecret: vi.fn(async () => "decrypted_value"),
  encryptSecret: vi.fn(),
}));

const { app } = await import("@/app/api/playbooks/[guid]/secrets/app");
const { validateApiKey, validateUserApiKey } = await import("@/app/api/_shared/auth");
const { getPlaybookAccessRole, getPlaybookByGuid } = await import("@/app/api/_shared/guards");
const { getServiceSupabase } = await import("@/app/api/_shared/supabase");

type UserKey = Awaited<ReturnType<typeof validateUserApiKey>>;
const collaborator = { id: "ukey", user_id: "collaborator", key_prefix: "apb_live_usr" } as unknown as UserKey;

let secretRow: Record<string, unknown>;
let audits: Array<Record<string, unknown>>;
let usageUpdated: boolean;

beforeEach(() => {
  vi.clearAllMocks();
  audits = [];
  usageUpdated = false;
  secretRow = {
    id: "sec1", name: "PROVIDER_KEY", encrypted_value: "v", iv: "i", auth_tag: "t",
    allow_api_key_reveal: true, expires_at: null, use_count: 0, category: "api_key",
  };
  vi.mocked(validateUserApiKey).mockResolvedValue(collaborator);
  vi.mocked(getPlaybookAccessRole).mockResolvedValue("editor");
  vi.mocked(getPlaybookByGuid).mockResolvedValue(
    { id: "pb", user_id: "owner", visibility: "private", guid: "guid" } as Awaited<ReturnType<typeof getPlaybookByGuid>>,
  );
  vi.mocked(getServiceSupabase).mockReturnValue({
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        if (table !== "secrets") audits.push(row);
        return { select: () => ({ single: async () => ({ data: {}, error: null }) }) };
      },
      select: () => ({
        eq: function eq() { return this; },
        single: async () => ({ data: secretRow, error: null }),
      }),
      update: () => ({ eq: async () => { usageUpdated = true; return { error: null }; } }),
    }),
  } as unknown as ReturnType<typeof getServiceSupabase>);
});

const reveal = () => app.request("/api/playbooks/guid/secrets/reveal/PROVIDER_KEY", {
  headers: { Authorization: "Bearer apb_live_user_key" },
});

describe("GET /api/playbooks/:guid/secrets/reveal/:name with a user key", () => {
  it("reveals a reveal-enabled secret to an editor's key with secrets:read", async () => {
    const response = await reveal();

    expect(response.status).toBe(200);
    expect((await response.json()).value).toBe("decrypted_value");
    expect(validateUserApiKey).toHaveBeenCalledWith(expect.any(Request), "secrets:read");
    expect(getPlaybookByGuid).toHaveBeenCalledWith("guid", "collaborator", null);
    expect(usageUpdated).toBe(true);
  });

  it("reveals to the owner's own user key", async () => {
    vi.mocked(validateUserApiKey).mockResolvedValue({ ...collaborator, user_id: "owner" } as UserKey);
    vi.mocked(getPlaybookAccessRole).mockResolvedValue(null);

    expect((await reveal()).status).toBe(200);
  });

  it("keeps a proxy-only secret proxy-only for a user key", async () => {
    secretRow.allow_api_key_reveal = false;

    const response = await reveal();

    expect(response.status).toBe(403);
    expect((await response.json()).error).toContain("Proxy Only");
    expect(usageUpdated).toBe(false);
  });

  it("refuses an expired secret to a user key", async () => {
    secretRow.expires_at = "2020-01-01T00:00:00.000Z";

    expect((await reveal()).status).toBe(403);
    expect(usageUpdated).toBe(false);
  });

  it.each([["auditor"], [null]])("refuses a user key whose role is %s", async (role) => {
    vi.mocked(getPlaybookAccessRole).mockResolvedValue(role as "auditor" | null);

    const response = await reveal();

    expect(response.status).toBe(403);
    expect(usageUpdated).toBe(false);
  });

  it("asks for nothing more when no credential is accepted", async () => {
    vi.mocked(validateUserApiKey).mockResolvedValue(null);

    expect((await reveal()).status).toBe(401);
    expect(getPlaybookByGuid).not.toHaveBeenCalled();
  });

  it("does not consult user keys when a playbook key is accepted", async () => {
    vi.mocked(validateApiKey).mockResolvedValue(
      { id: "pkey", key_prefix: "apb_live_pbk", playbooks: { id: "pb" } } as unknown as Awaited<ReturnType<typeof validateApiKey>>,
    );

    expect((await reveal()).status).toBe(200);
    expect(validateUserApiKey).not.toHaveBeenCalled();
  });
});
