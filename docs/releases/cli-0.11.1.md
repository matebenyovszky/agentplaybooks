# CLI and plugin 0.11.1

`agentplaybooks mcp stdio` speaks MCP revision 2026-07-28 to a current server.
A modern request goes out without a session, with the `MCP-Protocol-Version`,
`Mcp-Method` and `Mcp-Name` headers mirrored from its body. Non-ASCII names
travel in the specification's Base64 form. When the server refuses a modern
request, the relay passes on only the error code, a message capped at 300
characters and, for an unsupported version, the dated versions to retry with.
It reads at most 64 KiB of such a refusal. Every other failure stays the
generic message it was, so no remote body or credential reaches the client.
Clients that open with `initialize` keep the handshake and session as before
(#306).

The Claude plugin's local `agentplaybooks-servers` bridge speaks 2026-07-28 in
both directions. On stdio it answers `server/discover` and modern requests,
with `resultType`, caching hints, and the `-32602`, `-32022` and `-32601`
refusals that the revision defines. `2025-11-25` joins the handshake versions.
Upstream it opens each server with `server/discover` and stays stateless with
a current server. It falls back to `initialize` and a session for an older one.
The caller's own protocol `_meta` is not forwarded, so an older server never
misreads a call as modern. A stored key that is not a valid header value is
now refused in the bridge's own words. A connection failure is reported by its
system error code only, so the error never quotes the key. Both Claude plugin
manifests carry the icon, privacy policy, terms, support and documentation
links that the Claude plugin directory asks for (#307).

The Hermes memory plugin (0.4.1) no longer fails to start with
"'module' object is not callable". That error came when Hermes imported the
plugin again for another profile: the `token_source` submodule replaced the
helper function of the same name. Both Hermes plugins are now tested against
Hermes v1.0.4 as well as v0.22.4, v0.22.5 and `main` (#307).

The OpenAI directory package spells out the OAuth authorization, token and
registration URLs, as the submission rules require (#307).

All distribution manifests, the Claude directory plugin's pinned CLI version
and the Hermes installer instructions move to 0.11.1.
