---
name: playbooks
description: Work with the user's AgentPlaybooks playbooks through the connected AgentPlaybooks MCP server — list and open playbooks, adopt a playbook's persona and instructions, read and write its memory, use its skills, keep work documents on its canvas, call its connected tools, and use vault secrets without seeing their values. Use when the user mentions a playbook, asks Claude to remember something across sessions or tools, wants a shared team memory, or wants to call an API with a stored credential.
---

# Playbooks

A playbook is a portable agent setup the user keeps on AgentPlaybooks: one
persona (who the agent is), project instructions (the always-on rules),
skills, memory, canvas documents, connected MCP/OpenAPI tools, and a secret
vault. The same playbook follows the user into Claude, Cursor, Codex, Hermes,
and other clients, so what you write into it is visible there too — and to
anyone the playbook is shared with.

The plugin has two connections with the same tools:

- **agentplaybooks-account** reaches agentplaybooks.ai and signs in with
  OAuth. It works in every Claude app.
- **agentplaybooks-servers** runs on the user's machine, in Claude Code, and
  reaches every AgentPlaybooks server the user has logged in to with the CLI —
  the hosted one, their organisation's own, or several. With more than one,
  `list_playbooks` marks each playbook's `server`, a playbook tool goes to the
  server that has its `playbook_id`, and `create_playbook` needs `server`.

Through either, one connection reaches every playbook the account owns or has
been given, and each playbook tool takes a `playbook_id` (its UUID or GUID).
Use whichever has tools; when both reach a playbook, either works. If neither
has tools, nothing is signed in yet. In a Claude app, ask the user to open the
AgentPlaybooks connector and select **Connect**. In Claude Code, `/mcp` shows
each connection's state; a server is added by running the CLI's
`login --url=<server>` in the user's own terminal and reconnecting
`agentplaybooks-servers` from `/mcp` (see the agentplaybooks-cli skill).

## Start of a task

1. Reuse the selected playbook ID. A project the CLI has linked to a playbook
   names it in `.agentplaybooks/remote.json`; prefer that one. If the ID is
   unknown, use `list_playbooks` and ask which playbook to use when several
   names fit.
2. Use `get_playbook` when opening the playbook or when its persona,
   instructions, or overview are needed.
3. If the user wants Claude to *be* that playbook, follow its persona and
   instructions for the rest of the conversation. Say that you are doing so.
4. When the task needs shared memory context, use `get_memory_context` to read
   the relevant entries together.

## Memory

- Read with `get_memory_context` or `search_memory`. These are read-only.
- When other agents share the playbook, call `get_changes` with the cursor from
  your last call to see what they wrote since. It returns the current values,
  so no extra reads are needed. Keep the new cursor for next time.
- `read_memory` fetches one key in full. It also counts the access, so it is
  not declared read-only and Claude may ask before running it.
- Write with `write_memory`: a stable, descriptive `key`, a short
  `description`, and tags. Store facts, decisions, and constraints that a later
  session or another tool will need — not conversation transcripts.
- Do not write secrets, credentials, or personal data about third parties into
  memory. Memory is readable by every client and person with access.
- `delete_memory` and `archive_memories` remove things other people may rely
  on. Confirm with the user first and name what will be removed.

## Skills

Use `list_skills` only to discover a skill. With a known skill name or UUID and
filename, call `get_skill_reference` directly. For the main instructions the
filename is `SKILL.md`. Pass the exact heading without `#` in `section` when
only that section is needed. If you need to find an attachment filename, use
`get_skill(include_content=false)` for the manifest. For the full definition,
or when the reference tool is unavailable and you need the main instructions,
use `get_skill`.

Use `get_skill_references` for two to five known files or sections in the same
playbook when the connection offers it. Results follow the request order and
carry individual errors. Use individual reads when the batch tool is absent.

When a skill fits the task, read and follow its applicable instructions.
`create_skill` and `update_skill` change what every client of the playbook will
do next time, so show the user the content before writing, and prefer
`update_skill` over creating a near-duplicate.
`list_skill_versions` and `rollback_skill` undo a bad change.

## Canvas

Canvas documents are versioned markdown work products scoped to a run.
`list_canvas`, `get_canvas_toc`, and `read_canvas` to read; `patch_canvas_section`
to change one section without rewriting the document; `lock_canvas_section`
while editing a section someone else might also edit.

## Connected tools and secrets

- `list_mcp_servers` shows the servers a playbook federates; `find_tools`
  searches their tools, and `call_connected_tool` calls one.
- `list_secrets` shows secret *names* only. Values are never returned.
- `use_secret` makes a read request (GET or HEAD) to an allowed host with the
  secret injected server-side. `use_secret_write` does the same for writes.
  Name the host and the effect to the user before a write.
- Never ask the user to paste a credential into chat or pass its value as a
  tool argument, including vault-write or terminal-input arguments. To add one,
  prepare a small hidden-input upload program or reuse the reviewed helper in
  the [secure input guide](https://agentplaybooks.ai/docs/secure-secret-input).
  The user runs it in their own trusted terminal, outside the agent session.
  It must abort if echo cannot be disabled, send directly over verified HTTPS
  without redirects, avoid plaintext files and sanitize all output/errors.
  Specify the server, playbook and secret identifier; require an explicit
  create/rotate choice. Verify by metadata, without revealing the value.
  Browser-only users can enter it directly in the playbook's **Secrets** tab.

## Boundaries

- Changes to a shared playbook reach other people. Before a write, say which
  playbook and what changes.
- `delete_playbook` cannot be undone and removes every skill, memory entry,
  canvas, key, and secret in it. Only run it when the user names the playbook
  and confirms the deletion explicitly.
- If a tool refuses, report its message as given. Refusals name the missing
  permission or the reason, which is what the user needs to fix it.

Documentation: https://agentplaybooks.ai/docs/claude
