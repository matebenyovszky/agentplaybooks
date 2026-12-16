# MCP-Integration

Diese Anleitung erklärt, wie Sie AgentPlaybooks mit dem Model Context Protocol (MCP) verwenden.

## Was ist MCP?

Das [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) ist ein offener, von Anthropic entwickelter Standard, der es KI-Assistenten ermöglicht, sich sicher mit externen Datenquellen und Werkzeugen zu verbinden.

AgentPlaybooks stellt für jedes Playbook einen direkten MCP-Endpunkt bereit sowie eine
Steuerungsebene auf Benutzerebene, die ein Playbook erstellen und sofort anwenden kann.

| Geltungsbereich | MCP-Endpunkt | Playbook-Identität |
|-------|--------------|-------------------|
| Steuerungsebene des Benutzers | `https://agentplaybooks.ai/api/mcp/manage` | Erforderliches Werkzeugargument `playbook_id` |
| Direktes Playbook | `https://agentplaybooks.ai/api/mcp/YOUR_GUID` | In der URL gebunden |
| Skripte, ohne MCP | `https://agentplaybooks.ai/api/mcp/YOUR_GUID/llms.txt` | In der URL gebunden |

Die dritte Zeile ist für Agents gedacht, die Code schreiben, statt Werkzeuge einzeln
aufzurufen — manche von ihnen können MCP-Werkzeuge aus ihren Skripten heraus überhaupt nicht aufrufen.
`llms.txt` ist ein einziger Abruf, der die Authentifizierung und die Aufrufkonvention mit einem einzigen POST
erklärt (`POST /api/playbooks/YOUR_GUID/operations/TOOL_NAME` mit JSON-Argumenten), mit einem
Einzelaufruf-Beispiel pro Werkzeug. Der Integrations-Tab im Dashboard zeigt alle drei.

OAuth 2.1 mit PKCE ist der Standard für interaktive Clients. Der Endpunkt
veröffentlicht Protected-Resource-Metadaten, ermittelt den AgentPlaybooks-
Autorisierungsserver und zeigt einen Zustimmungsbildschirm an, bevor Zugriff auf das Konto
gewährt wird. User- und Playbook-API-Keys werden für Headless-Automatisierung
und Clients ohne OAuth weiterhin unterstützt.

Beide Geltungsbereiche bilden dieselben kanonischen Playbook-Operationen ab. Die Steuerungsebene
des Benutzers ist der Endpunkt, der in Registries wie Glama veröffentlicht wird, weil sie
den gesamten Lebenszyklus vom Konto bis zum Playbook über eine einzige Verbindung unterstützt.

## Schnellstart

### 1. Ihren MCP-Endpunkt ermitteln

Nachdem Sie ein Playbook erstellt und veröffentlicht haben, lautet Ihr MCP-Endpunkt:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### 2. Ihren MCP-Client konfigurieren

#### Installation mit einem Klick (Cursor, VS Code)

Beide Editoren akzeptieren einen Installationslink, der ihren eigenen Dialog öffnet, in dem der
Server bereits eingetragen ist. Der Endpunkt meldet Sie mit Ihrem AgentPlaybooks-
Konto an (OAuth), daher enthält der Link nur die URL — es wird kein Key in die
Konfiguration des Editors geschrieben.

**Ihr gesamtes Konto** — jedes Playbook, das Ihnen gehört oder für Sie freigegeben wurde:

- [AgentPlaybooks zu Cursor hinzufügen](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D)
- [AgentPlaybooks zu VS Code hinzufügen](vscode:mcp/install?%7B%22name%22%3A%22agentplaybooks%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fagentplaybooks.ai%2Fapi%2Fmcp%2Fmanage%22%7D)

**Ein Playbook** — öffnen Sie den **Integrations**-Tab des Playbooks und verwenden Sie dort **Add to
Cursor** oder **Add to VS Code**; diese Links enthalten die eigene URL dieses Playbooks.

Um einen Link selbst zu erstellen, gelten folgende Formate:

```text
cursor://anysphere.cursor-deeplink/mcp/install?name=<entry>&config=<base64 of {"type":"http","url":"<endpoint>"}>
vscode:mcp/install?<URL-encoded {"name":"<entry>","type":"http","url":"<endpoint>"}>
```

`src/lib/mcp-install-links.ts` erzeugt beide, mit Tests. Wenn sich die Anmeldung des Editors
nicht öffnet, verwenden Sie stattdessen die unten beschriebene manuelle Konfiguration mit einem API-Key.

#### Cursor IDE

Fügen Sie Folgendes zur `.cursor/mcp.json` Ihres Projekts oder zur globalen `~/.cursor/mcp.json` hinzu:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Für **private Playbooks** geben Sie Ihren API-Key in den Headern an:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

Starten Sie Cursor nach dem Speichern neu oder laden Sie das Fenster neu. Die Werkzeuge und Ressourcen Ihres Playbooks erscheinen dann im MCP-Werkzeugbereich.

> **Tipp:** Die kopierfertige Konfiguration finden Sie im **Integrations**-Tab im Dashboard Ihres Playbooks. Der Servername verwendet das kurze Präfix `apb-`, um innerhalb der kombinierten Namensgrenze von 60 Zeichen in Cursor zu bleiben.

#### Claude (Web, Desktop, Cowork, mobil)

Fügen Sie den Endpunkt als benutzerdefinierten Connector hinzu — ein API-Key ist nicht nötig, weil der Endpunkt
Sie über OAuth mit Ihrem AgentPlaybooks-Konto anmeldet:

1. Öffnen Sie [Customize → Connectors](https://claude.ai/customize/connectors) und
   wählen Sie **Add custom connector**.
2. Fügen Sie `https://agentplaybooks.ai/api/mcp/YOUR_GUID` ein, oder
   `https://agentplaybooks.ai/api/mcp/manage` für jedes Playbook in Ihrem Konto.
3. Wählen Sie **Add**, dann **Connect**, und melden Sie sich an.

Oder installieren Sie das **AgentPlaybooks-Plugin**, das den Konto-Connector und einen
Skill für dessen Verwendung hinzufügt. [AgentPlaybooks in Claude](/docs/claude) behandelt beide Wege,
die Team- und Enterprise-Pläne sowie selbst gehostete Server.

> **Nicht `claude_desktop_config.json`.** Diese Datei beschreibt nur lokale stdio-Server
> — einen `command` und dessen Argumente. Eine dort eingetragene `url` und `headers` werden
> ignoriert, und nichts meldet einen Fehler: Der Server erscheint nie. Frühere
> Versionen dieser Seite haben das empfohlen; es hätte nie funktionieren können.

#### Claude Code (CLI)

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

Führen Sie dann `/mcp` aus und wählen Sie **Authenticate**, um sich anzumelden.

Überprüfen Sie die Verbindung:

```bash
claude mcp list
```

#### Eigener MCP-Client

```typescript
import { Client } from "@modelcontextprotocol/sdk/client";

const client = new Client({
  name: "my-app",
  version: "1.0.0"
});

// Connect to playbook
await client.connect({
  transport: "http",
  url: "https://apbks.com/api/mcp/YOUR_GUID"
});

// List available tools
const tools = await client.listTools();

// Read resources
const memory = await client.readResource({
  uri: "playbook://YOUR_GUID/memory"
});
```

## Nutzungsmuster für Agents (empfohlen)

Um den Zielen von AgentPlaybooks zu entsprechen (portable, aktuelle, sich selbst verbessernde Agents), betreiben Sie MCP in dieser Schleife:

1. **Einmal initialisieren und inspizieren**
   - `initialize`
   - `tools/list`
   - `resources/list`
2. **Zuerst den Leitfaden lesen**
   - `resources/read` für `playbook://YOUR_GUID/guide`
3. **Nur abrufen, was Sie brauchen**
   - `read_memory` für bekannte Schlüssel
   - `search_memory` zum Entdecken
   - `read_canvas` / `get_canvas_toc` für längere Dokumente und Pläne
4. **Arbeit mit Werkzeugen ausführen**
   - Verwenden Sie die eingebauten Playbook-Werkzeuge und Skill-Werkzeuge
5. **Ergebnisse zurückschreiben**
   - `write_memory` für kompakte Fakten/Zustände
   - `write_canvas` / `patch_canvas_section` für ausführliche Runbooks, Postmortems oder lange Pläne

So bleibt der Kontext aktuell, Tokens werden nicht verschwendet, und dieselben Fehler wiederholen sich nicht über Sitzungen hinweg.

## MCP-Server-Manifest

Wenn Sie auf den MCP-Endpunkt zugreifen, gibt er ein Server-Manifest zurück:

```json
{
  "protocolVersion": "2024-11-05",
  "serverInfo": {
    "name": "My AI Assistant",
    "version": "1.0.0",
    "description": "A helpful coding assistant"
  },
  "capabilities": {
    "tools": {},
    "resources": {}
  },
  "tools": [
    {
      "name": "code_review",
      "description": "Review code for bugs and improvements",
      "inputSchema": {
        "type": "object",
        "properties": {
          "code": { "type": "string" },
          "language": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "playbook://abc123/personas",
      "name": "Personas",
      "description": "AI personalities and system prompts",
      "mimeType": "application/json"
    },
    {
      "uri": "playbook://abc123/memory",
      "name": "Memory",
      "description": "Persistent key-value memory storage",
      "mimeType": "application/json"
    }
  ],
  "_playbook": {
    "guid": "abc123",
    "personas": [
      {
        "name": "Coder",
        "systemPrompt": "You are a helpful coding assistant..."
      }
    ]
  }
}
```

## Verfügbare Werkzeuge

Der MCP-Server stellt eingebaute Werkzeuge für die Interaktion mit dem Playbook bereit. Skills werden **nicht** als separate Werkzeuge bereitgestellt — sie sind Anweisungen und Wissen, die Agents über die Werkzeuge `list_skills` und `get_skill` oder die Skills-Ressource lesen.

### Kategorien eingebauter Werkzeuge

| Kategorie | Werkzeuge |
|----------|-------|
| **Skills** | `list_skills` (Metadaten), `get_skill` (Hauptdokument und Dateimanifest), `get_skill_reference` (eine Datei/ein Abschnitt), `create_skill`, `update_skill`, `delete_skill`, `list_skill_versions`, `rollback_skill` |
| **Memory** | `read_memory`, `write_memory`, `search_memory`, `delete_memory`, `consolidate_memories`, `promote_memory`, `get_memory_context`, `archive_memories`, `get_memory_tree`, `create_task_graph`, `update_task_status` |
| **Canvas** | `list_canvas`, `read_canvas`, `write_canvas`, `patch_canvas_section`, `get_canvas_toc`, `lock_canvas_section`, `unlock_canvas_section` |
| **Workflow-Läufe** | `list_runs`, `create_run`, `update_run`, `delete_run` |
| **Verbundenes MCP/OpenAPI** | `list_mcp_servers`, `create_mcp_server`, `update_mcp_server`, `delete_mcp_server`, `call_connected_tool` |
| **Secrets** | `list_secrets`, `use_secret`, `use_secret_write`, `reveal_secret`, `store_secret`, `rotate_secret`, `delete_secret` |
| **Playbook** | `update_playbook` |
| **Discovery** | `find_tools` |

Canvas-Dokumente sind nach Workflow-Lauf isoliert. Übergeben Sie `run_id` an die Canvas-Werkzeuge
auf Dokumentebene; erstellen Sie zuvor einen Lauf mit `create_run`. Die Steuerungsebene
erfordert zusätzlich `playbook_id`, während der direkte Endpunkt das Playbook aus seiner URL bezieht.

### Toolsets: weniger ankündigen, alles aufrufbar halten

Ein verbundener Client bezahlt bei jedem Aufruf Tokens für jedes angekündigte Werkzeug. Der
Query-Parameter `toolset` schränkt ein, was `tools/list` zurückgibt:

```text
https://agentplaybooks.ai/api/mcp/YOUR_GUID?toolset=runtime
```

| Toolset | Kündigt an | Aufrufe außerhalb davon |
|---------|-----------|------------------|
| *(keines)* / `full` | alles, plus `find_tools` | erlaubt — die Standardansicht dient der Ergonomie, nicht als Richtlinie |
| `runtime` | alles außer den 12 Werkzeugen zur Playbook-Administration (Skill-/Server-/Secret-/Playbook-CUD), plus `find_tools` | **abgelehnt** |
| `memory` | nur die 9 Memory-Werkzeuge | **abgelehnt** |
| `admin` | nur die 12 Administrationswerkzeuge | **abgelehnt** |

Eine Verbindung reicht aus. Bei einer nicht festgelegten Verbindung ermittelt der Agent, was er
braucht, mit `find_tools(query)` — einer Stichwortsuche über den gesamten Katalog, eingebaute
und föderierte Werkzeuge gleichermaßen, die Name, Beschreibung und Eingabeschema zurückgibt — und
ruft das Ergebnis dann auf, sofern der Host es bereitstellt. Der Server akzeptiert unterstützte Namen
auch dann, wenn sie in seiner angekündigten Ansicht fehlen, aber von
`find_tools` zurückgegebene Schemas registrieren keine neuen Funktionen im Host. Clients, die nur
angekündigte Werkzeuge aufrufen, können die authentifizierte REST-Operationsroute verwenden, wenn ein HTTP-
Executor verfügbar ist. Der vollständige Katalog bleibt ein optionaler Kompatibilitäts-Fallback. Fügen Sie dasselbe
Playbook nur dann zweimal hinzu, wenn Sie *bewusst* unterschiedlich eingeschränkte Verbindungen wollen: Ein festgelegtes
Toolset ist eine gewollte Grenze, und `find_tools` sucht bei einer festgelegten Verbindung
nur innerhalb dieser. Ein unbekannter Toolset-Name ergibt einen 400, niemals einen stillschweigenden
Rückfall auf `full`.

### Versionierung des API-Vertrags

Plugin-Releases, AgentPlaybooks-API-Verträge und Versionen des MCP-Wire-Protokolls
sind voneinander unabhängig. Der bestehende Operationsvertrag ist die Basis `1.0.0`;
die additiven Diagnosen für Discovery und Secrets sind API `1.1.0`.

| Oberfläche | Versionsauswahl | Kompatibilität |
|---------|-------------------|---------------|
| Veröffentlichtes Plugin `0.9.1` | Bestehende URL, kein API-Header | API `1.x`; erfasste Legacy-Vertragstests bleiben erforderlich |
| Kompatibilitätsmanifest des Plugins | Minimum `1.0.0`, Maximum exklusiv `2.0.0` | Neue optionale Funktionen deklarieren ihre eigene `since`-Version |
| REST-Operationen | `/api/v1/control/{operation}` oder `/api/v1/playbooks/{guid}/operations/{operation}` | Explizit auf Major `1` festgelegt; dieselben Handler und Berechtigungsprüfungen |
| MCP | Bestehender kanonischer Endpunkt plus optional `X-AgentPlaybooks-API-Version: 1` | Keine Änderung der OAuth-Ressourcen-URL; ohne Header bleibt die Festlegung auf v1 |

`GET /api/versions` ist ein kleines öffentliches Kompatibilitätsdokument. Es meldet die
aktuelle API-Revision, die unterstützten Majors, den dauerhaften unversionierten v1-Alias,
die Versionen, mit denen Funktionen eingeführt wurden, und die Versionierungsrichtlinie. Es enthält keine Werkzeug-
Schemas, Kontodaten oder Vault-Daten. `get_connection_info` meldet diese
Informationen ebenfalls auf Anfrage. Keiner der beiden Endpunkte kann feststellen, welche Plugin-Version ein
Host tatsächlich installiert hat.

Fordern Sie `X-AgentPlaybooks-API-Version: 1` an, um die **Major-Version** auszuwählen, nicht die
vollständige Revision. Antworten melden die Major-Version in diesem Header und die vollständige Revision
in `X-AgentPlaybooks-API-Revision: 1.1.0`. Der davon unabhängige
`MCP-Protocol-Version` wählt das MCP-Transportprotokoll; er wählt nicht
den AgentPlaybooks-Operationsvertrag. Nicht unterstützte API-Majors schlagen vor der
Ausführung mit `reason=unsupported_api_version`, den unterstützten Majors und einem nächsten
Schritt fehl. Ein v1-Pfad mit einem widersprechenden Header schlägt mit `api_version_conflict` fehl.
Es gibt kein stillschweigendes Downgrade und keine Weiterleitung, die Zugangsdaten mitführt.

Jedes paketierte Plugin enthält
`skills/agentplaybooks/references/api-compatibility.json`, zusammen mit seiner eigenen
Plugin-Release-Version. Diese Datei deklariert seine API-Grenzen und optionalen Fähigkeiten,
ohne nicht unterstützte Felder in hostseitigen MCP-Manifesten zu verwenden. Release-Prüfungen
weisen eine Abweichung des API-Bereichs zwischen Plugin und Server oder Uneinigkeit bei Funktionsversionen zurück.
Ein Server ohne API-Metadaten wird als unversioniert/unbekannt gemeldet, und es wird nicht angenommen,
dass er jede neue Funktion unterstützt.

Breaking Changes erfordern eine neue Major-Version **und separate Handler** sowie Vertrags-
tests; eine Zahl zur Liste der unterstützten Versionen hinzuzufügen ist keine Migration. Bestehende v1-
URLs, Berechtigungen, erforderliche Argumente, Antwort-Envelopes und Standardwerte bleiben
stabil. Additive Fähigkeiten verwenden Minor-Releases; kompatible Fehlerbehebungen verwenden
Patch-Releases. Plugin-Releases können sich unabhängig ändern, solange ihr deklarierter
API-Bereich gleich bleibt. Vorgelagerte verbundene Dienste behalten ihre eigenen API-
Verträge; deren sich ändernde Schemas oder Berechtigungen sind nicht durch die APB-
Versionsnummer abgedeckt. Eine Deprecation erfordert vorherige Dokumentation und eine
explizite Migration; die unversionierten Aliase dürfen v2 niemals stillschweigend folgen.

### Kompatibilität mit bestehenden Plugins

Bestehende MCP-Endpunkte, OAuth-Ressourcen, Werkzeugnamen, erforderliche Argumente und
Antwort-Envelopes werden weiterhin unterstützt. Die kompakte Ansicht behält die bisher
angekündigten Werkzeuge und deren Eingabe-/Ausgabeschemas bei. Neue Diagnosen sind additiv.
Legacy-Aufrufe von `find_tools` ohne `include_schemas` liefern weiterhin vollständige Schemas;
kurze Ergebnisse werden explizit mit `include_schemas=false` angefordert. Bestehende
Statuscodes der REST-Operationen und die Vorrangregel für Textergebnisse bleiben erhalten, mit
zusätzlichen Diagnosefeldern in Fehler-Bodies. Neue Secret-Operationen erfordern zum Entdecken eine
Aktualisierung des Katalogs oder einen aktualisierten Skill, keine Migration der Zugangsdaten.

### Diagnose der Kontoverbindung

Der standardmäßige `core`-Katalog des Kontos kündigt `get_secret_status`, `use_secret`
und `use_secret_write` direkt an, wobei `playbook_id` erforderlich ist. Statusprüfungen sind
wertfrei; Proxy-Aufrufe injizieren Zugangsdaten auf dem Server. Die bestehende Autorisierung für Konto und
Playbook sowie die Effektannotationen für Lesen/Schreiben gelten weiterhin.
`reveal_secret` und die Vault-Administration bleiben außerhalb des kompakten Katalogs.

Wenn Sie eine Katalogkorrektur deployen, überprüfen Sie, dass diese Namen sowohl in
`get_connection_info.advertised_tools` als auch in MCP `tools/list` auf der bestehenden OAuth-
Verbindung erscheinen. Aktualisieren Sie dann den Werkzeugkatalog des Clients und überprüfen Sie, dass der Host
die Funktionen registriert, und öffnen Sie bei Bedarf einen neuen Chat. Ein neuer Chat allein kann
einen unveränderten Serverkatalog nicht korrigieren, und `find_tools` kann keine Host-Funktionen registrieren.
Für diese Katalogänderung ist weder ein neuer API-Key noch eine neue OAuth-Zugangsberechtigung erforderlich.

Der Konto-Endpunkt `/api/mcp/manage` bietet standardmäßig 20 gängige Operationen mit
kurzen Beschreibungen. Bestehende Eingabe-/Ausgabeschemas und Sicherheitsannotationen werden
aus Kompatibilitätsgründen beibehalten; vollständige Beschreibungen werden bei Bedarf geladen; die vollständige Ansicht umfasst derzeit 56 Operationen. Sicherheitsannotationen
sind in beiden Ansichten vorhanden. Eine festgelegte Domänenansicht schränkt Aufrufe weiterhin ein; das
öffentliche `directory`-Profil schließt den Umgang mit Secrets und Katalogdiagnosen aus.

`find_tools({query, include_schemas:false})` liefert kurze Zusammenfassungen und Effekt-
annotationen. Fordern Sie `include_schemas=true` nur für die ausgewählte Operation an.
Aus Gründen der Abwärtskompatibilität liefert das Weglassen der Option wie bisher vollständige Schemas. Exakte Operations-
namen stehen in der Rangfolge zuerst, danach die Abdeckung der Suchbegriffe; Teiltreffer melden
`match=partial` und `missing_terms`, statt volle Unterstützung zu suggerieren.

Öffentliche Dokumentation ist ohne Konto verfügbar:

- `/api/tools?query=secret&limit=5` — kurze Zusammenfassungen der eingebauten Werkzeuge, per Offset paginiert.
- `/api/tools/get_secret_status` — das vollständige Schema für eine Operation.
- Fügen Sie `?format=markdown` für eine im Web lesbare Erklärung hinzu, oder `?format=openapi`
  nur für das OpenAPI-Dokument dieser Operation.

Diese öffentlichen Endpunkte untersuchen niemals Konten, verbundene private Server,
Playbooks oder Secrets. Der kurze Katalog verlinkt auf ausführlichere Dokumentation, statt
sie in jede MCP-Verbindung zu laden.

Wenn ein Host eine entdeckte MCP-Funktion nicht registrieren kann, kann ein HTTP-Executor mit Zugangsdaten
`POST /api/control/{operation}` mit denselben Argumenten aufrufen,
einschließlich `playbook_id` für Operationen mit Geltungsbereich. Eine direkte Playbook-Zugangsberechtigung kann
`POST /api/playbooks/{guid}/operations/{operation}` ohne `playbook_id` verwenden.
Diese Routen teilen sich die MCP-Berechtigungsprüfungen und geben dieselben strukturierten Fehler-
gründe zurück. Kopieren Sie keine hostseitigen OAuth-Tokens und wechseln Sie nicht den Transport, um eine
Ablehnung zu umgehen. Ohne einen autorisierten HTTP-Executor bleiben ein vollständiger Katalog und eine Host-Aktualisierung
eine Kompatibilitätsoption und nicht der Standard.

Nach einem Fehlschlag meldet `get_connection_info` `catalog_revision`, `toolset`,
`credential_kind`, `account_permissions`, `advertised_tools` und `callable_tools`.
Der Server meldet die Registrierung im Host als unbekannt: Ein lokaler `TypeError: ... is not
a function` bedeutet, dass der Host keine Anfrage gesendet hat. Er belegt keinen Fehler des Servers,
der Berechtigungen oder der Reveal-Richtlinie.

`apb connection check --json` prüft den HTTP-/MCP-Pfad und meldet Server-
Identität/-Version, angekündigte Secret-Fähigkeiten und RPC-Fehlercodes, ohne
Fehler-Bodies zu kopieren. Es untersucht nicht den OAuth-Token-Speicher des Desktops und
beweist nicht, dass der Host eine bestimmte Funktion registriert hat. Fehlende Secret-Werkzeuge
im kompakten Startkatalog sind zu erwarten; laden Sie die ausgewählte Dokumentation
erst, wenn die Operation benötigt wird.

Fehlschläge bei der Werkzeugausführung enthalten `error.data.catalog_revision`, `phase`,
`reason` und `next_steps`. Secret-Diagnosen unterscheiden `secrets_read_required`,
`proxy_only`, `expired`, `secret_not_found`, `secret_metadata_query_failed`,
`secret_query_failed`, `secret_decryption_failed` und `audit_unavailable`.
Legacy-Fehlschläge ohne spezifische Klassifizierung verwenden `tool_execution_failed`.

## Verfügbare Ressourcen

Jedes Playbook stellt diese Ressourcen bereit:

| Ressourcen-URI | Beschreibung |
|--------------|-------------|
| `playbook://GUID/personas` | Alle Personas mit System-Prompts |
| `playbook://GUID/memory` | Alle gespeicherten Memory-Einträge |
| `playbook://GUID/skills` | Alle Skills mit Definitionen |

## JSON-RPC-Methoden

Der MCP-Endpunkt unterstützt standardmäßiges JSON-RPC 2.0:

### Protokollversionen

Beide Endpunkte – der eines Playbooks (`/api/mcp/<guid>`) und der des Kontos
(`/api/mcp/manage`) – bedienen jede MCP-Revision von `2024-11-05` bis
`2026-07-28` unter derselben URL. Welches Protokoll gilt, hängt davon ab, wie
der Client die Verbindung öffnet:

- **`2026-07-28` (zustandslos).** Kein Handshake und keine Sitzung. Jede Anfrage
  trägt `_meta["io.modelcontextprotocol/protocolVersion"]` und
  `_meta["io.modelcontextprotocol/clientCapabilities"]`, gespiegelt in den
  Headern `MCP-Protocol-Version`, `Mcp-Method` und (bei `tools/call`,
  `resources/read`) `Mcp-Name`. Beginne mit `server/discover`, um die
  unterstützten Versionen, Fähigkeiten und Anweisungen zu lesen. Jedes Ergebnis
  trägt `resultType`, Listen- und Leseergebnisse zusätzlich `ttlMs` und
  `cacheScope`.
- **`2025-11-25` und älter.** Die Verbindung beginnt mit `initialize`, wie unten
  beschrieben.

Eine Anfrage von einer Browserseite einer anderen Website wird mit `403`
abgelehnt. Clients, die auf einem Server laufen – Connectoren, CLIs und
Gateways –, senden keinen `Origin`-Header und sind nicht betroffen. Eine
selbst gehostete Instanz listet ihre eigenen Web-Origins in `ALLOWED_ORIGINS`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": { "name": "my-client", "version": "1.0.0" }
    }
  }
}
```

### Initialisieren

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "clientInfo": {
      "name": "my-client",
      "version": "1.0.0"
    }
  }
}
```

### Werkzeuge auflisten

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list"
}
```

### Ressourcen auflisten

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "resources/list"
}
```

### Ressource lesen

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "resources/read",
  "params": {
    "uri": "playbook://abc123/memory"
  }
}
```

## MCP-Server zu Ihrem Playbook hinzufügen

Sie können benutzerdefinierte MCP-Serverkonfigurationen innerhalb Ihres Playbooks definieren:

1. Gehen Sie im Playbook-Editor zum Tab **MCP Servers**
2. Klicken Sie auf **"Add MCP Server"**
3. Definieren Sie Werkzeuge und Ressourcen

Diese werden in das MCP-Manifest Ihres Playbooks übernommen.

### Beispiel für eine MCP-Serverdefinition

```json
{
  "name": "file_tools",
  "tools": [
    {
      "name": "read_file",
      "description": "Read contents of a file",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": { "type": "string" }
        },
        "required": ["path"]
      }
    }
  ],
  "resources": [
    {
      "uri": "file:///workspace",
      "name": "Workspace",
      "mimeType": "text/plain"
    }
  ]
}
```

## Secrets-Vault

AgentPlaybooks enthält einen eingebauten Secrets-Vault zur verschlüsselten Speicherung von Zugangsdaten. Secrets werden mit AES-256-GCM unter Verwendung pro Benutzer abgeleiteter Schlüssel verschlüsselt.

### Sicherheitskonzept

Standardmäßig verwenden Agents das Werkzeug `use_secret` als serverseitigen Proxy, statt Secret-Werte direkt zu lesen. Eigentümer können ein Secret separat für den Reveal-Zugriff per API-Key freischalten.

Für inkrementelle Modellausgaben können Browser und HTTP-Clients MCP umgehen, indem sie [`POST /api/playbooks/:guid/secrets/proxy` mit `response_mode: "stream"`](./api-reference.md#streaming-rest-openapi-without-mcp) verwenden. Der Provider-Key wird weiterhin serverseitig injiziert. MCP unterstützt den SSE-Transport, aber die aktuellen Secret-Werkzeuge von APB puffern die Upstream-Antwort zu einem endgültigen Werkzeugergebnis; direktes HTTP-Streaming vermeidet diese Pufferung.

1. Der Agent ruft `use_secret` mit einem Secret-Namen und einer Ziel-URL auf
2. Der Server entschlüsselt das Secret intern
3. Der Server führt die HTTP-Anfrage aus, wobei das Secret als Header injiziert wird
4. Nur die HTTP-Antwort wird an den Agent zurückgegeben

Die Proxy-Nutzung hält die Zugangsberechtigung aus dem Werkzeugergebnis heraus. Ein optionaler Reveal gibt
ausdrücklich einen Rohwert zurück und erfordert daher eine separate Entscheidung über den Rohzugriff.

### Optionaler Rohzugriff

`get_secret_status({secret_name})` prüft einen bekannten Namen, ohne ihn
zu entschlüsseln. Nach der Autorisierung liefert ein fehlender Name `exists=false` und
`reason=secret_not_found`. Wird die Abfrage abgelehnt oder schlägt sie fehl, ist die Existenz
unbekannt; sie darf nicht als Nichtvorhandensein gemeldet werden. Bei einem existierenden Secret
kennzeichnet `capabilities.reveal.reason=proxy_only` einen deaktivierten Reveal und enthält
einen nächsten Schritt, den der Agent mit dem Benutzer besprechen kann.

`list_secrets` entschlüsselt niemals einen Wert. Sein `capabilities.reveal` meldet
`supported`, `allowed`, `reason` und `next_steps`; die Proxy-Eignung wird
separat gemeldet, und das angefragte Ziel muss weiterhin `allowed_hosts`
und die Netzwerkprüfungen bestehen. `allow_api_key_reveal=false` ergibt `proxy_only`, selbst
für Eigentümer-OAuth über MCP. Proxy-Anfragen erfordern keinen Reveal.

Verwenden Sie `reveal_secret({secret_name})` nur, wenn der Benutzer Rohzugriff benötigt. Der Eigentümer
oder ein Editor muss zuvor **Allow API keys to reveal the raw value** in der
Vault-Oberfläche aktivieren. MCP lehnt außerdem abgelaufene Secrets ab und hält den Klartext zurück, wenn das Schreiben
des Audit-Eintrags fehlschlägt. Das Dashboard behält sein Wiederherstellungsverhalten für Eigentümer/Editoren bei
abgelaufenen oder reinen Proxy-Secrets bei; diese Ausnahme gilt nicht für MCP.
Geben Sie offengelegte Werte nicht wieder aus und speichern Sie sie nicht dauerhaft. Header-Injektion ist etwas anderes als die Anmeldung
über ein Webformular, die zusätzlich einen geeigneten Client-Workflow benötigt.

### Verfügbare MCP-Werkzeuge

| Werkzeug | Beschreibung |
|------|-------------|
| `get_secret_status` | Einen Namen ohne Entschlüsselung prüfen: autorisiertes Nichtvorhandensein, bestehende Richtlinie oder unbekannte Existenz bei einem Berechtigungs-/Serverfehler |
| `list_secrets` | Namen, Metadaten, `allow_api_key_reveal`, `allowed_hosts` sowie wertfreie Proxy-/Reveal-Fähigkeiten |
| `reveal_secret` | Einen Rohwert nur bei Opt-in pro Secret, secrets:read-Zugriff, gültigem Ablaufdatum und erfolgreichem Audit-Schreibvorgang zurückgeben |
| `use_secret_write` | POST/PUT/PATCH/DELETE mit serverseitiger Injektion der Zugangsdaten |
| `use_secret` | HTTP-Anfrage mit serverseitig injiziertem Secret ausführen |
| `store_secret` | Ein neues verschlüsseltes Secret speichern |
| `rotate_secret` | Den Wert eines Secrets ersetzen |
| `delete_secret` | Ein Secret endgültig entfernen |

### Beispiel: Ein Secret verwenden

```json
{
  "method": "tools/call",
  "params": {
    "name": "use_secret",
    "arguments": {
      "secret_name": "OPENAI_API_KEY",
      "url": "https://api.openai.com/v1/models",
      "method": "GET",
      "header_name": "Authorization",
      "header_prefix": "Bearer "
    }
  }
}
```

Der Agent erhält nur die API-Antwort — der Secret-Wert bleibt auf dem Server.

### Ein Secret hinzufügen, ohne es dem Agent offenzulegen

Bitten Sie den Benutzer nicht, einen Wert im Chat zu senden, und setzen Sie ihn nicht in ein Werkzeugargument von `store_secret` /
`rotate_secret` ein: Werkzeugeingaben können im Transkript des Agents verbleiben.
Bereiten Sie ein kleines Programm vor, das eine verdeckte Eingabe anfordert und direkt aus
dem eigenen Terminal des Benutzers hochlädt, oder verwenden Sie den geprüften Helfer aus der
[Anleitung zur sicheren Eingabe](./secure-secret-input.md). Er lehnt angezeigte Eingaben und
Umleitungen ab, verifiziert HTTPS, vermeidet Klartextdateien und bereinigt Ausgaben/Fehler.
Bestätigen Sie das Ziel und die Wahl zwischen Erstellen und Rotieren ausschließlich anhand von Metadaten. Benutzer
ohne lokales Terminal können den Wert direkt in der **Secrets**-Weboberfläche eingeben.
Überprüfen Sie den Erfolg anhand der Metadaten, statt das Secret offenzulegen.

## Authentifizierung

**Öffentliche Playbooks** erfordern für den Lesezugriff keine Authentifizierung. Jeder kann sich mit dem MCP-Endpunkt verbinden und die Werkzeuge und Ressourcen des Playbooks verwenden.

**Private Playbooks** erfordern einen Playbook API Key. Erzeugen Sie einen im **Integrations**-Tab im Dashboard Ihres Playbooks.

Geben Sie den Key im `Authorization`-Header an:

```
Authorization: Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

**Rückschreibende Operationen** (Schreiben von Memory, Canvas usw.) erfordern immer einen API-Key, auch bei öffentlichen Playbooks. Der Key muss die entsprechenden Berechtigungen haben (z. B. `memory:write`).

Anonyme öffentliche Verbindungen kündigen im JSON-Manifest, in `tools/list` und in `find_tools`
nur aufrufbare, rein lesende Werkzeuge an. Werkzeuge mit Zugangsdaten wie
`list_secrets` und `use_secret`, die Verbindungskonfiguration (`list_mcp_servers`),
Schreibwerkzeuge und `read_memory` (das
Zugriffszähler aktualisiert) erfordern eine Authentifizierung und sind in diesem öffentlichen Katalog nicht enthalten.
Verwenden Sie `search_memory`, um öffentliches Memory zu lesen, ohne Zugriffszähler zu aktualisieren.
Dieselbe Einschränkung gilt für direkte Aufrufe per Name, einschließlich föderierter REST-
Aufrufe. Verbundene Werkzeuge sind nur dann öffentlich, wenn der Eigentümer das `access` der Verbindung
ausdrücklich auf `public` setzt und der Upstream ein rein lesendes Werkzeug deklariert.
Unbekannte oder destruktive Werkzeuge erfordern eine Authentifizierung; OpenAPI-Aufrufe werden
anhand ihrer tatsächlichen HTTP-Methode (GET oder HEAD) geprüft. Eine gültige Zugangsberechtigung für das
Playbook stellt den authentifizierten Katalog wieder her; die bestehenden Berechtigungen pro Operation
gelten weiterhin.

Bei einem privaten Playbook erreicht jeder aktive Key dieses Playbooks den MCP-Endpunkt. Jede Operation prüft dann ihre eigene Berechtigung:

- Memory-Lesezugriffe benötigen `memory:read`, Skill-Lesezugriffe `skills:read`, Lesezugriffe auf Canvas und Läufe `canvas:read`, und die Liste der verbundenen Server `playbooks:read`.
- Ein Key mit `memory:read` kann alles lesen, wie er es schon immer konnte.
- Eine Schreibberechtigung schließt das Lesen desselben Bereichs ein: `memory:write` liest auch Memory, `skills:write` liest auch Skills (ebenso `personas`, `canvas` und `playbooks`). Etwas anderes liest sie nicht.
- Secrets sind die Ausnahme: `secrets:write` speichert, rotiert und löscht Zugangsdaten, verwendet sie aber nicht; das Verwenden eines Secrets über den Proxy erfordert `secrets:read`.
- Ein Key ohne Lese- oder Schreibzugriff auf einen Bereich, zum Beispiel einer, der nur Secrets verwendet, erreicht den Endpunkt, liest aber nichts.

Das schreibgeschützte Manifest (`GET /api/mcp/:guid`) und `llms.txt` benötigen weiterhin einen Key mit `memory:read`.

| Zugriffsebene | Öffentliches Playbook | Privates Playbook |
|---|---|---|
| Werkzeuge/Ressourcen lesen | Keine Authentifizierung nötig | API-Key erforderlich |
| Memory/Canvas schreiben | API-Key erforderlich | API-Key erforderlich |
| Playbook verwalten | User API Key | User API Key |

API-Keys gibt es in vier Rollen:
- **Viewer** — Nur Lesezugriff
- **Proposer** — Lesezugriff; Änderungen an Memory und Skills warten auf eine Prüfung
- **Coworker** — Lese- und Schreibzugriff
- **Admin** — Vollzugriff zum Ändern der Playbook-Struktur

### Vorschläge

Ein Key mit `memory:propose` oder `skills:propose` (die Proposer-Rolle) darf Änderungen vorschlagen, die er nicht selbst vornehmen darf. `write_memory`, `create_skill` und `update_skill` (sowie `PUT /api/playbooks/:guid/memory/:key`, das mit `202` antwortet) speichern die Änderung dann als Vorschlag, statt sie anzuwenden:

```json
{ "status": "pending_review", "kind": "memory", "proposal_id": "…", "target": "lesson/check-the-register" }
```

Ein Vorschlag ändert nichts, bis er genehmigt wird. Er wird weder von Memory-Lesezugriffen, der Suche, dem Kontext oder dem Verlauf zurückgegeben, noch als Skill-Version aufgeführt. Der Eigentümer und die Editoren sehen ausstehende Vorschläge oben in den Tabs Memory und Skills und genehmigen oder verwerfen sie dort. Beim Genehmigen wird der Vorschlag als gewöhnlicher Schreibvorgang angewendet, sodass der vorherige Inhalt im Verlauf erhalten bleibt. Auch Keys können prüfen: Ein Key mit `memory:write` prüft Memory-Vorschläge, und einer mit `skills:write` prüft Skill-Vorschläge:

```bash
GET  /api/playbooks/:guid/proposals?kind=memory|skill
POST /api/playbooks/:guid/proposals/:id   {"kind": "memory", "decision": "approve" | "reject"}
```

Eine Vorschlagsberechtigung gewährt niemals Lesezugriff. Geben Sie einem Proposer zusätzlich `memory:read` / `skills:read`, wenn er sehen muss, was bereits vorhanden ist; die Proposer-Rolle tut das.

## Best Practices

1. **Werkzeuge fokussiert halten** - Jedes Werkzeug sollte genau eine Sache gut erledigen
2. **Klare Beschreibungen schreiben** - MCP-Clients verwenden sie, um Fähigkeiten zu verstehen
3. **Schemas sorgfältig definieren** - Gut definierte Eingabeschemas helfen der KI, Werkzeuge korrekt zu verwenden
4. **Ressourcen für Daten verwenden** - Für rein lesenden Datenzugriff eignen sich Ressourcen besser als Werkzeuge
5. **Mit der Leitfaden-Ressource beginnen** - Lesen Sie `playbook://GUID/guide` vor komplexen Aufgaben
6. **Minimal abrufen** - Lesen Sie zuerst gezielte Ressourcen/Schlüssel, nicht standardmäßig vollständige Dumps
7. **Den Kreis schließen** - Speichern Sie entdeckte Einschränkungen/Workarounds in Memory oder Canvas
8. **Mit Claude Desktop oder Cursor testen** - Überprüfen Sie vor dem Deployment, dass Ihre MCP-Konfiguration funktioniert

## Fehlerbehebung

### Verbindungsprobleme

**"Playbook not found" (404)**
- Stellen Sie sicher, dass das Playbook auf **Public** gesetzt ist, oder geben Sie bei privaten Playbooks einen gültigen API-Key an
- Überprüfen Sie, ob die GUID in der URL korrekt ist (siehe Integrations-Tab)

**Authentifizierungsfehler (401/403)**
- Überprüfen Sie, ob Ihr API-Key mit `apb_live_` beginnt
- Stellen Sie sicher, dass der Key nicht widerrufen wurde
- Prüfen Sie das Format des `Authorization: Bearer`-Headers

### Cursor-spezifische Probleme

**MCP-Server erscheint nicht**
- Stellen Sie sicher, dass das JSON in `.cursor/mcp.json` gültig ist (keine abschließenden Kommas)
- Starten Sie Cursor nach dem Speichern von Konfigurationsänderungen neu
- Prüfen Sie die MCP-Logs von Cursor auf Verbindungsfehler

**Warnung „Naming issues“ — kombinierte Länge von Server- und Werkzeugname überschreitet 60 Zeichen**
- Cursor begrenzt `server_name + tool_name` auf insgesamt 60 Zeichen
- Verwenden Sie das kurze Präfix `apb-` für Ihren Servernamen (z. B. `apb-my-playbook` statt `agentplaybooks-my-playbook`)
- Die kopierfertigen Konfigurationen im Integrations-Tab verwenden bereits das kurze Präfix

**Werkzeuge werden nicht geladen**
- Überprüfen Sie, ob das Playbook Daten enthält (Skills, Memory usw.) — verwenden Sie zur Bestätigung `list_skills` oder `get_memory_context`
- Testen Sie den Endpunkt direkt: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

### Probleme mit Claude

**Nach dem Bearbeiten von `claude_desktop_config.json` erscheint nichts**
- Diese Datei kann keinen entfernten Server aufnehmen. Fügen Sie den Endpunkt stattdessen als benutzerdefinierten Connector hinzu
  oder installieren Sie das Plugin — siehe [AgentPlaybooks in Claude](/docs/claude).

**Der Connector zeigt Connect oder Reconnect statt Connected**
- Die Anmeldung wurde nicht abgeschlossen. Wählen Sie ihn erneut aus und schließen Sie die AgentPlaybooks-
  Anmeldung in dem sich öffnenden Fenster ab.

**Ein Werkzeugaufruf wird abgelehnt**
- Die Ablehnung nennt die fehlende Berechtigung oder den Grund. Ein Playbook, das Ihnen
  zum Beispiel als Viewer freigegeben wurde, kann nicht beschrieben werden.

---

## Clawdbot-Integration

[Clawdbot](https://github.com/steipete/clawdbot) ist ein beliebter quelloffener, selbst gehosteter KI-Assistent, der Messaging-Plattformen (WhatsApp, Telegram, Discord) mit LLM-APIs verbindet. Er bietet volle MCP-Unterstützung.

### AgentPlaybooks mit Clawdbot verbinden

Fügen Sie Folgendes zur `config.yaml` von Clawdbot hinzu:

```yaml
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

### Mit Authentifizierung (für das Rückschreiben in Memory)

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx
    write_enabled: true
```

### Vorteile von Clawdbot + AgentPlaybooks

| Funktion | Beschreibung |
|---------|-------------|
| **Plattformübergreifend** | Dasselbe Playbook in WhatsApp, Telegram und Discord |
| **Geteiltes Memory** | Aktualisierungen werden sofort auf allen Plattformen synchronisiert |
| **Datenschutz durch Self-Hosting** | Läuft auf Ihrer eigenen Hardware |
| **Flexibles Backend** | Wechsel zwischen Claude, ChatGPT und Gemini |

Siehe [Plattform-Integrationen](./platform-integrations.md) für Claude Coworker und weitere Integrationen.
