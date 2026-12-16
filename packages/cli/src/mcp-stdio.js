import readline from "node:readline";

const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const MAX_ERROR_BYTES = 64 * 1024;
const META_VERSION = "io.modelcontextprotocol/protocolVersion";
/** Methods whose name or URI the 2026-07-28 HTTP transport mirrors in `Mcp-Name`. */
const NAME_SOURCE = { "tools/call": "name", "prompts/get": "name", "resources/read": "uri" };
/** Errors a modern server answers with a 4xx; the client needs them verbatim to retry or fall back. */
const MODERN_ERRORS = new Set([-32020, -32021, -32022, -32601, -32602]);

/** The protocol version a 2026-07-28 request carries in `_meta`; absent on the handshake era. */
function modernVersion(message) {
  const version = message.params?._meta?.[META_VERSION];
  return typeof version === "string" ? version : null;
}

/** Header values are sent plain when ASCII-safe, otherwise in the spec's Base64 sentinel. */
export function headerValue(value) {
  return /^[\x21-\x7e](?:[\x20-\x7e]*[\x21-\x7e])?$/.test(value) && !value.startsWith("=?base64?")
    ? value
    : `=?base64?${Buffer.from(value, "utf8").toString("base64")}?=`;
}

/**
 * A modern error from our own endpoint, reduced to the fields a client acts on.
 * Anything else stays behind the generic message, so a remote body can never
 * carry a credential back into the agent's context.
 */
async function modernRefusal(response, id) {
  if (![400, 403, 404].includes(response.status) || !response.headers.get("content-type")?.includes("application/json")) return null;
  // Read at most MAX_ERROR_BYTES: a refusal is small, and anything larger is
  // not one we pass on, so it is never buffered whole.
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks = []; let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_ERROR_BYTES) return null;
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  const text = Buffer.concat(chunks).toString("utf8");
  let body;
  try { body = JSON.parse(text); } catch { return null; }
  const error = body?.error;
  if (body?.jsonrpc !== "2.0" || body.id !== id || !MODERN_ERRORS.has(error?.code)) return null;
  const supported = error.code === -32022 && Array.isArray(error.data?.supported)
    ? error.data.supported.filter(version => typeof version === "string" && /^\d{4}-\d{2}-\d{2}$/.test(version))
    : null;
  return {
    jsonrpc: "2.0", id,
    error: {
      code: error.code,
      message: String(error.message ?? "").slice(0, 300),
      ...(supported ? { data: { supported } } : {}),
    },
  };
}

/** Demand-driven transport for AgentPlaybooks' JSON MCP endpoints. No timer,
 * health poll, discovery refresh, or automatic retry issues a network request.
 * Hermes leaves a stdio connection idle instead of pinging an HTTP server. */
/**
 * `credential`, when given, replaces the environment key: an async function
 * returning the Authorization header value, e.g. a Microsoft Entra ID session
 * renewed on demand (`mcp stdio --entra`).
 */
export function createMcpRelay({ url, keyEnvVar = "AGENTPLAYBOOKS_API_KEY", keyHeader = "X-API-Key", env = process.env, fetchImpl = fetch, signal, allowInsecureHttp = false, credential }) {
  const endpoint = new URL(url);
  if (endpoint.username || endpoint.password || endpoint.search || endpoint.hash ||
      !/\/api\/mcp\/(?:manage|[a-f0-9-]+)$/i.test(endpoint.pathname) ||
      !(endpoint.protocol === "https:" || endpoint.protocol === "http:" && (allowInsecureHttp || ["localhost", "127.0.0.1", "[::1]"].includes(endpoint.hostname)))) {
    throw new Error("Use an AgentPlaybooks HTTPS MCP endpoint (localhost HTTP is also supported).");
  }
  if (!/^[A-Z_][A-Z0-9_]*$/.test(keyEnvVar) || !["X-API-Key", "Authorization"].includes(keyHeader)) throw new Error("Invalid credential reference or header.");
  let session, protocol;
  return async (message, emit) => {
    const hasId = Object.hasOwn(message ?? {}, "id");
    const id = hasId ? message.id : null;
    const error = (code, text) => ({ jsonrpc: "2.0", id, error: { code, message: text } });
    if (!message || Array.isArray(message) || message.jsonrpc !== "2.0" || typeof message.method !== "string") return error(-32600, "Invalid JSON-RPC request.");
    const modern = modernVersion(message);
    // A local liveness probe needs no hosted data. Normal Hermes stdio does not
    // send these, but an explicitly configured probe still stays on this host.
    // 2026-07-28 removed ping, so a modern request gets the server's answer.
    if (message.method === "ping") {
      if (!hasId) return null;
      return modern ? error(-32601, "Method not found: ping") : { jsonrpc: "2.0", id, result: {} };
    }
    let headers;
    if (credential) {
      let authorization;
      try { authorization = await credential(); }
      catch (failure) { return hasId ? error(-32001, failure instanceof Error ? failure.message : "Sign-in required.") : null; }
      headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", Authorization: authorization };
    } else {
      const key = env[keyEnvVar];
      if (!key) return hasId ? error(-32001, `Configure ${keyEnvVar} in the selected profile's secret environment.`) : null;
      headers = { "Content-Type": "application/json", Accept: "application/json, text/event-stream", [keyHeader]: key };
    }
    if (modern) {
      // Stateless: version and method travel with every request, mirrored from
      // the body the client wrote, and no session is carried.
      headers["MCP-Protocol-Version"] = modern;
      headers["Mcp-Method"] = message.method;
      const nameField = NAME_SOURCE[message.method];
      const name = nameField ? message.params?.[nameField] : undefined;
      if (typeof name === "string") headers["Mcp-Name"] = headerValue(name);
    } else {
      if (session) headers["Mcp-Session-Id"] = session;
      if (protocol) headers["MCP-Protocol-Version"] = protocol;
    }
    try {
      const timeout = AbortSignal.timeout(90_000);
      const response = await fetchImpl(endpoint.href, {
        method: "POST", headers, body: JSON.stringify(message), redirect: "error",
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
      if (!response.ok) {
        // A modern client decides between retrying, falling back to the
        // handshake, and giving up from these codes; a generic -32000 would
        // send it down the wrong path.
        const refusal = hasId && modern ? await modernRefusal(response, id) : null;
        if (refusal) return refusal;
        if (!response.bodyUsed) await response.body?.cancel();
        return hasId ? error(-32000, `AgentPlaybooks HTTP ${response.status}.`) : null;
      }
      if (!modern) session = response.headers.get("mcp-session-id") ?? session;
      if (!hasId) { await response.body?.cancel(); return null; }
      const sse = (response.headers.get("content-type") || "").includes("text/event-stream");
      if (sse) return readSse(response.body, id, emit);
      const reader = response.body.getReader();
      const chunks = []; let size = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          size += value.byteLength;
          if (size > MAX_RESPONSE_BYTES) throw new Error("Response too large");
          chunks.push(value);
        }
      } finally { await reader.cancel(); }
      const result = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (result.jsonrpc !== "2.0" || result.id !== id || !("result" in result || "error" in result)) throw new Error("Invalid response");
      if (message.method === "initialize" && result.result?.protocolVersion) protocol = result.result.protocolVersion;
      if (emit) { emit(result); return null; }
      return result;
    } catch {
      // Neither remote error bodies nor fetch exceptions may echo credentials.
      return hasId ? error(-32000, "AgentPlaybooks connection failed or returned an invalid response; no automatic retry was made.") : null;
    }
  };
}

/**
 * Streamable HTTP SSE: each `data:` payload is one JSON-RPC message. Notifications
 * (ack, list_changed) have no `id`; the listen result does. `emit` writes them
 * to stdio as they arrive so a `subscriptions/listen` is not buffered until close.
 */
async function readSse(body, id, emit) {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let size = 0;
  let last = null;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) {
        size += value.byteLength;
        if (size > MAX_RESPONSE_BYTES) throw new Error("Response too large");
        buffer += decoder.decode(value, { stream: !done });
      }
      const events = buffer.split(/\r?\n\r?\n/);
      buffer = done ? "" : events.pop();
      for (const event of events) {
        const data = event.split(/\r?\n/).filter(line => line.startsWith("data:")).map(line => line.slice(5).trim()).join("\n");
        if (!data || data === "[DONE]") continue;
        const parsed = JSON.parse(data);
        if (emit) emit(parsed);
        if (parsed && parsed.jsonrpc === "2.0" && parsed.id === id) last = parsed;
      }
      if (done) break;
    }
  } finally { await reader.cancel().catch(() => {}); }
  if (emit) return null;
  if (!last || !("result" in last || "error" in last)) throw new Error("Invalid response");
  return last;
}

export async function runMcpStdio(options = {}) {
  const input = options.input ?? process.stdin, output = options.output ?? process.stdout;
  const controller = new AbortController();
  const relay = createMcpRelay({ ...options, signal: controller.signal });
  const lines = readline.createInterface({ input, crlfDelay: Infinity });
  const pending = new Set();
  const send = message => { if (message) output.write(JSON.stringify(message) + "\n"); };
  try {
    for await (const line of lines) {
      if (!line.trim()) continue;
      let message;
      try { message = JSON.parse(line); }
      catch { send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Invalid JSON." } }); continue; }
      if (pending.size >= 16) {
        if (Object.hasOwn(message ?? {}, "id")) send({ jsonrpc: "2.0", id: message.id, error: { code: -32000, message: "Too many concurrent requests." } });
        continue;
      }
      const task = relay(message, send).then(leftover => { if (leftover) send(leftover); }).finally(() => pending.delete(task));
      pending.add(task);
    }
  } finally {
    controller.abort();
    await Promise.allSettled(pending);
    lines.close();
  }
}
