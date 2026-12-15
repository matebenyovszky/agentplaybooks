# One plugin, several AgentPlaybooks servers

Status: feasibility study (2026-12). Nothing here is implemented yet beyond what
"Today" describes.

## The question

Someone uses the hosted service at agentplaybooks.ai and also their
organisation's own instance, or several instances. Can the AgentPlaybooks plugin
installed in Claude or ChatGPT reach all of them at once, as an option?

## Today

- **Claude Code** already can. The plugin's local `agentplaybooks-servers`
  connection (`plugins/agentplaybooks/server/servers.mjs`) serves every server
  the CLI holds a user key for. `list_playbooks` merges them, a call with a
  `playbook_id` goes to the server that has it, and `create_playbook` asks which
  server. It runs on the user's machine, so it also reaches servers inside a
  private network.
- **Hermes** can, because its own configuration takes any number of MCP servers.
- **claude.ai chat, Claude Desktop, Cowork in the cloud and ChatGPT** cannot. They
  only see the plugin's single remote connector, `agentplaybooks.ai/api/mcp/manage`.
- A playbook can already federate another AgentPlaybooks server's playbook
  endpoint as an MCP connection (the endpoint is an MCP server like any other).
  That puts one remote playbook's tools inside one local playbook. It does not
  give the account-level view (list, create, route by `playbook_id`).

## What the clients allow (checked 2026-12-15)

| Client | Several fixed connectors in one plugin | A URL the user types | One connection per instance, added by hand |
|---|---|---|---|
| Claude Code | Yes | Yes (`userConfig`) | Yes |
| claude.ai chat, Desktop | Yes, but the URLs are fixed at publish time | No: chat ignores `${user_config.*}` in a URL | Yes, a custom connector per instance |
| Cowork | Fixed URLs; local stdio only when the session runs on the user's computer | Only an option with a default; no prompt | Yes |
| ChatGPT | **One MCP server per plugin** | `urlTemplates`, for partners with an established relationship only | A developer-mode app per instance |
| Hermes | Yes | Yes | Yes |

Two more limits apply to every hosted client. A connector is reached from the
vendor's cloud, so a self-hosted instance must be reachable from the internet,
or through Claude's MCP tunnels on Enterprise plans. A Claude directory listing
can also accept a *URL pattern* chosen by the user, but only once the listing is
Verified, and it still gives one server per connection.

Sources:
[Claude plugins reference](https://code.claude.com/docs/en/plugins-reference),
[Claude plugin platform support](https://claude.com/docs/plugins/platform-support),
[Claude MCP tunnels](https://platform.claude.com/docs/en/agents-and-tools/mcp-tunnels/overview),
[OpenAI: build plugins](https://developers.openai.com/plugins/build/plugins),
[OpenAI: submission](https://developers.openai.com/plugins/deploy/submission),
Hermes developer guide at tag v1.0.4 (`apps/docs/content/en/developer-guide/`).

## Options

### A. One connection per server (works today)

The user adds each instance as its own custom connector in Claude, or its own
app in ChatGPT developer mode. No code. Each connection signs in separately, the
model sees duplicate tool names under different connectors, and nothing routes
by `playbook_id` across them. ChatGPT's public directory cannot be used for a
self-hosted instance.

### B. A hub: the account endpoint federates other servers (recommended)

The user picks one *home* server, whose `/api/mcp/manage` the plugin already
connects to, and links other AgentPlaybooks servers to it. The home server does
what `servers.mjs` does locally, but server-side:

- `list_playbooks` asks every linked server and marks each playbook with its
  server;
- a tool with `playbook_id` goes to the server that has the playbook;
- an optional `server` argument appears only when more than one server is linked.

This works in every client, because the client still sees one connector.

What it needs:

1. **Linked servers per account**: base URL, label, and a credential for the
   remote server. Store the credential encrypted like a vault secret, never
   return it, and let the user revoke it on either side.
2. **Credential to the remote server.** Phase 1: a user API key that the user
   creates on the remote server with the permissions they want to delegate. The
   remote server's own permission checks and audit log apply unchanged. Later:
   OAuth with a refresh token, so the remote server's sign-in decides.
3. **Routing code shared with `servers.mjs`.** Move the merge and routing logic
   into one module, so the local bridge and the hub cannot drift apart. The
   upstream client already speaks both MCP eras (2026-07-28 first, handshake as
   fallback).
4. **Outbound policy.** The hosted service reaches only public HTTPS addresses
   (`assertPublicDestination`, as federation does). A self-hosted hub may need
   to reach intranet addresses: allow them only by an explicit host list in its
   configuration, and turn linking off entirely where outbound traffic is
   forbidden.
5. **Audit on both sides.** The hub logs which linked server a call went to; the
   remote server logs the call under the delegated key as it does today.

The direction matters. Tool results pass through the hub. A self-hosted instance
that links to agentplaybooks.ai sends nothing private outward that the user did
not ask for. The reverse direction, agentplaybooks.ai holding a key to an
organisation's own instance, moves that organisation's playbook data through
the public cloud and needs the instance to be reachable from the internet. We
should offer the first by default and make the second a deliberate per-instance
choice.

Effort, roughly: linked-server storage, settings UI and revocation (medium);
shared routing module and hub wiring in `/api/mcp/manage` (medium; most logic
exists in `servers.mjs`); OAuth-based linking (larger, and can come later).

### C. Vendor URL patterns

A Verified Claude listing with a URL pattern, or OpenAI `urlTemplates`, lets each
installation point at the user's own server. It is still one server per
connection, needs a vendor relationship, and solves "my own server" rather than
"several servers". Worth pursuing for organisations that only use their own
instance, not as the multi-server answer.

## Recommendation

Build B in two phases: first read-and-route with user API keys
(`list_playbooks`, `get_playbook`, playbook tools by `playbook_id`), then
`create_playbook` across servers and OAuth-based linking. Keep A documented as
the no-code option. Pursue C separately for single-instance organisations.

Decisions needed before building:

- Should agentplaybooks.ai be allowed to hold keys to self-hosted instances at
  all, or only the other way round?
- Which permissions may a linked key carry at most (read-only first?)
- For self-hosted hubs: which intranet hosts may be linked, and is linking on or
  off by default?
