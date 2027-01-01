# Skills

Skills are structured capability definitions that describe what an AI agent can do. They follow the [Anthropic skill structure](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use) format, making them compatible with Claude and other AI systems.

## What is a Skill?

A skill is a reusable capability definition that includes:

- **Name** - Unique identifier for the skill
- **Description** - What the skill does (used for AI reasoning)
- **Definition** - Structured parameters and schema (JSON Schema)
- **Examples** - Sample inputs/outputs for better AI understanding

## Why Use Skills?

1. **Portability** - Same skill works across ChatGPT, Claude, custom agents
2. **Consistency** - Standardized format ensures reliable behavior
3. **Reusability** - Create once, use everywhere
4. **Community** - Browse and add skills from the public repository

## Skill Structure

```json
{
  "name": "search_codebase",
  "description": "Search for code patterns, function definitions, or file contents in the project codebase",
  "definition": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "The search query or pattern to look for"
      },
      "file_type": {
        "type": "string",
        "description": "Filter by file extension (e.g., 'ts', 'py', 'md')",
        "optional": true
      },
      "max_results": {
        "type": "integer",
        "description": "Maximum number of results to return",
        "default": 10
      }
    },
    "required": ["query"]
  },
  "examples": [
    {
      "input": { "query": "handleSubmit", "file_type": "tsx" },
      "output": "Found 3 matches in src/components/..."
    }
  ]
}
```

## Demonstrations

A skill can point at recordings of itself being performed, declared in its `SKILL.md` frontmatter under `demonstrations:`. For a robot foundation model that learns a task from one or a handful of demonstrations, this is the executable core of the skill rather than an illustration beside it — and the order of the list is the order of execution.

```yaml
demonstrations:
  - provider: youtube
    ref: dQw4w9WgXcQ
    segments:
      - { start: 134, end: 158, label: grip the handle, comment: from below }
```

A text-only reader gets the same recordings as a timestamped list, so nothing is lost either way. See [Demonstrations](./demonstrations.md).

## Large code bundles

A skill can carry up to 25 attached files of 256 KB each. When its code is larger than that, as robot skills usually are, keep `SKILL.md` in the playbook and point at the code in its Git repository with a `bundle:` block in the frontmatter:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

`commit` must be the full hash; a branch, tag or short hash is rejected, because those can change after you reviewed the code. `path` and `license` are optional. If the skill links to files elsewhere in the repository, list those paths under `include`:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r1d-fold-clothes
  include:
    - skills/r1d-sandwich
```

Code that is not in Git, such as a downloaded package, can be a `.zip` or `.tar.gz` at a public `https` address, with its SHA-256:

```yaml
bundle:
  archive: https://example.org/skills/pour-tea.zip
  sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

A skill release on [OpenSauce](https://robot-opensauce.com) is referenced by its archive URL and the checksum OpenSauce publishes for that version. Downloading it needs an OpenSauce access token, which the download command reads from `OPENSAUCE_TOKEN` on the machine that runs it. The token is sent only to OpenSauce and is never stored in the playbook:

```yaml
bundle:
  archive: https://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive
  sha256: 02ed8f93a543e2e855ad74109a16b071082f28be3a9a0596568bf2ff55d4c270
```

A [self-hosted instance](./self-hosting.md#skill-bundles) can also store the archive itself. None of the three has a limit on file count, file size or directory depth in AgentPlaybooks.

`get_skill` returns the block with a link, the commands that download it, and the directory that relative links in `SKILL.md` start from. The Markdown export shows the same. AgentPlaybooks never runs or reviews the code, and downloads nothing on its own: whoever runs the skill fetches it, and should review it first.

The [Unitree R1-7a starter](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort) is a complete example.

## Creating Skills

### Via Dashboard

1. Navigate to your playbook
2. Click **"Add Skill"**
3. Fill in the skill details
4. Test with example inputs
5. Save and optionally publish to community

### Via API

```bash
POST /api/playbooks/:guid/skills
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "name": "my_custom_skill",
  "description": "Does something useful",
  "definition": { ... }
}
```

## Anthropic Compatibility

AgentPlaybooks skills are designed to be directly compatible with Anthropic's tool use format:

```python
# Python example with Claude
import anthropic

# Fetch skills from AgentPlaybooks
skills_response = requests.get("https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic")
tools = skills_response.json()["tools"]

# Use with Claude
client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=1024,
    tools=tools,  # Skills from AgentPlaybooks
    messages=[{"role": "user", "content": "Search for handleSubmit"}]
)
```

## OpenAI GPT Compatibility

Skills are also exportable in OpenAPI format for ChatGPT Custom GPTs:

```
GET /api/playbooks/:guid?format=openapi
```

This returns an OpenAPI 3.0 specification that can be used as a GPT Action.

## Start with a workflow

Visit [Explore](/explore) for practical use cases and small, first-party starter playbooks:

- **Project handoff** — carry verified decisions and next actions into another session.
- **Research brief** — answer a focused question with sources and explicit uncertainties.
- **Change review** — inspect a change, prioritize meaningful risks, and verify the outcome.

Copy a starter to a private playbook before adding project details. Add or import
skills and configure MCP connections from the playbook dashboard. Explore explains
the workflows; it does not list a skill or MCP marketplace.

## Best Practices

1. **Clear descriptions** - AI uses this to decide when to use the skill
2. **Specific parameters** - Well-defined schemas reduce errors
3. **Examples** - Include diverse examples for better AI understanding
4. **Atomic skills** - Each skill should do one thing well
5. **Version carefully** - Changing schemas may break existing integrations

---

## Claude Coworker Compatible Skills

[Claude Coworker](https://claude.ai/cowork) is Anthropic's desktop AI agent that can organize files, convert documents, and automate workflows. Skills from AgentPlaybooks work directly with Coworker via MCP.

### File Organization Skill

```json
{
  "name": "organize_files",
  "description": "Organize files in a folder according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {
        "type": "string",
        "description": "Path to folder containing files to organize"
      },
      "rules": {
        "type": "string",
        "description": "Organization rules in natural language (e.g., 'PDFs to Documents/PDFs, images to Photos by month')"
      },
      "dry_run": {
        "type": "boolean",
        "description": "Preview changes without moving files",
        "default": true
      }
    },
    "required": ["source_folder"]
  }
}
```

### Document Formatting Skill

```json
{
  "name": "format_document",
  "description": "Convert raw notes or data into formatted documents following company templates",
  "input_schema": {
    "type": "object",
    "properties": {
      "input_path": {
        "type": "string",
        "description": "Path to source document"
      },
      "template": {
        "type": "string",
        "enum": ["meeting_notes", "weekly_report", "project_brief", "custom"],
        "description": "Template to apply"
      },
      "output_format": {
        "type": "string",
        "enum": ["markdown", "html", "pdf"],
        "default": "markdown"
      }
    },
    "required": ["input_path", "template"]
  }
}
```

### Report Generation Skill

```json
{
  "name": "generate_report",
  "description": "Generate structured reports from data files with optional charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {
        "type": "array",
        "items": {"type": "string"},
        "description": "Paths to data files (CSV, Excel, JSON)"
      },
      "report_type": {
        "type": "string",
        "enum": ["weekly", "monthly", "quarterly", "custom"]
      },
      "include_charts": {
        "type": "boolean",
        "description": "Include data visualizations",
        "default": true
      },
      "executive_summary": {
        "type": "boolean",
        "description": "Generate executive summary section",
        "default": true
      }
    },
    "required": ["data_sources", "report_type"]
  }
}
```

### Using Skills with Coworker

Export your playbook skills for Claude Coworker:

```bash
# Export skills in Anthropic format
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Connecting over MCP is the better route, because skills and memory stay live
instead of being copied once. Cowork reads plugins and connectors from your
claude.ai account: install the AgentPlaybooks plugin from
[Customize → Plugins](https://claude.ai/customize/plugins), or add
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` as a custom connector — see
[AgentPlaybooks in Claude](/docs/claude). `claude_desktop_config.json` does not
work for this: it holds local stdio servers only, and a `url` there is ignored
without an error.
