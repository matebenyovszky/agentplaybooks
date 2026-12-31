# AgentPlaybooks Roadmap

This document outlines the development roadmap for AgentPlaybooks — the open source, portable operating environment for AI agents (and, in time, physical robots).

## Legend

| Status | Meaning |
|--------|---------|
| ✅ | Completed |
| 🚧 | In Progress |
| 📋 | Planned |
| 💡 | Under Consideration |

---

## Phase 1: Foundation (Current)

### Core Platform ✅

- [x] **Playbook CRUD** - Create, read, update, delete playbooks
- [x] **Atomic private forks** - Copy skills, their attachments and MCP records with fresh IDs and preserved publisher attribution; vault values, API keys and runtime history are excluded. See [API Reference](./api-reference.md) and [#185](https://github.com/matebenyovszky/agentplaybooks/pull/185).
- [x] **Personas** - System prompts that define AI personality
- [x] **Skills** - Structured capabilities (Anthropic format)
- [x] **Selective context reads** - Metadata-first skill discovery, attachment manifests, bounded file/Markdown-section reads and compact playbook summaries across MCP/OpenAPI/stdio. Full exports remain opt-in. See [Management API](./management-api.md#read-only-the-context-a-task-needs).
- [ ] **Context efficiency follow-up** - Stable revisions covering skill and attachment writes before adding local content caches; task-scoped context budgets; client-manifest coverage for discovered memory/file tools; upload-limit preflight and response-size/latency/retry/success measurements on the same tasks. Character counts are not token or billing estimates.
- [x] **MCP Servers** - Model Context Protocol configurations
- [x] **Memory** - Key-value storage for AI agents
- [x] **Canvas** - Working documents for ongoing context
- [x] **Multi-format Export** - JSON, OpenAPI, MCP, Markdown, Anthropic

### Authentication & Security ✅

- [x] **Supabase Auth** - OAuth (Google, GitHub), Email/Password
- [x] **API Keys** - Bearer token authentication for agents
- [x] **Row Level Security** - Database-level access control
- [x] **Public/Private Playbooks** - Visibility control
- [x] **Owner / editor / auditor policy** - Editors manage content and secrets and inspect API-key metadata. Auditors read audit evidence and playbook metadata, without secrets or content-fork access. Key mutation and sharing stay owner-only. See [Team Collaboration](./team-collaboration.md).

### Public Features ✅

- [x] **Community library** - Browse and discover public playbooks
- [x] **Star System** - Star favorite playbooks
- [x] **Search** - Find playbooks by name/description
- [x] **Demo Playbook** - Try before signup

### Platform Integrations ✅

- [x] **ChatGPT Custom GPTs** - OpenAPI integration
- [x] **Claude** - Direct system prompt + MCP
- [x] **Gemini** - System instruction integration
- [x] **Grok** - System prompt support
- [x] **Local LLMs** - Ollama, LM Studio compatibility
- [x] **Cursor/Windsurf** - MCP server integration

---

## Phase 2: Security, Enterprise Readiness & Distribution 🚧

### Claude Plugin & Directory Listing 🚧

> Every playbook in an account, in every Claude surface — claude.ai, Claude
> Desktop, Cowork, Claude Code, mobile — signing in with OAuth and no API key.
> Status as of October 2026; the step-by-step lives in
> `docs/claude-directory-notes.md`.

- [x] **Claude plugin** - `plugins/agentplaybooks`: account connector, a playbooks skill that works in chat and Cowork, `doctor` / `sync` commands; no `bin/`, so claude.ai and Cowork accept it
- [x] **Integrations tab for Claude, Cursor, VS Code** - custom-connector steps and one-click editor install links, replacing the `claude_desktop_config.json` advice that never worked
- [x] **Self-service account deletion** - Settings → Delete account, in one transaction; also fixed playbook deletion
- [x] **Complete privacy notice** - collection, processors, retention, rights, contact
- [x] **Tool annotations** - every tool has a title and read-only / destructive hints, enforced by tests
- [x] **Production heap cutover** - Production now uses the heap project checked by `scripts/prepare-supabase-deploy.mjs`; the previous OrioleDB deployment is no longer the production target.
- [ ] **OAuth connector acceptance on current production** ← *continue here* - Verify sign-in, private-playbook access and revocation from claude.ai and Claude Code before directory submission. The heap cutover alone does not demonstrate client-specific sign-in success.
- [ ] **Reviewer account** - populated with `npm run seed:reviewer`
- [ ] **Directory submissions** - MCP connector, then plugin bundle, at claude.ai/directory/manage
- [ ] **Profile editing consistency** - verify the public display-name workflow across dashboard and API-first signup; automatically initialized publisher profiles start as `User`.

### API Security Enhancements 📋

- [x] **Private read authorization** - Visibility, accepted human roles and scoped API-key permissions gate private reads; auditors receive metadata rather than private content. See [Team Collaboration](./team-collaboration.md).
  
- [ ] **API Key Auto-Revocation** - Automatic expiration
  - Set expiration time when creating API key
  - Background job to clean up expired keys
  - Notification before expiration (email/webhook)
  
- [ ] **Rate Limiting** - Prevent abuse
  - Per-key rate limits
  - Configurable limits per plan tier

- [ ] **CPU and invocation regression budgets** - Measure cold and warm page/API/MCP requests, CPU p50/p95/p99, cache revalidation and repeated discovery calls under representative traffic. Define measured budgets and alerts; a short successful smoke run does not establish behavior under load.

- [ ] **Audit Logging** - Track all API access
  - Who accessed what, when
  - Export logs for compliance
  - Done for the two surfaces that handle credentials: federated MCP calls and
    the secrets vault (`secret.*`), both in one `audit_logs` table read at
    `GET /api/playbooks/:guid/audit`. JSONL/CSV export, optional syslog/SIEM
    forwarding, configurable retention with chain checkpoints, a per-playbook
    hash chain (`apb audit verify`), and a read-only auditor role are in
    [Audit Logs](./audit-logs.md). Skills, memory and canvas writes are still
    unrecorded — they add an `operation` namespace, not a table.

- [ ] **Secrets for local stdio MCP servers** - The last gap in "pull and it works"
  - A locally spawned MCP server (`npx some-mcp` with `env.API_KEY`) runs on the
    user's machine, so the hosted `use_secret` proxy cannot help it
  - `apb secrets run -- <command>` already injects values into one child process
    without writing to disk; the remaining work is having a local agent client
    launch its stdio servers through that path
  - Deliberately not solved by writing a `.env` file: a credential on disk is the
    thing we are trying to avoid

- [x] **One credential, one store** - Federation resolves from the vault
  - `transport_config.auth.token_secret` (and `api_key_secret`, `client_secret`)
    resolve against the playbook vault by exact name — store a credential once,
    reference it everywhere. The server editor autocompletes vault names and
    shows where each reference resolves from.
  - Vault use by federation is proxy-style (injected server-side, never
    returned), so the reveal flag is not bypassed; a secret's `allowed_hosts`,
    when set, is enforced against the server's destinations
  - `mcp_server_secrets` is gone. It was first raised to the vault's crypto, then
    removed outright: a second store meant the credentials most worth stealing
    sat in the weaker box, without the rotation, expiry, usage accounting, and
    audit trail the vault already had.

### Discoverability: SEO & AI Search 🚧

> **Why this matters:** this tool is found in two ways — a developer searching a
> specific problem ("sync claude skills to cursor"), and someone asking a model.
> Those audiences want different things from the same pages. A crawler wants
> stable URLs and unambiguous facts; a model wants readable markdown and
> explicit contrast. Most of the work below serves both, but the ordering
> differs depending on which you optimise for.

Shipped as a first pass:

- [x] **Per-route metadata and canonicals** — every route declares its own
  title, description and canonical URL. Previously the root layout pinned
  `alternates.canonical` to the homepage, and the docs routes exported no
  `generateMetadata` at all. Because Next.js shallow-merges metadata, every
  `/docs/*` and `/blog/*` page emitted an identical title and a canonical
  pointing at the front page — asking search engines to treat the entire
  documentation corpus as duplicates of the homepage.
- [x] **One canonical origin** — `src/lib/site-url.ts`. `agentplaybooks.ai` is
  the brand and therefore the canonical host; `apbks.com` remains useful as a
  short link domain and consolidates onto it, because canonical tags are built
  from the constant rather than from the request host.
- [x] **Complete sitemap, current `robots.ts`** — `/blog` and the missing doc
  slugs added; paths that `robots.txt` disallows removed, since listing them
  sent contradictory signals. Retired Anthropic crawler names replaced with
  `ClaudeBot` / `Claude-User` / `Claude-SearchBot`, and `OAI-SearchBot` added.

- [x] **Use-case-led, server-rendered Explore** — `/explore` explains workflows,
  playbook components, and setup, with three curated AgentPlaybooks starters.
  Its content is present in the initial HTML in all four UI languages, without
  catalog or star lookups. Skill and MCP discovery belongs in the playbook
  dashboard; a public marketplace is not the direction for this page.

Open, in rough order of value:

- [ ] **Locale-prefixed routing** — the highest-value item, because the content
  already exists and simply cannot be reached. Locale comes from the
  `NEXT_LOCALE` cookie, so every language lives at the same URL and a crawler
  (arriving without a cookie) only ever sees English. The hu/de/es docs and blog
  posts have no address to rank at, and the sitemap's hreflang entries are inert
  because they all point at one URL. Prefixes like `/hu/docs/cli` turn 20
  documents into 80 indexable URLs and make hreflang meaningful. The cost is a
  routing change — `src/app/[locale]/`, middleware, and a link-based language
  switcher replacing the cookie-based one — which makes this the most expensive
  item as well as the most valuable.

- [ ] **Comparison pages (`/compare/...`)** — "X vs Y" and "X alternative" are
  the highest-intent, lowest-competition queries for a new developer tool, and
  answer engines cite comparison pages disproportionately because they are
  structured and explicitly contrastive. None exist yet; a `/compare` hub with
  short paths would rank better than pages buried in the docs. Candidates: raw dotfiles,
  Claude Code plugin marketplaces, Cursor rules alone, Notion, prompt
  registries, the MCP registry. Non-negotiable rule: every page must contain
  visible rows where the alternative wins. Without them both readers and models
  discount the rest of the page.

- [ ] **JSON-LD structured data** — there is none today.
  `SoftwareApplication` and `Organization` (with `sameAs` to GitHub) so a model
  receives the category, licence and brand identity as fact rather than
  inference; `TechArticle` on docs and `BlogPosting` on posts; `BreadcrumbList`
  so results read `agentplaybooks.ai › Docs › CLI` instead of a bare URL.
  `FAQPage` is nearly free — the landing page's "Sound Familiar?" section is
  already question/answer pairs under `landing.useCases.cases.*`. This is the
  highest signal-to-noise channel an AI crawler has; everything else it must
  infer from prose.

- [ ] **`llms.txt` and raw markdown endpoints** — serve `/docs/<slug>.md` as
  `text/markdown` so AI clients read the source instead of parsing a styled
  shell, plus an `/llms.txt` index. Cheap here because the docs already *are*
  markdown files and `serveWellKnownSkills` already implements exactly this
  shape (markdown content type, cache headers, open CORS). Worth stating the
  split honestly: the raw `.md` endpoints have clear immediate value, while
  `llms.txt` is a convention with real adoption among developer docs but no
  commitment from any major model vendor — treat it as cheap insurance and a
  signal to developers evaluating the project, not a guaranteed traffic channel.

### Obsidian Plugin 💡

> **Set aside for now (October 2026).** A vault already works with the CLI as
> it is: a folder laid out as `<name>/SKILL.md` is what `apb push` reads, and
> `apb sync --target=…` writes it into the agent tools you enable. A plugin would add a second distribution
> channel (Obsidian's community directory needs a dedicated repository with one
> release per version), a second place the skill rules must stay correct, and
> a credential problem of its own (plugin settings live inside the vault, so in
> Sync and in git). That is more surface than the workflow is worth while the
> CLI covers it. Revisit if people ask for it from inside Obsidian.

### Code Quality 📋

- [ ] **Open Source Cleanup**
  - Remove hardcoded values
  - Environment variable documentation
  - Docker/docker-compose setup
  - Contributing guidelines (CONTRIBUTING.md)
  - Code of conduct
  - ~~License review (MIT)~~ — done, relicensed to MIT
  - ~~Security policy (SECURITY.md)~~ — done, see repository root and `docs/security/`
  - Issue templates
  - PR templates

---

## Phase 3: Intelligence Layer 📋

### RAG (Retrieval-Augmented Generation) 💡

- [ ] **Document Attachments**
  - Upload PDFs, docs, markdown files to playbooks
  - Automatic text extraction and chunking
  
- [ ] **Vector Storage**
  - Embed documents using OpenAI/local embeddings
  - Store in Supabase pgvector or dedicated vector DB
  
- [ ] **Semantic Search**
  - Query documents by meaning, not just keywords
  - Return relevant chunks with context
  
- [ ] **RAG API Endpoint**
  - `POST /api/playbooks/:guid/query`
  - Returns relevant context for agent queries
  - Configurable similarity threshold

### Memory Enhancements 📋

- [x] **Memory time, archive and history** — implemented; production migration
  `20260911042912_memory_time_and_history.sql` applied on 2026-09-11.
  - One optional writable `memory_at`; value writes default to save time.
  - Search full JSON values, keys, descriptions and summaries; filter by time
    and tags, with bounded pagination.
  - Archive without deleting; exclude archives and previous versions from
    default search and context.
  - Atomic previous-version history per entry, explicit archive search and
    restoration through the editor, REST and MCP.
  - Keep confidence, provenance and additional time semantics in the memory
    value; no extra mandatory memory structure.

- [x] **Episodic memory for agents with a body** — `metadata.episode`
  (`{ location, task, outcome }`) and `metadata.recording`, a recording of the
  episode in the same shape a skill's demonstrations use. When it happened is
  `memory_at`. See [Demonstrations](./demonstrations.md).

- [ ] **Shared real-time memory for agent teams** 🚧
  - [x] Live change notifications over MCP `subscriptions/listen`: memory,
    canvas, skills and tools, polled from one revision row per playbook. On by
    default when self-hosted; on the hosted service only for accounts with the
    live-notifications entitlement; never anonymous.
  - [x] Say what changed in the notification itself (memory keys, canvas
    sections, new revision, who wrote it), and inline small values, so an
    agent does not need a second read for a short change.
  - [x] A `get_changes` tool: everything changed since a cursor, with content.
    Works in every MCP client, including those that never show notifications
    to the model, and is a cheap alternative to keeping a stream open.
  - [ ] Subscribe to a single memory key or canvas document instead of the
    whole memory or canvas.

- [ ] **Structured Memory Types**
  - Facts (persistent knowledge)
  - Episodes (conversation history)
  - Preferences (user settings)
  
- [ ] **Memory Namespaces**
  - Separate memory per user/session
  - Cross-playbook memory sharing

### Agents With a Body 🚧

Robot foundation models are steered by language and, increasingly, learn a task
from a demonstration placed in their context. A playbook already holds the
language; these items let it hold the demonstrations and the building's
credentials too. The guiding pattern: **the robot holds the connection; the
vault holds the credential.**

- [x] **Demonstrations** — a skill points at recordings of itself being
  performed, in `SKILL.md` frontmatter, in execution order. Video or
  sensorimotor fidelity, timestamped segments, `role: warning` for failure
  modes, `sha256` pinning for URLs. Resolved by `get_skill`, rendered in the
  markdown export, checked by `apb doctor`, listed in the manifest. See
  [Demonstrations](./demonstrations.md).
- [x] **Pinned code bundles** — a skill whose code exceeds the attachment limits
  names a Git repository and full commit, or an archive and its SHA-256, in
  `SKILL.md` frontmatter. A self-hosted instance can store the archive itself.
  Validated on write, resolved by `get_skill`, rendered in the markdown export.
  See [Skills](./skills.md#large-code-bundles).
- [x] **Enforced secret expiry** — an expired secret is refused by the proxy,
  `use_secret`, federated servers, OAuth exchange, and reveal by API key.
- [ ] **Embodiment profile** — `spec.embodiment` in the manifest
  (`type`, `capabilities`, `safety_notes`), so an export knows which skills fit
  which robot.
- [ ] **Separate reveal permission** — `secrets:reveal`, distinct from
  `secrets:read`, for the few secrets a robot must type in itself (Wi-Fi,
  door codes); robot keys get proxy-only access by default.
- [ ] **Connect-your-robot guide** — a robot reaches a playbook over MCP or HTTP
  with a key, not through `apb sync`; a worked example with a tool-calling loop.
- [ ] **End-to-end dogfood** — a robot or simulator completing a real task from
  a playbook.
- Not planned: an MQTT bridge for VDA 5050 fleets. It would be the only stateful
  component in a stateless service; the robot can hold its own broker
  connection and take only the credential from the vault.

---

## Phase 4: Enterprise Features 📋

### Agent Gateway 💡

- [ ] **Centralized MCP/Skill Proxy**
  - Single endpoint for all agent capabilities
  - Load balancing across MCP servers
  - Caching layer for performance

### Tool Surface Economy 🚧

> **Why this matters:** a connected client pays for every advertised tool on
> every call — this playbook's own surface measured ~11.7k tokens across 63
> tools (45% schemas, 32% descriptions, 3% names), and registry reviews grade
> raw tool count. The fix is not removing capability; it is controlling what is
> *advertised* separately from what is *callable*.

- [x] **Readable federated names** — `supabase__execute_sql`, not
  `ext__f8755c97da23__execute`. Slug from the server's display name; slug
  collisions disambiguate every member; legacy `ext__` names stay callable.
- [x] **Toolset views** — `?toolset=runtime|memory|admin|full` on the MCP URL.
  The view narrows `tools/list`; a *pinned* view also refuses calls outside
  itself (policy), while the default view only advertises (ergonomics), so one
  connection is enough — the agent discovers the rest through `find_tools`.
  `runtime` excludes the 12 playbook-administration tools, so an agent applying
  a playbook cannot delete a skill it was supposed to read.
- [x] **`find_tools`** — keyword search over the full catalog (built-in +
  federated) returning name, description, and input schema; every result is
  callable directly even when absent from `tools/list`. A pinned view's catalog
  is limited to the view: no discovering what would then be refused.
- [ ] **Flip the default view** to `runtime` once real sessions confirm nothing
  relies on admin tools being advertised (calls would still work — the default
  view is not enforced).
- [ ] **Per-playbook custom toolsets** — named views defined in playbook
  config, so an operator can hand out `?toolset=support-bot` with exactly the
  tools that role needs.
- [ ] **Skills as MCP prompts** — serve `prompts/list`/`prompts/get` (today:
  -32601), mapping skills to user-invoked prompts: task-level hierarchy at zero
  token cost until used.
- [ ] **Compact/meta-tool view** — `?toolset=compact`: `find_tools` +
  `describe_tool` + `call_tool` only. Experiment, not default: models handle
  the search→inspect→call chain, but every call costs an extra round trip.
- [ ] **Schema diet** — trim per-property prose in the most expensive schemas
  (`write_memory` alone is ~270 schema tokens); move long guidance from
  descriptions (paid every call) into resources (paid when read).
- [ ] **Cost visibility** — per-tool and per-server token estimates on the
  dashboard next to 30-day usage, so curation decisions are informed. A
  per-call counter was considered and rejected as too expensive.
- [ ] **Skill scanning & evaluation** — run NVIDIA SkillSpector on skill
  push/import and surface a risk badge (prerequisite for marketplace sharing);
  longer term, SkillEvaluator-style with/without runs to measure whether a
  skill earns its context.

### MCP Proxy & API Gateway 📋

> **Why this matters:** MCP protocol can be token-inefficient for simple operations. Sometimes a plain webhook, curl command, or standard REST/OpenAPI call is more efficient and costs fewer tokens. We want to support the best tool for each job.

- [x] **External MCP Runtime Proxy**
  - Include configured external tools and resources in `tools/list` and `resources/list`
  - Route `tools/call` and `resources/read` to the configured upstream MCP server
  - Support upstream authentication and secrets without exposing credentials
  - Report upstream availability, timeouts, and structured errors
  - Add integration tests with HTTP/SSE MCP servers such as research providers

- [ ] **Multi-Protocol MCP Server Exposure**
  - Expose MCP servers via OpenAPI/REST endpoints
  - Convert MCP tools to OpenAI function calling format
  - HTTP/SSE transport adapter for stdio-based MCP servers
  - Unified authentication layer for proxied MCP calls
  
- [ ] **MCP Aggregation**
  - Combine multiple MCP servers into single endpoint
  - Tool namespace management (avoid conflicts)
  - Selective tool exposure per playbook
  
- [ ] **MCP → OpenAPI Bridge**
  - Auto-generate OpenAPI specs from MCP server definitions
  - Enable ChatGPT Custom GPTs to use any MCP server
  - Swagger UI for MCP tool testing

- [ ] **Universal API Proxy**
  - Define skills as simple REST/webhook calls (token-efficient alternative to MCP)
  - Curl-style skill definitions in playbooks
  - OpenAPI spec import → auto-generate skills
  - GraphQL endpoint support
  - Response transformation and caching

### Dynamic Canvas 💡

- [ ] **Block-based canvas for concurrent editing**
  - Documents made of independently addressable blocks (paragraph, list,
    table, code) with stable IDs, instead of sections of one markdown string
  - Several agents and people editing the same document at once without
    locks, with per-block versions and merge (CRDT or operational transform)
  - Live block-level change notifications to agents and the editor

- [ ] **Visual Agent Workflows**
  - Drag-and-drop skill composition
  - Real-time collaboration
  - Version history with diff view

### Workspaces 💡

- [x] **Playbook Collaboration MVP**
  - One-time editor invitations and shared playbooks
  - Owner-only secrets, API keys, visibility, sharing, and deletion
- [ ] **Team Workspaces**
  - Shared playbook collections
  - Role-based access (admin, editor, viewer)
  - Team billing

### Sandbox Apps 💡

- [ ] **Code Execution Environments**
  - Safe sandboxed execution for skills
  - Python, JavaScript, shell support
  - Resource limits and timeouts

### Playbook Runner 💡

- [ ] **Execute on Your Own AI**
  - Test playbooks with your API keys
  - Compare outputs across models
  - A/B testing for personas

### Visual Agents 💡

- [ ] **Graphical Agent Representation**
  - Visualize agent decision trees
  - Monitor agent state in real-time
  - Debug agent behavior

### Enterprise Apps 💡

- [ ] **Build & Maintain at Scale**
  - Custom branding
  - SSO (SAML, OIDC)
  - SLA guarantees
  - Dedicated support

---

## Phase 5: Ecosystem 💡

### Marketplace Monetization

- [ ] **Paid Skills/Playbooks**
  - Creators can sell premium content
  - Revenue sharing model
  - Stripe integration

### Plugin System

- [ ] **Extensible Architecture**
  - Custom skill types
  - Third-party integrations
  - Webhook automation

### Mobile Apps

- [ ] **iOS/Android Apps**
  - Manage playbooks on the go
  - Push notifications for memory updates
  - Voice input for quick edits

### CLI Tool ✅

- [x] **Published command-line client** - `doctor`, `sync`, `push`, `pull`, plugin import/export, encrypted-secret workflows and audit export/verify are implemented. See the [CLI Reference](./cli.md) for supported commands and the [release distribution guide](./release-distribution.md) for publication workflows.

---

## Contributing

We welcome contributions! See our [Developer Guide](./developer-guide.md) for how to get started.

### Priority Areas

1. **Security enhancements** - API key management, rate limiting
2. **Discoverability** - Locale-prefixed routing, practical use cases, comparison pages
3. **Documentation** - More examples, tutorials, video content
4. **Platform integrations** - New AI platforms and tools
5. **RAG implementation** - Document storage and retrieval

### How to Propose Features

1. Open a GitHub Issue with `[Feature Request]` prefix
2. Describe the use case and proposed solution
3. Discuss with maintainers
4. Submit a PR if approved

---

## Timeline

| Phase | Target | Status |
|-------|--------|--------|
| Phase 1: Foundation | Q4 2025 | ✅ Complete |
| Phase 2: Security, Enterprise & Distribution | Q1-Q3 2026 | 🚧 In Progress |
| Phase 3: Intelligence Layer | Q2 2026 | 📋 Planned |
| Phase 4: Enterprise Features | Q3-Q4 2026 | 💡 Exploring |
| Phase 5: Ecosystem | 2027+ | 💡 Future |

---

## Feedback

Have ideas? Found something missing?

- 💬 [GitHub Discussions](https://github.com/matebenyovszky/agentplaybooks/discussions)
- 🐛 [Report Issues](https://github.com/matebenyovszky/agentplaybooks/issues)

---

*Last reviewed: 2026-10-25*
