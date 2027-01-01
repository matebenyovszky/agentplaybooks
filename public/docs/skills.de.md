# Skills

Skills sind strukturierte Fähigkeitsdefinitionen, die beschreiben, was ein KI-Agent tun kann. Sie folgen dem Format der [Anthropic-Skill-Struktur](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use) und sind dadurch mit Claude und anderen KI-Systemen kompatibel.

## Was ist ein Skill?

Ein Skill ist eine wiederverwendbare Fähigkeitsdefinition, die Folgendes umfasst:

- **Name** - Eindeutiger Bezeichner des Skills
- **Beschreibung** - Was der Skill tut (wird für das Schlussfolgern der KI verwendet)
- **Definition** - Strukturierte Parameter und Schema (JSON Schema)
- **Beispiele** - Beispielhafte Ein- und Ausgaben für ein besseres Verständnis durch die KI

## Warum Skills verwenden?

1. **Portabilität** - Derselbe Skill funktioniert in ChatGPT, Claude und eigenen Agents
2. **Konsistenz** - Ein standardisiertes Format sorgt für zuverlässiges Verhalten
3. **Wiederverwendbarkeit** - Einmal erstellen, überall verwenden
4. **Community** - Skills aus dem öffentlichen Repository durchsuchen und hinzufügen

## Skill-Struktur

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

## Demonstrationen

Ein Skill kann auf Aufzeichnungen seiner eigenen Ausführung verweisen, die in seinem `SKILL.md`-Frontmatter unter `demonstrations:` deklariert werden. Für ein Robotik-Foundation-Model, das eine Aufgabe aus einer oder einer Handvoll Demonstrationen lernt, ist dies der ausführbare Kern des Skills und keine Illustration daneben — und die Reihenfolge der Liste ist die Reihenfolge der Ausführung.

```yaml
demonstrations:
  - provider: youtube
    ref: dQw4w9WgXcQ
    segments:
      - { start: 134, end: 158, label: grip the handle, comment: from below }
```

Ein reiner Textleser erhält dieselben Aufzeichnungen als Liste mit Zeitstempeln, sodass in keinem Fall etwas verloren geht. Siehe [Demonstrationen](./demonstrations.md).

## Große Code-Pakete

Ein Skill kann bis zu 25 angehängte Dateien mit je 256 KB enthalten. Ist sein Code größer, wie bei Roboter-Skills üblich, bleibt `SKILL.md` im Playbook, und ein `bundle:`-Block im Frontmatter verweist auf den Code in seinem Git-Repository:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

`commit` muss der vollständige Hash sein; Branches, Tags und Kurz-Hashes werden abgelehnt, weil sie sich nach der Prüfung noch ändern können. `path` und `license` sind optional. Verweist der Skill auf Dateien an anderer Stelle im Repository, führen Sie diese Pfade unter `include` auf:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r1d-fold-clothes
  include:
    - skills/r1d-sandwich
```

Code außerhalb von Git, etwa ein heruntergeladenes Paket, kann als `.zip` oder `.tar.gz` unter einer öffentlichen `https`-Adresse liegen, zusammen mit seinem SHA-256:

```yaml
bundle:
  archive: https://example.org/skills/pour-tea.zip
  sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

Auf eine Skill-Version bei [OpenSauce](https://robot-opensauce.com) verweist man mit ihrer Archiv-URL und der Prüfsumme, die OpenSauce für diese Version veröffentlicht. Zum Herunterladen ist ein OpenSauce-Zugriffstoken nötig, das der Download-Befehl auf dem ausführenden Rechner aus `OPENSAUCE_TOKEN` liest. Das Token wird nur an OpenSauce gesendet und nie im Playbook gespeichert:

```yaml
bundle:
  archive: https://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive
  sha256: 02ed8f93a543e2e855ad74109a16b071082f28be3a9a0596568bf2ff55d4c270
```

Eine [selbst gehostete Instanz](./self-hosting.md#skill-pakete) kann das Archiv auch selbst speichern. AgentPlaybooks begrenzt bei keiner der drei Varianten Dateianzahl, Dateigröße oder Verzeichnistiefe.

`get_skill` liefert den Block mit einem Link, den Befehlen zum Herunterladen und dem Verzeichnis, von dem relative Links in `SKILL.md` ausgehen. Der Markdown-Export zeigt dasselbe. AgentPlaybooks führt den Code nicht aus, prüft ihn nicht und lädt von sich aus nichts herunter: Das übernimmt, wer den Skill ausführt, und sollte ihn vorher durchsehen.

Ein vollständiges Beispiel ist der [Unitree-R1-7a-Starter](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort).

## Skills erstellen

### Über das Dashboard

1. Navigieren Sie zu Ihrem Playbook
2. Klicken Sie auf **"Add Skill"**
3. Füllen Sie die Details des Skills aus
4. Testen Sie mit Beispieleingaben
5. Speichern Sie und veröffentlichen Sie optional in der Community

### Über die API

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

## Anthropic-Kompatibilität

AgentPlaybooks-Skills sind so gestaltet, dass sie direkt mit dem Tool-Use-Format von Anthropic kompatibel sind:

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

## OpenAI-GPT-Kompatibilität

Skills lassen sich auch im OpenAPI-Format für ChatGPT Custom GPTs exportieren:

```
GET /api/playbooks/:guid?format=openapi
```

Dies liefert eine OpenAPI-3.0-Spezifikation, die als GPT Action verwendet werden kann.

## Mit einem Workflow beginnen

Besuchen Sie [Explore](/explore) für praktische Anwendungsfälle und kleine, hauseigene Starter-Playbooks:

- **Projektübergabe** — überprüfte Entscheidungen und nächste Schritte in eine andere Sitzung mitnehmen.
- **Recherche-Briefing** — eine gezielte Frage mit Quellen und ausdrücklich benannten Unsicherheiten beantworten.
- **Änderungsprüfung** — eine Änderung untersuchen, wesentliche Risiken priorisieren und das Ergebnis verifizieren.

Kopieren Sie einen Starter in ein privates Playbook, bevor Sie Projektdetails hinzufügen. Fügen Sie
Skills hinzu oder importieren Sie sie und konfigurieren Sie MCP-Verbindungen im Playbook-Dashboard. Explore erklärt
die Workflows; es listet keinen Skill- oder MCP-Marktplatz auf.

## Best Practices

1. **Klare Beschreibungen** - Die KI entscheidet anhand dieser, wann der Skill verwendet wird
2. **Spezifische Parameter** - Gut definierte Schemas reduzieren Fehler
3. **Beispiele** - Fügen Sie vielfältige Beispiele für ein besseres Verständnis durch die KI hinzu
4. **Atomare Skills** - Jeder Skill sollte genau eine Sache gut erledigen
5. **Sorgfältig versionieren** - Schemaänderungen können bestehende Integrationen beschädigen

---

## Mit Claude Coworker kompatible Skills

[Claude Coworker](https://claude.ai/cowork) ist der Desktop-KI-Agent von Anthropic, der Dateien organisieren, Dokumente konvertieren und Workflows automatisieren kann. Skills aus AgentPlaybooks funktionieren über MCP direkt mit Coworker.

### Skill zur Dateiorganisation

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

### Skill zur Dokumentformatierung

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

### Skill zur Berichterstellung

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

### Skills mit Coworker verwenden

Exportieren Sie Ihre Playbook-Skills für Claude Coworker:

```bash
# Export skills in Anthropic format
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Die Verbindung über MCP ist der bessere Weg, weil Skills und Memory live bleiben,
statt einmalig kopiert zu werden. Cowork liest Plugins und Connectors aus Ihrem
claude.ai-Konto: Installieren Sie das AgentPlaybooks-Plugin über
[Customize → Plugins](https://claude.ai/customize/plugins), oder fügen Sie
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` als benutzerdefinierten Connector hinzu — siehe
[AgentPlaybooks in Claude](/docs/claude). `claude_desktop_config.json` funktioniert
dafür nicht: Sie enthält nur lokale stdio-Server, und eine `url` darin wird
ohne Fehlermeldung ignoriert.
