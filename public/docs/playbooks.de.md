# Was ist ein Playbook?

Ein **Playbook** ist die vollständige Arbeitsumgebung für einen KI-Agent – alles, was er braucht, um effektiv zu arbeiten, in einem einzigen portablen Paket. Stellen Sie es sich als „Arbeitsprofil“ einer KI vor, das sie auf jede Plattform begleitet.

## Das Problem, das Playbooks lösen

Wenn Sie KI-Assistenten auf verschiedenen Plattformen nutzen (ChatGPT, Claude, Gemini Gems/Gem-Agents, lokale LLMs), stehen Sie vor diesen Herausforderungen:

- **Wissensfragmentierung** – Jede Plattform hat ihre eigene Memory und ihren eigenen Kontext
- **Wiederholte Einrichtung** – System-Prompts und Konfigurationen müssen überall neu erstellt werden
- **Plattformbindung** – Das angesammelte Wissen Ihrer KI ist in einem Dienst gefangen
- **Keine Portabilität** – Ein Plattformwechsel bedeutet, von vorne anzufangen

AgentPlaybooks löst dies mit einem **plattformunabhängigen Vault**, auf den jede KI zugreifen kann.

## Bestandteile eines Playbooks

Ein Playbook kombiniert die Elemente, die zusammen die vollständige Arbeitsumgebung eines KI-Agents definieren:

### 1. Persona – Persönlichkeit und Stil

Die grundlegende Persönlichkeit des Agents, sein Kommunikationsstil und sein System-Prompt. Sie legt fest, **WIE** sich der Agent verhält und antwortet.

```markdown
# Persona Example

You are a senior software architect with 15 years of experience.
You:
- Write clean, well-documented code
- Explain complex concepts simply
- Ask clarifying questions before making assumptions
- Prefer simplicity over cleverness
```

**Anwendungsfälle:**
- Einheitliche Markenstimme in allen KI-Interaktionen
- Rollenspezifisches Verhalten (Entwickler, Autor, Analyst)
- Individuelle Interaktionsstile (formell, locker, technisch)

### 2. Projektanweisungen – Wie dieses Projekt funktioniert

Die stets geltenden Arbeitsregeln eines Projekts oder Arbeitsbereichs: Build-Befehle,
Konventionen, Dinge, die nicht angefasst werden dürfen. Das ist der Inhalt, den lokale Agent-Werkzeuge in
`AGENTS.md` oder `CLAUDE.md` vorhalten, und jede Sitzung lädt ihn vollständig.

```markdown
# Project instructions

- Use pnpm, never npm.
- Run the test suite before committing.
- Do not edit anything under `/legacy` without asking.
```

Anweisungen und Persona sind bewusst getrennte Felder. Die Persona ist,
*wer der Agent ist*, und begleitet Sie von Projekt zu Projekt; Anweisungen beschreiben, *wie
dieses Projekt funktioniert*, und bleiben beim Projekt. Eine Laufzeitumgebung, die einen einzigen System-Prompt
benötigt, setzt beide mit der Persona zuerst zusammen.

Anders als Skills werden Anweisungen niemals bei Bedarf ausgewählt – sie sind immer im
Kontext, weshalb sie in ein eigenes Feld gehören und nicht in einen Skill
namens „main“.

**Anwendungsfälle:**
- Repository-Konventionen und Build-Befehle
- Review- und Release-Regeln, die ein ganzes Team teilt
- Leitplanken („niemals Produktionsdaten anfassen“)

### 3. Skills – Wissen und Fähigkeiten

Portable SKILL.md-Anweisungen und Wissen, die der Agent laden kann. Skills beschreiben, **WIE** eine Aufgabe anzugehen ist; ausführbare Netzwerkoperationen gehören in MCP/OpenAPI-Integrationen.

```json
{
  "name": "Code review guide",
  "description": "Use when reviewing code for correctness and security",
  "content": "# Code review\nUse this checklist...",
  "licence": "MIT",
  "priority": 80
}
```

**Anwendungsfälle:**
- Strukturierte Aufgabendefinitionen
- Unternehmensspezifische Verfahren
- Fachwissen (Recht, Medizin, Technik)
- Gebündelte Dateien – Skripte, Referenzen, Vorlagen –, die mit dem Skill mitreisen
- [Demonstrationen](./demonstrations.md): Aufzeichnungen der ausgeführten Aufgabe in Ausführungsreihenfolge, für Agents, die durch Zuschauen lernen

### 4. MCP-Server – Werkzeuge und Integrationen

Externe Werkzeuge und APIs, auf die der Agent über das [Model Context Protocol](https://modelcontextprotocol.io/) zugreifen kann. MCP bietet einen standardisierten Weg, auf dem KI externe Werkzeuge nutzen kann.

**Wichtig:** AgentPlaybooks entdeckt und führt konfigurierte MCP/OpenAPI-Operationen über seinen föderierten Proxy aus. Der Agent benötigt nur den MCP-Endpunkt des Playbooks.

```json
{
  "name": "database_tools",
  "tools": [
    {
      "name": "query_database",
      "description": "Execute a read-only SQL query",
      "inputSchema": {
        "type": "object",
        "properties": {
          "query": { "type": "string" },
          "database": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "db://schema",
      "name": "Database Schema",
      "mimeType": "application/json"
    }
  ]
}
```

**Anwendungsfälle:**
- Datenbankzugriff
- Dateisystemoperationen
- API-Integrationen
- Benutzerdefinierte Werkzeugdefinitionen

### 5. Canvas – Arbeitsdokumente

Strukturierte Markdown-Dokumente, die als persistenter Arbeitsbereich des Agents dienen. Notizen, Entwürfe, Projektdateien – Dokumente, die der Agent über Sitzungen hinweg lesen und schreiben kann.

```markdown
# Project: Website Redesign

## Status
In Progress - Phase 2

## Key Decisions
- Using Next.js 16 with App Router
- Tailwind CSS for styling
- Supabase for backend

## Open Questions
- [ ] Confirm color palette with design team
- [ ] Review performance requirements

## Notes
2024-01-15: Initial meeting with stakeholders...
```

**Anwendungsfälle:**
- Projektdokumentation
- Besprechungsnotizen und Zusammenfassungen
- Dokumententwürfe
- Recherchenotizen
- Persistente Notizblöcke

### 6. Memory – Persistenter Kontext

Key-Value-Speicher, um sich Fakten, Präferenzen und Zustand über Sitzungen hinweg zu merken. Das Langzeitgedächtnis des Agents für strukturierte Daten.

```json
{
  "user_preferences": {
    "code_style": "functional",
    "preferred_language": "TypeScript",
    "verbosity": "concise"
  },
  "project_context": {
    "name": "AgentPlaybooks",
    "stack": ["Next.js", "Supabase", "Cloudflare"],
    "last_task": "Implemented i18n support"
  }
}
```

**Anwendungsfälle:**
- Benutzerpräferenzen
- Sitzungszustand
- Angesammelte Fakten
- Konfigurationsdaten

### 7. Secrets – Sichere Zugangsdaten

Verschlüsselter Key-Value-Vault zum Speichern von API-Keys, Passwörtern und Tokens. Die Werte sind mit AES-256-GCM verschlüsselt. Standardmäßig werden sie den KI-Agents niemals im Klartext offengelegt (Proxy Only). Stattdessen verwenden Agents das MCP-Werkzeug `use_secret`, um diese Zugangsdaten serverseitig in HTTP-Anfragen einzufügen. Benutzer können optional pro Secret **API Key Reveal** aktivieren, wenn ein Agent ausdrücklich den Rohwert benötigt.

```json
{
  "OPENAI_API_KEY": "sk-...",
  "DB_PASSWORD": "super-secret-password"
}
```

**Anwendungsfälle:**
- API-Authentifizierung (OpenAI, Anthropic, GitHub)
- Datenbank-Verbindungsstrings
- Signatur-Secrets für Webhooks
- Tokens für Drittanbieterdienste

## Wie alles zusammenpasst

```
┌─────────────────────────────────────────────────────────────┐
│                        PLAYBOOK                             │
│  "My Coding Assistant"                                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   PERSONA   │  │   SKILLS    │  │ MCP SERVERS │         │
│  │             │  │             │  │             │         │
│  │ How I act   │  │ What I know │  │ Tools I use │         │
│  │ & respond   │  │ & can do    │  │ & connect   │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                     INSTRUCTIONS                      │  │
│  │                                                       │  │
│  │     Always-on rules for THIS project (AGENTS.md)      │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │         CANVAS          │  │         MEMORY          │  │
│  │                         │  │                         │  │
│  │   Working documents     │  │   Persistent facts      │  │
│  │   Notes, drafts, files  │  │   Key-value storage     │  │
│  └─────────────────────────┘  └─────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                       SECRETS                         │  │
│  │                                                       │  │
│  │      Encrypted keys, tokens, and credentials          │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
              Works on ANY AI platform:
         ChatGPT • Claude • Gemini • Local LLMs
              • Custom Agents • Future Robots
```

## Auf Ihr Playbook zugreifen

Nach der Veröffentlichung ist Ihr Playbook in mehreren Formaten verfügbar:

| Format | URL | Anwendungsfall |
|--------|-----|----------|
| JSON | `/api/playbooks/GUID` | Programmatischer Zugriff |
| Markdown | `/api/playbooks/GUID?format=markdown` | Für Menschen lesbar |
| OpenAPI | `/api/playbooks/GUID?format=openapi` | ChatGPT Actions |
| Anthropic | `/api/playbooks/GUID?format=anthropic` | Claude API |
| MCP | `/api/mcp/GUID` | Model Context Protocol |

## Ihr erstes Playbook erstellen

1. **Registrieren** Sie sich unter [apbks.com](https://apbks.com)
2. **Erstellen Sie ein Playbook** über das Dashboard
3. **Fügen Sie eine Persona hinzu** – definieren Sie die Persönlichkeit Ihrer KI
4. **Fügen Sie Skills hinzu** – definieren Sie, was sie kann
5. **Veröffentlichen** Sie es – machen Sie es zugänglich
6. **Verbinden** Sie es – geben Sie Ihrer KI die URL

Ausführliche Anweisungen finden Sie unter [Erste Schritte](./getting-started.md).

## Im Team arbeiten

Der Eigentümer eines Playbooks kann angemeldete Personen über den Tab **Sharing** als Editoren einladen. Ein angenommenes Playbook erscheint im Dashboard des Editors mit dem Badge **Shared** und kann neben den eigenen Playbooks bearbeitet werden.

Editoren können Name, Beschreibung, Konfiguration, Persona, Skills, MCP-Server, Anhänge, Canvas und Memory des Playbooks bearbeiten. Editoren dürfen außerdem Secrets verwalten und API-Key-Metadaten einsehen. Der Eigentümer behält die alleinige Kontrolle über Sichtbarkeit, Mitwirkende, Erstellung/Rotation/Widerruf von API-Keys und das Löschen des Playbooks.

Menschliche Zusammenarbeit ist bewusst vom Agent-Zugriff getrennt. Senden Sie einer Person keinen Admin- oder Coworker-API-Key als Ersatz für eine Einladung: API-Keys sind Bearer-Zugangsdaten, während eine Editor-Einladung an das Konto gebunden ist, das sie annimmt, und unabhängig widerrufen werden kann.

Den Einladungsablauf, die Berechtigungsmatrix und das Sicherheitsmodell finden Sie unter [Team-Zusammenarbeit](./team-collaboration.md).

## Bewährte Praktiken

### Personas
- Seien Sie beim Kommunikationsstil konkret
- Fügen Sie Beispiele für gute Antworten hinzu
- Legen Sie fest, was die KI NICHT tun soll

### Skills
- Verwenden Sie klare, aussagekräftige Namen
- Fügen Sie Parameterbeschreibungen hinzu
- Ergänzen Sie Beispiele für komplexe Skills

### Canvas
- Verwenden Sie eine einheitliche Dokumentstruktur
- Versehen Sie Notizen mit Zeitstempeln
- Gliedern Sie mit klaren Überschriften

### Memory
- Verwenden Sie aussagekräftige Key-Namen
- Halten Sie Werte strukturiert (JSON)
- Dokumentieren Sie, was jeder Key speichert

## Nächste Schritte

- [Plattform-Integrationen](./platform-integrations.md) – Verbindung mit ChatGPT, Claude, Gemini
- [MCP-Integration](./mcp-integration.md) – Ausführlicher Einblick in das Model Context Protocol
- [API-Referenz](./api-reference.md) – vollständige Endpunktdokumentation
