# Plattform-Integrationen

Diese Anleitung erklärt, wie Sie Ihre AgentPlaybooks mit verschiedenen KI-Plattformen verbinden – sowohl über Weboberflächen als auch über programmatische APIs.

Für dauerhafte Multi-Agent-Teammitglieder siehe
[Portable Bot-Teams: Grok Bot und Hermes Bot Mode](./bot-platform-integrations.md).
Diese Anleitung unterscheidet heute verfügbare Integrationen von geplanten nativen
Deployment-Adaptern.

## Native Hermes-Memory

Hermes Agent kann AgentPlaybooks über seine CLI- und Desktop-Einstellungen als
nativen Memory-Anbieter verwenden. Folgen Sie der [Hermes-Memory-Anleitung](./hermes-memory.md),
um das Plugin zu installieren und ein **privates** Playbook mit einem playbookbezogenen Key zu verbinden.
Die unten genannten Voraussetzungen für öffentliche Playbooks gelten nicht für die persönliche Hermes-Memory.

## Voraussetzungen für Integrationen öffentlicher Playbooks

Stellen Sie vor der Integration sicher, dass Sie Folgendes haben:

1. Ein veröffentlichtes Playbook mit einer öffentlichen URL: `https://apbks.com/api/playbooks/YOUR_GUID`
2. (Optional) Einen API-Key für die Write-back-Funktion
3. Die URL Ihres bevorzugten Formats:
   - **JSON**: `/api/playbooks/YOUR_GUID` (empfohlen für Gemini Gems)
   - **Markdown**: `/api/playbooks/YOUR_GUID?format=markdown`
   - **OpenAPI**: `/api/playbooks/YOUR_GUID?format=openapi`
   - **Anthropic**: `/api/playbooks/YOUR_GUID?format=anthropic`
   - **MCP**: `/api/mcp/YOUR_GUID`

Hinweis: Das MCP-Manifest (`/api/playbooks/YOUR_GUID?format=mcp`) ist ein statischer Export, während der MCP-Server-Endpunkt (`/api/mcp/YOUR_GUID`) ein Live-MCP-Dienst ist.

---

# Teil 1: Integrationen über Weboberflächen

Dies sind Schritt-für-Schritt-Anleitungen, um Playbooks über die Weboberflächen von KI-Plattformen zu verbinden.

---

## OpenAI ChatGPT (Custom GPTs)

Nutzer von ChatGPT Plus, Team oder Enterprise können Custom GPTs erstellen, die Ihr Playbook verwenden.

### Schritt 1: Ein neues GPT erstellen

1. Öffnen Sie [chat.openai.com](https://chat.openai.com)
2. Klicken Sie auf Ihr Profilsymbol → **My GPTs** → **Create a GPT**
3. Oder öffnen Sie direkt [chatgpt.com/gpts/editor](https://chatgpt.com/gpts/editor)

### Schritt 2: Das GPT konfigurieren

Füllen Sie im Tab **Create** Folgendes aus:

- **Name**: Der Name Ihres Assistenten
- **Description**: Eine kurze Beschreibung, was er tut
- **Instructions**: Dies ist Ihr System-Prompt

### Schritt 3: Systemanweisungen hinzufügen

Fügen Sie im Feld **Instructions** Folgendes ein:

```
You are an AI assistant configured with a playbook from AgentPlaybooks.

IMPORTANT: At the start of each conversation, fetch your configuration:
1. Call the "getPlaybook" action to retrieve your personas, skills, and memory
2. Apply the persona(s) defined in the response
3. Use the skills as guidelines for your capabilities
4. Reference the memory for persistent context

Always follow the system prompts and guidelines defined in your playbook.
If the playbook contains memory entries, use them as context for your responses.
```

### Schritt 4: Eine Action hinzufügen (API-Integration)

1. Scrollen Sie nach unten zu **Actions** → klicken Sie auf **Create new action**
2. Klicken Sie auf **Import from URL**
3. Geben Sie Ihre OpenAPI-URL ein:
   ```
   https://apbks.com/api/playbooks/YOUR_GUID?format=openapi
   ```
4. Klicken Sie auf **Import**

Dadurch wird eine Action namens `getPlaybook` erstellt, die Ihre Konfiguration abruft.

### Schritt 5: Zusätzliche Fähigkeiten aktivieren

Aktivieren Sie für beste Ergebnisse diese Optionen:

- ✅ **Web Browsing** – zum Abrufen von Playbook-Aktualisierungen
- ✅ **Code Interpreter** – zum Ausführen codebezogener Skills
- ✅ **DALL-E Image Generation** – falls Ihr Playbook bildbezogene Skills enthält

### Schritt 6: Modell- und Reasoning-Einstellungen

Für beste Ergebnisse mit komplexen Playbooks:

1. Wählen Sie, falls verfügbar, **GPT-4o** oder **GPT-4** als Basismodell
2. Erwägen Sie für Reasoning-Aufgaben, den Modus **Reasoning** zu aktivieren (o1/o3-Modelle)

### Schritt 7: Testen und veröffentlichen

1. Testen Sie im Vorschaubereich
2. Klicken Sie auf **Create** / **Update**
3. Wählen Sie die Sichtbarkeit: **Only me**, **Anyone with a link** oder **Public**

### Fortgeschritten: Memory-Write-back

So erlauben Sie Ihrem GPT, Memorys in das Playbook zurückzuschreiben:

1. Fügen Sie eine weitere Action mit diesem OpenAPI-Schema hinzu:

```yaml
openapi: 3.1.0
info:
  title: AgentPlaybooks Memory API
  version: "1.0"
servers:
  - url: https://apbks.com
paths:
  /api/playbooks/{guid}/memory/{key}:
    put:
      operationId: writeMemory
      summary: Store a memory entry
      parameters:
        - name: guid
          in: path
          required: true
          schema:
            type: string
          description: Your playbook GUID
        - name: key
          in: path
          required: true
          schema:
            type: string
          description: Memory key name
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                value:
                  type: object
                  description: The value to store
      responses:
        "200":
          description: Memory saved successfully
      security:
        - bearerAuth: []
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
```

2. Setzen Sie in den Action-Einstellungen **Authentication** auf **API Key**
3. Geben Sie Ihren AgentPlaybooks-API-Key ein (Format: `apb_live_xxx...`)

---

## Anthropic Claude (claude.ai)

### Empfohlen: das Plugin oder ein Connector

Claude verbindet sich live über MCP mit einem Playbook – im Web, in Claude Desktop, in
Cowork und auf Mobilgeräten – und meldet sich mit Ihrem AgentPlaybooks-Konto an, sodass
kein Key eingefügt werden muss:

- **Das AgentPlaybooks-Plugin** erreicht jedes Playbook in Ihrem Konto und fügt einen
  Skill zu deren Verwendung hinzu. Fügen Sie es unter
  [Customize → Plugins](https://claude.ai/customize/plugins) hinzu.
- **Ein benutzerdefinierter Connector** erreicht ein Playbook – sodass dessen Persona und Anweisungen
  gelten – oder das gesamte Konto. Fügen Sie `https://agentplaybooks.ai/api/mcp/YOUR_GUID`
  unter [Customize → Connectors](https://claude.ai/customize/connectors) hinzu.

[AgentPlaybooks in Claude](/docs/claude) enthält die Schritt-für-Schritt-Anleitung für beides,
einschließlich der Team- und Enterprise-Pläne. Die folgenden Methoden kopieren stattdessen ein Playbook in ein Project;
sie funktionieren ohne Connector, aber Memory und Skills bleiben nicht live.

### Methode 1: Projects verwenden

Nutzer von Claude Pro und Team können Projects mit benutzerdefinierten Anweisungen erstellen.

#### Schritt 1: Ein Project erstellen

1. Öffnen Sie [claude.ai](https://claude.ai)
2. Klicken Sie in der Seitenleiste auf **Projects**
3. Klicken Sie auf **+ New Project**
4. Benennen Sie Ihr Project

#### Schritt 2: Project-Anweisungen hinzufügen

Fügen Sie im Feld **Project Instructions** Folgendes ein:

```
## Your Configuration

Fetch your playbook configuration from:
https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Follow the personas, skills, and guidelines defined there.

## Initial Setup

At the start of each conversation:
1. Reference the playbook context provided above
2. Apply the persona defined in the playbook
3. Use the skills as your capability guidelines
4. Check memory entries for persistent context

## Memory Management

To view current memories:
https://apbks.com/api/playbooks/YOUR_GUID/memory

When you need to remember something for future conversations, inform the user
that they can manually update the playbook memory, or provide them with the
data to save.
```

#### Schritt 3: Wissensdateien hinzufügen (optional)

1. Klicken Sie auf **Add content** → **Add files**
2. Laden Sie Ihr Playbook als Textdatei herunter:
   ```
   curl https://apbks.com/api/playbooks/YOUR_GUID?format=markdown -o playbook.md
   ```
3. Laden Sie `playbook.md` in das Project hoch

#### Schritt 4: Modelleinstellungen konfigurieren

Für beste Ergebnisse:
- Verwenden Sie **Claude Sonnet 4** oder **Claude Opus 4** für komplexe Aufgaben
- Aktivieren Sie **Extended thinking** für Reasoning-intensive Playbooks
- Legen Sie ein angemessenes **Thinking budget** fest (höher für komplexe Analysen)

### Methode 2: Manueller System-Prompt

Für einzelne Unterhaltungen ohne Projects:

1. Starten Sie einen neuen Chat
2. Fügen Sie in Ihre erste Nachricht Folgendes ein:

```
Please configure yourself with this playbook:

[Paste the content from: https://apbks.com/api/playbooks/YOUR_GUID?format=markdown]

Follow these instructions as your operational guidelines for this conversation.
```

---

## Google Gemini (Gems / Gem-Agent)

### Gems verwenden (Gemini Advanced)

Nutzer von Gemini Advanced können Gems mit benutzerdefinierten Anweisungen erstellen.

#### Schritt 1: Ein Gem erstellen

1. Öffnen Sie [gemini.google.com](https://gemini.google.com)
2. Klicken Sie in der Seitenleiste auf **Gem manager**
3. Klicken Sie auf **+ New Gem**

#### Schritt 2: Das Gem konfigurieren

- **Name**: Der Name Ihres Assistenten
- **Instructions**: Fügen Sie Ihren System-Prompt hinzu

#### Schritt 3: Systemanweisungen hinzufügen (JSON funktioniert gut für Gems)

```
You are an AI assistant configured with an AgentPlaybooks playbook.

## Your Configuration

At the start of each conversation, reference your playbook configuration.
For Gemini Gems, the JSON format works well:
https://apbks.com/api/playbooks/YOUR_GUID

## Personas
[Copy the personas section from your playbook's markdown export]

## Skills
[Copy the skills section from your playbook's markdown export]

## Memory
Check for persistent context at: https://apbks.com/api/playbooks/YOUR_GUID/memory

## Operating Guidelines
1. Always follow your defined persona(s)
2. Use your skills as capability guidelines
3. Reference memory for context about the user or project
4. Be consistent with your playbook's defined behavior
```

#### Schritt 4: Erweiterungen aktivieren

Falls Ihr Playbook webbezogene Skills enthält:
- Aktivieren Sie die Erweiterung **Google Search**
- Aktivieren Sie die Erweiterung **Google Workspace** für Dokument-Skills

#### Schritt 5: Modelleinstellungen

Für Reasoning-intensive Playbooks:
- Gemini 2.0 Flash with Thinking wird für komplexe Aufgaben empfohlen
- Aktivieren Sie Deep Research für rechercheorientierte Playbooks

### Alternative: Google AI Studio

Für mehr Kontrolle verwenden Sie [aistudio.google.com](https://aistudio.google.com):

1. Erstellen Sie einen neuen Prompt
2. Fügen Sie den Inhalt Ihres Playbooks als Systemanweisung hinzu
3. Speichern Sie ihn als abgestimmten Prompt zur Wiederverwendung

---

## xAI Grok

### Grok Bot (frühe Beta)

[Grok Bot](https://x.ai/news/introducing-grok-bot) gibt jedem Bot einen ständig laufenden
Cloud-Computer und lässt ihn über Websites und Anwendungen arbeiten, einschließlich
Oberflächen ohne API oder MCP-Server. Bots können vorgeführte Abläufe lernen,
parallel arbeiten, einander Nachrichten senden und sich in Gruppenchats abstimmen.

Stand 18. August 2026 dokumentiert das Launch-Material von xAI keine öffentliche
Bot-Management-API, keinen MCP-Anknüpfungspunkt und kein portables Import-/Exportformat. Die
aktuelle Brücke basiert daher auf Web/Computer-Use, nicht auf einem nativen Connector.

Geben Sie dem Bot für ein öffentliches, schreibgeschütztes Playbook diese URL:

```text
https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
```

Bitten Sie ihn, das Playbook vor Beginn der Aufgabe zu lesen und Persona,
Anweisungen und Skills als seinen Arbeitskontext zu behandeln. Da der Bot in
Webanwendungen arbeiten kann, kann er auch das AgentPlaybooks-Dashboard wie jede andere
Website verwenden.

Fügen Sie keinen kontoweiten API-Key in eine Bot-Unterhaltung ein. Private und
Write-back-Workflows sollten eine dedizierte, playbookbezogene Zugangsberechtigung über
einen sicheren Credential-Flow verwenden oder die geplanten kurzlebigen Zugriffsfreigaben.

### Grok-Chat und Modell-API

Für gewöhnliche Grok-Chats oder Anwendungen, die mit der xAI-Modell-API gebaut sind, rufen Sie das
Playbook als Markdown ab und verwenden Sie es als Systemkontext:

```
You are an AI assistant operating according to an AgentPlaybooks configuration.

## Playbook URL
https://apbks.com/api/playbooks/YOUR_GUID

## Instructions
1. Fetch and follow the playbook configuration at the start of each conversation
2. Apply the persona(s) defined in the playbook
3. Use skills as your capability guidelines
4. Reference memory for persistent context

## Persona
[Paste your persona content here]

## Skills
[List your skills here]

## Memory Context
Check: https://apbks.com/api/playbooks/YOUR_GUID/memory
```

Grok Bot und die xAI-Modell-API sind getrennte Integrationsoberflächen. Gehen Sie nicht davon aus,
dass Werkzeuge der Modell-API automatisch einem Grok Bot zur Verfügung stehen.

---

## Nous Hermes Agent und Bot Mode

[Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
macht aus Hermes-Profilen eine Riege dauerhafter Bots. Jedes Profil kann
eigenes Modell, eigene `SOUL.md`, Memory, Skills, MCP-Server, Zugangsdaten, Sitzungen
und Routinen haben.

Aktuelle Unterstützung durch AgentPlaybooks:

```bash
# Synchronize standard Agent Skills into the Hermes skill store
apb sync --target=hermes --apply
```

Hermes kann sich außerdem als Remote-HTTP-MCP-Server mit einem gehosteten Playbook verbinden, indem
der Playbook-Endpunkt zur `mcp_servers`-Konfiguration des ausgewählten Profils
hinzugefügt wird:

```yaml
mcp_servers:
  agentplaybooks:
    url: "https://agentplaybooks.ai/api/mcp/YOUR_GUID"
    headers:
      Authorization: "Bearer ${AGENTPLAYBOOKS_PLAYBOOK_KEY}"
```

Das aktuelle CLI-Ziel synchronisiert Skills in den Standard-Skill-Speicher von Hermes; es
erstellt oder konfiguriert noch kein benanntes Bot-Mode-Profil vollständig. Der geplante
profilbewusste Adapter wird die Persona auf `SOUL.md`, Skills auf das
Skill-Verzeichnis des Profils, MCP-Definitionen auf die Profilkonfiguration und Secret-Namen auf
eine `.env.EXAMPLE` abbilden, ohne Werte zu kopieren. Den genauen Status
und die Roadmap finden Sie im [Design für portable Bot-Teams](./bot-platform-integrations.md).

---

## Claude Cowork und Claude Desktop

Cowork ist der Agent-Modus der Claude-Desktop-App, der Dateien organisieren,
Dokumente konvertieren und mehrstufige Workflows ausführen kann. Er liest Plugins und Connectors
aus Ihrem claude.ai-Konto, sodass ein dort verbundenes Playbook bereits in
Cowork und im Chat von Claude Desktop verfügbar ist.

### Methode 1: Plugin oder Connector (empfohlen)

Installieren Sie das AgentPlaybooks-Plugin unter
[Customize → Plugins](https://claude.ai/customize/plugins), oder fügen Sie
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` als benutzerdefinierten Connector unter
[Customize → Connectors](https://claude.ai/customize/connectors) hinzu und melden Sie sich dann an.
Siehe [AgentPlaybooks in Claude](/docs/claude). In Cowork laufen die Befehle des Plugins
als `/agentplaybooks:doctor` und `/agentplaybooks:sync`.

Fügen Sie es nicht zu `claude_desktop_config.json` hinzu: Diese Datei enthält nur lokale stdio-Server,
und eine dort eingetragene `url` wird ohne Fehlermeldung ignoriert.

Cowork hat Zugriff auf:
- **Werkzeuge** – alle Playbook-Skills als aufrufbare Funktionen
- **Ressourcen** – Personas, Memory und Skill-Definitionen
- **Persistente Memory** – Kontext, der über Sitzungen hinweg erhalten bleibt

### Methode 2: Export in einen Skills-Ordner

Exportieren Sie Ihre Playbook-Skills in einen lokalen Ordner:

```bash
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Verweisen Sie Claude Coworker in den App-Einstellungen auf diesen Ordner.

### Methode 3: System-Prompt über ein Referenzdokument

1. Als Markdown exportieren:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown" > ~/Documents/playbook.md
   ```

2. Fügen Sie `playbook.md` als Referenz zu Ihren festgelegten Coworker-Ordnern hinzu.

### Beispiel-Skills für Claude Coworker

```json
{
  "name": "organize_files",
  "description": "Organize files according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {"type": "string", "description": "Folder containing files to organize"},
      "rules": {"type": "string", "description": "Organization rules in natural language"}
    },
    "required": ["source_folder"]
  }
}
```

```json
{
  "name": "generate_report",
  "description": "Generate structured reports from data files with charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {"type": "array", "items": {"type": "string"}},
      "report_type": {"type": "string", "enum": ["weekly", "monthly", "quarterly"]}
    },
    "required": ["data_sources", "report_type"]
  }
}
```

---

## Clawdbot (selbst gehosteter KI-Assistent)

Clawdbot ist ein quelloffener, selbst gehosteter KI-Assistent, der WhatsApp, Telegram und Discord mit den APIs von Claude/ChatGPT/Gemini verbindet. Er bietet volle MCP-Unterstützung und läuft aus Datenschutzgründen auf lokaler Hardware.

### Schritt 1: Ihren MCP-Endpunkt ermitteln

Jedes öffentliche Playbook stellt einen MCP-Endpunkt bereit:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### Schritt 2: Clawdbot konfigurieren

Fügen Sie Folgendes zu Ihrer Clawdbot-`config.yaml` hinzu:

```yaml
llm:
  provider: anthropic
  model: claude-sonnet-4-20250514

mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Schritt 3: Memory-Write-back aktivieren (optional)

Für eine bidirektionale Memory-Synchronisierung fügen Sie eine Authentifizierung hinzu:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx  # Your AgentPlaybooks API key
    write_enabled: true
```

### Schritt 4: Verbindung prüfen

```bash
clawdbot status

# Output:
# MCP Servers:
#   ✓ agent-playbook (connected)
#     - Tools: 5 available
#     - Resources: 3 available
```

### Was Clawdbot von Ihrem Playbook übernimmt

| Playbook-Komponente | Clawdbot-Funktion |
|-------------------|------------------|
| Skills | Zugänglich über die Werkzeuge list_skills / get_skill |
| Personas | Verhalten des System-Prompts |
| Memory | Gemeinsamer Zustand über Plattformen hinweg |

### Beispiel für ein Clawdbot-taugliches Playbook

```json
{
  "name": "Clawdbot Personal Assistant",
  "personas": [{
    "name": "Assistant",
    "system_prompt": "You are a helpful personal assistant. Be concise in messaging contexts."
  }],
  "skills": [
    {"name": "quick_search", "description": "Search web and return brief summary"},
    {"name": "set_reminder", "description": "Create reminder via current platform"},
    {"name": "manage_task", "description": "Add, complete, or list tasks"}
  ],
  "memory": {
    "preferred_language": "en",
    "notification_hours": "09:00-22:00"
  }
}
```

---

## Vergleichstabelle: Weboberflächen

| Plattform | Benutzerdefinierte Anweisungen | Actions/Werkzeuge | Memory | Reasoning-Modus |
|----------|-------------------|---------------|--------|----------------|
| ChatGPT (GPT) | ✅ System-Prompt | ✅ OpenAPI-Actions | ✅ Über API | ✅ o1/o3-Modelle |
| Claude (Web, Desktop, Mobil) | ✅ Playbook-Anweisungen über Connector | ✅ MCP-Werkzeuge | ✅ Über MCP | ✅ Extended thinking |
| Gemini | ✅ Gems | ⚠️ Nur Erweiterungen | 📥 Schreibgeschützt | ✅ Thinking-Modus |
| Grok | ✅ Projects | ⚠️ Eingeschränkt | 📥 Schreibgeschützt | ✅ Thinking-Modus |
| Claude Cowork | ✅ Plugin oder Connector | ✅ MCP-Werkzeuge | ✅ Über MCP | ✅ Integriert |
| Clawdbot | ✅ MCP-Konfiguration | ✅ MCP-Werkzeuge | ✅ Bidirektional | ✅ Über Backend-LLM |

---

# Teil 2: Programmatische / API-Integrationen

Dies sind Anleitungen für Entwicklerinnen und Entwickler, die Playbooks in ihre Anwendungen integrieren.

---

## Cursor IDE

Cursor ist ein KI-gestützter Code-Editor mit nativer MCP-Unterstützung. Wenn Sie ein AgentPlaybooks-Playbook verbinden, erhält der KI-Agent von Cursor Zugriff auf die Werkzeuge, Ressourcen und die Memory Ihres Playbooks.

**Ein Klick:** [Fügen Sie Ihr AgentPlaybooks-Konto zu Cursor hinzu](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D), oder verwenden Sie **Add to Cursor** im Tab **Integrations** eines Playbooks, um nur dieses Playbook hinzuzufügen. VS Code hat dieselben Links – siehe [Installation mit einem Klick](/docs/mcp-integration). Die folgenden Schritte sind der manuelle Weg mit einem API-Key.

### Schritt 1: Ihren MCP-Endpunkt ermitteln

Der MCP-Endpunkt Ihres Playbooks:

```
https://apbks.com/api/mcp/YOUR_GUID
```

> **Tipp:** Im Tab **Integrations** im Dashboard Ihres Playbooks finden Sie eine kopierfertige Konfiguration mit der richtigen GUID.

### Schritt 2: MCP-Konfiguration hinzufügen

Erstellen oder bearbeiten Sie `.cursor/mcp.json` im Stammverzeichnis Ihres Projekts (projektweit) oder `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Fügen Sie für **private Playbooks** Authentifizierungs-Header hinzu:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

### Schritt 3: Cursor neu starten

Starten Sie Cursor nach dem Speichern der Konfiguration neu oder laden Sie das Fenster neu. Die MCP-Werkzeuge des Playbooks erscheinen im Werkzeugbereich von Cursor.

### Schritt 4: Verbindung prüfen

Die integrierten Werkzeuge Ihres Playbooks sollten aufgelistet werden, wenn Cursor die verfügbaren MCP-Werkzeuge anzeigt. Zu den integrierten Werkzeugen gehören `list_skills`, `get_skill`, `read_memory`, `write_memory`, `search_memory`, `read_canvas` usw. Skills sind über die Werkzeuge `list_skills` und `get_skill` zugänglich – sie werden nicht als eigene Werkzeuge bereitgestellt.

### Was Cursor von Ihrem Playbook erhält

| Playbook-Komponente | Cursor-Integration |
|---|---|
| Skills | Zugänglich über die Werkzeuge list_skills / get_skill und die Skills-Ressource |
| Personas | System-Prompt-Kontext über Ressourcen |
| Memory | Persistenter Key-Value-Speicher (Lesen/Schreiben) |
| Canvas | Strukturierter Dokumentarbeitsbereich |
| Secrets | Serverseitiger Credential-Proxy |

### Hinweise zur Authentifizierung

- **Öffentliche Playbooks**: Kein API-Key für den Lesezugriff erforderlich
- **Private Playbooks**: Erfordern einen Playbook-API-Key im `Authorization`-Header
- **Schreibvorgänge** (Memory, Canvas): Erfordern immer einen API-Key mit den entsprechenden Berechtigungen
- Erzeugen Sie API-Keys im Tab **Integrations** im Dashboard Ihres Playbooks

### Fehlerbehebung

- Stellen Sie sicher, dass `.cursor/mcp.json` gültiges JSON ist (keine nachgestellten Kommas, korrekte Anführungszeichen)
- Prüfen Sie, ob die GUID zu Ihrem Playbook passt
- Prüfen Sie bei privaten Playbooks, ob der API-Key mit `apb_live_` beginnt und nicht widerrufen wurde
- Testen Sie den Endpunkt: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

---

## Claude Code (CLI-Agent)

Claude Code ist das agentische CLI-Werkzeug von Anthropic für Programmieraufgaben.

### Methode 1: MCP-Konfiguration verwenden

Die sauberste Integration erfolgt über MCP (Model Context Protocol).

#### Schritt 1: MCP konfigurieren

Fügen Sie das Playbook hinzu und melden Sie sich dann über `/mcp` an – der Endpunkt verwendet OAuth, daher
ist kein Key erforderlich:

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

Oder installieren Sie das Plugin, das den Konto-Connector (jedes Playbook) sowie die
Befehle `/agentplaybooks:doctor` und `/agentplaybooks:sync` hinzufügt:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Für eine `.mcp.json`, die das Team im Repository teilt, schreibt `apb connect YOUR_GUID --apply`
einen Eintrag, der stattdessen einen API-Key aus einer Umgebungsvariablen liest – für
CI-Jobs und Clients, die keine Browser-Anmeldung durchführen können. `claude_desktop_config.json`
ist die Datei einer anderen Anwendung und akzeptiert nur lokale stdio-Server.

#### Schritt 2: Verbindung prüfen

```bash
claude mcp list
```

Die Werkzeuge und Ressourcen Ihres Playbooks sollten erscheinen.

#### Schritt 3: In Claude Code verwenden

Wenn Claude Code läuft, hat es automatisch Zugriff auf:
- die Werkzeuge Ihres Playbooks (aus den Skills)
- die Ressourcen Ihres Playbooks (Personas, Memory, Skills)

```bash
claude "Use my playbook configuration to review this code"
```

### Methode 2: System-Prompt-Datei

Erstellen Sie in Ihrem Projekt eine `.claude`- oder `CLAUDE.md`-Datei:

```markdown
# Project Configuration

## Playbook
This project uses AgentPlaybooks configuration from:
https://apbks.com/api/playbooks/YOUR_GUID

## Persona
[Paste your persona here]

## Skills
[Paste your skills here]

## Guidelines
1. Follow the persona defined above
2. Use skills as your capability reference
3. Check memory at the URL above for context
```

### Methode 3: System-Prompt über die Kommandozeile

```bash
claude --system-prompt "$(curl -s https://apbks.com/api/playbooks/YOUR_GUID?format=markdown)" "Your task here"
```

---

## OpenAI Responses API (GPT-5 / GPT-4.1)

Die Responses API ist die neue agentische API von OpenAI mit Unterstützung für Werkzeuge und mehrstufige Unterhaltungen.

### Grundlegende Integration

```python
import openai
import requests

# Fetch playbook configuration
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = openai.OpenAI()

# Create response with playbook context
response = client.responses.create(
    model="gpt-4.1",  # or gpt-5
    instructions=playbook["system_prompt"],
    input="Your user message here",
    tools=convert_anthropic_to_openai_tools(playbook["tools"]),
    # Enable reasoning for complex tasks
    reasoning={
        "effort": "high"  # low, medium, high
    }
)

print(response.output_text)
```

### Hilfsfunktion zur Werkzeugkonvertierung

```python
def convert_anthropic_to_openai_tools(anthropic_tools):
    """Convert Anthropic tool format to OpenAI format"""
    openai_tools = []
    for tool in anthropic_tools:
        openai_tools.append({
            "type": "function",
            "function": {
                "name": tool["name"],
                "description": tool["description"],
                "parameters": tool["input_schema"]
            }
        })
    return openai_tools
```

### Mit Memory-Write-back

```python
import requests

def write_memory(guid, key, value, api_key):
    """Write a memory entry to the playbook"""
    response = requests.put(
        f"https://apbks.com/api/playbooks/{guid}/memory/{key}",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        },
        json={"value": value}
    )
    return response.json()

# Use in your agent loop
write_memory("YOUR_GUID", "last_task", {"summary": "Completed code review"}, "apb_live_xxx")
```

### Vollständiges Beispiel einer agentischen Schleife

```python
import openai
import requests
from typing import Generator

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def get_playbook():
    """Fetch current playbook configuration"""
    response = requests.get(
        f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    )
    return response.json()

def run_agent(user_input: str) -> Generator[str, None, None]:
    """Run the agent with playbook configuration"""
    playbook = get_playbook()
    client = openai.OpenAI()
    
    response = client.responses.create(
        model="gpt-4.1",
        instructions=playbook["system_prompt"],
        input=user_input,
        tools=convert_anthropic_to_openai_tools(playbook.get("tools", [])),
        reasoning={"effort": "high"},
        stream=True
    )
    
    for event in response:
        if event.type == "response.output_text.delta":
            yield event.delta

# Usage
for chunk in run_agent("Review this code for security issues"):
    print(chunk, end="", flush=True)
```

---

## Anthropic Claude API

### Messages API mit Werkzeugen verwenden

```python
import anthropic
import requests

# Fetch playbook in Anthropic format
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-sonnet-4-20250514",  # or claude-opus-4
    max_tokens=8192,
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Your message here"}
    ]
)

print(message.content)
```

### Mit Extended Thinking

Für komplexe Reasoning-Aufgaben:

```python
message = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=16000,
    thinking={
        "type": "enabled",
        "budget_tokens": 10000  # Adjust based on complexity
    },
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Analyze this complex problem..."}
    ]
)

# Access thinking process
for block in message.content:
    if block.type == "thinking":
        print("Thinking:", block.thinking)
    elif block.type == "text":
        print("Response:", block.text)
```

### Agentische Schleife mit Werkzeugausführung

```python
import anthropic
import requests

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def run_claude_agent(task: str):
    """Run Claude agent with playbook and tool handling"""
    playbook_url = f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    playbook = requests.get(playbook_url).json()
    
    client = anthropic.Anthropic()
    messages = [{"role": "user", "content": task}]
    
    while True:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=8192,
            system=playbook["system_prompt"],
            tools=playbook.get("tools", []),
            messages=messages
        )
        
        # Check for tool use
        tool_use_blocks = [b for b in response.content if b.type == "tool_use"]
        
        if not tool_use_blocks:
            # No more tools, return final response
            return "".join(b.text for b in response.content if b.type == "text")
        
        # Handle tool calls
        messages.append({"role": "assistant", "content": response.content})
        
        tool_results = []
        for tool_use in tool_use_blocks:
            result = execute_tool(tool_use.name, tool_use.input)
            tool_results.append({
                "type": "tool_result",
                "tool_use_id": tool_use.id,
                "content": str(result)
            })
        
        messages.append({"role": "user", "content": tool_results})

def execute_tool(name: str, input_data: dict):
    """Execute a tool - implement based on your playbook's skills"""
    # Example: memory operations
    if name == "read_memory":
        return requests.get(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory"
        ).json()
    elif name == "write_memory":
        return requests.put(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory/{input_data['key']}",
            headers={"Authorization": f"Bearer {API_KEY}"},
            json={"value": input_data["value"]}
        ).json()
    else:
        return {"error": f"Unknown tool: {name}"}
```

---

## xAI Grok API

### Grundlegende Integration

```python
import requests

GROK_API_KEY = "your_grok_api_key"
PLAYBOOK_GUID = "YOUR_GUID"

# Fetch playbook
playbook = requests.get(
    f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=markdown"
).text

# Call Grok API
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3",  # or grok-3-thinking
        "messages": [
            {
                "role": "system",
                "content": playbook
            },
            {
                "role": "user",
                "content": "Your message here"
            }
        ],
        "temperature": 0.7
    }
)

print(response.json()["choices"][0]["message"]["content"])
```

### Mit Thinking-Modus

```python
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3-thinking",  # Enable thinking
        "messages": [
            {"role": "system", "content": playbook},
            {"role": "user", "content": "Analyze this complex problem..."}
        ],
        "reasoning_effort": "high"  # low, medium, high
    }
)
```

---

## Google Gemini API

### Grundlegende Integration

```python
import google.generativeai as genai
import requests

genai.configure(api_key="YOUR_GEMINI_API_KEY")

# Fetch playbook
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown"
).text

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash-thinking-exp",  # With thinking
    system_instruction=playbook
)

response = model.generate_content("Your message here")
print(response.text)
```

### Mit Function Calling

```python
import google.generativeai as genai
import requests

# Fetch playbook with tools
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
).json()

# Convert to Gemini format
def convert_to_gemini_tools(anthropic_tools):
    tools = []
    for tool in anthropic_tools:
        tools.append({
            "name": tool["name"],
            "description": tool["description"],
            "parameters": tool["input_schema"]
        })
    return tools

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash",
    system_instruction=playbook["system_prompt"],
    tools=convert_to_gemini_tools(playbook.get("tools", []))
)

chat = model.start_chat()
response = chat.send_message("Your message here")
print(response.text)
```

---

## Generische Integrationsvorlage

Für jedes LLM, das System-Prompts unterstützt:

```python
import requests
from typing import Any

class PlaybookAgent:
    def __init__(self, playbook_guid: str, api_key: str = None):
        self.guid = playbook_guid
        self.api_key = api_key
        self.base_url = "https://apbks.com/api"
    
    def get_playbook(self, format: str = "anthropic") -> dict:
        """Fetch playbook configuration"""
        response = requests.get(
            f"{self.base_url}/playbooks/{self.guid}?format={format}"
        )
        return response.json() if format != "markdown" else {"content": response.text}
    
    def get_system_prompt(self) -> str:
        """Get just the system prompt"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("system_prompt", "")
    
    def get_tools(self) -> list:
        """Get tools in Anthropic format"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("tools", [])
    
    def get_memory(self, key: str = None) -> Any:
        """Read memory entries"""
        url = f"{self.base_url}/playbooks/{self.guid}/memory"
        if key:
            url += f"?key={key}"
        return requests.get(url).json()
    
    def write_memory(self, key: str, value: Any) -> dict:
        """Write a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for write operations")
        
        return requests.put(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            },
            json={"value": value}
        ).json()
    
    def delete_memory(self, key: str) -> dict:
        """Delete a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for delete operations")
        
        return requests.delete(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={"Authorization": f"Bearer {self.api_key}"}
        ).json()


# Usage example
agent = PlaybookAgent("YOUR_GUID", "apb_live_xxx")

# Get system prompt for any LLM
system_prompt = agent.get_system_prompt()

# Get tools (convert format as needed for your LLM)
tools = agent.get_tools()

# Read/write memory
memories = agent.get_memory()
agent.write_memory("last_session", {"task": "code review", "completed": True})
```

---

## Vergleichstabelle: API-Integrationen

| Plattform | SDK/API | Werkzeugunterstützung | Thinking/Reasoning | Bestes Format |
|----------|---------|---------------|-------------------|-------------|
| Cursor IDE | MCP | ✅ MCP-Werkzeuge | ✅ Integriert | `mcp` |
| OpenAI Responses | `openai` | ✅ Functions | ✅ reasoning.effort | `anthropic` |
| Anthropic Claude | `anthropic` | ✅ Tools | ✅ thinking.budget | `anthropic` |
| Google Gemini | `google-generativeai` | ✅ Functions | ✅ Thinking-Modelle | `anthropic` |
| xAI Grok | REST API | ✅ Functions | ✅ reasoning_effort | `markdown` |
| Claude Code | MCP | ✅ MCP-Werkzeuge | ✅ Integriert | `mcp` |

---

## Empfohlene Einstellungen nach Anwendungsfall

### Für komplexe Reasoning-Aufgaben

| Plattform | Modell | Einstellungen |
|----------|-------|----------|
| OpenAI | gpt-4.1 / o3 | `reasoning.effort: "high"` |
| Anthropic | claude-opus-4 | `thinking.budget_tokens: 10000+` |
| Google | gemini-2.0-flash-thinking | Thinking standardmäßig aktiviert |
| xAI | grok-3-thinking | `reasoning_effort: "high"` |

### Für schnelle, einfache Aufgaben

| Plattform | Modell | Einstellungen |
|----------|-------|----------|
| OpenAI | gpt-4.1-mini | `reasoning.effort: "low"` |
| Anthropic | claude-sonnet-4 | Kein Thinking |
| Google | gemini-2.0-flash | Standard |
| xAI | grok-3 | Standard |

### Für agentische Workflows

| Plattform | Modell | Empfohlenes Setup |
|----------|-------|-------------------|
| OpenAI | gpt-4.1 | Responses API mit Werkzeugen |
| Anthropic | claude-sonnet-4 | Messages API mit Werkzeugschleife |
| Claude Code | claude-sonnet-4 | MCP-Integration |
| Google | gemini-2.0-flash | Function Calling |

---

## Fehlerbehebung

### Häufige Probleme

**Fehler „Playbook not found“**
- Stellen Sie sicher, dass Ihr Playbook auf **Public** gesetzt ist
- Prüfen Sie, ob die GUID korrekt ist
- Prüfen Sie das URL-Format

**Werkzeuge funktionieren nicht**
- Prüfen Sie, ob die Skills in Ihrem Playbook korrekt definiert sind
- Prüfen Sie, ob der Format-Parameter den Erwartungen Ihrer Plattform entspricht
- Testen Sie für die meisten Plattformen mit `?format=anthropic`

**Schreiben in die Memory schlägt fehl**
- Stellen Sie sicher, dass Sie einen API-Key mit der Berechtigung `memory:write` haben
- Prüfen Sie das Format des Authorization-Headers: `Bearer apb_live_xxx`
- Prüfen Sie, ob der API-Key aktiv und nicht abgelaufen ist

**Rate Limiting**
- Limits auf Anwendungsebene sind geplant und werden von der API derzeit nicht garantiert
- Behandeln Sie Antworten mit `429 Too Many Requests` mit exponentiellem Backoff
- Cachen Sie die Playbook-Konfiguration, wo es sinnvoll ist

### Hilfe erhalten

- [API-Referenz](./api-reference.md) – vollständige Endpunktdokumentation
- [MCP-Integration](./mcp-integration.md) – Details zum Model Context Protocol
- [GitHub Issues](https://github.com/matebenyovszky/agentplaybooks/issues) – Fehler melden


