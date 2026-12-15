import { describe, expect, it, vi } from "vitest";
import * as database from "@/app/api/_shared/supabase";
import { GET, POST } from "@/app/api/mcp/[guid]/route";
import { isHandshakeMethod, privateAccessRefusal } from "@/app/api/_shared/mcp-protocol";

/**
 * Transport-level conformance for the playbook MCP endpoint — the one people
 * paste into a client as a connector. These are the rules a conforming client
 * checks before it will talk to the server at all, and getting one wrong makes
 * the whole endpoint look unreachable even though every tool works.
 */

const GUID = "playbook-guid";

function mcpRequest(body: Record<string, unknown>, headers: Record<string, string> = {}) {
  return new Request(`http://localhost/api/mcp/${GUID}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ jsonrpc: "2.0", ...body }),
  });
}

describe("AgentPlaybooks playbook MCP transport", () => {
  it("declines a server-to-client stream with 405 instead of serving the manifest", async () => {
    const response = await GET(new Request(`http://localhost/api/mcp/${GUID}`, {
      headers: { Accept: "text/event-stream" },
    }));

    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("POST");
    expect(await response.text()).toBe("");
  });

  it("answers a notification with 202 and no body", async () => {
    const response = await POST(mcpRequest({ method: "notifications/initialized" }));

    expect(response.status).toBe(202);
    expect(await response.text()).toBe("");
  });

  it("treats any notifications/* method as a notification, id or not", async () => {
    const response = await POST(mcpRequest({ method: "notifications/cancelled", params: {} }));

    expect(response.status).toBe(202);
    expect(await response.text()).toBe("");
  });

  it("answers legacy pings including null ids, while modern ping remains unsupported", async () => {
    // The spec forbids `id: null` in a request, but a client sending it is
    // waiting for an answer, so it must not be silently swallowed as a
    // notification.
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: { id: "public", name: "Public playbook" }, error: null }),
    };
    const client = vi.spyOn(database, "getSupabase").mockReturnValue({ from: () => query } as never);
    try {
      for (const id of [1, null]) {
        const response = await POST(mcpRequest({ id, method: "ping" }));
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ jsonrpc: "2.0", id, result: {} });
      }
      const modern = await POST(mcpRequest({ id: 2, method: "ping", params: {
        _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} },
      } }, { "MCP-Protocol-Version": "2026-07-28", "Mcp-Method": "ping" }));
      expect(modern.status).toBe(404);
      expect((await modern.json()).error.code).toBe(-32601);
    } finally {
      client.mockRestore();
    }
  });

  it("does not reject a protocol revision it has never heard of", async () => {
    // A dual-era client opens with the current revision and falls back to
    // initialize when the answer is not a recognized modern error. Answering
    // 400 here left it with nothing to fall back to, and every future revision
    // would have hit the same wall.
    const response = await POST(
      mcpRequest({ method: "notifications/initialized" }, { "MCP-Protocol-Version": "2026-07-28" }),
    );

    expect(response.status).toBe(202);
  });
});

/**
 * A private playbook has to be distinguishable from a missing one. 404 tells a
 * client "nothing here", so a connector reports the server as unreachable
 * instead of asking for a credential — and a client probes the URL before it
 * applies any header. The route wiring needs a database, so the decision itself
 * is covered here and the wiring is verified against the deployed endpoint.
 */
describe("private playbook refusal", () => {
  it("challenges a caller that sent no credential", () => {
    const refusal = privateAccessRefusal(new Request("http://localhost/api/mcp/x"));

    expect(refusal.status).toBe(401);
    expect(refusal.headers["WWW-Authenticate"]).toContain(
      "/.well-known/oauth-protected-resource/api/mcp/x",
    );
    expect(refusal.message).toContain("private");
  });

  it("tells a rejected credential which permission it lacks without restarting OAuth", () => {
    const refusal = privateAccessRefusal(new Request("http://localhost/api/mcp/x", {
      headers: { Authorization: "Bearer apb_wrong" },
    }));

    // 401 would invite the client to retry the same key forever.
    expect(refusal.status).toBe(403);
    expect(refusal.headers["WWW-Authenticate"]).toBeUndefined();
    expect(refusal.message).toContain("memory:read");
    expect(refusal.message).toContain("playbooks:read");
  });
});

/**
 * Dropping the `WWW-Authenticate` challenge was not enough: on an MCP endpoint
 * the 401 itself is what the authorization spec defines as "OAuth protected
 * resource, start the flow". Claude's connector proved it — the dialog showed
 * "Always required — Detected" for a server with no OAuth at all, then failed
 * silently whichever mode was chosen. The handshake therefore has to answer
 * without a credential, while everything that returns data keeps refusing.
 */
describe("which methods may answer without a credential", () => {
  it("lets the handshake through, in both eras", () => {
    expect(isHandshakeMethod("initialize")).toBe(true);
    expect(isHandshakeMethod("server/discover")).toBe(true);
  });

  it("keeps every method that returns playbook data behind the credential", () => {
    for (const method of [
      "tools/list",
      "tools/call",
      "resources/list",
      "resources/read",
      "prompts/list",
    ]) {
      expect(isHandshakeMethod(method), method).toBe(false);
    }
  });

  it("does not treat a look-alike method name as a handshake", () => {
    // A prefix match here would open `initialize_everything` or a namespaced
    // `ext__x__initialize` to unauthenticated callers.
    expect(isHandshakeMethod("initialize_everything")).toBe(false);
    expect(isHandshakeMethod("ext__server__initialize")).toBe(false);
    expect(isHandshakeMethod("server/discover_all")).toBe(false);
    expect(isHandshakeMethod(undefined)).toBe(false);
  });
});
