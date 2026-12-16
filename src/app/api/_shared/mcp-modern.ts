import { LATEST_PROTOCOL_VERSION, SUPPORTED_PROTOCOL_VERSIONS } from "./mcp-protocol";

/**
 * The 2026-07-28 envelope, for an endpoint whose payload handlers are shared
 * with the older initialize-based revisions.
 *
 * What changed in that revision is how a request identifies itself, not what
 * `tools/list` returns: version, identity and capabilities moved into
 * per-request `_meta`, mirrored into headers so intermediaries can route without
 * parsing bodies. So this module is only about the envelope — reading it,
 * checking that the headers agree with it, and refusing in the exact shapes the
 * spec defines. Everything past that point is era-agnostic.
 */

const META_PREFIX = "io.modelcontextprotocol/";
const BASE64_SENTINEL = /^=\?base64\?(.*)\?=$/;

/** Methods whose `Mcp-Name` header mirrors a body field. */
const NAME_SOURCE: Record<string, "name" | "uri"> = {
  "tools/call": "name",
  "prompts/get": "name",
  "resources/read": "uri",
};

export const HEADER_MISMATCH = -32020;
export const UNSUPPORTED_PROTOCOL_VERSION = -32022;
export const METHOD_NOT_FOUND = -32601;
export const INVALID_PARAMS = -32602;
/** Legacy "resource not found"; 2026-07-28 forbids it in favour of -32602. */
const LEGACY_RESOURCE_NOT_FOUND = -32002;

export type ModernMeta = {
  protocolVersion?: string;
  clientInfo?: unknown;
  clientCapabilities?: unknown;
};

export function readModernMeta(params: unknown): ModernMeta | null {
  const meta = (params as { _meta?: Record<string, unknown> } | undefined)?._meta;
  if (!meta || typeof meta !== "object") return null;
  const version = meta[`${META_PREFIX}protocolVersion`];
  if (typeof version !== "string") return null;
  return {
    protocolVersion: version,
    clientInfo: meta[`${META_PREFIX}clientInfo`],
    clientCapabilities: meta[`${META_PREFIX}clientCapabilities`],
  };
}

/**
 * Which era this request belongs to. A dual-era server picks from how the client
 * opens: per-request metadata means modern, `initialize` means legacy. A modern
 * client may also lead with `server/discover`, which has no legacy counterpart.
 */
export function isModernRequest(method: unknown, params: unknown): boolean {
  if (method === "server/discover") return true;
  return readModernMeta(params) !== null;
}

/** Header values may arrive Base64-wrapped when the plain form is not ASCII-safe. */
export function decodeHeaderValue(value: string): string {
  const match = BASE64_SENTINEL.exec(value);
  if (!match) return value;
  try {
    return new TextDecoder().decode(Uint8Array.from(atob(match[1]), (char) => char.charCodeAt(0)));
  } catch {
    return value;
  }
}

export type EnvelopeProblem = { code: number; message: string; data?: unknown; status: 400 };

/**
 * Header and body must agree, because a load balancer may route on the header
 * while we execute on the body. The spec makes that a hard rejection rather than
 * a preference for exactly that reason.
 */
export function validateModernEnvelope(
  request: Request,
  body: { method?: unknown; params?: unknown },
): EnvelopeProblem | null {
  const meta = readModernMeta(body.params);
  const headerVersion = request.headers.get("MCP-Protocol-Version");
  const method = typeof body.method === "string" ? body.method : "";

  if (!headerVersion) {
    return { code: HEADER_MISMATCH, message: "Missing required header: MCP-Protocol-Version", status: 400 };
  }
  if (meta?.protocolVersion && headerVersion !== meta.protocolVersion) {
    return {
      code: HEADER_MISMATCH,
      message: `Header mismatch: MCP-Protocol-Version header value '${headerVersion}' does not match body value '${meta.protocolVersion}'`,
      status: 400,
    };
  }

  const headerMethod = request.headers.get("Mcp-Method");
  if (!headerMethod) {
    return { code: HEADER_MISMATCH, message: "Missing required header: Mcp-Method", status: 400 };
  }
  if (headerMethod !== method) {
    return {
      code: HEADER_MISMATCH,
      message: `Header mismatch: Mcp-Method header value '${headerMethod}' does not match body value '${method}'`,
      status: 400,
    };
  }

  const nameField = NAME_SOURCE[method];
  if (nameField) {
    const bodyName = (body.params as Record<string, unknown> | undefined)?.[nameField];
    const headerName = request.headers.get("Mcp-Name");
    if (!headerName) {
      return { code: HEADER_MISMATCH, message: "Missing required header: Mcp-Name", status: 400 };
    }
    if (typeof bodyName === "string" && decodeHeaderValue(headerName) !== bodyName) {
      return {
        code: HEADER_MISMATCH,
        message: `Header mismatch: Mcp-Name header value does not match body value '${bodyName}'`,
        status: 400,
      };
    }
  }

  const requested = meta?.protocolVersion ?? headerVersion;
  if (!SUPPORTED_PROTOCOL_VERSIONS.has(requested)) {
    // The `supported` list is the whole point: without it a client has nothing
    // to retry with, which is how the previous 400 stranded Claude's connector.
    return {
      code: UNSUPPORTED_PROTOCOL_VERSION,
      message: "Unsupported protocol version",
      data: { supported: [...SUPPORTED_PROTOCOL_VERSIONS], requested },
      status: 400,
    };
  }

  // Version first: a client on a revision we do not serve needs the list above,
  // not a complaint about fields its revision may not even define.
  if (!meta) {
    return { code: INVALID_PARAMS, message: `Missing required _meta field: ${META_PREFIX}protocolVersion`, status: 400 };
  }
  const capabilities = meta.clientCapabilities;
  if (!capabilities || typeof capabilities !== "object" || Array.isArray(capabilities)) {
    return { code: INVALID_PARAMS, message: `Missing required _meta field: ${META_PREFIX}clientCapabilities`, status: 400 };
  }

  return null;
}

/**
 * `server/discover` is the one RPC a modern server MUST answer: it is how a
 * client learns our versions, capabilities and identity before committing to
 * anything.
 */
export function discoverResult(serverInfo: { name: string; version: string }, options: {
  capabilities?: Record<string, unknown>;
  instructions?: string;
  cacheScope?: CacheScope;
} = {}) {
  return {
    resultType: "complete",
    supportedVersions: [...SUPPORTED_PROTOCOL_VERSIONS].sort().reverse(),
    capabilities: options.capabilities ?? { tools: {}, resources: {} },
    // Discovery is answered fresh on every call; nothing here is worth the risk
    // of a client acting on a capability list we have since changed.
    ttlMs: 0,
    cacheScope: options.cacheScope ?? "private",
    _meta: { [`${META_PREFIX}serverInfo`]: serverInfo },
    ...(options.instructions ? { instructions: options.instructions } : {}),
  };
}

/**
 * "public" lets any client or shared proxy reuse a result for every user;
 * "private" limits reuse to the same authorization context. Anything that
 * depends on who is asking must be private.
 */
export type CacheScope = "public" | "private";

/**
 * Results that must carry caching hints in 2026-07-28 (the core list, plus the
 * skills extension's list and get).
 */
const CACHEABLE_METHODS = new Set([
  "server/discover",
  "tools/list",
  "prompts/list",
  "resources/list",
  "resources/templates/list",
  "resources/read",
  "skills/list",
  "skills/get",
]);

type ModernExchange = { method: string; cacheScope: CacheScope };
const modernExchanges = new WeakMap<Request, ModernExchange>();

/**
 * Record that this request was served in the modern era, so the response can
 * be finished in that era's shape once a handler has produced it. The scope
 * starts private and is widened only by a caller that knows the answer is the
 * same for everyone.
 */
export function markModernExchange(request: Request, method: string, cacheScope: CacheScope = "private"): void {
  modernExchanges.set(request, { method, cacheScope });
}

export function setModernCacheScope(request: Request, cacheScope: CacheScope): void {
  const exchange = modernExchanges.get(request);
  if (exchange) exchange.cacheScope = cacheScope;
}

/**
 * Add what 2026-07-28 requires of every result and that the shared, era-neutral
 * handlers do not write: `resultType` on every result, `ttlMs`/`cacheScope` on
 * the cacheable ones, and -32602 where a legacy handler said -32002. Values a
 * handler already set are kept. Legacy exchanges and bodies that are not a
 * JSON-RPC response pass through untouched.
 */
export function finishModernPayload(payload: unknown, exchange: ModernExchange): unknown {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const message = payload as { result?: unknown; error?: { code?: unknown } };
  if (message.result && typeof message.result === "object" && !Array.isArray(message.result)) {
    const result = message.result as Record<string, unknown>;
    const finished: Record<string, unknown> = { resultType: "complete", ...result };
    // Interim MRTR results are not cacheable: they are a prompt for this
    // request, not a representation of a list or resource.
    if (CACHEABLE_METHODS.has(exchange.method) && finished.resultType !== "input_required") {
      if (finished.ttlMs === undefined) finished.ttlMs = 0;
      if (finished.cacheScope === undefined) finished.cacheScope = exchange.cacheScope;
    }
    return { ...message, result: finished };
  }
  if (message.error && message.error.code === LEGACY_RESOURCE_NOT_FOUND) {
    return { ...message, error: { ...message.error, code: INVALID_PARAMS } };
  }
  return payload;
}

/** Above this, a result is finished by splicing text rather than parsing it. */
const PARSE_LIMIT_BYTES = 1024 * 1024;

/**
 * A large result (a canvas document, a big tool output) is not parsed and
 * re-serialised: that would hold three copies of it at once under the Worker's
 * memory limit. The fields are spliced in right after `"result":{` instead,
 * and only those the body does not mention at all, so a value a handler chose
 * is never duplicated. Bodies of any other shape are left alone.
 */
function spliceModernFields(text: string, exchange: ModernExchange): string {
  // An unescaped `"result":{` cannot occur inside a JSON string, and our
  // responses put `result` right after the scalar `id`, so the first one is the
  // top-level result — unless this is an error whose data nests one.
  const marker = text.indexOf('"result":{');
  if (marker < 0 || !text.startsWith('{"jsonrpc":"2.0"') || text.slice(0, marker).includes('"error"')) return text;
  const fields: string[] = [];
  if (!text.includes('"resultType"')) fields.push('"resultType":"complete"');
  if (CACHEABLE_METHODS.has(exchange.method)) {
    if (!text.includes('"ttlMs"')) fields.push('"ttlMs":0');
    if (!text.includes('"cacheScope"')) fields.push(`"cacheScope":${JSON.stringify(exchange.cacheScope)}`);
  }
  if (!fields.length) return text;
  const at = marker + '"result":{'.length;
  const separator = text[at] === "}" ? "" : ",";
  return text.slice(0, at) + fields.join(",") + separator + text.slice(at);
}

/**
 * Returns the finished body, or null when the response is not one to finish.
 * The original body is consumed either way, so the caller must use the result
 * whenever it is not null.
 */
export async function finishModernBody(request: Request, response: Response): Promise<string | null> {
  const exchange = modernExchanges.get(request);
  if (!exchange) return null;
  if (!response.body || !response.headers.get("Content-Type")?.includes("application/json")) return null;
  const text = await response.text();
  if (!text) return text;
  if (text.length > PARSE_LIMIT_BYTES) return spliceModernFields(text, exchange);
  let payload: unknown;
  try { payload = JSON.parse(text); } catch { return text; }
  const finished = finishModernPayload(payload, exchange);
  return finished === payload ? text : JSON.stringify(finished);
}

export async function finishModernResponse(request: Request, response: Response): Promise<Response> {
  const body = await finishModernBody(request, response);
  if (body === null) return response;
  const headers = new Headers(response.headers);
  headers.delete("Content-Length");
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}

export { LATEST_PROTOCOL_VERSION };
