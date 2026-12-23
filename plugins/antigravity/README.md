# AgentPlaybooks for Google Antigravity

**One playbook, every agent.** Bring your portable AgentPlaybooks setup — persona, project instructions, skills, memory, canvas documents, connected tools, and a secret vault that never exposes credential values — into Google Antigravity.

## What's included

- **MCP servers** (namespaced automatically by Antigravity as `agentplaybooks_account` and `agentplaybooks_servers`):
  - **`account`** — Streamable HTTP endpoint (`https://agentplaybooks.ai/api/mcp/manage`) with OAuth sign-in. Exposes every playbook in your account (including shared playbooks) with no API key to copy.
  - **`servers`** — Local stdio bridge (`node ./server/servers.mjs`, Node.js 20+, zero dependencies) that connects any self-hosted or custom AgentPlaybooks servers registered locally via `@agentplaybooks/cli` (`~/.agentplaybooks/credentials.json`).
- **Skills:**
  - `playbooks` — Adopt playbook personas/instructions, read and write memory, use playbook skills, collaborate on versioned canvas documents, and invoke federated tools or vault secrets safely.
  - `agentplaybooks-cli` — Audit and sync local agent configuration across Antigravity, Claude Code, Cursor, Codex, Grok Bot, and Hermes with the AgentPlaybooks CLI.

## Setup

1. Install the **AgentPlaybooks** plugin from the Antigravity Marketplace (or copy this directory to `~/.gemini/config/plugins/agentplaybooks/`).
2. Open the plugin settings page and sign in to **`account`** via OAuth (create a free account at [agentplaybooks.ai](https://agentplaybooks.ai) if needed).
3. *(Optional, self-hosted instances)* Log in locally using the CLI (requires Node.js 20+):
   ```bash
   npx --yes @agentplaybooks/cli@0.10.1 login --url=https://playbooks.example.org
   ```
   The key is stored locally in `~/.agentplaybooks/credentials.json` and sent only to its matching HTTPS origin (never into agent context).
4. Try one of the starter prompts:
   - *"List my AgentPlaybooks playbooks"*
   - *"Open my project playbook and recall its memory"*
   - *"Save a concise summary of our latest findings to playbook memory"*

## Privacy & Security

- The plugin itself collects no telemetry.
- Hosted `agentplaybooks.ai` stores only the playbook content and account email needed to run the service ([privacy policy](https://agentplaybooks.ai/privacy)).
- Secret vault values are encrypted with AES-256-GCM and injected server-side (`use_secret`); values are never returned to the agent.
- `server/servers.mjs` is a readable, dependency-free Node.js script that forwards only approved tool calls to servers listed in `~/.agentplaybooks/credentials.json` (plain HTTP to non-loopback addresses is skipped).

## Links

- Website & docs: https://agentplaybooks.ai
- Source: https://github.com/matebenyovszky/agentplaybooks
- Issues & support: https://github.com/matebenyovszky/agentplaybooks/issues
- Terms: https://agentplaybooks.ai/terms
- License: MIT
