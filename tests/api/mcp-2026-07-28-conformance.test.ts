import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/mcp/[guid]/route";
import { getSupabase, getServiceSupabase } from "@/app/api/_shared/supabase";
import { finishModernPayload, finishModernResponse, markModernExchange } from "@/app/api/_shared/mcp-modern";
import { mcpOriginRefusal } from "@/app/api/_shared/mcp-protocol";
import { isAllowedOrigin } from "@/app/api/_shared/hono";

/**
 * What 2026-07-28 asks of a server beyond the request envelope: the fields a
 * modern client expects on every result, the not-found code it reads, and the
 * transport's Origin check. Legacy exchanges must come out exactly as before.
 */

vi.mock("@/app/api/_shared/supabase", () => ({ getSupabase: vi.fn(), getServiceSupabase: vi.fn() }));

const VERSION = "2026-07-28";
const playbook = { id: "pb-1", name: "Review", description: "Review code" };

function client() {
  return {
    from() {
      const builder = {
        select() { return this; },
        eq() { return this; },
        in() { return this; },
        is() { return this; },
        limit() { return this; },
        async maybeSingle() { return { data: playbook, error: null }; },
        async single() { return { data: playbook, error: null }; },
        async order() { return { data: [], error: null }; },
        then(resolve: (value: unknown) => void) { resolve({ data: [], error: null }); },
      };
      return builder;
    },
  };
}

function modernRequest(method: string, params: Record<string, unknown> = {}, headers: Record<string, string> = {}, meta: Record<string, unknown> = {}) {
  const name = (method === "resources/read" ? params.uri : params.name) as string | undefined;
  return new Request("http://localhost/api/mcp/review-guid", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "MCP-Protocol-Version": VERSION,
      "Mcp-Method": method,
      ...(name ? { "Mcp-Name": name } : {}),
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method,
      params: {
        ...params,
        _meta: {
          "io.modelcontextprotocol/protocolVersion": VERSION,
          "io.modelcontextprotocol/clientCapabilities": {},
          ...meta,
        },
      },
    }),
  });
}

function legacyRequest(method: string, params: Record<string, unknown> = {}) {
  return new Request("http://localhost/api/mcp/review-guid", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
}

describe("2026-07-28 results on the playbook endpoint", () => {
  beforeEach(() => {
    vi.mocked(getSupabase).mockReturnValue(client() as unknown as ReturnType<typeof getSupabase>);
    vi.mocked(getServiceSupabase).mockReturnValue(client() as unknown as ReturnType<typeof getServiceSupabase>);
  });

  it("answers discovery with the required caching hints", async () => {
    const response = await POST(modernRequest("server/discover"));
    const { result } = await response.json();

    expect(result).toMatchObject({ resultType: "complete", ttlMs: 0, cacheScope: "public" });
    expect(result.supportedVersions).toContain(VERSION);
  });

  it("marks discovery private once a credential is presented", async () => {
    const response = await POST(modernRequest("server/discover", {}, { "X-API-Key": "apb_test" }));
    expect((await response.json()).result.cacheScope).toBe("private");
  });

  it("finishes a tools/list result with resultType and caching hints", async () => {
    const response = await POST(modernRequest("tools/list"));
    const { result } = await response.json();

    expect(Array.isArray(result.tools)).toBe(true);
    expect(result).toMatchObject({ resultType: "complete", ttlMs: 0, cacheScope: "public" });
  });

  it("leaves a legacy tools/list exactly as the handshake era expects it", async () => {
    const response = await POST(legacyRequest("tools/list"));
    const { result } = await response.json();

    expect(Array.isArray(result.tools)).toBe(true);
    expect(result).not.toHaveProperty("resultType");
    expect(result).not.toHaveProperty("ttlMs");
  });

  it("refuses a modern request without clientCapabilities with -32602 and 400", async () => {
    const request = new Request("http://localhost/api/mcp/review-guid", {
      method: "POST",
      headers: { "Content-Type": "application/json", "MCP-Protocol-Version": VERSION, "Mcp-Method": "tools/list" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list", params: { _meta: { "io.modelcontextprotocol/protocolVersion": VERSION } } }),
    });
    const response = await POST(request);

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe(-32602);
  });

  it("treats a modern-shaped initialize as an unknown method, since the revision has no handshake", async () => {
    const response = await POST(modernRequest("initialize", { protocolVersion: VERSION, capabilities: {} }));
    expect(response.status).toBe(404);
    expect((await response.json()).error.code).toBe(-32601);
  });
});

describe("finishing a large modern response", () => {
  const exchange = (method: string) => {
    const request = new Request("http://localhost/api/mcp/x", { method: "POST" });
    markModernExchange(request, method);
    return request;
  };
  const big = "x".repeat(1100 * 1024);

  it("splices the fields in without parsing the body", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text: big }] } });
    const response = await finishModernResponse(exchange("tools/call"),
      new Response(body, { headers: { "Content-Type": "application/json", "Content-Length": String(body.length) } }));
    expect(response.headers.get("Content-Length")).toBeNull();
    const parsed = await response.json();
    expect(parsed.result.resultType).toBe("complete");
    expect(parsed.result.ttlMs).toBeUndefined();
    expect(parsed.result.content[0].text).toHaveLength(big.length);
  });

  it("adds caching hints to a large cacheable result and keeps a handler's own values", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, result: { cacheScope: "public", contents: [{ uri: "u", text: big }] } });
    const parsed = await (await finishModernResponse(exchange("resources/read"),
      new Response(body, { headers: { "Content-Type": "application/json" } }))).json();
    expect(parsed.result).toMatchObject({ resultType: "complete", ttlMs: 0, cacheScope: "public" });
  });

  it("leaves a large error untouched", async () => {
    const body = JSON.stringify({ jsonrpc: "2.0", id: 1, error: { code: -32603, message: "x", data: { result: { text: big } } } });
    const response = await finishModernResponse(exchange("tools/call"),
      new Response(body, { headers: { "Content-Type": "application/json" } }));
    expect(await response.text()).toBe(body);
  });
});

describe("finishing a modern payload", () => {
  const exchange = (method: string, cacheScope: "public" | "private" = "private") => ({ method, cacheScope });

  it("adds resultType to every result but caching hints only to cacheable ones", () => {
    expect(finishModernPayload({ jsonrpc: "2.0", id: 1, result: { content: [] } }, exchange("tools/call")))
      .toEqual({ jsonrpc: "2.0", id: 1, result: { resultType: "complete", content: [] } });
    expect(finishModernPayload({ jsonrpc: "2.0", id: 1, result: { contents: [] } }, exchange("resources/read")))
      .toEqual({ jsonrpc: "2.0", id: 1, result: { resultType: "complete", contents: [], ttlMs: 0, cacheScope: "private" } });
  });

  it("keeps values a handler already chose", () => {
    const finished = finishModernPayload(
      { jsonrpc: "2.0", id: 1, result: { resultType: "complete", skills: [], ttlMs: 5000, cacheScope: "public" } },
      exchange("skills/list"),
    ) as { result: Record<string, unknown> };
    expect(finished.result).toMatchObject({ ttlMs: 5000, cacheScope: "public" });
  });

  it("reports a missing resource as -32602, which the revision requires instead of -32002", () => {
    const finished = finishModernPayload(
      { jsonrpc: "2.0", id: 1, error: { code: -32002, message: "Resource not found" } },
      exchange("resources/read"),
    ) as { error: { code: number; message: string } };
    expect(finished.error).toEqual({ code: -32602, message: "Resource not found" });
  });
});

describe("Origin validation on MCP endpoints", () => {
  const post = (origin?: string) => new Request("https://agentplaybooks.ai/api/mcp/review-guid", {
    method: "POST",
    headers: origin ? { Origin: origin } : {},
  });

  it("lets server-side clients through, since they send no Origin", () => {
    expect(mcpOriginRefusal(post())).toBeNull();
  });

  it("accepts our own origin and the configured browser origins", () => {
    expect(mcpOriginRefusal(post("https://agentplaybooks.ai"))).toBeNull();
    expect(mcpOriginRefusal(post("https://apbks.com"))).toBeNull();
  });

  it("accepts only real loopback hosts in development, not lookalike names", () => {
    vi.stubEnv("NODE_ENV", "development");
    try {
      expect(isAllowedOrigin("http://localhost:3000", [])).toBe(true);
      expect(isAllowedOrigin("http://127.0.0.1:8787", [])).toBe(true);
      expect(isAllowedOrigin("http://localhost.attacker.example", [])).toBe(false);
      expect(isAllowedOrigin("http://localhost@attacker.example", [])).toBe(false);
      expect(isAllowedOrigin("not a url", [])).toBe(false);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("refuses a foreign page with 403 before anything is read", async () => {
    const refusal = mcpOriginRefusal(post("https://attacker.example"));
    expect(refusal?.status).toBe(403);
    expect((await refusal!.json()).error.code).toBe(-32000);
  });

  it("applies to the endpoint itself, in either era", async () => {
    vi.mocked(getSupabase).mockReturnValue(client() as unknown as ReturnType<typeof getSupabase>);
    const response = await POST(new Request("http://localhost/api/mcp/review-guid", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://rebind.example" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    }));
    expect(response.status).toBe(403);
  });
});
