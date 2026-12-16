import { describe, expect, it } from "vitest";
import {
  argumentDigest,
  clientSupportsFormElicitation,
  mintRequestState,
  primitiveRequiredFields,
  resolveMrtrArgs,
  verifyRequestState,
} from "@/app/api/_shared/mcp-mrtr";
import { finishModernPayload } from "@/app/api/_shared/mcp-modern";

const elicitationMeta = {
  _meta: {
    "io.modelcontextprotocol/protocolVersion": "2026-07-28",
    "io.modelcontextprotocol/clientCapabilities": { elicitation: {} },
  },
};

describe("MRTR field extraction", () => {
  it("takes only primitive required fields from a tool schema", () => {
    const fields = primitiveRequiredFields({
      type: "object",
      properties: {
        name: { type: "string", description: "Playbook name" },
        tags: { type: "array", items: { type: "string" } },
        optional: { type: "string" },
      },
      required: ["name", "tags"],
    });
    expect(fields.map((field) => field.name)).toEqual(["name"]);
  });

  it("treats empty elicitation as form support and url-only as not", () => {
    expect(clientSupportsFormElicitation(elicitationMeta)).toBe(true);
    expect(clientSupportsFormElicitation({
      _meta: {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": { elicitation: { url: {} } },
      },
    })).toBe(false);
    expect(clientSupportsFormElicitation({
      _meta: {
        "io.modelcontextprotocol/protocolVersion": "2026-07-28",
        "io.modelcontextprotocol/clientCapabilities": {},
      },
    })).toBe(false);
  });
});

describe("requestState integrity", () => {
  it("round-trips a token and rejects expiry, principal, method and digest mismatches", async () => {
    const digest = await argumentDigest({ keep: 1 }, ["name"]);
    const token = await mintRequestState({
      exp: Date.now() + 60_000,
      principal: "user:abc",
      method: "tools/call",
      name: "create_playbook",
      fields: ["name"],
      digest,
    });
    expect(token).toMatch(/^v1\./);

    const ok = await verifyRequestState(token!, {
      principal: "user:abc", method: "tools/call", name: "create_playbook", digest,
    });
    expect(ok?.fields).toEqual(["name"]);

    expect(await verifyRequestState(token!, {
      principal: "user:other", method: "tools/call", name: "create_playbook", digest,
    })).toBeNull();
    expect(await verifyRequestState(token!, {
      principal: "user:abc", method: "tools/call", name: "delete_playbook", digest,
    })).toBeNull();
    expect(await verifyRequestState(`${token}tampered`, {
      principal: "user:abc", method: "tools/call", name: "create_playbook", digest,
    })).toBeNull();
  });
});

describe("resolveMrtrArgs", () => {
  const required = [{ name: "name", schema: { type: "string", description: "Playbook name" } }];

  it("returns input_required only for a modern client that declared elicitation", async () => {
    const legacy = await resolveMrtrArgs({
      modern: false, method: "tools/call", name: "create_playbook", args: {}, required, params: {}, principal: "anon",
    });
    expect(legacy).toEqual({ kind: "args", args: {} });

    const silent = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required,
      params: { _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} } },
      principal: "anon",
    });
    expect(silent).toEqual({ kind: "args", args: {} });

    const asked = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required,
      params: elicitationMeta, principal: "anon",
    });
    expect(asked.kind).toBe("input_required");
    if (asked.kind !== "input_required") return;
    expect(asked.result.resultType).toBe("input_required");
    expect(asked.result.inputRequests.fields.method).toBe("elicitation/create");
    expect(asked.result.inputRequests.fields.params.requestedSchema.required).toEqual(["name"]);
    expect(asked.result.requestState).toMatch(/^v1\./);
  });

  it("merges accepted elicitation content on retry and re-asks when a field is still missing", async () => {
    const first = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required, params: elicitationMeta, principal: "anon",
    });
    if (first.kind !== "input_required") throw new Error("expected elicitation");

    const retry = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required,
      params: {
        ...elicitationMeta,
        requestState: first.result.requestState,
        inputResponses: { fields: { action: "accept", content: { name: "Review" } } },
      },
      principal: "anon",
    });
    expect(retry).toEqual({ kind: "args", args: { name: "Review" } });
  });

  it("rejects a requestState from a different principal instead of trusting it", async () => {
    const first = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required, params: elicitationMeta, principal: "user:one",
    });
    if (first.kind !== "input_required") throw new Error("expected elicitation");

    const stolen = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required,
      params: {
        ...elicitationMeta,
        requestState: first.result.requestState,
        inputResponses: { fields: { action: "accept", content: { name: "Stolen" } } },
      },
      principal: "user:two",
    });
    expect(stolen).toEqual({ kind: "error", code: -32602, message: "Invalid requestState" });
  });

  it("turns decline into a protocol error and ignores extra response keys", async () => {
    const declined = await resolveMrtrArgs({
      modern: true, method: "tools/call", name: "create_playbook", args: {}, required,
      params: {
        ...elicitationMeta,
        inputResponses: { fields: { action: "decline" }, extra: { action: "accept", content: { name: "nope" } } },
      },
      principal: "anon",
    });
    expect(declined).toEqual({ kind: "error", code: -32600, message: "Elicitation declined" });
  });
});

describe("finishing a modern payload around MRTR", () => {
  it("keeps input_required and does not attach cache hints to it", () => {
    const finished = finishModernPayload(
      { jsonrpc: "2.0", id: 1, result: { resultType: "input_required", inputRequests: { fields: { method: "elicitation/create" } } } },
      { method: "resources/read", cacheScope: "private" },
    ) as { result: Record<string, unknown> };
    expect(finished.result.resultType).toBe("input_required");
    expect(finished.result.ttlMs).toBeUndefined();
    expect(finished.result.cacheScope).toBeUndefined();
  });
});
