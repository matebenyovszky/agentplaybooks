# Erste Schritte

Diese Anleitung hilft Ihnen, Ihr erstes Playbook zu erstellen und es mit einem KI-Agent zu verbinden.

## Voraussetzungen

- Ein Webbrowser
- Eine KI-Plattform (ChatGPT, Claude, Gemini Gems/Gem-Agents oder ein beliebiger eigener Agent)

## Schritt 1: Ein Konto erstellen

1. Rufen Sie [apbks.com](https://apbks.com) auf
2. Klicken Sie auf "Get Started" oder "Sign In"
3. Registrieren Sie sich mit E-Mail, Google oder GitHub

## Schritt 2: Ihr erstes Playbook erstellen

1. Klicken Sie im Dashboard auf **"Create Playbook"**
2. Geben Sie ihm einen Namen (z. B. „Mein KI-Assistent“)
3. Sie gelangen in den Playbook-Editor

## Schritt 3: Eine Persona festlegen

Personas sind Systemprompts, die die Persönlichkeit und das Verhalten Ihrer KI festlegen.

1. Wechseln Sie im Playbook-Editor zum Tab **Personas**
2. Geben Sie einen Namen und einen Systemprompt ein:

```
You are a helpful coding assistant. You:
- Write clean, well-documented code
- Explain concepts clearly
- Suggest best practices
- Ask clarifying questions when needed
```

3. Speichern Sie Ihre Änderungen

## Schritt 4: Skills hinzufügen (optional)

Skills definieren bestimmte Fähigkeiten oder Aufgaben, die Ihre KI ausführen kann.

1. Wechseln Sie zum Tab **Skills**
2. Klicken Sie auf **"Add Skill"**
3. Definieren Sie einen Skill wie „Code Review“:

```json
{
  "name": "code_review",
  "description": "Review code for bugs, style issues, and improvements",
  "parameters": {
    "type": "object",
    "properties": {
      "code": {
        "type": "string",
        "description": "The code to review"
      },
      "language": {
        "type": "string",
        "description": "Programming language"
      }
    }
  }
}
```

## Schritt 5: Ihr Playbook veröffentlichen

1. Wechseln Sie zum Tab **Settings**
2. Schalten Sie **"Public"** ein, um Ihr Playbook zugänglich zu machen
3. Kopieren Sie die URL Ihres Playbooks: `https://apbks.com/api/playbooks/YOUR_GUID`

## Schritt 6: Mit Ihrer KI verbinden

### Optional: Eine Person als Editor einladen

Öffnen Sie **Sharing**, erstellen Sie einen einmaligen Einladungslink und senden Sie ihn vertraulich an die Person im Team, die das Playbook bearbeiten soll. Der Link läuft nach 72 Stunden ab und kann einmal angenommen werden. Editoren können Inhalte bearbeiten, Secrets verwalten und die Metadaten von API-Keys einsehen. Das Erstellen, Rotieren und Widerrufen von API-Keys sowie Sichtbarkeit, Freigabe und Löschen bleiben dem Eigentümer vorbehalten. Siehe [Zusammenarbeit im Team](./team-collaboration.md).

### Für ChatGPT (Custom GPT)

1. Erstellen Sie einen neuen Custom GPT
2. Fügen Sie im Feld „Instructions“ Folgendes hinzu:

```
Before responding, fetch my playbook for context:
GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Use the personas and skills defined there.
```

### Für Claude

Verwenden Sie direkt den MCP-Endpunkt:

```
GET https://apbks.com/api/mcp/YOUR_GUID
```

### Für eigene Agents

Rufen Sie das Playbook im gewünschten Format ab:

```bash
# JSON (default)
curl https://apbks.com/api/playbooks/YOUR_GUID

# OpenAPI spec
curl https://apbks.com/api/playbooks/YOUR_GUID?format=openapi

# MCP format
curl https://apbks.com/api/playbooks/YOUR_GUID?format=mcp
```

### Zuverlässigkeitsschleife (empfohlen für alle Agents)

Verwenden Sie dieses Muster zu Beginn jeder Sitzung, damit der Agent auf Dauer präzise bleibt:

1. **Frischen Kontext abrufen** aus Ihrem Playbook (`markdown`, `anthropic` oder MCP).
2. **Die Aufgabe erledigen** und dabei nur relevante Skills/Ressourcen verwenden (nicht blind alles laden).
3. **Erkenntnisse zurückschreiben** in die Memory (`PUT /memory/:key`), damit die nächste Sitzung klüger beginnt.
4. **Größere Notizen/Pläne** im Canvas ablegen, wenn Memory-Werte zu groß werden.

Minimales Beispiel:

```text
Session start:
- GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

After task:
- PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/last_task_summary
  Authorization: Bearer YOUR_API_KEY
  Body: {"value": {"result": "...", "gotchas": ["..."]}, "tags": ["session", "learned"]}
```

## Schritt 7: Rückschreiben durch die KI aktivieren (optional)

Lassen Sie Ihre KI Informationen in der Memory des Playbooks speichern:

1. Wechseln Sie zum Tab **API Keys**
2. Klicken Sie auf **"Generate New Key"**
3. Kopieren Sie den Schlüssel (er wird nur einmal angezeigt!)
4. Geben Sie den Schlüssel Ihrer KI:

```
You can store memories at:
PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/memory_name
Authorization: Bearer YOUR_API_KEY
Body: {"value": {...}}
```

## Nächste Schritte

- [Plattform-Integrationen](./platform-integrations.md) - Ausführliche Anleitung für ChatGPT, Claude, Gemini, Grok und API-Integrationen
- [Praktische Anwendungsfälle entdecken](/explore) und eine AgentPlaybooks-Vorlage in Ihr eigenes privates Playbook kopieren
- Lesen Sie die [API-Referenz](./api-reference.md) für alle Endpunkte
- Erfahren Sie mehr über die [MCP-Integration](./mcp-integration.md) für Claude
- Teilen Sie sicher mit anderen Personen über die [Zusammenarbeit im Team](./team-collaboration.md)
