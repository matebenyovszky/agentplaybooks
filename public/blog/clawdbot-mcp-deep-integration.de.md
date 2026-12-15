---
title: Tiefe MCP-Integration — AgentPlaybooks trifft Clawdbot
description: So verbinden Sie Ihre AgentPlaybooks mit Clawdbot, dem angesagten selbst gehosteten Open-Source-KI-Assistenten, der WhatsApp, Telegram und das vollständige MCP-Protokoll unterstützt.
date: 2026-01-27
author: Mate Benyovszky
---

# Tiefe MCP-Integration: AgentPlaybooks trifft Clawdbot

Die Landschaft der KI-Assistenten wurde gerade kräftig durchgeschüttelt. **Clawdbot**, der selbst gehostete persönliche Open-Source-KI-Assistent von Peter Steinberger, ist in Entwickler-Communities in aller Munde — und das aus gutem Grund. Er vereint die Leistung von Claude, ChatGPT und Gemini mit vollständiger Unterstützung für das **Model Context Protocol (MCP)**, Integration von WhatsApp/Telegram/Discord und vollständiger lokaler Kontrolle.

Heute freuen wir uns, erstklassige Unterstützung für Clawdbot in **AgentPlaybooks** anzukündigen. Das bedeutet: Sie können Ihren Clawdbot jetzt mit portablen, teilbaren Playbooks betreiben — samt Skills, Personas und dauerhafter Memory.

## Was ist Clawdbot?

Clawdbot ist ein **KI-Gateway**, das als Brücke zwischen populären Messaging-Plattformen und den APIs großer Sprachmodelle dient. Zu den wichtigsten Funktionen gehören:

- 🔐 **Privatsphäre durch Self-Hosting** — läuft auf Ihrer eigenen Hardware (typischerweise einem Mac Mini)
- 📱 **Messaging über mehrere Plattformen** — WhatsApp, Telegram, Discord und mehr
- 🧠 **Dauerhafte Memory** — behält Kontext über Gespräche hinweg
- 🤖 **Proaktive Nachrichten** — kann Gespräche auf Basis von Auslösern beginnen
- 🔧 **Vollständige MCP-Unterstützung** — erweitert seine Fähigkeiten über das Model Context Protocol
- 🌐 **Backend mit mehreren LLMs** — wählen Sie Claude, ChatGPT, Gemini oder lokale Modelle

Anders als cloudbasierte KI-Assistenten hält Clawdbot Ihre Daten lokal und gibt Ihnen die vollständige Kontrolle über das Verhalten der KI.

## Warum MCP alles verändert

Das **Model Context Protocol** ist ein offener Standard (entwickelt von Anthropic), mit dem sich KI-Agents mit externen Werkzeugen und Datenquellen verbinden können. Stellen Sie es sich als universelles Plugin-System für KI vor.

Mit MCP kann Ihr Clawdbot:
- auf Echtzeitdaten aus externen APIs zugreifen
- Werkzeuge und Funktionen ausführen
- aus dauerhaften Memory-Speichern lesen
- strukturierten Skill-Definitionen folgen

AgentPlaybooks stellt für jedes Playbook einen vollständig konformen MCP-Server-Endpunkt bereit — das macht die Integration nahtlos.

## AgentPlaybooks mit Clawdbot einrichten

### Schritt 1: Erstellen Sie Ihr Playbook

Erstellen Sie zunächst unter [apbks.com/dashboard](/dashboard) ein Playbook mit:

- **Personas** — legen Sie fest, wie sich Ihr Assistent verhalten soll
- **Skills** — welche Fähigkeiten er haben soll
- **Memory** — dauerhafter Kontext, den er sich merken soll

### Schritt 2: Holen Sie sich Ihren MCP-Endpunkt

Jedes öffentliche Playbook erhält einen MCP-Endpunkt:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### Schritt 3: Konfigurieren Sie Clawdbot

Fügen Sie Ihren AgentPlaybooks-MCP-Server zur Konfiguration von Clawdbot hinzu. In Ihrer `config.yaml`:

```yaml
# Clawdbot config.yaml
llm:
  provider: anthropic  # or openai, google
  model: claude-sonnet-4-20250514

mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook with skills and memory

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Schritt 4: Überprüfen Sie die Verbindung

Starten Sie Clawdbot und überprüfen Sie die MCP-Verbindung:

```bash
clawdbot status

# Output should show:
# MCP Servers:
#   ✓ agent-playbook (connected)
#     - Tools: 5 available
#     - Resources: 3 available
```

## Was Ihr Clawdbot bekommt

Sobald die Verbindung steht, übernimmt Clawdbot alles aus Ihrem Playbook:

### Werkzeuge (aus Skills)

Ihre Skills werden zu aufrufbaren Werkzeugen. Zum Beispiel:

| Playbook-Skill | Clawdbot-Werkzeug |
|---------------|---------------|
| `search_web` | `search_web(query)` |
| `summarize_text` | `summarize_text(text, length)` |
| `translate_document` | `translate_document(text, target_lang)` |

### Ressourcen

Clawdbot kann die Ressourcen Ihres Playbooks lesen:

```
playbook://YOUR_GUID/personas  → AI personalities
playbook://YOUR_GUID/memory    → Persistent storage
playbook://YOUR_GUID/skills    → Capability definitions
```

### Dauerhafte Memory

Das Killer-Feature: **gemeinsame Memory über Plattformen hinweg**. Aktualisieren Sie einen Memory-Eintrag über Clawdbot auf WhatsApp, und er steht sofort zur Verfügung, wenn Sie auf Telegram oder Discord chatten.

```javascript
// Clawdbot automatically syncs memory
await mcp.writeResource("playbook://GUID/memory/user_preferences", {
  timezone: "Europe/Budapest",
  language: "hu",
  notification_style: "brief"
});
```

## Anwendungsfälle aus der Praxis

### 🏠 Smart-Home-Assistent

Nutzen Sie Clawdbot + AgentPlaybooks, um einen persönlichen Assistenten für Ihr Zuhause zu erstellen:

**Playbook-Skills:**
- `control_lights` — Anbindung an Home Assistant
- `set_thermostat` — Temperatur anpassen
- `check_calendar` — heutige Termine lesen
- `send_reminder` — Push-Benachrichtigungen

**Messaging-Plattformen:**
- WhatsApp für Familienmitglieder
- Telegram für schnelle Befehle
- Discord für Logs der Hausautomation

### 📊 Business-Intelligence-Bot

**Playbook-Skills:**
- `query_database` — SQL-Abfragen sicher ausführen
- `generate_chart` — Visualisierungen erstellen
- `summarize_report` — lange Dokumente verdichten
- `schedule_meeting` — Kalendertermine buchen

**Playbook-Memory:**
- letzte Abfragen und Ergebnisse
- Benutzereinstellungen
- häufig verwendete Kennzahlen

### 🌍 Mehrsprachiger Support-Agent

**Playbook-Personas:**
- ungarische Support-Persona
- englische Support-Persona
- deutsche Support-Persona

**Skills:**
- `detect_language` — Sprache des Benutzers automatisch erkennen
- `translate_response` — vor dem Senden übersetzen
- `log_ticket` — Support-Tickets anlegen

## Fortgeschritten: Bidirektionaler Memory-Sync

AgentPlaybooks unterstützt das Zurückschreiben über die API. Konfigurieren Sie Clawdbot so, dass er Erinnerungen dauerhaft speichert:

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

Jetzt kann Clawdbot die Memory Ihres Playbooks aktualisieren:

```python
# Inside Clawdbot tool execution
def remember_user_preference(key: str, value: any):
    requests.put(
        f"https://apbks.com/api/playbooks/{GUID}/memory/{key}",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"value": value}
    )
```

## Beispiel-Playbook, bereit für Clawdbot

Hier ist ein vollständiges Playbook-JSON, das Sie importieren können:

```json
{
  "name": "Clawdbot Personal Assistant",
  "description": "Multi-platform AI assistant with MCP integration",
  "personas": [
    {
      "name": "Assistant",
      "system_prompt": "You are a helpful personal assistant. You can search the web, manage tasks, and remember user preferences. Always be concise in messaging contexts."
    }
  ],
  "skills": [
    {
      "name": "quick_search",
      "description": "Search the web and return a brief summary suitable for messaging",
      "input_schema": {
        "type": "object",
        "properties": {
          "query": {"type": "string"},
          "max_results": {"type": "integer", "default": 3}
        },
        "required": ["query"]
      }
    },
    {
      "name": "set_reminder",
      "description": "Create a reminder that will be sent via the current messaging platform",
      "input_schema": {
        "type": "object",
        "properties": {
          "message": {"type": "string"},
          "when": {"type": "string", "description": "Natural language time like 'in 2 hours' or 'tomorrow at 9am'"}
        },
        "required": ["message", "when"]
      }
    },
    {
      "name": "manage_task",
      "description": "Add, complete, or list tasks from the personal task list",
      "input_schema": {
        "type": "object",
        "properties": {
          "action": {"type": "string", "enum": ["add", "complete", "list"]},
          "task": {"type": "string"},
          "priority": {"type": "string", "enum": ["low", "medium", "high"]}
        },
        "required": ["action"]
      }
    }
  ],
  "memory": {
    "user_name": "Friend",
    "preferred_language": "en",
    "notification_hours": "09:00-22:00"
  }
}
```

## Der Datenschutzvorteil

Anders als reine Cloud-Lösungen bietet die Kombination aus Clawdbot + AgentPlaybooks:

| Merkmal | Cloud-KI | Clawdbot + AgentPlaybooks |
|---------|----------|--------------------------|
| Speicherort der Daten | Server des Anbieters | Ihr lokaler Rechner |
| Vertraulichkeit der Nachrichten | Vom Anbieter protokolliert | Bleibt auf dem Gerät |
| Anpassbarkeit | Begrenzt | Unbegrenzt |
| Offline-Fähigkeit | Keine | Vollständig (mit lokalem LLM) |
| Kosten | Gebühren pro Nachricht | Feste Infrastruktur |

## Noch heute loslegen

1. **Installieren Sie Clawdbot** — folgen Sie der [Clawdbot-Dokumentation](https://github.com/steipete/clawdbot)
2. **Erstellen Sie ein Playbook** — gestalten Sie Ihre KI unter [apbks.com/dashboard](/dashboard)
3. **Verbinden Sie sich per MCP** — fügen Sie Ihren Playbook-Endpunkt zur Clawdbot-Konfiguration hinzu
4. **Beginnen Sie zu chatten** — Ihr KI-Assistent ist auf WhatsApp, Telegram und Discord bereit

---

Die Kombination aus der selbst gehosteten Infrastruktur von Clawdbot und den portablen Playbooks von AgentPlaybooks ergibt den ultimativen Stack für KI-Assistenten — privat, leistungsstark und vollständig unter Ihrer Kontrolle.

Bereit, Ihren eigenen zu bauen? [Erstellen Sie Ihr Playbook →](/dashboard)
