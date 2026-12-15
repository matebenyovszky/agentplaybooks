# Portable Bot-Teams: Grok Bot und Hermes Bot Mode

Zuletzt überprüft: **2026-08-18**

Grok Bot und Hermes Bot Mode behandeln Agents beide als dauerhafte Teammitglieder
statt als Wegwerf-Chats. AgentPlaybooks kann sie als herstellerneutrale
maßgebliche Quelle für die Agent-Definition ergänzen, während jede Plattform die
Ausführungsumgebung bleibt.

Diese Seite trennt Integrationen, die heute funktionieren, von den
Deployment-Funktionen, die wir bauen wollen. Sie unterstellt keine API und keinen
Connector, den eine Plattform nicht veröffentlicht hat.

## Überprüfte Plattformfähigkeiten

### Grok Bot

xAI hat [Grok Bot](https://x.ai/news/introducing-grok-bot) am 11. August 2026 in
einer frühen Beta angekündigt. Die Ankündigung beschreibt:

- einen ständig eingeschalteten Cloud-Computer für jeden Bot;
- Arbeit über Websites und Anwendungen hinweg, auch auf Oberflächen ohne API oder
  MCP-Server;
- Unterhaltungen, die zwischen Desktop und Mobilgerät geteilt werden;
- Routinen, die der Bot lernt, indem er einem Benutzer bei einem Arbeitsablauf
  zusieht;
- mehrere Bots, die parallel arbeiten, direkte Nachrichten von Bot zu Bot und
  Gruppenchats;
- Übergaben zur Freigabe, wenn menschliches Urteilsvermögen gefragt ist.

Das Ankündigungsmaterial dokumentiert **keine** öffentliche API zur Verwaltung von
Bots, keinen Anknüpfungspunkt für MCP und kein portables Import-/Exportformat für
Bots. Betrachten Sie jede derzeitige AgentPlaybooks-Verbindung als web- bzw.
Computer-Use-basiert, nicht als nativen Grok-Bot-Adapter.

### Hermes Bot Mode

[Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
ist in Hermes Desktop eingebaut. Ein Bot ist ein
[Hermes-Profil](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/profiles.md)
mit isolierter Konfiguration, eigenem Modell, `SOUL.md`, Memory, Sitzungen,
Skills, Zugangsdaten, Cron-Jobs und Gateway-Zustand.

Bot Mode ergänzt eine Übersicht der Bots (Roster), dauerhaften Bot Chat,
Routinen, direkte Erwähnungen, Gruppenchats und Peers auf anderen Rechnern.
Hermes unterstützt außerdem Standard-Agent-Skills und
[lokale oder entfernte MCP-Server](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/features/mcp.md).

Hermes-Profile lassen sich als Hermes-spezifische Git-Distributionen exportieren
oder veröffentlichen, und auf diesem Weg wird inzwischen aus einem Playbook ein
Bot. Eine Hermes-Distribution ist eine Deployment-Ausgabe; das Playbook bleibt
auf andere Laufzeitumgebungen übertragbar.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

Die ersten beiden Befehle stammen von AgentPlaybooks, der dritte ist der eigene
Installer von Hermes, und der vierte gibt dem neuen Bot eine funktionierende
Konfiguration. Dieser letzte Schritt ist nicht optional: Anders als
`hermes profile create` kopiert `profile install` keine `config.yaml`, sodass ein
aus einer Distribution installierter Bot keine Provider und kein Modell hat, bis
etwas eine Konfiguration anlegt. `sync --profile=<bot>` befüllt sie aus der
Konfiguration der Installation und führt die MCP-Server des Playbooks darin
zusammen.

Eine Distribution bringt bewusst keine eigene `config.yaml` mit, weil
`profile install` diese Datei ersetzt, statt sie zusammenzuführen: Eine
mitgelieferte Datei würde die Provider überschreiben, für die der Rechner
konfiguriert ist, und das Modell des Bots auf den Stand zum Exportzeitpunkt
festnageln. Welches Modell ein Bot verwendet, ist eine lokale Entscheidung.

Spätere Änderungen gelangen auf demselben Weg ans Ziel. Führen Sie `pull` und
`export hermes` erneut aus, dann `hermes profile update research`: Die Dateien
der Distribution werden ersetzt, und die Sitzungen, Erinnerungen und die
Konfiguration des Bots bleiben unberührt.

Weil ein Bot ein Playbook ist, teilt man mit dem Playbook auch den Bot. Eine
Kollegin oder ein Kollege, die bzw. der eine Einladung zur Zusammenarbeit
annimmt, führt dieselben vier Befehle aus und hat denselben Agent — mit eigener
Memory und eigenem Verlauf.

## Integrationsstatus

| Fähigkeit | Grok Bot | Hermes Bot Mode |
|---|---|---|
| Ein öffentliches Playbook lesen | Verfügbar über Web-/Markdown-Exporte | Verfügbar über Web-Exporte oder MCP |
| Gehostetes Playbook-MCP verwenden | Kein dokumentierter Anknüpfungspunkt | Als entferntes HTTP-MCP unterstützt |
| Agent Skills lokal verwenden | Keine dokumentierte Importschnittstelle | Die CLI synchronisiert Standard-Skills samt den mitgebrachten Dateien nach `~/.hermes/skills/` oder in das eigene Profil eines Bots |
| Einen Plattform-Bot bzw. ein Profil erstellen | Nicht über eine dokumentierte externe API verfügbar | `apb export hermes` schreibt die Distribution, die `hermes profile install` liest |
| Vollständiges Playbook-Deployment | Geplant, sobald es eine unterstützte xAI-Schnittstelle gibt | Verfügbar: Persona, Skills und ihre mitgebrachten Dateien als Distribution, MCP-Server und Modell über `sync --profile` |
| Drift-Erkennung | Geplant | Bestehende Drift-Erkennung für Skills; vollständige Drift-Erkennung für Profile geplant |

## Empfohlenes Produktmodell

Machen Sie keinen laufzeitspezifischen Bot zum kanonischen Objekt.

### Playbook

Ein Playbook definiert einen Agent:

- Persona und dauerhafte Anweisungen;
- Agent Skills;
- MCP- und OpenAPI-Verbindungen;
- dauerhafte Memory und Memory-Richtlinie;
- Namen und Anforderungen von Secrets, niemals portable Secret-Werte;
- Konventionen für Arbeitsabläufe und Artefakte.

### Deployment

Ein Deployment bindet ein Playbook an eine Instanz einer Laufzeitumgebung:

```json
{
  "playbook": "research-agent-guid",
  "target": "hermes",
  "externalId": "researcher",
  "sourceRevision": "sha256:...",
  "lastSyncedAt": "2026-08-18T10:00:00Z",
  "status": "in_sync"
}
```

Das Deployment besitzt die zielspezifischen Einstellungen und verfolgt Drift. Es
wird nicht zur maßgeblichen Quelle für den Agent.

### Team oder Flotte

Ein Team kombiniert mehrere Playbooks, ohne ihre Identitäten oder Erinnerungen
zusammenzuführen:

```yaml
name: product-launch
members:
  - playbook: coordinator
    role: chief-of-staff
  - playbook: researcher
    role: research
  - playbook: writer
    role: communications
groups:
  - name: launch-room
    members: [coordinator, researcher, writer]
handoffs:
  - from: researcher
    to: writer
    artifact: research-brief
```

Das ist das portable Gegenstück zu einer Grok-Bot-Gruppe oder einem Roster im
Hermes Bot Mode. Jedes Mitglied bleibt unabhängig deploybar.

## Zuordnung beim Hermes-Deployment

Die erste native Implementierung sollte auf Hermes zielen, weil die relevanten
Formate und Befehle offen sind.

| AgentPlaybooks-Komponente | Hermes-Deployment-Ausgabe |
|---|---|
| Persona | `SOUL.md` des Profils |
| Allgemeine Anweisungen | als Distributions-/Projektanweisungen erhalten |
| Skills | `skills/<name>/SKILL.md` des Profils |
| MCP-Server | `mcp.json` des Profils oder `mcp_servers`-Einträge in `config.yaml` |
| Benötigte Secrets | `.env.EXAMPLE`; die Werte bleiben lokal |
| Routinen | `cron/`-Definitionen des Profils, sobald Routinen in das portable Schema aufgenommen sind |
| Laufzeit-Memory | optionaler [nativer Memory-Provider](./hermes-memory.md) auf Basis eines privaten Playbooks pro Profil; bestehende lokale Memory wird nicht massenhaft importiert |

Vorgeschlagene CLI:

```bash
# Preview only
apb deploy <id-or-guid> --target=hermes --profile=researcher

# Apply after reviewing the plan
apb deploy <id-or-guid> --target=hermes --profile=researcher --apply

# Compare target state with the canonical playbook
apb deployments diff --target=hermes --profile=researcher
```

Der Adapter muss die bestehenden Garantien der CLI beibehalten: zuerst planen,
Backups, explizite Konflikte, kein stilles Überschreiben und keine Secret-Werte im
portablen Manifest.

## Brücke zu Grok Bot

Bis xAI eine unterstützte Integrationsschnittstelle für Bots veröffentlicht,
verwenden Sie den Weg mit den geringsten Rechten, der zur Aufgabe passt:

1. Für öffentliches, rein lesbares Material geben Sie dem Bot die Markdown-URL des
   Playbooks:

   ```text
   https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
   ```

2. Für Arbeit im Browser lassen Sie den Bot die AgentPlaybooks-Anwendung wie jede
   andere Website verwenden. Legen Sie keine kontoweiten API-Keys in
   Chatnachrichten ab.
3. Für private Arbeitsabläufe oder solche mit Rückschreiben warten Sie auf
   bereichsbezogene Zugriffsfreigaben oder verwenden dedizierte, auf ein Playbook
   beschränkte Zugangsdaten über einen sicheren Ablauf für Zugangsdaten.
4. Halten Sie die kanonische Persona, die Skills und ausgewählte dauerhafte Memory
   im Playbook, damit ein künftiger nativer Connector sie ohne Migration
   bereitstellen kann.

Das geplante Modell der Zugriffsfreigaben ist besonders wichtig für Bots, die
Computer bedienen: Eine kurzlebige, widerrufbare Freigabe sollte einen Bot, ein
Playbook, eine explizite Allowlist von Operationen und optional einen einzelnen
Workflow-Lauf autorisieren.

## Gemeinsame API-Oberfläche

Beide Laufzeitadapter sollten dieselben kanonischen Playbook-Operationen aufrufen,
die bereits das Dashboard antreiben:

```text
User control-plane MCP:  POST /api/mcp/manage
Playbook MCP:            POST /api/mcp/:guid
User OpenAPI/REST:       POST /api/control/:operation
Playbook OpenAPI/REST:   POST /api/playbooks/:guid/operations/:operation
Playbook OpenAPI spec:   GET  /api/playbooks/:guid?format=openapi
```

Ein Plattformadapter übersetzt Konfiguration und Zugangsdaten. Er darf die
Geschäftslogik der Playbooks nicht neu implementieren.

## Fahrplan für die Auslieferung

1. Das Grundelement der bereichsbezogenen Zugriffsfreigabe für sichere
   Computer-Use- und externe Agent-Zugriffe hinzufügen.
2. Die CLI um einen profilbewussten Hermes-Deployment-Adapter erweitern.
3. Deployment-Datensätze, Revisions-Hashes und Drift-Berichte in beide Richtungen
   einführen.
4. Ein portables Team-/Flotten-Manifest und ein Routinen-Schema hinzufügen.
5. Einen nativen Grok-Bot-Adapter erst bauen, wenn xAI eine unterstützte API oder
   Import-/Exportschnittstelle bereitstellt.

Diese Reihenfolge verschafft Hermes-Nutzern schnell eine konkrete Integration und
bereitet ein sicheres Verbindungsmodell für Grok Bot vor, ohne eine private Beta
per Reverse Engineering zu erschließen.
