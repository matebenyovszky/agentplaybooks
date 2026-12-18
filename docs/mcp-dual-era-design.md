# Serving both MCP eras

Status: phases 0-3 done on both endpoints, the CLI relay and the Claude plugin bridge (2026-12). Listen is poll-only (no Durable Objects), gated by `MCP_LISTEN`, and polls one revision row per playbook.

## What happened

A playbook could not be added as a custom connector in Claude. Three fixes went
in before the real cause surfaced, and all three were the same mistake in
different clothes: **the endpoint claimed to be something it is not.**

- `404` for a private playbook claimed the URL did not exist, so clients
  reported a dead server instead of asking for a credential.
- `WWW-Authenticate: Bearer` claimed to be an OAuth protected resource, so
  clients started a flow that cannot complete — there is no metadata endpoint.
- `400 {"error": "Unsupported MCP protocol version"}` claimed to be a modern
  server that could not serve the version, but carried neither `-32022` nor a
  `data.supported` list to retry against.

None of it showed up in tests, because our own clients speak the same dialect we
serve. Only a spec-conforming stranger found it.

## The actual gap

Revision **2026-07-28** is current, and it is not an increment. It removed the
`initialize` handshake and protocol-level sessions. Version, identity and
capabilities travel as per-request `_meta`, mirrored into required HTTP headers.
The spec calls the two worlds *modern* (2026-07-28 and later) and *legacy*
(2025-11-25 and earlier), and its compatibility matrix is blunt about the two
combinations we are in:

| Client | Server | Outcome |
|---|---|---|
| Dual-era | Legacy | **Works** — if the legacy server does not pretend to be modern |
| Legacy | Modern | **Fails** — legacy clients have no fall-forward |

We are on both sides of that table, and only one side is currently safe:

- **As a server**, we are legacy. A dual-era client (Claude) reaches us by
  falling back, which now works — that was the third fix. Good enough to
  connect, but every modern client pays a wasted round trip, and a
  *modern-only* client cannot reach us at all.
- **As a client**, our MCP federation is legacy: it opens with `initialize` and
  tracks `Mcp-Session-Id`. Against a modern-only upstream that fails outright,
  and the failure lands on the user as "the federated server does not work".
  This is the more urgent half, because the upstreams people actually add —
  Cloudflare's and Supabase's hosted MCP servers — are being built for the
  current revision.

## What modern requires of a server

Mandatory, and mostly envelope work rather than new features:

- `server/discover` — a **MUST** implement RPC returning `supportedVersions`,
  `capabilities`, `_meta['io.modelcontextprotocol/serverInfo']` and optional
  `instructions`. It is the one thing a modern client can call before it knows
  anything about us.
- Per-request `_meta`: `io.modelcontextprotocol/protocolVersion`, `clientInfo`,
  `clientCapabilities` inside `params`.
- Header/body agreement: `MCP-Protocol-Version`, `Mcp-Method`, and `Mcp-Name`
  (for `tools/call`, `resources/read`, `prompts/get`) must match the body, with
  the `=?base64?…?=` sentinel decoded first. A mismatch is `400` and `-32020`.
- An unsupported version is `400` and `-32022` **with** `data.supported`.
- An unknown method is `404` and `-32601` — the status is what distinguishes a
  modern server from a legacy one that simply does not host the endpoint.
- `Origin` validation: if present and invalid, `403`. We do not do this today,
  and it is the transport's stated defence against DNS rebinding.
- `GET`/`DELETE` on the endpoint: `405`. `Mcp-Session-Id` and `Last-Event-ID`:
  ignore. (The 405 for GET already landed.)

Phase 3 now implements the two remaining 2026-07-28 surfaces. Per-request
progress SSE is still out of scope: ordinary RPCs stay a single JSON object.

- **MRTR** — modern `tools/call` may return `resultType: "input_required"` when
  the client declared form elicitation and a required primitive argument is
  missing. State rides in an HMAC-protected `requestState` continuation token
  (HKDF of `SECRETS_ENCRYPTION_KEY`); nothing is stored on the Worker.
- **`subscriptions/listen`** — a POST SSE stream: ack, opted-in list/resource
  notifications, then a graceful complete. Production Workers poll inside the
  request budget (~20s) and close. Self-hosted Node can wake from an in-process
  bus. Durable Objects are not bound (decided 2026-12: poll-only).
- **Who gets listen** — `MCP_LISTEN=on|entitled|off`. Self-hosted defaults to
  `on`; Workers (the hosted service) defaults to `entitled`, which serves only
  accounts with `account_entitlements.live_notifications = true` (set by the
  operator with the service role; on a playbook endpoint the playbook owner's
  account counts). Anonymous callers never get it. Without access,
  `server/discover` omits `listChanged` / `subscribe` and `subscriptions/listen`
  is method-not-found, so clients re-list as before.
- **What a poll costs** — triggers keep one `playbook_change_revisions` row per
  playbook (counters for guide, tools, skills, memory, canvas; bookkeeping-only
  updates such as memory access counts do not count). Each poll is one
  primary-key read. Upstream tool lists, which no database write announces,
  are re-fingerprinted every `MCP_LISTEN_FEDERATED_RECHECK_MS` (30s). Before the
  migration is applied the stream falls back to the old full fingerprint.
- **What changed** — `playbook_changes` logs each real memory or canvas write
  (key or `run_id/slug`, changed canvas section ids, writer). The `get_changes`
  tool pages it by cursor with current content attached, and works in every
  client. A listen stream subscribed to `playbook://{guid}/memory` or `/canvas`
  adds the new entries to `notifications/resources/updated` under
  `_meta["ai.agentplaybooks/changes"]` (values up to 2,000 characters). The
  cursor never passes a change younger than two seconds, so a change can
  repeat; clients dedupe by id. Entries are kept seven days.

## Phases

**Phase 0 — stop lying (done).** 401 instead of 404 for a protected playbook,
no OAuth challenge, no rejection of unknown protocol revisions. This is what
makes the documented fallback work at all.

**Phase 1 — modern era, server side (done).** Era detection in front of the existing
dispatch, envelope validation, `server/discover`, the four status/code
corrections, `Origin` validation. The tool and resource handlers are unchanged:
what differs between eras is the envelope, not the payload. A dual-era server is
explicitly allowed to serve both on one endpoint, selecting behaviour from how
the client opens — modern `_meta` means modern, `initialize` means legacy.

Phase 1 first landed on the playbook endpoint only, and it left out what the
revision asks of *results* rather than requests. It now covers both endpoints:

- `/api/mcp/manage` is dual-era too: `server/discover`, envelope validation,
  404 for `ping` and unknown methods. Authentication still comes before
  discovery there — that endpoint *is* an OAuth protected resource, so a 401
  is the honest answer, unlike a private playbook's handshake.
- Every modern result carries `resultType`; `server/discover`, the list
  methods, `resources/read` and the skills extension carry `ttlMs: 0` and a
  `cacheScope`. `public` is reserved for a public playbook asked without any
  credential; everything else is `private`. The handlers stay era-neutral —
  `finishModernResponse` adds these fields to a modern exchange's response in
  one place, keeping values a handler chose itself.
- `-32002` (resource not found) becomes `-32602` in a modern exchange, as the
  revision requires.
- `_meta["io.modelcontextprotocol/clientCapabilities"]` is required; a request
  without it is `400` and `-32602`. A version problem is reported first, so a
  client on an unknown revision still gets the `-32022` list to retry with.
- `Origin` is validated on both endpoints, in both eras: absent, our own, or a
  CORS-allowed origin passes; anything else is `403` before the body is read.
- The CLI's stdio relay (`apb mcp stdio`) mirrors `MCP-Protocol-Version`,
  `Mcp-Method` and `Mcp-Name` from a modern request's `_meta`, carries no
  session for it, and passes the modern 4xx refusals (`-32020`, `-32021`,
  `-32022`, `-32601`, `-32602`) through with their code — a generic `-32000`
  sent modern stdio clients to the wrong branch of their fallback.

**Phase 2 — modern era, federation client (done).** Opens modern: one POST
carrying per-request `_meta` and the mirrored headers, no handshake and no
session. Falls back to `initialize` only when a 4xx carries no recognized
modern error, and caches that verdict per origin, because the era belongs to
the server rather than to one request. An `UnsupportedProtocolVersionError` is
followed rather than surfaced: the newest version it advertises is tried before
giving up. The connection test reports which era answered, so "reached, legacy"
shows up as the warning it is — that upstream breaks when it drops the
handshake.

**Phase 3 — MRTR and `subscriptions/listen` (done, with an infra seam).** Both
MCP endpoints advertise, to callers allowed to listen, `tools.listChanged` (playbook also `resources.listChanged`
and `resources.subscribe`) on modern `server/discover` only — handshake
initialize is unchanged, because we still do not implement GET-SSE or
`resources/subscribe`. Listen is poll-based; `MCP_SUBSCRIBE_BACKEND=durable-object`
is accepted and currently falls back to poll. The CLI stdio relay streams SSE
events as stdio JSON-RPC messages. Federation forwards `inputResponses`,
`requestState` and inbound `clientCapabilities` on `tools/call`, and does not
open listen streams to upstreams.

## The rule this leaves behind

Say what we are. A server that reports an older version honestly interoperates;
a server that hints at a capability it lacks strands the client with nothing to
fall back to. Every one of the four bugs above was a hint we could not honour.
