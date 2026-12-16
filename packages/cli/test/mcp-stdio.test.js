import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import { createMcpRelay, runMcpStdio } from "../src/mcp-stdio.js";
import { serverDefinition } from "../src/connect.js";

const url = "https://example.test/api/mcp/manage";
const env = { AGENTPLAYBOOKS_API_KEY: "test-secret" };
const request = (method, id = 1) => ({ jsonrpc: "2.0", id, method });

test("relay stays offline when idle and answers local ping without HTTP", async () => {
  let count = 0;
  const input = new PassThrough(), output = new PassThrough();
  let text = ""; output.on("data", chunk => { text += chunk; });
  const running = runMcpStdio({ url, env, input, output, fetchImpl: async () => { count++; throw new Error("unexpected HTTP"); } });
  await new Promise(resolve => setTimeout(resolve, 40));
  assert.equal(count, 0);
  input.write(JSON.stringify(request("ping")) + "\n");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(JSON.parse(text), { jsonrpc: "2.0", id: 1, result: {} });
  assert.equal(count, 0);
  input.end(); await running;
});

test("actual MCP requests forward once with credentials, protocol, session and unchanged results", async () => {
  const methods = [];
  const relay = createMcpRelay({ url: "https://example.test/hosted/api/mcp/manage", env, fetchImpl: async (_url, options) => {
    assert.equal(_url, "https://example.test/hosted/api/mcp/manage");
    const body = JSON.parse(options.body); methods.push(body.method);
    assert.equal(options.headers["X-API-Key"], "test-secret");
    assert.equal(options.redirect, "error");
    if (body.method === "initialize") return Response.json({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-03-26" } }, { headers: { "mcp-session-id": "session" } });
    assert.equal(options.headers["Mcp-Session-Id"], "session");
    assert.equal(options.headers["MCP-Protocol-Version"], "2025-03-26");
    if (body.method === "notifications/initialized") return new Response(null, { status: 202 });
    return Response.json({ jsonrpc: "2.0", id: body.id, result: { tools: [{ name: "example" }] } });
  } });
  await relay(request("initialize"));
  assert.equal(await relay({ jsonrpc: "2.0", method: "notifications/initialized" }), null);
  assert.equal((await relay(request("tools/list", 2))).result.tools[0].name, "example");
  assert.deepEqual(methods, ["initialize", "notifications/initialized", "tools/list"]);
});

test("transport failures never retry or expose response bodies and keys", async () => {
  let calls = 0;
  const relay = createMcpRelay({ url, env, fetchImpl: async () => { calls++; return new Response("test-secret", { status: 503 }); } });
  const result = await relay(request("tools/list"));
  assert.match(result.error.message, /HTTP 503/);
  assert.ok(!JSON.stringify(result).includes("test-secret"));
  assert.equal(calls, 1);
  const missing = createMcpRelay({ url, env: {}, fetchImpl: async () => { throw new Error("must not fetch"); } });
  assert.equal((await missing(request("initialize"))).error.code, -32001);
  for (const bad of ["http://remote.test/api/mcp/manage", "https://user:secret@example.test/api/mcp/manage", url + "?key=secret"]) assert.throws(() => createMcpRelay({ url: bad }), /HTTPS/);
});

test("rejects mismatched response ids and excessive responses", async () => {
  const mismatch = createMcpRelay({ url, env, fetchImpl: async () => Response.json({ jsonrpc: "2.0", id: 999, result: {} }) });
  assert.equal((await mismatch(request("tools/list"))).error.code, -32000);
  const huge = createMcpRelay({ url, env, fetchImpl: async () => new Response("x".repeat(8 * 1024 * 1024 + 1)) });
  assert.equal((await huge(request("tools/list"))).error.code, -32000);
});

test("Hermes uses credential references and stdio, without a keepalive setting", () => {
  const config = serverDefinition({ url, keyEnvVar: "AGENTPLAYBOOKS_API_KEY", target: "hermes" });
  assert.ok(config.command); assert.ok(config.args.includes("stdio"));
  assert.equal(config.env.AGENTPLAYBOOKS_API_KEY, "${AGENTPLAYBOOKS_API_KEY}");
  assert.equal(config.url, undefined); assert.equal(config.keepalive_interval, undefined);
});

const modernRequest = (method, params = {}, id = 1) => ({
  jsonrpc: "2.0", id, method,
  params: { ...params, _meta: { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} } },
});

test("modern requests mirror version, method and name headers and carry no session", async () => {
  const seen = [];
  const relay = createMcpRelay({ url, env, fetchImpl: async (_url, options) => {
    const body = JSON.parse(options.body); seen.push(options.headers);
    if (body.method === "initialize") return Response.json({ jsonrpc: "2.0", id: body.id, result: { protocolVersion: "2025-11-25" } }, { headers: { "mcp-session-id": "legacy" } });
    return Response.json({ jsonrpc: "2.0", id: body.id, result: { resultType: "complete" } }, { headers: { "mcp-session-id": "ignored" } });
  } });
  await relay(request("initialize"));
  await relay(modernRequest("server/discover", {}, 2));
  await relay(modernRequest("tools/call", { name: "Hello, 世界", arguments: {} }, 3));
  const [, discover, call] = seen;
  assert.equal(discover["MCP-Protocol-Version"], "2026-07-28");
  assert.equal(discover["Mcp-Method"], "server/discover");
  assert.equal(discover["Mcp-Session-Id"], undefined);
  assert.equal(discover["Mcp-Name"], undefined);
  assert.equal(call["Mcp-Method"], "tools/call");
  assert.equal(call["Mcp-Name"], `=?base64?${Buffer.from("Hello, 世界", "utf8").toString("base64")}?=`);
  assert.equal(call["Mcp-Session-Id"], undefined);
});

test("modern refusals reach the client with their code; anything else stays generic", async () => {
  const unsupported = createMcpRelay({ url, env, fetchImpl: async (_url, options) => Response.json({
    jsonrpc: "2.0", id: JSON.parse(options.body).id,
    error: { code: -32022, message: "Unsupported protocol version", data: { supported: ["2026-07-28", "2025-11-25", "test-secret"], requested: "2099-01-01" } },
  }, { status: 400 }) });
  const refused = await unsupported(modernRequest("tools/list"));
  assert.deepEqual(refused.error, { code: -32022, message: "Unsupported protocol version", data: { supported: ["2026-07-28", "2025-11-25"] } });

  const notFound = createMcpRelay({ url, env, fetchImpl: async () => Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32601, message: "Method not found: ping" } }, { status: 404 }) });
  assert.equal((await notFound(modernRequest("logging/setLevel"))).error.code, -32601);

  const leaky = createMcpRelay({ url, env, fetchImpl: async () => Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32000, message: "test-secret" } }, { status: 400 }) });
  const generic = await leaky(modernRequest("tools/list"));
  assert.match(generic.error.message, /HTTP 400/);
  assert.ok(!JSON.stringify(generic).includes("test-secret"));

  const legacy = createMcpRelay({ url, env, fetchImpl: async () => Response.json({ jsonrpc: "2.0", id: 1, error: { code: -32602, message: "detail" } }, { status: 400 }) });
  assert.match((await legacy(request("tools/list"))).error.message, /HTTP 400/);
});

test("modern ping is answered locally as removed", async () => {
  const relay = createMcpRelay({ url, env, fetchImpl: async () => { throw new Error("unexpected HTTP"); } });
  assert.equal((await relay(modernRequest("ping"))).error.code, -32601);
});

test("subscriptions/listen SSE is emitted as stdio JSON-RPC messages in order", async () => {
  const relay = createMcpRelay({ url, env, fetchImpl: async () => new Response(
    [
      `data: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/subscriptions/acknowledged", params: { notifications: { toolsListChanged: true } } })}\r\n\r\n`,
      `data: ${JSON.stringify({ jsonrpc: "2.0", method: "notifications/tools/list_changed", params: { _meta: { "io.modelcontextprotocol/subscriptionId": 1 } } })}\r\n\r\n`,
      `data: ${JSON.stringify({ jsonrpc: "2.0", id: 1, result: { resultType: "complete" } })}\r\n\r\n`,
    ].join(""),
    { headers: { "Content-Type": "text/event-stream" } },
  ) });
  const seen = [];
  const last = await relay(modernRequest("subscriptions/listen", { notifications: { toolsListChanged: true } }), (message) => seen.push(message));
  assert.equal(last, null);
  assert.equal(seen.length, 3);
  assert.equal(seen[0].method, "notifications/subscriptions/acknowledged");
  assert.equal(seen[1].method, "notifications/tools/list_changed");
  assert.equal(seen[2].result.resultType, "complete");
});
