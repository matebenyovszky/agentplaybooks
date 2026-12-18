import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as playbookPost } from "@/app/api/mcp/[guid]/route";
import { POST as managePost } from "@/app/api/mcp/manage/route";
import { getSupabase, getServiceSupabase } from "@/app/api/_shared/supabase";
import { getAuthenticatedUser, validateUserApiKey } from "@/app/api/_shared/auth";
import { CHANGES_META, parseSseJson, SUBSCRIPTION_ID_META } from "@/app/api/_shared/mcp-subscriptions";
import { clearListenEntitlementCache } from "@/app/api/_shared/mcp-listen-access";

vi.mock("@/app/api/_shared/supabase", () => ({ getSupabase: vi.fn(), getServiceSupabase: vi.fn() }));
vi.mock("@/app/api/_shared/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/app/api/_shared/auth")>();
  return { ...actual, getAuthenticatedUser: vi.fn(), validateUserApiKey: vi.fn() };
});

const VERSION = "2026-07-28";
const playbook = { id: "pb-1", name: "Review", description: "Review code", user_id: "user-id" };

function chain(data: unknown = []) {
  const builder: Record<string, unknown> = {
    select() { return this; },
    eq() { return this; },
    in() { return this; },
    is() { return this; },
    limit() { return this; },
    order() { return this; },
    range() { return this; },
    async maybeSingle() { return { data: playbook, error: null }; },
    async single() { return { data: playbook, error: null }; },
    then(resolve: (value: unknown) => void) { resolve({ data, error: null }); },
  };
  return builder;
}

// Per-table single-row answers, for the tables a listen stream reads by key.
let singleRows: Record<string, () => unknown> = {};
// Per-table list answers.
let listRows: Record<string, () => unknown[]> = {};

function supabase() {
  return {
    from: (table: string) => {
      const builder = chain(listRows[table]?.() ?? []);
      if (listRows[table]) {
        for (const method of ["gt", "lt"]) builder[method] = function () { return this; };
      }
      const row = singleRows[table];
      if (row) builder.maybeSingle = async () => ({ data: row(), error: null });
      return builder;
    },
  };
}

const userKey = {
  id: "user-key-id",
  user_id: "user-id",
  key_hash: "hash",
  key_prefix: "apb_live_test",
  name: "test",
  permissions: ["full"],
  is_active: true,
  expires_at: null,
  last_used_at: null,
  created_at: "2026-01-01T00:00:00.000Z",
};

function modern(url: string, method: string, params: Record<string, unknown>, extraMeta: Record<string, unknown> = {}, headers: Record<string, string> = {}) {
  const name = (method === "resources/read" ? params.uri : params.name) as string | undefined;
  return new Request(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "MCP-Protocol-Version": VERSION,
      "Mcp-Method": method,
      ...(name ? { "Mcp-Name": name } : {}),
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": VERSION,
          "io.modelcontextprotocol/clientCapabilities": extraMeta.clientCapabilities ?? {},
          ...extraMeta,
        },
      },
    }),
  });
}

function legacy(url: string, method: string, params: Record<string, unknown> = {}) {
  return new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

beforeEach(() => {
  vi.mocked(getSupabase).mockReturnValue(supabase() as never);
  vi.mocked(getServiceSupabase).mockReturnValue(supabase() as never);
  vi.mocked(validateUserApiKey).mockResolvedValue(userKey as never);
  vi.mocked(getAuthenticatedUser).mockResolvedValue(null);
  vi.stubEnv("MCP_LISTEN_MAX_MS", "40");
  vi.stubEnv("MCP_LISTEN_INTERVAL_MS", "15");
  vi.stubEnv("MCP_LISTEN", "on");
  singleRows = {};
  listRows = {};
  clearListenEntitlementCache();
});

const KEY = { "X-API-Key": "apb_live_test" };

describe("playbook endpoint: MRTR and listen, both eras", () => {
  it("elicits a missing required argument in the modern era, then completes on retry", async () => {
    const asked = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "tools/call",
      { name: "get_skill", arguments: {} },
      { clientCapabilities: { elicitation: {} } },
    ));
    const first = await asked.json();
    expect(first.result.resultType).toBe("input_required");
    expect(first.result.inputRequests.fields.params.requestedSchema.required).toContain("skill_id");
    expect(first.result.requestState).toMatch(/^v1\./);

    const retry = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "tools/call",
      {
        name: "get_skill",
        arguments: {},
        requestState: first.result.requestState,
        inputResponses: { fields: { action: "accept", content: { skill_id: "skill-1" } } },
      },
      { clientCapabilities: { elicitation: {} } },
    ));
    const second = await retry.json();
    // The skill itself is absent in this fixture; the point is we left the
    // elicitation path and executed the tool (invalid params / not found), not
    // another input_required.
    expect(second.result?.resultType).not.toBe("input_required");
    expect(second.error?.code === -32602 || second.error?.code === -32000 || second.result).toBeTruthy();
  });

  it("keeps the handshake-era error for a missing argument", async () => {
    const response = await playbookPost(legacy(
      "http://localhost/api/mcp/review-guid",
      "tools/call",
      { name: "get_skill", arguments: {} },
    ));
    const body = await response.json();
    expect(body.result).toBeUndefined();
    expect(body.error).toBeDefined();
    expect(body.result?.resultType).toBeUndefined();
  });

  it("opens a modern listen stream with an ack and a graceful complete", async () => {
    const response = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true, promptsListChanged: true } },
      {},
      KEY,
    ));
    expect(response.headers.get("Content-Type")).toContain("text/event-stream");
    const messages = parseSseJson(await response.text()) as Array<{ method?: string; params?: { notifications?: Record<string, unknown>; _meta?: Record<string, unknown> }; result?: { resultType?: string } }>;
    expect(messages[0]?.method).toBe("notifications/subscriptions/acknowledged");
    expect(messages[0]?.params?.notifications).toEqual({ toolsListChanged: true });
    expect(messages[0]?.params?._meta?.[SUBSCRIPTION_ID_META]).toBe(1);
    expect(messages.at(-1)?.result?.resultType).toBe("complete");
  });

  it("never offers listen to an anonymous caller", async () => {
    const discover = await playbookPost(modern("http://localhost/api/mcp/review-guid", "server/discover", {}));
    const capabilities = (await discover.json()).result.capabilities;
    expect(capabilities.tools?.listChanged).toBeUndefined();
    expect(capabilities.resources?.subscribe).toBeUndefined();

    const response = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe(-32601);
  });

  it("advertises listen to a signed-in caller when it is on", async () => {
    const discover = await playbookPost(modern("http://localhost/api/mcp/review-guid", "server/discover", {}, {}, KEY));
    const capabilities = (await discover.json()).result.capabilities;
    expect(capabilities.tools).toEqual({ listChanged: true });
    expect(capabilities.resources).toEqual({ listChanged: true, subscribe: true });
  });

  it("detects a memory write from the revision counter alone", async () => {
    // Room for at least one poll after the first snapshot on a busy runner.
    vi.stubEnv("MCP_LISTEN_MAX_MS", "300");
    let memory = 0;
    singleRows.playbook_change_revisions = () => ({ guide: 0, tools: 0, skills: 0, memory: memory++ < 1 ? 0 : 1, canvas: 0 });
    const response = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "subscriptions/listen",
      { notifications: { resourceSubscriptions: ["playbook://review-guid/memory", "playbook://review-guid/canvas"] } },
      {},
      KEY,
    ));
    const messages = parseSseJson(await response.text()) as Array<{ method?: string; params?: { uri?: string } }>;
    const updates = messages.filter((message) => message.method === "notifications/resources/updated");
    expect(updates).toHaveLength(1);
    expect(updates[0]?.params?.uri).toBe("playbook://review-guid/memory");
  });

  it("says what changed in a memory notification", async () => {
    vi.stubEnv("MCP_LISTEN_MAX_MS", "300");
    let polls = 0;
    singleRows.playbook_change_revisions = () => ({ guide: 0, tools: 0, skills: 0, memory: polls++ < 1 ? 0 : 1, canvas: 0 });
    listRows.playbook_changes = () => [
      { id: 7, kind: "memory", op: "update", ref: "plan", sections: null, actor_type: "api_key", actor_id: "agent-a", changed_at: "2026-01-01T00:00:00.000Z" },
    ];
    listRows.memories = () => [{ key: "plan", value: { step: 2 }, description: null, tags: [] }];
    const response = await playbookPost(modern(
      "http://localhost/api/mcp/review-guid",
      "subscriptions/listen",
      { notifications: { resourceSubscriptions: ["playbook://review-guid/memory"] } },
      {},
      KEY,
    ));
    const messages = parseSseJson(await response.text()) as Array<{ method?: string; params?: { _meta?: Record<string, unknown> } }>;
    const update = messages.find((message) => message.method === "notifications/resources/updated");
    expect(update?.params?._meta?.[CHANGES_META]).toMatchObject({
      changes: [{ id: "7", op: "update", key: "plan", value: { step: 2 }, actor: "api_key:agent-a" }],
    });
  });

  it("does not pretend listen exists in the handshake era", async () => {
    const response = await playbookPost(legacy(
      "http://localhost/api/mcp/review-guid",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(response.status).toBe(200);
    expect((await response.json()).error.code).toBe(-32601);
  });
});

describe("account endpoint: MRTR and listen, both eras", () => {
  it("elicits a missing playbook name in the modern era and still errors in the handshake era", async () => {
    const asked = await managePost(modern(
      "http://localhost/api/mcp/manage",
      "tools/call",
      { name: "create_playbook", arguments: {} },
      { clientCapabilities: { elicitation: {} } },
    ));
    const first = await asked.json();
    expect(first.result.resultType).toBe("input_required");
    expect(first.result.inputRequests.fields.params.requestedSchema.required).toEqual(["name"]);

    const legacyMissing = await managePost(legacy(
      "http://localhost/api/mcp/manage",
      "tools/call",
      { name: "create_playbook", arguments: {} },
    ));
    const body = await legacyMissing.json();
    expect(body.error.message).toMatch(/name is required/i);
    expect(body.result).toBeUndefined();
  });

  it("opens a modern listen stream and refuses it in the handshake era", async () => {
    const modernListen = await managePost(modern(
      "http://localhost/api/mcp/manage",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true, resourcesListChanged: true } },
    ));
    expect(modernListen.headers.get("Content-Type")).toContain("text/event-stream");
    const messages = parseSseJson(await modernListen.text()) as Array<{ params?: { notifications?: Record<string, unknown> } }>;
    expect(messages[0]?.params?.notifications).toEqual({ toolsListChanged: true });

    const handshake = await managePost(legacy(
      "http://localhost/api/mcp/manage",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(handshake.status).toBe(200);
    expect((await handshake.json()).error.code).toBe(-32601);
  });
});

describe("hosted entitlement for listen", () => {
  beforeEach(() => {
    vi.stubEnv("MCP_LISTEN", "entitled");
  });

  it("hides listen from an account without the entitlement", async () => {
    singleRows.account_entitlements = () => null;
    const discover = await managePost(modern("http://localhost/api/mcp/manage", "server/discover", {}));
    expect((await discover.json()).result.capabilities.tools).toEqual({});
    const listen = await managePost(modern(
      "http://localhost/api/mcp/manage",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(listen.status).toBe(404);
  });

  it("serves listen to an entitled account", async () => {
    singleRows.account_entitlements = () => ({ live_notifications: true });
    const discover = await managePost(modern("http://localhost/api/mcp/manage", "server/discover", {}));
    expect((await discover.json()).result.capabilities.tools).toEqual({ listChanged: true });
    const listen = await managePost(modern(
      "http://localhost/api/mcp/manage",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(listen.headers.get("Content-Type")).toContain("text/event-stream");
  });

  it("is off everywhere with MCP_LISTEN=off", async () => {
    vi.stubEnv("MCP_LISTEN", "off");
    singleRows.account_entitlements = () => ({ live_notifications: true });
    const listen = await managePost(modern(
      "http://localhost/api/mcp/manage",
      "subscriptions/listen",
      { notifications: { toolsListChanged: true } },
    ));
    expect(listen.status).toBe(404);
  });
});
