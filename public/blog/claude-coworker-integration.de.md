---
title: Claude Coworker mit AgentPlaybooks auf das nächste Level bringen
description: Erfahren Sie, wie Sie Anthropics neuen Claude Coworker mit portablen Skills, Personas und dauerhafter Memory aus AgentPlaybooks erweitern.
date: 2026-01-20
author: Mate Benyovszky
---

# Claude Coworker mit AgentPlaybooks auf das nächste Level bringen

Anthropic hat gerade **Claude Coworker** (auch bekannt als Claude Cowork) vorgestellt — einen bahnbrechenden KI-Agent, der direkt auf Ihrem Mac arbeitet. Anders als chatbasierte Assistenten kann Coworker tatsächlich Dinge *erledigen*: Dateien ordnen, Dokumente konvertieren, Berichte erstellen und Workflows automatisieren, ohne dass Sie einen Finger rühren müssen.

Doch hier liegt die Herausforderung: Wie stellen Sie sicher, dass Coworker die spezifischen Richtlinien Ihres Unternehmens befolgt? Wie teilen Sie eine fein abgestimmte Agent-Konfiguration in Ihrem Team? Genau hier kommt **AgentPlaybooks** ins Spiel.

## Was ist Claude Coworker?

Claude Coworker ist Anthropics Research Preview eines autonomen KI-Agents, der:

- **auf Ihr Dateisystem zugreift** — Dateien in festgelegten Ordnern liest, schreibt und ordnet
- **mehrstufige Aufgaben ausführt** — komplexe Workflows autonom plant und abschließt
- **Connectors nutzt** — sich mit externen Diensten und Datenquellen verbindet
- **aus Skills lernt** — modularen Anweisungspaketen (Claude Skills) folgt

Er basiert auf derselben Technologie wie Claude Code (Anthropics CLI-Tool für Entwickler), ist aber für alle gedacht — vom Marketing bis zum Operations-Management.

## Die Stärke von Claude Skills

Claude Skills sind Anweisungspakete, die Coworker beibringen, wie bestimmte Aufgaben zu erledigen sind. Betrachten Sie sie als **portable Expertise**. Ein Skill könnte zum Beispiel festlegen:

- wie Spesenabrechnungen nach Quartal geordnet werden
- wie Besprechungsnotizen in eine bestimmte Vorlage gebracht werden
- wie aus Rohdaten wöchentliche Statusberichte erstellt werden

AgentPlaybooks führt dieses Konzept weiter, indem es eine **universelle Plattform** bereitstellt, um diese Skills zu erstellen, zu verwalten und zu teilen.

## AgentPlaybooks in Claude Coworker integrieren

### Methode 1: Skills im Claude-Skills-Format exportieren

AgentPlaybooks-Skills sind bereits mit Anthropics Tool-Format kompatibel. So verwenden Sie sie mit Coworker:

1. **Exportieren Sie Ihr Playbook** im Anthropic-Format:
   ```
   https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic
   ```

2. **Wandeln Sie die Skills in einen lokalen Skill-Ordner um**, auf den Coworker zugreifen kann:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
     | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
   ```

3. **Verweisen Sie Coworker auf Ihre Skills** in den Einstellungen der Claude-App.

### Methode 2: MCP-Integration (empfohlen)

Die leistungsfähigste Integration läuft über das **Model Context Protocol (MCP)**. AgentPlaybooks stellt für jedes Playbook einen Live-MCP-Endpunkt bereit:

```
https://apbks.com/api/mcp/YOUR_GUID
```

Konfigurieren Sie die MCP-Einstellungen von Claude Coworker:

```json
{
  "mcpServers": {
    "my-playbook": {
      "transport": "http",
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Nun hat Coworker Zugriff auf:
- **Tools** — alle Skills Ihres Playbooks als aufrufbare Funktionen
- **Ressourcen** — Personas, Memory und Skill-Definitionen
- **Dauerhafte Memory** — Ihr Agent behält Kontext über Sitzungen hinweg

### Methode 3: Einbindung in den System-Prompt

Bei einfacheren Setups binden Sie Ihr Playbook in den Arbeitskontext von Coworker ein:

1. Als Markdown exportieren:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown" > ~/Documents/playbook.md
   ```

2. Legen Sie es als Referenzdokument in Ihren festgelegten Coworker-Ordnern ab.

## Anwendungsfälle aus der Praxis

### 🏢 Wissensarbeiter in Unternehmen

*Problem*: Der KI-Assistent jedes Mitarbeiters verhält sich anders.
*Lösung*: Erstellen Sie ein Unternehmens-Playbook mit standardisierten Personas und Skills. Teilen Sie es über eine einzige URL. Der Coworker jedes Mitarbeiters folgt denselben Richtlinien.

### 📊 Berichtsautomatisierung

*Problem*: Wöchentliche Berichte zusammenzustellen dauert Stunden.
*Lösung*: Erstellen Sie ein Playbook mit Skills für:
- `extract_metrics` — Daten aus Tabellen abrufen
- `format_report` — Unternehmensvorlage anwenden
- `summarize_findings` — Management-Zusammenfassung erstellen

Coworker führt diese jeden Freitagmorgen autonom aus.

### 📁 Dokumentenorganisation

*Problem*: Dateien sind über Downloads, Schreibtisch und zufällige Ordner verstreut.
*Lösung*: Ein Playbook mit Ordnungsregeln in der Memory:
- Rechnungen → `/Documents/Finance/Invoices/2026/`
- Screenshots → `/Documents/Screenshots/{date}/`
- Besprechungsnotizen → `/Documents/Meetings/{project}/`

## Beispiel-Skills für Claude Coworker

Hier sind drei produktionsreife Skills, die Sie Ihrem AgentPlaybooks-Playbook hinzufügen können:

### Skill zur Dateiorganisation

```json
{
  "name": "organize_files",
  "description": "Organize files in a folder according to predefined rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {
        "type": "string",
        "description": "Path to the folder containing files to organize"
      },
      "rules": {
        "type": "string",
        "description": "Organization rules in natural language"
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
  "description": "Convert raw notes or data into a formatted document following company templates",
  "input_schema": {
    "type": "object",
    "properties": {
      "input_path": {
        "type": "string",
        "description": "Path to the source document"
      },
      "template": {
        "type": "string",
        "description": "Template name to apply (e.g., 'meeting_notes', 'weekly_report')"
      },
      "output_path": {
        "type": "string",
        "description": "Where to save the formatted document"
      }
    },
    "required": ["input_path", "template"]
  }
}
```

### Skill zur Berichtserstellung

```json
{
  "name": "generate_report",
  "description": "Generate a structured report from data files, including charts and executive summary",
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
        "enum": ["weekly", "monthly", "quarterly", "custom"],
        "description": "Type of report to generate"
      },
      "include_charts": {
        "type": "boolean",
        "description": "Whether to include data visualizations"
      }
    },
    "required": ["data_sources", "report_type"]
  }
}
```

## Warum AgentPlaybooks + Claude Coworker?

| Herausforderung | Lösung von AgentPlaybooks |
|-----------|------------------------|
| Zersplitterte Skills | Zentrale, versionierte Skill-Bibliothek |
| Inkonsistenz im Team | Geteilte Playbooks per URL |
| Vendor-Lock-in | Export in jedes Format (Anthropic, OpenAI, MCP) |
| Kontextverlust | Dauerhafte Memory über Sitzungen hinweg |
| Keine Übersicht | Dashboard zur Verwaltung aller Agent-Konfigurationen |

## Erste Schritte

1. **Erstellen Sie ein Playbook** unter [apbks.com/dashboard](/dashboard)
2. **Fügen Sie Ihre Skills und Personas hinzu** mit unserem intuitiven Editor
3. **Exportieren Sie per MCP**, um sich mit Claude Coworker zu verbinden
4. **Teilen Sie es mit Ihrem Team** — eine URL, sofortige Synchronisierung

---

Claude Coworker steht für die Zukunft der KI-Unterstützung — Agents, die tatsächlich an Ihrer Seite *arbeiten*. Mit AgentPlaybooks stellen Sie sicher, dass diese Arbeit konsistent, übertragbar und unter Ihrer Kontrolle ist.

Bereit, Ihren KI-Coworker auf das nächste Level zu bringen? [Beginnen Sie noch heute mit Ihrem Playbook →](/dashboard)
