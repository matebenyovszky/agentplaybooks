#!/usr/bin/env node
/**
 * Smoke-checks the deployed MCP surface.
 *
 * Every assertion here is a bug that actually shipped and was found by hand —
 * by clicking a button in the dashboard, or by curling the endpoint during a
 * debugging session. Unit tests missed all of them for the same reason: they
 * exercise handlers directly, so they cannot see whether the platform routes a
 * request to the handler, or whether the deploy carrying the fix went out.
 *
 * Usage:
 *   node scripts/smoke-mcp.mjs
 *   SMOKE_URL=https://staging.example.com node scripts/smoke-mcp.mjs
 *   SMOKE_PRIVATE_GUID=<guid> node scripts/smoke-mcp.mjs   # adds the auth checks
 *
 * Exits non-zero if any check fails, so CI or a scheduled run can own it
 * instead of a person.
 */

const BASE = (process.env.SMOKE_URL ?? "https://agentplaybooks.ai").replace(/\/+$/, "");
const PUBLIC_GUID = process.env.SMOKE_PUBLIC_GUID ?? "clawdbot-personal-assistant";
const PRIVATE_GUID = process.env.SMOKE_PRIVATE_GUID ?? null;
const TIMEOUT_MS = 20_000;

const MODERN_VERSION = "2026-07-28";
const LEGACY_VERSIONS = new Set(["2024-11-05", "2025-03-26", "2025-06-18", "2025-11-25"]);

const results = [];

function record(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? "ok  " : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
}

async function request(path, init = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const response = await fetch(`${BASE}${path}`, { ...init, signal: controller.signal });
    const text = await response.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { response, text, json };
  } finally {
    clearTimeout(timer);
  }
}

function rpc(method, { id = 1, params = {}, version = MODERN_VERSION, modern = true } = {}) {
  const body = {
    jsonrpc: "2.0",
    ...(id === null ? {} : { id }),
    method,
    params: modern
      ? {
          ...params,
          // 2026-07-28 requires both on every request; the server answers -32602 without them.
          _meta: {
            "io.modelcontextprotocol/protocolVersion": version,
            "io.modelcontextprotocol/clientCapabilities": {},
            "io.modelcontextprotocol/clientInfo": { name: "smoke", version: "1" },
          },
        }
      : params,
  };
  return {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": version,
      ...(modern ? { "Mcp-Method": method } : {}),
    },
    body: JSON.stringify(body),
  };
}

async function checkStreamRequestIsDeclined() {
  const { response } = await request(`/api/mcp/${PUBLIC_GUID}`, { headers: { Accept: "text/event-stream" } });
  // A GET means "open an SSE stream". We offer none, so the spec wants 405 —
  // answering 200 with the manifest hands a document to a client expecting a
  // stream.
  record(
    "GET with Accept: text/event-stream is declined with 405",
    response.status === 405 && response.headers.get("allow") === "POST",
    `HTTP ${response.status}, Allow: ${response.headers.get("allow") ?? "(none)"}`,
  );
}

async function checkNotificationIsNotAnswered() {
  const { response, text } = await request(`/api/mcp/${PUBLIC_GUID}`, rpc("notifications/initialized", { id: null }));
  // Answering a notification at all — even with a well-formed error — makes a
  // conforming client treat the connection as failed.
  record(
    "a notification gets 202 and no body",
    response.status === 202 && text === "",
    `HTTP ${response.status}, body ${text.length} chars`,
  );
}

async function checkModernDiscovery() {
  const { response, json } = await request(`/api/mcp/${PUBLIC_GUID}`, rpc("server/discover"));
  const versions = json?.result?.supportedVersions;
  record(
    "server/discover reports supported versions",
    response.status === 200 && Array.isArray(versions) && versions.includes(MODERN_VERSION),
    Array.isArray(versions) ? versions.join(", ") : `HTTP ${response.status}`,
  );
}

async function checkLegacyHandshakeStillNegotiates() {
  const { response, json } = await request(
    `/api/mcp/${PUBLIC_GUID}`,
    rpc("initialize", { params: { protocolVersion: "2025-11-25", capabilities: {}, clientInfo: { name: "smoke", version: "1" } }, version: "2025-11-25", modern: false }),
  );
  const negotiated = json?.result?.protocolVersion;
  // A handshake must never be answered with a revision that has no handshake.
  record(
    "initialize negotiates a version that still has a handshake",
    response.status === 200 && LEGACY_VERSIONS.has(negotiated),
    `${negotiated ?? `HTTP ${response.status}`}`,
  );
}

async function checkUnknownVersionIsNotRejected() {
  const { response } = await request(`/api/mcp/${PUBLIC_GUID}`, rpc("notifications/initialized", { id: null, version: "2099-01-01" }));
  // An allowlist of known revisions rejects every future one, and a dual-era
  // client cannot fall back from that 400.
  record(
    "an unknown protocol revision is not rejected outright",
    response.status !== 400,
    `HTTP ${response.status}`,
  );
}

async function checkToolSchemasAreStrictClientSafe() {
  // Hermes validates the whole ListToolsResult with pydantic: one tool whose
  // outputSchema is a top-level array and the client rejects everything —
  // "3 validation errors", connection parked, zero tools.
  const { response, json } = await request(`/api/mcp/${PUBLIC_GUID}`, rpc("tools/list", { version: "2025-06-18", modern: false }));
  const tools = json?.result?.tools ?? [];
  const offenders = tools
    .filter((tool) =>
      tool.inputSchema?.type !== "object"
      || (tool.outputSchema !== undefined && tool.outputSchema?.type !== "object"))
    .map((tool) => tool.name);
  record(
    "every advertised tool schema survives a strict client",
    response.status === 200 && tools.length > 0 && offenders.length === 0,
    offenders.length ? `offenders: ${offenders.slice(0, 5).join(", ")}` : `${tools.length} tools clean`,
  );
}

async function checkUnknownMethod() {
  const { response, json } = await request(`/api/mcp/${PUBLIC_GUID}`, rpc("does/not/exist"));
  record(
    "an unknown method answers 404 with -32601",
    response.status === 404 && json?.error?.code === -32601,
    `HTTP ${response.status}, code ${json?.error?.code ?? "(none)"}`,
  );
}

async function checkConnectionTestRouteIsReachable() {
  // The handler refuses an unauthenticated caller; what matters here is that the
  // request reaches a handler at all. A missing Next.js route file answers with
  // an HTML 404 page, which is what "Unexpected non-whitespace character after
  // JSON" in the dashboard actually meant.
  const uuid = "00000000-0000-4000-8000-000000000000";
  const { response, json, text } = await request(`/api/mcp/config/${uuid}/test`, { method: "POST" });
  record(
    "the connection-test route answers JSON, not an HTML 404",
    json !== null,
    `HTTP ${response.status}, ${json ? "JSON" : `not JSON: ${text.slice(0, 40)}`}`,
  );
}

async function checkPrivatePlaybookChallenge() {
  if (!PRIVATE_GUID) {
    console.log("skip  private playbook checks (set SMOKE_PRIVATE_GUID to enable)");
    return;
  }

  const { response } = await request(`/api/mcp/${PRIVATE_GUID}`);
  const resource = `${BASE}/api/mcp/${PRIVATE_GUID}`;
  const metadataPath = `/.well-known/oauth-protected-resource/api/mcp/${PRIVATE_GUID}`;
  const metadataUrl = `${BASE}${metadataPath}`;
  // The challenge must point to metadata for this exact private resource.
  record(
    "a private playbook answers 401 with its OAuth metadata URL",
    response.status === 401
      && response.headers.get("www-authenticate") === `Bearer resource_metadata="${metadataUrl}"`,
    `HTTP ${response.status}, WWW-Authenticate: ${response.headers.get("www-authenticate") ?? "(none)"}`,
  );

  const metadata = await request(metadataPath);
  record(
    "the private resource publishes usable OAuth metadata",
    metadata.response.status === 200
      && metadata.json?.resource === resource
      && Array.isArray(metadata.json?.authorization_servers)
      && metadata.json.authorization_servers.some((url) => /^https:\/\//.test(url)),
    `HTTP ${metadata.response.status}, resource: ${metadata.json?.resource ?? "(none)"}`,
  );

  // The handshake stays available before a connector applies credentials.
  const handshake = await request(
    `/api/mcp/${PRIVATE_GUID}`,
    rpc("initialize", { params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "smoke", version: "1" } }, version: "2025-06-18", modern: false }),
  );
  record(
    "a private playbook completes the handshake without a credential",
    handshake.response.status === 200 && typeof handshake.json?.result?.protocolVersion === "string",
    `HTTP ${handshake.response.status}, ${handshake.json?.result?.protocolVersion ?? handshake.json?.error?.message ?? "no result"}`,
  );

  // …and the credential still decides what can be read.
  const listing = await request(`/api/mcp/${PRIVATE_GUID}`, rpc("tools/list", { version: "2025-06-18", modern: false }));
  record(
    "a private playbook still refuses tools/list without a credential",
    listing.response.status === 401,
    `HTTP ${listing.response.status}`,
  );

  // A bare key with no `Bearer` scheme is what a client writes when its config
  // maps header names to values. Demanding the scheme made a correct key
  // unrecognisable, and the refusal then blamed a permission — so the shape of
  // this answer is the check: 403 about permissions means the key was parsed.
  const bareKey = await request(`/api/mcp/${PRIVATE_GUID}`, {
    ...rpc("tools/list", { version: "2025-06-18", modern: false }),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "apb_smoke_not_a_real_key",
    },
  });
  record(
    "a bare key in Authorization is parsed, not reported as malformed",
    bareKey.response.status === 403 && /memory:read/.test(bareKey.json?.error?.message ?? ""),
    `HTTP ${bareKey.response.status}, ${bareKey.json?.error?.message?.slice(0, 60) ?? "no message"}`,
  );

  // And a placeholder the client never expanded must not be diagnosed as a
  // permission problem, which sends the operator to edit settings that are fine.
  const placeholder = await request(`/api/mcp/${PRIVATE_GUID}`, {
    ...rpc("tools/list", { version: "2025-06-18", modern: false }),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      Authorization: "${APBKS_KEY_SMOKE}",
    },
  });
  record(
    "an unexpanded ${VAR} is named as such, not as a missing permission",
    /unexpanded variable reference/.test(placeholder.json?.error?.message ?? ""),
    `HTTP ${placeholder.response.status}, ${placeholder.json?.error?.message?.slice(0, 60) ?? "no message"}`,
  );

  // The handshake must not leak the playbook's own identity to a caller that
  // has not authenticated.
  const info = handshake.json?.result?.serverInfo;
  record(
    "the unauthenticated handshake carries generic identity only",
    info?.name === "AgentPlaybooks",
    `serverInfo.name: ${info?.name ?? "(none)"}`,
  );
}

console.log(`Smoke-checking ${BASE}\n`);

for (const check of [
  checkStreamRequestIsDeclined,
  checkNotificationIsNotAnswered,
  checkModernDiscovery,
  checkLegacyHandshakeStillNegotiates,
  checkUnknownVersionIsNotRejected,
  checkToolSchemasAreStrictClientSafe,
  checkUnknownMethod,
  checkConnectionTestRouteIsReachable,
  checkPrivatePlaybookChallenge,
]) {
  try {
    await check();
  } catch (error) {
    record(check.name, false, error instanceof Error ? error.message : String(error));
  }
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
if (failed.length > 0) {
  console.error(`\nFailed: ${failed.map((result) => result.name).join("; ")}`);
  process.exit(1);
}
