---
title: AgentPlaybooks Now Speaks MCP 2026-07-28 — Stateless, on Every Endpoint
description: Both MCP endpoints, the Claude plugin's local bridge, the CLI's stdio relay and MCP federation now speak the stateless 2026-07-28 revision, and older clients keep working on the same URL.
date: 2026-12-15
author: Mate Benyovszky
---

# AgentPlaybooks Now Speaks MCP 2026-07-28 — Stateless, on Every Endpoint

The Model Context Protocol revision **2026-07-28**, often called "MCP 2.0"
although the specification itself uses no such name, is the largest change to MCP
since it launched. It removes the `initialize` handshake and protocol-level
sessions. Each request now carries its protocol version, client identity and
capabilities in `_meta`, and the HTTP headers repeat them so a load balancer can
route a request without reading its body. A client that wants to know what a
server offers calls `server/discover`.

AgentPlaybooks supports the new revision everywhere it speaks MCP. Clients built
for the older revisions keep working on the same URLs. You do not have to change
anything.

## What "dual-era" means here

The specification calls the two worlds *modern* (2026-07-28) and *legacy*
(2025-11-25 and earlier). A server may serve both on one endpoint, choosing by
how the client opens the conversation. We do exactly that:

- A request with `_meta["io.modelcontextprotocol/protocolVersion"]`, or one that
  opens with `server/discover`, is served the stateless way: no session, and the
  headers are checked against the body.
- A client that opens with `initialize` gets the handshake it expects, with the
  newest legacy revision it asked for.

The tool, resource and skill handlers are the same for both. Only the envelope
differs, and a single piece of code adds what the modern revision requires to
each response.

## What changed, endpoint by endpoint

**Playbook endpoint (`/api/mcp/<guid>`) and account endpoint
(`/api/mcp/manage`).** Both answer `server/discover` with the supported versions,
capabilities and instructions. In a modern exchange:

- every result carries `resultType`;
- discovery, list and read results carry the caching hints `ttlMs` and
  `cacheScope`. Results are only marked `public` for a public playbook that was
  asked without any credential;
- an unknown resource is reported as `-32602`, as the revision requires;
- a mismatch between headers and body is `400` with `-32020`, and an unsupported
  version is `400` with `-32022` plus the list of versions to retry with;
- `ping`, `initialize` and other methods the revision removed get `404` with `-32601`.

The account endpoint still asks for authentication before discovery, because it
is an OAuth protected resource and a `401` is how an OAuth client learns to sign
in. A private playbook still answers discovery without a key, because its
handshake must not start an OAuth flow that has nowhere to go.

**Origin validation.** Both endpoints now refuse a browser request from another
site with `403`, in either era. This is the transport's defence against DNS
rebinding. It matters most for a self-hosted instance inside a private network,
where a page on the internet could otherwise reach it through a visitor's
browser. Connectors, the CLI and gateways send no `Origin` header and are not
affected. A self-hosted instance lists its own web origins in `ALLOWED_ORIGINS`.

**MCP federation.** When a playbook connects an external MCP server, AgentPlaybooks
now opens in the modern era. It falls back to the handshake only when the server
does not recognise the request, and it remembers the answer per server. The
connection test shows which era answered.

**The Claude plugin's local bridge.** In Claude Code, the plugin's
`agentplaybooks-servers` connection serves every AgentPlaybooks server you have
logged in to with the CLI. It now accepts modern requests from Claude. Upstream,
it talks to each server in that server's own era: stateless with a current
server, and with a handshake and session for an older self-hosted one.

**The CLI's stdio relay (`apb mcp stdio`).** The relay used by Hermes and other
stdio clients now copies the version, method and name headers from a modern
request. It also passes the modern refusals through with their error codes, so
the client can retry or fall back instead of seeing a generic error.

## What we added, and what we still leave out

The revision also adds `subscriptions/listen` for change notifications and
multi-round-trip requests for asking the user something in the middle of a call.
We now serve both on the new protocol era. Handshake-era clients are unchanged.

A modern `tools/call` with a missing required argument returns
`resultType: "input_required"` and a signed `requestState` the client echoes
on retry.

`subscriptions/listen` is a POST that opens an SSE stream. The server polls
for changes within the request time budget, then closes; there are no Durable
Objects. It is gated by `MCP_LISTEN=on|entitled|off`. On the hosted service,
listen stays off until the account has the `live_notifications` entitlement.

What we still leave out is cross-isolate push — a listen on Workers only sees
what this request can poll — and we do not open `subscriptions/listen` to
federated upstream servers.

## Try it

```bash
curl -s https://agentplaybooks.ai/api/mcp/YOUR_GUID \
  -H 'Content-Type: application/json' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: server/discover' \
  -d '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{
        "io.modelcontextprotocol/protocolVersion":"2026-07-28",
        "io.modelcontextprotocol/clientCapabilities":{}}}}'
```

The [MCP integration guide](/docs/mcp-integration) has the details, under
*Protocol versions*.
