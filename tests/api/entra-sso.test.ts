import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const activeAccounts = new Set<string>();
vi.mock("@/app/api/_shared/account-status", () => ({
  accountIsActive: async (_request: Request, userId: string) => activeAccounts.has(userId),
}));

type Row = Record<string, unknown>;
const rpcCalls: Array<[string, Row]> = [];
let tables: Record<string, Row[]>;

vi.mock("@/lib/supabase/server", () => ({
  getServerServiceSupabase: () => ({
    rpc: async (name: string, args: Row) => {
      rpcCalls.push([name, args]);
      if (name === "sync_entra_group_memberships") {
        const ids = new Set((args.p_group_ids as string[]).map((id) => id.toLowerCase()));
        tables.access_group_members = tables.access_group_members.filter((row) => {
          const group = tables.access_groups.find((candidate) => candidate.id === row.group_id);
          if (row.user_id !== args.p_user_id || group?.source !== "entra") return true;
          return ids.has(String(group.external_id));
        });
        return { data: (args.p_group_ids as string[]).length, error: null };
      }
      return { data: null, error: null };
    },
    from(table: string) {
      const filters: Array<(row: Row) => boolean> = [];
      let action: "select" | "insert" = "select";
      let payload: Row | null = null;
      const rows = () => tables[table] ?? (tables[table] = []);
      const matched = () => rows().filter((row) => filters.every((test) => test(row)));
      const query = {
        select() { return query; },
        insert(value: Row) { action = "insert"; payload = value; return query; },
        eq(key: string, value: unknown) { filters.push((row) => row[key] === value); return query; },
        in(key: string, values: unknown[]) { filters.push((row) => values.includes(row[key])); return query; },
        async single() {
          if (action === "insert" && payload) {
            rows().push(payload);
            return { data: payload, error: null };
          }
          return { data: matched()[0] ?? null, error: null };
        },
        then(resolve: (value: unknown) => unknown) {
          if (action === "insert" && payload) {
            rows().push(payload);
            return Promise.resolve({ data: [payload], error: null }).then(resolve);
          }
          return Promise.resolve({ data: matched(), error: null }).then(resolve);
        },
      };
      return query;
    },
  }),
}));

import { GET, POST } from "@/app/api/auth/entra/route";
import { entraConfig, idTokenMatches, unverifiedJwtClaims } from "@/lib/entra-sso";

const TENANT = "11111111-1111-4111-8111-111111111111";
const CLIENT = "22222222-2222-4222-8222-222222222222";
const ENTRA = "entra-1";
const LOCAL = "local-1";
const ENTRA_OID = "33333333-3333-4333-8333-333333333333";
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
const idToken = (claims: Record<string, unknown>) => `${b64({ alg: "RS256" })}.${b64(claims)}.c2ln`;
const post = (body: unknown) => POST(new Request("https://apbks.example.test/api/auth/entra", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
}));

const gotrue = vi.fn();

beforeEach(() => {
  vi.stubEnv("ENTRA_TENANT_ID", TENANT);
  vi.stubEnv("ENTRA_CLIENT_ID", CLIENT.toUpperCase());
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://apbks-auth.example.test/");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  vi.stubGlobal("fetch", gotrue);
  gotrue.mockReset();
  gotrue.mockResolvedValue(Response.json({
    access_token: "session-jwt", refresh_token: "gotrue-refresh", expires_at: 2_000_000_000,
    user: { id: "user-1", email: "kollega@example.test" },
  }));
  activeAccounts.clear();
  activeAccounts.add("user-1");
  rpcCalls.length = 0;
  tables = {
    access_groups: [
      { id: LOCAL, source: "local", external_id: null },
      { id: ENTRA, source: "entra", external_id: ENTRA_OID },
    ],
    access_group_members: [
      { group_id: LOCAL, user_id: "user-1" },
      { group_id: ENTRA, user_id: "user-1" },
    ],
    playbook_collaborators: [{ playbook_id: "pb-1", group_id: ENTRA }],
    audit_logs: [],
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Entra ID sign-in for desktop agents", () => {
  it("publishes the tenant and client id, or that it is off", async () => {
    expect(await (await GET()).json()).toMatchObject({ enabled: true, tenant_id: TENANT, client_id: CLIENT });
    vi.stubEnv("ENTRA_CLIENT_ID", "");
    expect(await (await GET()).json()).toEqual({ enabled: false });
    expect((await post({ id_token: idToken({ tid: TENANT, aud: CLIENT }) })).status).toBe(404);
  });

  it("exchanges the ID token through Supabase Auth and returns only the access token", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const response = await post({ id_token: idToken({ tid: TENANT, aud: CLIENT, nonce: "hash" }), nonce: "raw" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const body = await response.json();
    expect(body).toEqual({
      token_type: "bearer", access_token: "session-jwt", expires_at: 2_000_000_000,
      user: { id: "user-1", email: "kollega@example.test" }, entra_groups: "absent",
    });
    expect(JSON.stringify(body)).not.toContain("gotrue-refresh");
    const [url, init] = gotrue.mock.calls[0];
    expect(url).toBe("https://apbks-auth.example.test/auth/v1/token?grant_type=id_token");
    expect(init.headers).toMatchObject({ apikey: "anon-key" });
    expect(JSON.parse(init.body)).toMatchObject({ provider: "azure", nonce: "raw" });
    // A token with no groups claim fails closed: Entra memberships drop, local stay.
    expect(tables.access_group_members).toEqual([{ group_id: LOCAL, user_id: "user-1" }]);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({
      event: "entra.groups_unverified", reason: "missing_claim", dropped: 1, userId: "user-1",
    });
    expect(tables.audit_logs[0]).toMatchObject({
      operation: "entra.groups_unverified", error_code: "missing_claim", actor_id: "user-1",
    });
  });

  it("copies the verified token's groups into the user's Entra memberships", async () => {
    const response = await post({ id_token: idToken({ tid: TENANT, aud: CLIENT, groups: [ENTRA_OID.toUpperCase(), "not-a-guid"] }) });

    expect((await response.json()).entra_groups).toBe(1);
    expect(rpcCalls).toEqual([["sync_entra_group_memberships", { p_user_id: "user-1", p_group_ids: [ENTRA_OID] }]]);
    expect(tables.access_group_members).toEqual(expect.arrayContaining([
      expect.objectContaining({ group_id: LOCAL }),
      expect.objectContaining({ group_id: ENTRA }),
    ]));
    expect(tables.audit_logs).toEqual([]);
  });

  it("drops Entra memberships on a group overage, and does not sync a refused token", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const overage = await post({ id_token: idToken({ tid: TENANT, aud: CLIENT, _claim_names: { groups: "src1" } }) });
    expect((await overage.json()).entra_groups).toBe("overage");
    expect(rpcCalls).toEqual([["sync_entra_group_memberships", { p_user_id: "user-1", p_group_ids: [] }]]);
    expect(tables.access_group_members).toEqual([{ group_id: LOCAL, user_id: "user-1" }]);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({
      event: "entra.groups_unverified", reason: "overage", dropped: 1,
    });

    rpcCalls.length = 0;
    gotrue.mockResolvedValueOnce(Response.json({ msg: "bad audience" }, { status: 400 }));
    const refused = await post({ id_token: idToken({ tid: TENANT, aud: CLIENT, groups: [ENTRA_OID] }) });
    expect(refused.status).toBe(401);
    expect(rpcCalls).toEqual([]);
  });

  it("turns away tokens for another tenant or app before asking Supabase Auth", async () => {
    for (const claims of [{ tid: "33333333-3333-4333-8333-333333333333", aud: CLIENT }, { tid: TENANT, aud: "other-app" }, {}]) {
      expect((await post({ id_token: idToken(claims) })).status).toBe(401);
    }
    expect((await post({ id_token: "not-a-jwt" })).status).toBe(401);
    expect((await post({})).status).toBe(400);
    expect(gotrue).not.toHaveBeenCalled();
    expect(rpcCalls).toEqual([]);
  });

  it("passes on Supabase Auth's reason, and refuses a disabled account", async () => {
    gotrue.mockResolvedValueOnce(Response.json({ msg: "Provider (issuer \"https://login.microsoftonline.com/x/v2.0\") is not enabled" }, { status: 400 }));
    const refused = await post({ id_token: idToken({ tid: TENANT, aud: CLIENT }) });
    expect(refused.status).toBe(401);
    expect((await refused.json()).detail).toContain("is not enabled");
    activeAccounts.clear();
    expect((await post({ id_token: idToken({ tid: TENANT, aud: CLIENT }) })).status).toBe(403);
    expect(rpcCalls).toEqual([]);
  });

  it("validates its configuration and claims helpers", () => {
    expect(entraConfig({ ENTRA_TENANT_ID: "contoso", ENTRA_CLIENT_ID: CLIENT })).toBeNull();
    const config = entraConfig({ ENTRA_TENANT_ID: TENANT, ENTRA_CLIENT_ID: CLIENT })!;
    expect(idTokenMatches(unverifiedJwtClaims(idToken({ tid: TENANT, aud: [CLIENT] })), config)).toBe(true);
    expect(unverifiedJwtClaims("a.b")).toBeNull();
  });
});
