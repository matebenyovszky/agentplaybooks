# Management API & MCP Server

This guide explains how to programmatically manage AgentPlaybooks using the Management API or MCP Server. This enables AI agents to create, update, and delete playbooks on behalf of users.

## Overview

AgentPlaybooks provides protocol projections over one shared operation model:

1. **REST/OpenAPI** - Standard resource endpoints plus operation endpoints
2. **User MCP control plane** - Account lifecycle plus every playbook operation
3. **Direct playbook MCP** - The same playbook operations with identity in the URL

Interactive clients can authenticate with **OAuth 2.1 + PKCE**. **User API
Keys** remain available for automation, CI, and clients that do not support
OAuth. Both credentials resolve to the same AgentPlaybooks account and the
same authorization boundaries.

## Compact MCP discovery

`/api/mcp/manage` advertises 15 common tools by default (`toolset=core`).
Use `find_tools({query: "reset persona"})` to discover another operation and
its input schema before choosing a playbook. The default is a compact catalog:
existing direct calls still work with their original permissions.
Clients that can invoke only tools registered during their initial discovery
should use `?toolset=full` or select a domain view covering their workflow.

| Connection query | Advertised operations | Call restriction |
| --- | --- | --- |
| omitted or `?toolset=core` | 15 common tools | Existing permissions |
| `?toolset=full` | Complete catalog, including legacy persona names | Existing permissions |
| `?toolset=runtime` | Runtime work, excluding configuration administration | Enforced |
| `?toolset=memory` | Memory and task planning | Enforced |
| `?toolset=canvas` | Canvas documents and sections | Enforced |
| `?toolset=secrets` | Secret metadata, proxy use and administration | Enforced |
| `?toolset=admin` | Playbook, persona, skill and server administration | Enforced |

Pinned views also include `list_playbooks`, `get_playbook` and `find_tools`
for navigation. `find_tools` searches only operations allowed by the pinned
view. A view never grants additional account or playbook permissions. Unknown
view names fail instead of silently widening access. Query parameters are
client-selected limits, not a substitute for issuing restricted API keys.

Use `update_persona({playbook_id, name, system_prompt, metadata})` to edit
selected persona fields. `persona_id` is optional; if supplied it must equal
`playbook_id`. `reset_persona({playbook_id})` discards custom persona settings
and restores Assistant. Legacy `create_persona` and `delete_persona` calls
remain supported.

Use `write_memory` for a fact or note; `create_task_graph` for a multi-step plan;
`update_task_status` for an existing task's progress. A shared storage table
does not make these operations interchangeable.

## Measuring actual MCP use

Both MCP endpoints emit `mcp.tool_usage` structured events for tool calls.
They include the known tool name, success/error, duration and a hashed account
or shared-credential reference. They do not contain arguments, result content,
emails, IPs, credentials or error messages. Forwarded management calls are
counted once; HTTP 200 JSON-RPC failures remain failures. Discovery and
handshake traffic is separate. The existing database audit trail remains the
source for auditable changes; these operational logs are usage observations.

Set server environment variables `MCP_INTERNAL_ACCOUNT_IDS` and
`MCP_TEST_ACCOUNT_IDS` to comma-separated verified account UUIDs to classify
own/test traffic. Unlisted accounts remain **unclassified**, not automatically
external customers. Playbook keys count as shared credentials, not people.

Export structured Worker logs as JSONL and run:

```sh
node scripts/report-mcp-usage.mjs logs.jsonl --since 2026-10-01 --until 2026-11-01
```

The report excludes internal/test traffic and `find_tools` discovery; reports
successful calls, error rate, active accounts and shared credentials separately;
and counts returning accounts only when successful use appears on multiple UTC
dates. `--exclude-actor HASH` excludes a known identity from an older export.
It accepts Wrangler JSON tail lines too. Capture logs privately: the input may
contain other application events even though the report does not print them.
Keep platform sampling at 100% when complete counts are required. Log retention,
sampling, dropped events and the export window limit coverage; this does not
reconstruct historical active-user counts or count verified external people.

---

## User API Keys

Unlike Playbook API Keys (which only work for a single playbook), **User API Keys** represent one user account across the Management API. They can access playbooks owned by that account and playbooks shared with it. This allows AI agents to:

- Create new playbooks (with embedded persona)
- Manage existing playbooks
- Add/update/delete skills and memory
- Manage workflow runs, canvas documents, connected MCP/OpenAPI servers, and secrets (when explicitly permitted)
- Apply a newly created playbook immediately through the same control-plane connection
- List owned and shared playbooks, including `current_user_role`

For a shared playbook, the User API Key inherits the account's editor boundaries: it may change content and use secret operations permitted by the central role policy, but cannot change visibility, manage collaborators, create/rotate/revoke playbook API keys, or delete the playbook. Changes to a secret's raw-value/proxy-destination policy require an interactive owner or editor session. Human invitation endpoints themselves require an interactive JWT session and are not exposed through this API.

> **Architecture Note:** AgentPlaybooks uses a **1 Playbook = 1 Persona** model. Each playbook has exactly one persona embedded directly in the playbook record. There's no separate personas table.

### Creating a User API Key

1. Go to your [Dashboard Settings](https://apbks.com/dashboard/settings)
2. Click "Create Key"
3. Enter an optional name (e.g., "Claude Desktop", "Cursor")
4. Select permissions:
   - `playbooks:read` - List and read playbooks
   - `playbooks:write` - Create, update, delete playbooks (incl. persona)
   - `personas:read` / `personas:write` - Read or update persona data
   - `skills:read` / `skills:write` - Read or manage skills
   - `memory:read` - Read memory
   - `memory:write` - Write/delete memory
   - `canvas:read` / `canvas:write` - Read or manage workflow runs and canvas
   - `tools:call` - Call protected tools on connected MCP servers
   - `secrets:read` / `secrets:write` - Use or manage encrypted secrets (opt-in)
   - `full` - All permissions
4. Copy the key immediately (it won't be shown again!)

### API Key Format

```
apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### Via API

```http
POST /api/user/api-keys
Authorization: Bearer <jwt_token>
Content-Type: application/json

{
  "name": "AI Assistant Key",
  "permissions": ["playbooks:read", "playbooks:write", "skills:write", "memory:read", "memory:write"]
}
```

Response includes the plain key only once:

```json
{
  "id": "uuid",
  "key_prefix": "apb_live_xxx...",
  "key": "apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx",
  "warning": "Save this key now! It will not be shown again."
}
```

---

## REST API

### Base URL

```
https://apbks.com/api/manage
```

### Authentication

Interactive clients may send the Supabase OAuth access token obtained through
the AgentPlaybooks authorization flow:

```http
Authorization: Bearer <oauth_access_token>
```

For headless automation, include a User API Key instead:

```http
Authorization: Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

### OpenAPI Specification

Get the full OpenAPI spec:

```http
GET /api/manage/openapi.json
```

This can be used with:
- ChatGPT Custom Actions
- OpenAPI-compatible tools
- API documentation generators

The specification also contains the generalized operation projection:

```http
POST /api/control/:operation
Authorization: Bearer apb_live_xxx
Content-Type: application/json
```

Playbook operations require `playbook_id` in the JSON body. For example:

```http
POST /api/control/create_run

{
  "playbook_id": "550e8400-e29b-41d4-a716-446655440000",
  "name": "Customer discovery",
  "context": { "customer": "Acme" }
}
```

The equivalent direct route binds the identity instead:

```http
POST /api/playbooks/PLAYBOOK_GUID/operations/create_run

{
  "name": "Customer discovery",
  "context": { "customer": "Acme" }
}
```

### Streaming REST/OpenAPI without MCP

Incremental provider responses do not require an MCP connection. Use a scoped playbook API key with the direct vault proxy and set `response_mode` to `stream`:

```http
POST /api/playbooks/PLAYBOOK_GUID/secrets/proxy
Authorization: Bearer apb_live_xxx
Content-Type: application/json
```

This operation is published as `proxySecretRequest` by the playbook-specific OpenAPI document at `GET /api/playbooks/PLAYBOOK_GUID?format=openapi`. It forwards supported upstream SSE, NDJSON, JSON, and binary bodies incrementally while keeping the provider credential server-side. It is intentionally separate from the Management API's user-wide credential: use a playbook API key with `secrets:read` or `full` permission. See [Streaming REST/OpenAPI without MCP](./api-reference.md#streaming-rest-openapi-without-mcp) for request examples and the full response contract.

### Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/manage/playbooks` | List owned and shared playbooks |
| POST | `/manage/playbooks` | Create playbook (with persona) |
| GET | `/manage/playbooks/:id` | Get playbook with all contents |
| PUT | `/manage/playbooks/:id` | Update playbook (incl. persona fields) |
| DELETE | `/manage/playbooks/:id` | Delete an owned playbook (owner only) |
| POST | `/manage/playbooks/:id/skills` | Add skill |
| PUT | `/manage/playbooks/:id/skills/:sid` | Update skill |
| DELETE | `/manage/playbooks/:id/skills/:sid` | Delete skill |
| GET | `/manage/playbooks/:id/memory` | List/search memories |
| GET | `/manage/playbooks/:id/memory/:key` | Get specific memory |
| PUT | `/manage/playbooks/:id/memory/:key` | Write memory with tags |
| DELETE | `/manage/playbooks/:id/memory/:key` | Delete memory |

### Examples

#### Create a Playbook

```bash
curl -X POST https://apbks.com/api/manage/playbooks \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Code Review Assistant",
    "description": "Reviews code for bugs and improvements",
    "is_public": false,
    "persona_name": "Senior Developer",
    "persona_system_prompt": "You are a senior software developer with 10+ years of experience. Provide thorough, constructive code reviews.",
    "instructions": "# Project rules\n\n- Use pnpm.\n- Run the tests before committing."
  }'
```

`persona_system_prompt` is the agent's identity and travels between projects.
`instructions` holds the always-on operating rules of one project — the content
local tools keep in `AGENTS.md` or `CLAUDE.md`. Both are stored separately and
accepted on create and update; a client that needs a single system prompt
receives them composed persona-first.

Response:

```json
{
  "id": "550e8400-e29b-41d4-a716-446655440000",
  "guid": "abc123def456",
  "name": "Code Review Assistant",
  "description": "Reviews code for bugs and improvements",
  "is_public": false,
  "persona_name": "Senior Developer",
  "persona_system_prompt": "You are a senior software developer...",
  "persona_metadata": {},
  "instructions": "# Project rules\n\n- Use pnpm.\n- Run the tests before committing.",
  "created_at": "2024-01-15T10:00:00Z",
  "updated_at": "2024-01-15T10:00:00Z"
}
```

#### Add a Skill

```bash
curl -X POST https://apbks.com/api/manage/playbooks/$PLAYBOOK_ID/skills \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Code review guide",
    "description": "Use when reviewing code for correctness and security",
    "content": "# Code review\nFollow this checklist...",
    "licence": "MIT",
    "priority": 80
  }'
```

#### Update Persona

To update the persona, simply update the playbook:

```bash
curl -X PUT https://apbks.com/api/manage/playbooks/$PLAYBOOK_ID \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "persona_name": "Expert Reviewer",
    "persona_system_prompt": "You are an expert code reviewer...",
    "persona_metadata": { "avatar": "👨‍💻" }
  }'
```

---

## MCP Server

The Management MCP Server allows AI agents using the Model Context Protocol to manage playbooks directly. OAuth 2.1 with PKCE is the default for interactive clients; User API Keys remain supported for automation and CI.

### Server URL

```
https://agentplaybooks.ai/api/mcp/manage
```

### Configuration

#### For Codex / ChatGPT

The AgentPlaybooks Codex plugin already includes the server URL. Codex discovers
OAuth automatically and opens the browser consent flow. From the CLI, the same
flow can be started explicitly:

```powershell
codex mcp login agentplaybooks-account
```

No key is required for this mode. For a headless/CI setup, create a User API Key
in Dashboard → Settings and reference it from `%USERPROFILE%\.codex\config.toml`
(Windows) or `~/.codex/config.toml` (macOS/Linux):

```toml
[mcp_servers.agentplaybooks-account]
url = "https://agentplaybooks.ai/api/mcp/manage"
bearer_token_env_var = "AGENTPLAYBOOKS_API_KEY"
```

#### For Claude (claude.ai, Claude Desktop, Cowork)

Remote servers are connected to your Claude **account**, not configured per app,
so the same connector appears on the web, in Claude Desktop and in Cowork.
`claude_desktop_config.json` is for *local* MCP servers and is not the place
for this one.

**Pro and Max:**

1. Go to **Customize > Connectors**, click **+ Add**, then **Add custom connector**.
2. Name it (for example `AgentPlaybooks`) and enter the server URL:
   `https://agentplaybooks.ai/api/mcp/manage`
3. Review the detected authentication and continue.
4. Under **OAuth client**, choose **Register automatically**. Our authorization
   server supports dynamic client registration, which is what this option uses.
5. Click **Add**, then **Connect**. Sign in with your AgentPlaybooks account in
   the browser and approve access. Claude never sees your password.

**Team and Enterprise:** an Owner adds the connector first, under
**Organization settings > Connectors > Add > Custom > Web**, with the same URL
and the same OAuth choice. Each member then connects individually from
**Customize > Connectors**.

To use it in a conversation, open **+ > Connectors** in the chat and turn
AgentPlaybooks on.

Or install the **AgentPlaybooks plugin**, which adds this same connector together
with a skill that teaches Claude how to use your playbooks — see
[AgentPlaybooks in Claude](/docs/claude).

**With an API key instead of OAuth:** leave authentication on **No sign in**
and add a request header — `Authorization: Bearer apb_live_…` — under
**Request headers**. Use a User API Key from Dashboard → Settings. This suits a
shared or automated setup; for a person, OAuth is better, because revoking
access does not mean rotating a key.

Claude connects from Anthropic's cloud, not from your device, so this needs the
hosted service (or a self-hosted instance reachable from the internet).

#### For Claude Code

```bash
claude mcp add --transport http agentplaybooks https://agentplaybooks.ai/api/mcp/manage
```

Then run `/mcp` inside Claude Code, select `agentplaybooks`, and follow its
sign-in prompt — the browser opens the same consent page. For headless or CI
use, pass a User API Key as a header instead:

```bash
claude mcp add --transport http agentplaybooks https://agentplaybooks.ai/api/mcp/manage \
  --header "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY"
```

#### For Cursor

Add to your MCP settings:

```json
{
  "mcpServers": {
    "agentplaybooks-manage": {
      "url": "https://agentplaybooks.ai/api/mcp/manage",
      "headers": {
        "Authorization": "Bearer $AGENTPLAYBOOKS_API_KEY"
      }
    }
  }
}
```

### Available Tools

The control plane includes account lifecycle tools and the complete canonical
playbook tool catalog. Every playbook-scoped tool below requires
`playbook_id`; the direct `/api/mcp/:guid` endpoint exposes the same schema
without that argument.

| Tool | Description |
|------|-------------|
| `list_playbooks` | List all playbooks owned by the user |
| `create_playbook` | Create a new playbook (with embedded persona) |
| `get_playbook` | Get persona and compact skill/server/memory metadata; `include_content=true` requests full contents |
| `update_playbook` | Update playbook (incl. persona fields) |
| `delete_playbook` | Delete a playbook (cannot be undone!) |
| `list_skills` | List all skills in a playbook |
| `get_skill` | Get skill metadata and SKILL.md content |
| `create_skill` | Add a skill to a playbook |
| `update_skill` | Update a skill |
| `delete_skill` | Delete a skill |
| `read_memory` | Read a specific memory entry by key |
| `search_memory` | Search memories by text and/or tags |
| `write_memory` | Write a memory entry with optional tags and description |
| `delete_memory` | Delete a memory entry |
| `create_run`, `list_runs`, `update_run`, `delete_run` | Manage isolated workflow runs |
| `list_canvas`, `read_canvas`, `write_canvas`, `patch_canvas_section` | Manage run-scoped canvas artifacts |
| `list_mcp_servers`, `create_mcp_server`, `update_mcp_server`, `delete_mcp_server` | Manage connected MCP/OpenAPI servers |
| `call_connected_tool` | Call a dynamic tool on a connected server |
| `list_secrets`, `use_secret`, `store_secret`, `rotate_secret`, `delete_secret` | Zero-exposure secret use and management |

### Example Tool Calls

#### Create Playbook

```json
{
  "name": "create_playbook",
  "arguments": {
    "name": "My New Assistant",
    "description": "An assistant for helping with daily tasks",
    "is_public": false,
    "persona_name": "Task Helper",
    "persona_system_prompt": "You are a helpful assistant for daily tasks..."
  }
}
```

#### Add Skill

```json
{
  "name": "create_skill",
  "arguments": {
    "playbook_id": "550e8400-e29b-41d4-a716-446655440000",
    "name": "Summarization guide",
    "description": "Use when condensing a long document",
    "content": "# Summarization\nPreserve facts and cite sections...",
    "priority": 70
  }
}
```

### MCP Protocol

The server implements the standard MCP JSON-RPC protocol:

```http
POST /api/mcp/manage
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "list_playbooks",
    "arguments": {}
  }
}
```

---

## AgentPlaybooks Assistant

We provide a built-in playbook called **AgentPlaybooks Assistant** that helps AI agents learn how to use the platform. Access it at:

```
GET /api/playbooks/agentplaybooks-assistant
```

This playbook includes:
- A persona explaining the platform
- Skills for generating playbook templates
- Documentation and API references

You can use this playbook to bootstrap your AI's understanding of AgentPlaybooks.

---

## Best Practices

### 1. Always Confirm Destructive Actions

Before deleting playbooks, always confirm with the user:

```
"I'm about to delete the playbook 'My Assistant' and all its contents. This cannot be undone. Proceed?"
```

### 2. Use Descriptive Names

```json
// Good
{ "name": "code_review", "description": "Review code for bugs and style issues" }

// Bad
{ "name": "cr", "description": "" }
```

### 3. Include Parameter Descriptions

```json
{
  "parameters": {
    "type": "object",
    "properties": {
      "code": {
        "type": "string",
        "description": "The source code to analyze. Can be any programming language."
      }
    }
  }
}
```

### 4. Use Memory for Context

Store user preferences, conversation history, or learned patterns in memory. Use **tags** for categorization and easy search, and **descriptions** for clarity:

```json
{
  "name": "write_memory",
  "arguments": {
    "playbook_id": "xxx",
    "key": "user_preferences",
    "value": {
      "preferred_language": "Python",
      "code_style": "PEP8",
      "verbosity": "detailed"
    },
    "tags": ["settings", "user", "coding"],
    "description": "User's coding preferences and style settings"
  }
}
```

#### Search Memory

Use `search_memory` to find memories by tags or text:

```json
{
  "name": "search_memory",
  "arguments": {
    "playbook_id": "xxx",
    "tags": ["user", "settings"],
    "search": "preference"
  }
}
```

This returns all memories that have any of the specified tags AND contain "preference" in the key or description.

Use `read_memory` when you know the exact key:

```json
{
  "name": "read_memory",
  "arguments": {
    "playbook_id": "xxx",
    "key": "user_preferences"
  }
}
```

### 5. Make Playbooks Public Carefully

Only make playbooks public if their content is intended for anyone to read.
Public visibility does not automatically feature a playbook on Explore, which
contains curated first-party starters. Use a private copy for project details.

---

## Playbook MCP Server

Each public playbook has its own MCP server at `/api/mcp/:guid`. This allows AI clients to:

- Read personas, skills, and memory
- Search memory by tags and text
- Write memory (with API key)
- Access skill attachments

### Available Tools (Playbook MCP)

| Tool | Description | Auth |
|------|-------------|------|
| `list_skills` | List metadata; full skill bodies only with `include_content=true` | None |
| `get_skill` | Read SKILL.md and attachment metadata; bodies only with `include_attachments=true` | None |
| `get_skill_reference` | Read one file or Markdown section, with a bounded, resumable response | None |
| `read_memory` | Read specific memory by key | None |
| `search_memory` | Search memories by text/tags | None |
| `write_memory` | Write memory entry | API Key |
| `delete_memory` | Delete memory entry | API Key |

> **Note:** Persona is embedded in the playbook and returned with `GET /api/playbooks/:guid`

### Read only the context a task needs

`list_skills` and the Skills resource omit content by default. Descriptions in
the list are limited to 512 characters. `get_skill` returns the main SKILL.md
and an attachment manifest (filename, size, type and timestamps), without
reading attachment bodies. Set `include_content=false` on `get_skill` when
you only need that manifest.

For a cron question, discover the skill, inspect its manifest, then request
just the operations section:

```json
{"name":"get_skill_reference","arguments":{"skill_id":"operations","filename":"references/operations.md","section":"Cron","max_chars":8000}}
```

Use `filename="SKILL.md"` to read a section of the main instructions. Section
matching uses the first exact ATX heading without its `#` prefix,
case-insensitively. Descendant headings are included, sibling headings are
excluded, and headings inside fenced code blocks are ignored. Setext headings
are not section selectors.

The response includes `content`, `offset`, `next_offset`, `total_chars`,
`truncated` and `section_start_line`. Continue with the same skill, filename
and section plus the returned `next_offset`. The default limit is 12,000
UTF-16 string units, maximum 32,000; these are character limits, not tokenizer
or billing estimates. A missing file or section is an error, never a fallback
to the complete package.

These tools are shared by playbook MCP, account MCP, local stdio and the
generated OpenAPI operations. Account calls also require `playbook_id`.
Public playbooks permit anonymous reads; private playbooks still require
`skills:read` (or the existing equivalent write/full access).

**Compatibility:** callers that intentionally need the previous large payload
must opt in: `list_skills(include_content=true)`,
`get_skill(include_attachments=true)`, or
`get_playbook(include_content=true)`. The latter otherwise returns memory
summaries without values, and server metadata without configurations. The
persona and project fields remain available. Full REST exports and portable
CLI backups retain their existing content. Refresh a client's tool catalog to
discover the new operation and parameters; server discovery alone cannot add
a callable function to an already fixed client tool manifest.

Skill `created_at` is not a content version. Attachment `updated_at` applies
only to that file. Do not treat either as a cache validator for an entire skill
tree; a reliable cross-write revision marker is a separate follow-up.

### Resources (Playbook MCP)

| URI | Description |
|-----|-------------|
| `playbook://{guid}/skills` | All skills |
| `playbook://{guid}/memory` | All memories |
| `playbook://{guid}/skills/{id}/attachments/{id}` | Skill attachment content |

### Example: Point a client at one playbook

A client that signs in with OAuth — Claude, Cursor, VS Code, Claude Code — needs
only the URL: `https://agentplaybooks.ai/api/mcp/abc123def456`. The playbook's
**Integrations** tab has one-click buttons for Cursor and VS Code and the Claude
steps.

A client that reads a key from a config file takes it as a header, ideally as a
`${VAR}` reference the client expands at launch, so no credential reaches the
file (`apb connect abc123def456` writes exactly this):

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "type": "http",
      "url": "https://agentplaybooks.ai/api/mcp/abc123def456",
      "headers": {
        "X-API-Key": "${APBKS_KEY_AGENTPLAYBOOKS}"
      }
    }
  }
}
```

---

## Skill Attachments API

Skills can have file attachments (code files, documentation, etc.) that provide additional context.

### List Attachments

```http
GET /api/manage/skills/:skillId/attachments
```

### Get Attachment Content

```http
GET /api/manage/skills/:skillId/attachments/:attachmentId
GET /api/manage/skills/:skillId/attachments/:attachmentId?raw=true  # Raw text
```

### Upload Attachment

```http
POST /api/manage/skills/:skillId/attachments
Content-Type: application/json

{
  "filename": "helper.ts",
  "content": "export function helper() { ... }",
  "file_type": "typescript",
  "description": "Helper functions for the skill"
}
```

**Supported file types:**
- `typescript`, `javascript`, `python`, `go`, `rust`
- `sql`, `markdown`, `json`, `yaml`
- `text`, `cursorrules`, `shell`

**Limits:**
- Max file size: 256KB
- Max files per skill: 25
- Max filename length: 100 characters

### Update Attachment

```http
PUT /api/manage/skills/:skillId/attachments/:attachmentId
Content-Type: application/json

{
  "content": "updated content...",
  "description": "Updated description"
}
```

### Delete Attachment

```http
DELETE /api/manage/skills/:skillId/attachments/:attachmentId
```

---

## Error Handling

Common errors:

| Error | Description | Solution |
|-------|-------------|----------|
| 401 Unauthorized | Invalid or missing API key | Check the Authorization header |
| 403 Forbidden | Key doesn't have required permission | Request a key with appropriate permissions |
| 404 Not Found | Playbook not found or not owned | Verify the playbook ID and ownership |
| 400 Bad Request | Missing required field | Check request body for required fields |

---

## Rate Limits

Application-level limits are planned and are not currently guaranteed by the API. Clients should
handle `429 Too Many Requests` responses with exponential backoff.

---

## Security Considerations

1. **Never expose User API Keys** in client-side code
2. **Use minimal permissions** - only request permissions you need
3. **Set expiration dates** for temporary keys
4. **Rotate keys regularly** for long-term use
5. **Monitor usage** via the dashboard
