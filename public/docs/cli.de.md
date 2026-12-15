# CLI & Editor-Plugins

Die AgentPlaybooks-CLI (`@agentplaybooks/cli`, Binary `agentplaybooks` oder
`apb`) hält Ihre Agent-Konfiguration — Anweisungsdateien, Agent Skills und
MCP-Server-Definitionen — gesund, konsistent über alle KI-Coding-Werkzeuge
hinweg und teilbar als gehostetes Playbook. Es ist ein Node.js-Paket (>= 20)
ohne Abhängigkeiten und liegt in [`packages/cli`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/cli).

## Native Memory für Hermes einrichten

Die CLI aus dem Quellcode enthält `apb memory setup <private-playbook-guid> --target=hermes`.
Standardmäßig zeigt der Befehl nur eine Vorschau der Installation; `--apply`
installiert den Provider in das gewählte Profil. Setzen Sie dessen Schlüssel
anschließend über `hermes memory setup`. Mit `HERMES_HOME` oder
`--hermes-home=<directory>` wählen Sie das Profil.

Im [Hermes-Memory-Leitfaden](./hermes-memory.md) finden Sie die Befehle für den
Build aus dem Quellcode, die direkte Installation ohne die AgentPlaybooks-CLI,
den Geltungsbereich der Zugangsdaten und den Status im Plugin-Store. Ein älteres
installiertes npm-Release enthält diesen Befehl möglicherweise nicht.

## Hermes für Organisationen

`apb hermes sync <bundle-guid> --managed-dir=<dir> [--memory=<guid>] --apply`
wendet das Bundle-Playbook einer Organisation auf das Hermes dieses Rechners an.
Die `config.hermes` des Bundles wird zur verwalteten Ebene von Hermes, seine
Skills werden zu einem fixierten Skills-Verzeichnis, und jedes Bot-Playbook wird
zu einem Profil, das Hermes installiert oder aktualisiert. `--memory` richtet in
jedem dieser Profile persönliche Memory ein. Siehe
[Hermes für Organisationen](./hermes-organizations.md).

## Doctor: Agent-Konfiguration prüfen

```bash
apb doctor .            # human-readable health report
apb doctor . --json     # stable machine-readable output
apb doctor . --strict   # exit code 2 on high/critical findings (CI)
```

Doctor ist rein lesend und arbeitet nur lokal. Er entdeckt `AGENTS.md`,
`CLAUDE.md`, `.cursorrules`, `SKILL.md`-Dateien und MCP-Konfigurationen in den
Plattformordnern und meldet:

- Verstöße gegen die Agent-Skills-Spezifikation (fehlender Name/fehlende
  Beschreibung, ungültige Namen)
- Wahrscheinlich hartkodierte Zugangsdaten, auch in den Skripten und Referenzen,
  die ein Skill mitbringt (Werte werden nie ausgegeben, nur Zeilennummern)
- Unsichere `http://`-MCP-URLs außerhalb von localhost
- Gleichnamige Skills oder MCP-Server, deren Definitionen zwischen Plattformen
  auseinanderlaufen (Drift)
- Einen deterministischen Gesundheitswert von 0–100

## Sync: ein Playbook, jeder Agent

```bash
apb sync .                       # plan only — shows what would be written
apb sync . --apply               # write the manifest and missing platform files
apb sync . --target=codex        # write only the named target(s) this run
```

Sync normalisiert das Gefundene in das kanonische `agentplaybook.json`-Manifest
und erzeugt anschließend die Dateien, die jedem aktivierten Deployment-Ziel
fehlen:

| Ziel | Skills | MCP-Server | Anweisungen |
|---|---|---|---|
| `claude` — Claude Code / Claude Cowork | `.claude/skills/<name>/SKILL.md` | `.mcp.json` | `CLAUDE.md`, das `AGENTS.md` importiert |
| `cursor` — Cursor | `.cursor/skills/<name>/SKILL.md` | `.cursor/mcp.json` | — |
| `codex` — ChatGPT / OpenAI Codex | `.codex/skills/<name>/SKILL.md` | `.codex/config.toml` | liest `AGENTS.md` nativ |
| `copilot` — GitHub Copilot | `.github/skills/<name>/SKILL.md` | `.mcp.json` | Projektanweisungen / native Agents |
| `gemini` — Gemini CLI | `.gemini/skills/<name>/SKILL.md` | MCP-Abschnitt in `.gemini/settings.json` | `GEMINI.md` / native Agents |
| `antigravity` — Google Antigravity | `.agents/skills/<name>/SKILL.md` | — (globale Konfiguration) | — |
| `grok` — Grok Bot (xAI) | `.agents/skills/<name>/SKILL.md` | — (MCP Box des Kontos; wird gemeldet) | liest `AGENTS.md` nativ |
| `hermes` — Hermes Agent (Nous Research) | `.agents/skills/<name>/SKILL.md`, registriert in `~/.hermes/config.yaml` | `mcp_servers:` in `~/.hermes/config.yaml` | liest `AGENTS.md` nativ; Persona → `~/.hermes/SOUL.md` |

Ohne `--target` werden erkannte Plattformen automatisch aktiviert. Mit
`--target=<types>` schreibt dieser Lauf nur die genannten Ziele, nicht
zusätzlich zu den automatisch erkannten. `antigravity` und `hermes` sind
Opt-in — fügen Sie einen Eintrag zu `spec.targets` in `agentplaybook.json` hinzu:

```json
{ "id": "codex", "type": "codex", "enabled": true, "config": {} }
```

### Über Werkzeuge hinweg synchronisieren statt innerhalb eines Projekts

Die Skills der meisten Menschen liegen überhaupt nicht in einem Projekt — sie
liegen in `~/.cursor/skills`, `~/.claude/skills` oder in einem Hermes-Profil.
`--global` plant dieselbe Verteilung über diese Speicher im Home-Verzeichnis:

```bash
apb sync --global --target=claude,cursor,hermes        # plan
apb sync --global --target=claude,cursor,hermes --apply
```

Der portable Speicher für den globalen Geltungsbereich ist `~/.agents/skills`,
und das Manifest liegt in `~/.agentplaybooks/agentplaybook.json` statt direkt in
Ihrem Home-Verzeichnis. Zwei bewusste Grenzen:

- **Nur Skills und benutzerdefinierte Agents.** Eine globale MCP-Konfiguration
  enthält Zugangsdaten — einen Auth-Header, ein Token —, und sie in zwei weitere
  Dateien auf der Festplatte zu kopieren, würde das Secret verbreiten, statt das
  Problem zu beheben. Führen Sie `apb doctor --global` aus, um MCP-Drift zwischen
  Ihren Clients zu sehen und zu entscheiden, was damit geschehen soll.
- **Skills, die ein Client selbst mitliefert, bleiben außen vor**: Die verwaltete
  Sammlung von Cursor und die gebündelten Skills von Hermes sind Dateien des
  Herstellers, nicht Ihre Konfiguration. Übergeben Sie `--include-vendored`, wenn
  Sie sie wirklich haben wollen (`apb doctor --global
  --include-vendored` zeigt sie ebenfalls an).

### Diesen Rechner als Playbook veröffentlichen

```bash
apb login                    # once, per remote
apb push --global            # plan
apb push --global --apply    # create or update the workstation playbook
```

Damit werden die eigenen Skills des Rechners hochgeladen,
`~/.agentplaybooks/remote.json` wird mit diesem Playbook verknüpft, und die
MCP-Konfiguration bleibt vollständig lokal — in einer MCP-Konfiguration im
Home-Verzeichnis liegen die Auth-Header, und ein Playbook ist etwas, das Sie
teilen.

### Bereits hartkodierte Zugangsdaten übernehmen

```bash
apb secrets adopt --global                                  # plan: read-only, no vault key needed
apb secrets adopt --global --apply                          # store in the vault, change no file
apb secrets adopt --global --apply --rewrite=.cursor/mcp.json  # also replace the literal with ${VAR}
```

Der Plan nennt alle gefundenen Zugangsdaten, die Datei und den Schlüsselpfad, in
dem sie stehen, ihre Länge und ob für diesen Client dokumentiert ist, dass er
`${VAR}` auflöst — niemals den Wert selbst. `--apply` allein füllt nur den
Vault: Auf der Festplatte ändert sich nichts, sodass eine Konfiguration, die
heute funktioniert, weiter funktioniert. Ein Literal wird nur in einer Datei
ersetzt, die Sie ausdrücklich angeben.

Eine Sicherung des Originals wird bewusst nicht geschrieben: Sie wäre eine
zweite Klartextkopie der Zugangsdaten. Und sobald ein Wert auf der Festplatte
lag, sollte er rotiert werden — er kann auch in der Git-Historie, der
Shell-History und in Editor-Backups stehen. Danach kann der Wert einen Client
erreichen, ohne jemals wieder niedergeschrieben zu werden:

```bash
apb secrets run -- claude        # or: hermes chat, codex, ...
```

Sicherheitsregeln:

- Ohne explizites `--apply` bleibt alles ein Plan.
- Gleichnamige Definitionen mit unterschiedlichem Inhalt sind **Konflikte**:
  Sie werden gemeldet und übersprungen, nie überschrieben. Beheben Sie die
  Abweichung und führen Sie den Befehl erneut aus.
- Geänderte Dateien werden zuerst unter `.agentplaybooks/backups/` gesichert.
- Secret-Werte gelangen nie in das Manifest — nur Umgebungsreferenzen.
- Zeilenenden werden normalisiert (CRLF gilt als LF), damit derselbe Skill
  unter Windows, macOS und Linux denselben Digest hat. Ein Team mit gemischten
  Plattformen sieht nie Phantom-Drift durch Checkout-Unterschiede.

## Remote-Sync: Playbooks im Team teilen

```bash
export AGENTPLAYBOOKS_API_KEY=<your-user-api-key>
apb login               # verify and store the key (~/.agentplaybooks, 0600)
apb playbooks           # list playbooks your key can access
```

### Audit-Trail: exportieren und prüfen

Ein User-API-Key (oder ein Auditor-Mitwirkender mit seinem eigenen) kann die
Hash-Kette des Playbooks exportieren und prüfen. Playbook-Keys, die
Vault-Operationen ausführen, können den Trail nicht lesen. Siehe
[Auditlogs](./audit-logs.md).

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv
apb audit verify <guid>
apb audit purge <guid> --days=365 --yes

apb push --apply        # hosted records + private versioned portable backup
apb backups <guid>      # list backup revision IDs
apb pull <guid> --apply # restore the latest portable backup
apb pull <guid> --snapshot=<id> --apply # restore an earlier revision
```

Das private Backup enthält die Anweisungen, den vollständigen Skill-Baum
(einschließlich Skripten/Assets), benutzerdefinierte Agents, MCP-Referenzen und
das Manifest. Es ist unveränderlich, überdauert das Löschen des
Playbook-Datensatzes und ist für den Eigentümer per GUID wiederherstellbar.
Vault-Werte werden nie hineingeholt; prüfen Sie beliebige Skill-Assets auf
eingebettete Zugangsdaten. Die separaten Skill- und MCP-Datensätze des
gehosteten Playbooks bleiben für die Live-Nutzung verfügbar:

- **Lokal → gehostet** (`push`): Die Anweisungsdatei des Projekts, die Skills
  und MCP-Server-Definitionen aus jedem Plattformordner sowie das kanonische
  Manifest werden in das verknüpfte (oder ein neues) Playbook hochgeladen.
  Liegen mehrere Anweisungsdateien im Projektwurzelverzeichnis, hat `AGENTS.md`
  Vorrang; widersprechen sie sich untereinander, ist das ein Konflikt, und
  verschachtelte Anweisungsdateien bleiben lokal, weil sie ein Unterverzeichnis
  und nicht das Projekt betreffen. Für die Verbindung selbst (command, args,
  env, url, headers) sind die lokalen Dateien maßgeblich; Federation-
  Einstellungen, die es nur auf der gehosteten Seite gibt — Timeouts, Auth,
  Zugriff, kuratierte Werkzeuglisten, Beschreibungen —, bleiben erhalten und
  werden nicht überschrieben. Remote-Einträge, die lokal nicht mehr existieren,
  bleiben unberührt.
- **Gehostet → lokal** (`pull` + `sync --apply`): Ein Snapshot stellt die
  portablen Dateien in `AGENTS.md` und `.agents/` wieder her, anschließend
  verteilt Sync sie auf die aktivierten Plattformen. Bestehende abweichende
  Dateien sind Konflikte und werden nie stillschweigend überschrieben. Ältere
  Playbooks ohne Snapshot greifen auf ihre bisherigen Anweisungen, ihren
  SKILL.md-Inhalt und ihre MCP-Server-Datensätze zurück.

`push` verweigert einen unvollständigen Upload, wenn Quelldefinitionen in
Konflikt stehen. Das Backup ist auf 1.000 Dateien, insgesamt 4 MiB und 1 MiB pro
Datei begrenzt. Den genauen Umfang und die Plattformgrenzen finden Sie unter
[Plattformübergreifende Agent-Backups](/docs/portable-agent-backups); lokale
Überschreibungen, Hooks, Berechtigungseinstellungen und Worktrees sind bewusst
nicht portabel.

Claude Code liest `CLAUDE.md` und nicht `AGENTS.md`, unterstützt aber
`@`-Importe. Das Ziel `claude` kopiert Ihre Anweisungen daher nicht, sondern
schreibt eine `CLAUDE.md`, die `@AGENTS.md` enthält. Eine einzige Quelle der
Wahrheit — nichts kann auseinanderlaufen. Existiert bereits eine `CLAUDE.md`
ohne diesen Import, meldet `sync` das, statt Ihre Datei umzuschreiben.

Auf einem frischen Rechner ist der portable Speicher das Einzige auf der
Festplatte, und er ist kein Deployment-Ziel — es würde also nichts geschrieben.
Aktivieren Sie die Werkzeuge, die Sie haben:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

Ist kein Ziel aktiviert, listet `sync` außerdem die Agent-Werkzeuge auf, die es
für Ihren Benutzer erkennt — so wissen Sie, was Sie übergeben müssen.

OpenAPI-Federation-Server sind eine rein gehostete Fähigkeit ohne lokales
Client-Äquivalent; `pull` meldet sie, statt eine halb übersetzte Konfiguration
zu schreiben. Secret-Werte bewegen sich in keiner der beiden Richtungen — siehe
unten. Für selbst gehostete Deployments verwenden Sie `--url=<base>` oder
`AGENTPLAYBOOKS_URL`.

## Export: ein Playbook, ein Hermes-Bot

Ein Hermes-Agent-Bot ist ein Profil: mit eigener Persona, eigenen Skills, eigenem
Modell, eigener Memory und eigenem Verlauf. Hermes installiert und aktualisiert
ein solches Profil aus einem Verzeichnis oder einer Git-URL, daher schreibt
`export hermes` dieses Verzeichnis aus einem Playbook, statt einen zweiten
Auslieferungsmechanismus zu erfinden.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

Im Verzeichnis landen `distribution.yaml`, `SOUL.md` aus der Persona des
Playbooks und `skills/<name>/` mit der `SKILL.md` jedes Skills samt den Dateien,
die er mitbringt. Nichts wird heruntergeladen: Die Quelle ist das, was `pull`
bereits geschrieben hat, sodass dasselbe Projekt offline dieselbe Distribution
erzeugt.

**Der vierte Befehl ist nicht optional.** Anders als `hermes profile create`
kopiert `profile install` keine `config.yaml`, sodass ein aus einer Distribution
installierter Bot keine Provider und kein Modell hat und auf nichts antworten
kann. `sync --profile=<bot>` befüllt die Konfiguration des Bots aus der
Konfiguration der Installation und führt die MCP-Server des Playbooks darin
zusammen. Der Plan weist darauf hin, wenn er eine Konfiguration befüllt, statt
stillschweigend eine ganze Konfiguration zu kopieren.

Eine Distribution bringt bewusst keine eigene `config.yaml` mit. `profile
install` ersetzt diese Datei, statt sie zusammenzuführen; eine mitgelieferte
Datei würde also die Provider überschreiben, für die der Rechner konfiguriert
ist, und das Modell des Bots auf den Stand zum Exportzeitpunkt festnageln.
Welches Modell ein Bot verwendet, ist eine lokale Entscheidung, und es pro Bot
ändern zu können, ist der Hauptgrund, überhaupt einen zu haben.

Um eine spätere Änderung zu übernehmen, führen Sie `pull` und `export hermes`
erneut aus und anschließend:

```bash
hermes profile update research
```

Die Dateien der Distribution werden ersetzt; die Sitzungen, Erinnerungen, die
`.env` und die Konfiguration des Bots bleiben unberührt. Das Manifest deklariert
nur, was der Export tatsächlich ausliefert, sodass ein Playbook ohne Persona
keine `SOUL.md` beansprucht und ein Update keine von Hand geschriebene
`SOUL.md` löschen kann.

Weil der Bot ein Playbook ist, teilt man mit dem Playbook auch den Bot. Eine
Kollegin oder ein Kollege, die bzw. der eine Einladung zur Zusammenarbeit
annimmt, führt dieselben vier Befehle aus und hat denselben Agent — mit eigener
Memory und eigenem Verlauf.

## Auf welchem Playbook ein Befehl arbeitet

Das Arbeitsverzeichnis entscheidet. `pull --apply` und `push` schreiben
`.agentplaybooks/remote.json` in das Projektwurzelverzeichnis, und jeder Befehl,
der mit einem Playbook spricht, liest die GUID von dort:

```bash
apb secrets status                     # the playbook linked to this directory
apb secrets status ../other-project    # the playbook linked to that directory
apb secrets status --playbook=<guid>   # ignore the link, name the playbook
```

Die Zugangsdaten werden getrennt aufgelöst, und niemals aus der
Verknüpfungsdatei: `AGENTPLAYBOOKS_PLAYBOOK_KEY`, falls gesetzt, andernfalls der
auf ein Playbook beschränkte Schlüssel, den `secrets login` für diesen Server und
diese GUID gespeichert hat. Ein Rechner kann Schlüssel für mehrere Playbooks
halten, ohne dass sie austauschbar sind, und eine Verknüpfung zu einem Playbook,
für das Sie keinen Schlüssel haben, ist ein Fehler, der den auszuführenden
Befehl nennt.

Schreibende Befehle nennen zuerst ihr Ziel. Sich um ein Verzeichnis zu
vertun, ist ein leichter Fehler, und Zugangsdaten im falschen Vault sind mühsam
zu korrigieren.

## Secrets: Kein Klartextwert berührt jemals die Festplatte

Für die manuelle Eingabe lassen Sie den Agent den
[Upload-Helfer mit verdeckter Eingabe](./secure-secret-input.md) vorbereiten und
führen ihn in Ihrem eigenen Terminal aus. Er sendet den Wert direkt an den
gewählten Vault, ohne dass dieser durch den Chat oder durch Werkzeugargumente des
Agents läuft, und verweigert sichtbare Eingaben und Umleitungen. Verwenden Sie
die Vault-Weboberfläche, wenn eine lokale Ausführung nicht möglich ist.

```bash
apb secrets login <guid>     # a playbook-scoped key, stored 0600
apb secrets status           # what's needed vs in the vault vs in this shell
pass show deploy/api | apb secrets push DEPLOY_API_KEY
apb secrets run -- npm run deploy
```

- **`status`** gibt ausschließlich Namen und Zustand aus: vom Playbook benötigt,
  im Vault vorhanden, vom Eigentümer als offenlegbar markiert, in Ihrer Shell
  bereits gesetzt. Niemals einen Wert.
- **`push`** nimmt den Wert von stdin oder aus `--from-env=<VAR>` — nie aus einem
  Kommandozeilenargument, denn argv landet in der Shell-History und in der
  Prozessliste. Der Befehl zeigt den Namen, das Ziel-Playbook und die
  Zeichenanzahl und verlangt dann, dass Sie `yes` eintippen. Ein bestehendes
  Secret wird an Ort und Stelle rotiert; das Offenlegungs-Flag des Eigentümers,
  die Host-Allowlist, die Kategorie und das Ablaufdatum bleiben unberührt.
- **`run`** holt die deklarierten Secrets in den Arbeitsspeicher, injiziert sie
  in einen einzigen Kindprozess und beendet sich. Nichts wird irgendwohin
  geschrieben. Secrets, die der Eigentümer nicht als offenlegbar markiert hat,
  bleiben im Vault und werden als übersprungen gemeldet.
- Diese Befehle verwenden einen **auf ein Playbook beschränkten** API-Key statt
  Ihres kontoweiten Schlüssels; damit sind die Zugangsdaten, die Secrets
  erreichen können, auf ein einziges Playbook begrenzt. Mit
  `AGENTPLAYBOOKS_PLAYBOOK_KEY` müssen Sie ihn gar nicht speichern.

Spricht Ihr Agent mit dem gehosteten Playbook als MCP-Server, brauchen Sie davon
nichts: Das Werkzeug `use_secret` lässt die Plattform die Zugangsdaten
serverseitig injizieren, sodass der Wert auch nicht in den Kontext des Agents
gelangt.

### Einen OAuth-Anbieter verbinden

Manche Verbindungen werden autorisiert statt eingefügt: Sie brauchen ein
Refresh-Token, und das erste kann nur ein Browser beschaffen. Genau das erledigt
`auth` einmalig.

```bash
apb secrets push GOOGLE_CLIENT_SECRET   # the exchange needs it
apb auth gmail
```

Es führt Authorization Code + PKCE gegen eine Loopback-Weiterleitung aus und
übergibt den Code dann dem Server, der den Austausch durchführt und das
Refresh-Token direkt in den Vault schreibt. Weder das Client-Secret noch das
Refresh-Token berührt diesen Rechner.

`client_id` ist kein Secret — sie steht in der Authorize-URL, die Ihr Browser
öffnet — und liegt daher als literaler Wert in
`transport_config.auth.client_id` des MCP-Servers, wo auch die Federation sie
liest. `auth` liest dasselbe Feld, sie muss also nicht übergeben werden;
`--client-id=…` und `AGENTPLAYBOOKS_OAUTH_CLIENT_ID` überschreiben sie. Alle
Details unter [Federated MCP & OpenAPI Tools](./mcp-federation.md).

## Das Playbook trägt den Vertrag, nicht die Zugangsdaten

Ein Playbook benennt, welche Zugangsdaten es braucht; die Werte bleiben dort,
wo sie hingehören. `sync` sammelt jede Umgebungsreferenz, die es in Ihrer
MCP-Konfiguration findet (`${VAR}`, `$VAR`, `env:VAR`), in `spec.secrets`:

```json
"secrets": [
  { "name": "DEPLOY_API_KEY", "ref": "env:DEPLOY_API_KEY", "required": true }
]
```

Das macht das Playbook portabel und selbstbeschreibend: Wer im Team es zieht,
weiß genau, welche Variablen zu setzen sind, ohne dass jemals jemand einen
Schlüssel übertragen hat. Bearbeiten Sie einen Eintrag — etwa um ihn auf einen
Vault zu richten oder als optional zu markieren —, bleibt Ihre Version beim
nächsten Sync erhalten. Literale Zugangsdaten werden nie in das Manifest
geschrieben und nie hochgeladen; `doctor` meldet sie, und `push` verweigert die
Ausführung, bis sie durch Referenzen ersetzt sind.

## Connect: das Playbook selbst erreichen, nicht eine Kopie davon

`sync` und `pull` bewegen den *Inhalt* eines Playbooks in die Dateien, die Ihre
Werkzeuge lesen. `connect` geht die andere Richtung: Es richtet ein Werkzeug auf
den eigenen MCP-Endpunkt des Playbooks, sodass Memory, Skills und jedes
föderierte Werkzeug live über eine einzige Verbindung ankommen.

```bash
agentplaybooks connect 011d8a7fa0ec4016 --target=claude --name=apbks-dev --apply
```

Geschrieben wird dieser Eintrag und sonst nichts:

```json
{
  "mcpServers": {
    "apbks-dev": {
      "type": "http",
      "url": "https://agentplaybooks.ai/api/mcp/011d8a7fa0ec4016",
      "headers": { "X-API-Key": "${APBKS_KEY_APBKS_DEV}" }
    }
  }
}
```

Der Schlüssel wird nie geschrieben — die Konfiguration enthält die Referenz,
und das Werkzeug löst sie beim Start auf. Zwei Details, die man kennen sollte,
weil beide stumm scheitern:

- **Setzen Sie die Variable, bevor Sie das Werkzeug starten.** Eine nachträglich
  hinzugefügte Variable ist für einen bereits laufenden Prozess unsichtbar, und
  von innen ist das von einem abgelehnten Schlüssel nicht zu unterscheiden: Die
  Verbindung wird aufgebaut, keine Werkzeuge erscheinen, und das Aktualisieren
  schlägt fehl.
- **Die Zugangsdaten gehen standardmäßig in `X-API-Key`**, nicht in
  `Authorization`. Ein Client kann `Authorization` für seine eigene
  Authentifizierung reservieren und ohne jede Meldung verwerfen, was Sie dort
  eintragen. Der Endpunkt akzeptiert beide Header; verwenden Sie
  `--key-header=Authorization`, wenn Ihnen das lieber ist.

## Claude-Code- & Claude-Cowork-Plugin

Der Marketplace des Repositorys installiert das AgentPlaybooks-Plugin für
Claude: den Konto-MCP-Connector (OAuth, kein Key), einen Playbooks-Skill sowie
`/agentplaybooks:doctor` und `:sync`, die diese CLI über ein fixiertes `npx`
ausführen. Es funktioniert im claude.ai-Chat und in Cowork ebenso wie in Claude
Code — auf claude.ai fügen Sie es unter **Customize → Plugins → Add marketplace**
hinzu. Siehe [AgentPlaybooks in Claude](/docs/claude). In Claude Code:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Nach der Installation können Sie Claude etwa *„prüfe meine
Agent-Konfiguration“* oder *„mach meine Claude-Skills in Cursor und ChatGPT
verfügbar“* bitten — der Skill kennt den sicheren Ablauf (erst planen, nach
Ihrer Freigabe anwenden).

## Weitere Plattformen

- **ChatGPT / Codex**: Skills landen in `.codex/skills/`, MCP-Server in
  `.codex/config.toml` — die Codex-CLI und der Coding-Agent von ChatGPT
  übernehmen sie automatisch.
- **Google Antigravity**: liest Projekt-Skills aus `.agents/skills/`, also genau
  aus dem portablen Speicher von AgentPlaybooks — ein gezogenes Playbook ist ohne
  Zusatzschritt Antigravity-bereit.
- **Grok Bot (xAI)**: findet Skills über eine feste Liste von Wurzeln, die den
  portablen Speicher `.agents/skills/` bereits enthält (neben `.claude/skills/`,
  `.codex/skills/` und `.cursor/skills/`), und sein Systemprompt lädt
  `AGENTS.md` direkt — ein synchronisiertes Projekt ist also ohne Brückendatei
  Grok-bereit. Die **Ausnahme sind MCP-Server**: Grok Bot speichert in
  `~/.grokbot/settings.json` nur ein Array von Server-*IDs* (`mcpBoxServers`),
  während die Definitionen in der MCP Box Ihres Kontos liegen; keine Projektdatei
  kann sie also bereitstellen. `sync` meldet die Server, die es nicht ausliefern
  konnte, statt sie stillschweigend fallen zu lassen. Der Weg darum herum ist ein
  einziger Eintrag, einmalig: Fügen Sie den eigenen MCP-Endpunkt des Playbooks
  (`POST /api/mcp/<guid>`) zur Box hinzu, und seine Skills, Memory, Canvas und
  `use_secret` erreichen jede Grok-Bot-Sitzung ohne weitere Einrichtung pro
  Server.
- **Hermes Agent**: Alles für ein Profil liegt in `~/.hermes` (oder
  `$HERMES_HOME`). Statt Skills in dieses Profil zu kopieren, registriert Sync den
  portablen Speicher unter `skills.external_dirs` in `~/.hermes/config.yaml`,
  sodass Hermes sie dort liest, wo sie liegen — nichts wird dupliziert, und das
  nächste `pull` wirkt ohne weiteren Sync. Bei Namensgleichheit haben die eigenen
  Skills von Hermes in `~/.hermes/skills/` Vorrang. MCP-Server werden in dieselbe
  `config.yaml` eingefügt (Kommentare und fremde Einstellungen bleiben erhalten),
  und eine gezogene Persona wird zu `~/.hermes/SOUL.md` — eine vorhandene wird nie
  überschrieben, da Hermes dort beim ersten Start eine Standarddatei anlegt.
  Anweisungen liest Hermes nativ aus `AGENTS.md`, lädt aber nur die *erste*
  Projektkontextdatei, die es findet (`.hermes.md` → `AGENTS.md` → `CLAUDE.md` →
  `.cursorrules`); eine `.hermes.md`, die `AGENTS.md` verdeckt, wird daher als
  Konflikt gemeldet.
  Skills öffentlicher Playbooks lassen sich auch direkt aus dem Web installieren:
  `hermes skills install well-known:https://agentplaybooks.ai/playbooks/<guid>/.well-known/skills/<name>`.
  Um aus einem Playbook einen *Bot* statt eines Teils des Hauptprofils zu machen,
  siehe `export hermes` unten.
- **Cursor**: Skills in `.cursor/skills/`, MCP-Server in `.cursor/mcp.json`.
