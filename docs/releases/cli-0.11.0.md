# CLI and plugin 0.11.0

`agentplaybooks hermes sync` can now read private bundles. `--key-env=<VAR>`
names an environment variable holding an API key that may read the bundle and
its bot playbooks. The key is only sent as `X-API-Key` on those reads, never
written, and redirects are refused so it cannot follow one. Without the flag,
bundles are still read anonymously and must be public or unlisted. On the
server side, `GET /api/playbooks/:guid` serves a private playbook to a
collaborator's user key with that collaborator's role, or to a playbook key that
may read every part of the payload (#285, #286).

Desktop agents can sign in with Microsoft Entra ID instead of carrying an
`apb_` key, on instances that configure `ENTRA_TENANT_ID` and
`ENTRA_CLIENT_ID`. `login`, `token`, `whoami` and `logout` accept `--entra`
(PKCE on a loopback redirect, silent renewal through Entra, session stored with
Windows DPAPI), and `mcp stdio --entra` sends a bearer token that is renewed
on demand. On Windows the browser is now opened through `rundll32`, so sign-in
URLs are no longer cut at `&` (#282).

The bundled skills document batched skill reference reads
(`get_skill_references`) for reading several reference files in one call (#283).

All distribution manifests, the Claude directory plugin's pinned CLI version
and the Hermes installer instructions move to 0.11.0.
