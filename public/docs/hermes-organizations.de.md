# Hermes für Organisationen

Betreiben Sie einen Hermes Agent pro Mitarbeiterin bzw. Mitarbeiter und verwalten
Sie zentral, was gemeinsam genutzt wird. Ein **Bundle-Playbook** enthält die
Grundausstattung der Organisation: LLM-Provider, MCP-Server, Skills, die zu
installierenden Bots und das geteilte Wissen, das gelesen werden soll.
`apb hermes sync` wendet es auf einen Rechner an. Jeder Bot ist ein eigenes
Playbook.

Dieser Leitfaden behandelt den Auslieferungsmechanismus. Zur Memory selbst siehe
[Hermes-Memory-Provider](./hermes-memory.md).

## Die Bausteine

| Playbook | Sichtbarkeit | Enthält |
|---|---|---|
| Bundle (eines pro Organisation) | nicht gelistet auf einer Intranet-Instanz | `config.hermes`, Skills der Organisation |
| Eines pro Bot | nicht gelistet | Persona, Anweisungen, Skills, MCP-Server |
| Geteiltes Wissen | nicht gelistet | kuratierte Erinnerungen: nur Prinzipien und Methoden |
| Eines pro Mitarbeiterin/Mitarbeiter | **privat** | die Memory dieser Person |

Bundle- und Bot-Playbooks werden über den Agent-Endpunkt gelesen
(`GET /api/playbooks/<guid>?format=json`). Er antwortet für öffentliche und nicht
gelistete Playbooks anonym, sodass auf einer Instanz, die nur aus dem Intranet
erreichbar ist, niemand im Unternehmen Zugangsdaten braucht, um die
Grundausstattung zu erhalten. Legen Sie nichts Geheimes in ein Bundle: Seine
`config` ist für alle lesbar, die die Instanz erreichen können.

## `config.hermes`

Setzen Sie es im Feld `config` des Bundle-Playbooks. Jeder Schlüssel ist optional.

```json
{
  "hermes": {
    "managed": {
      "providers": {
        "local": { "name": "Local Ollama", "base_url": "http://llm.intranet:11434/v1",
                   "api_key": "no-auth", "models": ["qwen3.8:27b"], "discover_models": false }
      },
      "mcp_servers": { "sql": { "url": "http://sql-mcp.intranet:8006/mcp", "timeout": 120 } }
    },
    "defaults": { "model": { "default": "qwen3.8:27b", "provider": "local" } },
    "env": { "MSGRAPH_CLIENT_ID": "00000000-0000-0000-0000-000000000000" },
    "bots": ["<bot-playbook-guid>"],
    "shared_memory": ["<shared-knowledge-guid>"]
  }
}
```

| Schlüssel | Wird zu |
|---|---|
| `managed` | Dem **verwalteten Bereich** (Managed Scope) von Hermes (`config.yaml` im verwalteten Verzeichnis). Fixiert: Hermes und seine Desktop-App können diese Schlüssel nicht ändern. |
| `defaults` | Wird in die eigene `config.yaml` jedes Profils übernommen, nur wo der Schlüssel nicht gesetzt ist. Benutzer können weiterhin ein anderes Standardmodell wählen. |
| `env` | Der verwalteten `.env`, die Hermes zuletzt lädt. Einzeilige, nicht geheime Werte. |
| `bots` | Bot-Playbooks, die jeweils als Hermes-Profil installiert werden. |
| `shared_memory` | Schreibgeschützte geteilte Quellen für den Memory-Provider. |
| `secrets` | Namen von Secrets im eigenen Vault des Bundles, zum Beispiel `["PROVIDER_API_KEY"]`. Der Sync liest ihre Werte mit `--key-env` und schreibt sie in die verwaltete `.env`. Im Bundle stehen nur Namen. |
| `plugins` | Hermes-Plugins, die in jedes synchronisierte Profil installiert werden, dem sie fehlen: Katalognamen (`"agentplaybooks-tools"`) oder `{ "name", "source", "ref" }` mit einem 40-stelligen Commit. `agentplaybooks-memory` wird stattdessen über `--memory` installiert. |

Ein Bot-Playbook kann `config.hermes.profile_name` setzen. Andernfalls wird der
Profilname aus dem Namen des Playbooks abgeleitet, in Kleinbuchstaben und ohne
Akzente. Es kann außerdem `config.hermes.version` setzen.

## Einen Rechner synchronisieren

```bash
apb hermes sync <bundle-guid> --url=https://agents.example.org \
  --managed-dir="%LOCALAPPDATA%\example\hermes-managed" \
  --memory=<personal-memory-guid> --apply
```

Ohne `--apply` zeigt der Befehl nur seinen Plan an. Mit `--apply`:

1. Schreibt er `config.yaml` und `.env` in das verwaltete Verzeichnis. Die Skills
   des Bundles kommen nach `skills/`, das als `skills.external_dirs` fixiert ist.
2. Schreibt er jeden Bot als Profil-Distribution unter `bots/<name>/`. Hermes
   installiert sie mit `hermes profile install` oder, sobald sie existiert, mit
   `hermes profile update`. Ein gleichnamiges Profil, das nicht aus einer
   Distribution installiert wurde, bleibt unberührt.
3. Führt er `defaults` sowie die eigenen MCP-Server eines Bots in die
   `config.yaml` jedes Profils zusammen, wo sie nicht gesetzt sind.
4. Konfiguriert er mit `--memory` den Memory-Provider in jedem dieser Profile:
   das persönliche Playbook sowie `shared_memory`. Er liest den persönlichen
   Schlüssel einmalig aus `AGENTPLAYBOOKS_MEMORY_API_KEY` und bewahrt ihn in der
   verwalteten `.env` auf.
5. Zeichnet er `state.json` auf: Bundle, Zeitpunkt, Skills, Bots und etwaige
   Fehler.

Zugangsdaten stammen nie aus der Konfiguration des Bundles. Bewahren Sie
gemeinsam genutzte im Vault des Bundles auf und führen Sie ihre Namen in
`config.hermes.secrets` auf: Jeder Sync liest sie mit dem Schlüssel aus
`--key-env`, sodass ein rotierter Wert jeden Rechner bei dessen nächstem Sync
erreicht. Dafür ist ein Key mit `secrets:read` nötig: ein User-Key des
Bundle-Eigentümers oder eines Editors oder ein Key des Bundle-Playbooks, und
jedes Secret muss die Offenlegung per API-Key erlauben. Ein Secret, das nicht
gelesen werden kann, behält seinen bisherigen Wert, und der Sync nennt den Grund;
eines, das das Bundle nicht mehr aufführt, wird entfernt. Ein Vault-Secret hat
außerdem Vorrang vor demselben Namen in `--env-file`.

Übergeben Sie andere Zugangsdaten mit
`--env-file=<file>`: einer `KEY=VALUE`-Datei, die nur die vorgesehenen Personen
lesen können, zum Beispiel auf einer geschützten Freigabe. Ihre Werte gelangen in
die verwaltete `.env` und bleiben dort für spätere Syncs erhalten, auch wenn die
Datei nicht erreichbar ist. Ein Schlüssel, den das `env` des Bundles früher
gesetzt hat und jetzt nicht mehr setzt, wird entfernt.

Private Bundle- und Bot-Playbooks werden mit einem API-Key gelesen:
`--key-env=<VAR>` nennt die Umgebungsvariable, die ihn enthält. Verwenden Sie
einen User-Key (`playbooks:read`) einer Person, mit der die Playbooks geteilt
sind, oder einen Key des Playbooks, der alles davon lesen darf (`playbooks:read`,
`personas:read`, `skills:read`). Derselbe Key liest das Bundle und jeden Bot,
daher funktioniert ein Playbook-Key nur für ein Bundle ohne Bots. Der Key wird
bei jedem Lesevorgang mitgesendet und nie in das verwaltete Verzeichnis
geschrieben; ein geplanter Sync braucht ihn jedes Mal in seiner Umgebung.

Hermes liest die verwaltete Ebene nur, wenn `HERMES_MANAGED_DIR` auf das
verwaltete Verzeichnis zeigt. Setzen Sie die Variable einmalig als
Benutzer-Umgebungsvariable in Ihrem Installer. Auf einer Intranet-Instanz ohne
TLS ergänzen Sie `--allow-insecure-http`; siehe [Self-Hosting](./self-hosting.md).

Führen Sie denselben Befehl aus einer geplanten Aufgabe aus, zum Beispiel bei der
Anmeldung und täglich. So bleibt jeder Rechner auf dem aktuellen Bundle. Ein
Bot-Update berührt nie die Sitzungen oder Erinnerungen des Bots.

## Lernen, ohne Fälle preiszugeben

Hermes lernt lokal weiter. Seine eigene `MEMORY.md` und das private Playbook der
Mitarbeiterin bzw. des Mitarbeiters dürfen Falldetails enthalten. Geteiltes Wissen
wird davon getrennt gehalten:

- Jedes Profil liest das Playbook mit dem geteilten Wissen. Es kann nicht hinein
  schreiben.
- Erkenntnisse gelangen nur über eine Prüfung hinein. Eine Person schlägt ein
  verallgemeinertes Prinzip oder eine Methode vor, ohne Namen, Aktenzeichen oder
  Dokumentinhalte. Eine Kuratorin oder ein Kurator prüft den Vorschlag und
  übernimmt ihn.
- Nichts wird automatisch übernommen.

## Grenzen dieser Version

- Ein verwaltetes Verzeichnis auf Benutzerebene ist nur empfehlend: Die
  Mitarbeiterin bzw. der Mitarbeiter kann es bearbeiten. Echte Durchsetzung
  erfordert ein `HERMES_MANAGED_DIR` auf Rechnerebene, das Benutzer nur lesen
  können und das Ihre Geräteverwaltung setzt.
- Ohne `--key-env` müssen Bundle- und Bot-Playbooks öffentlich oder nicht
  gelistet sein. Eine Sichtbarkeit nur innerhalb der Organisation ist geplant.
- Jede Mitarbeiterin bzw. jeder Mitarbeiter erstellt das eigene private
  Memory-Playbook und dessen Key einmalig in der Web-App.
