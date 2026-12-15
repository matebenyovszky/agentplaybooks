# Plattformübergreifende Backups der KI-Agent-Konfiguration

AgentPlaybooks verbindet unterstützte KI-Coding-Agents über einen portablen Arbeitssatz. Die CLI prüft die lokale Konfiguration mit `apb doctor`, normalisiert sie mit `apb sync` und speichert eine unveränderliche, private Backup-Revision, wenn Sie `apb push` ausführen. Auf einem anderen Rechner stellt `apb pull` diesen Arbeitssatz wieder her, und `apb sync --target=... --apply` erzeugt die Dateien, die jeder Client erwartet.

Das ist nützlich für **KI-Agent-Migration**, **Backups von Agent Skills**, **Portabilität benutzerdefinierter Agents** und **Wiederherstellung von MCP-Konfigurationen**. Es ist eine praktische Brücke für das gemeinsame Konfigurationsmodell – kein Versprechen, dass sich jede herstellerspezifische Funktion überall identisch verhält.

## Was wird gesichert?

Jeder portable Snapshot enthält:

- Die gewählte Projekt-Anweisungsdatei als `AGENTS.md` und das Manifest `agentplaybook.json`.
- Vollständige Agent-Skills-Verzeichnisse, einschließlich `SKILL.md`, Skripten, Referenzen und binären Assets.
- Portable benutzerdefinierte Agents, einschließlich ihrer gemeinsamen Prompt-Felder und unterstützter herstellerspezifischer Erweiterungen.
- MCP-Server-Definitionen und Secret-**Referenzen** wie `${DOCS_TOKEN}`; die CLI ruft keine Vault-Werte ab.
- Die optionale portable Persona-Datei.

Das Backup wird nach Playbook-GUID versioniert und bleibt für den Eigentümer verfügbar, auch wenn der Playbook-Datensatz gelöscht wird. Ein Snapshot ist privat, selbst wenn das Playbook selbst öffentlich ist. Der Server prüft vor dem Speichern Pfade, Prüfsummen, Grenzen für Dateianzahl und Größe sowie offensichtliche literale Zugangsdaten. Derzeit liegt die Grenze bei 1.000 Dateien, insgesamt 4 MiB und 1 MiB pro Datei.

Die Erkennung von Zugangsdaten ist bei beliebigen Skill-Assets zwangsläufig heuristisch. Prüfen Sie vor dem Push den Upload-Plan und die Dateien in einem Skill; legen Sie keine Secrets in Skill-Ressourcen ab.

`CLAUDE.local.md`, `settings.local.json`, Berechtigungseinstellungen, Hooks, Worktrees und beliebige Anwendungsdaten liegen bewusst außerhalb dieses portablen Backups. Ein gehosteter OpenAPI-Federation-Server und eine kontoverwaltete MCP-Verbindung einer Plattform haben möglicherweise keine Entsprechung als lokale Datei.

## Sichern, prüfen und wiederherstellen

```bash
apb doctor . --strict
apb push .                 # review the upload plan
apb push . --apply         # hosted records + private portable snapshot
apb backups PLAYBOOK_GUID  # list backup revision IDs

apb pull PLAYBOOK_GUID ../recovered --apply
apb sync ../recovered --target=claude,cursor,codex,copilot,gemini --apply

# Restore an earlier revision without overwriting different local files:
apb pull PLAYBOOK_GUID ../older --snapshot=SNAPSHOT_ID --apply
```

`push` verweigert das Anwenden eines unvollständigen Backups, wenn Definitionen in Konflikt stehen. `pull` erstellt fehlende Dateien und meldet abweichende vorhandene Dateien als Konflikte. Es überschreibt sie nicht stillschweigend. Wurde ein Playbook gelöscht, kann sein Eigentümer das neueste Backup weiterhin über die GUID wiederherstellen und das wiederhergestellte Projekt anschließend in ein neues Playbook pushen.

Die privaten Snapshots ergänzen die Live-Skills und MCP-Werkzeuge des gehosteten Playbooks. Sie ersetzen weder Ihr Git-Repository noch sind sie ein Backup des Secret-Vaults. Bewahren Sie den API-Key sicher auf; für die Wiederherstellung ist dasselbe Konto erforderlich.

## Welche Agent-Plattformen werden unterstützt?

Die lokalen `sync`-Adapter decken Claude Code, Cursor, OpenAI Codex, GitHub Copilot, Gemini CLI, Google Antigravity, Grok Bot und Hermes Agent ab. Import/Export im Format Agent Plugins 1.0 ist ein separater Paketweg für portable Skills und MCP-Server. Benutzerdefinierte Agents werden über die Erweiterung von AgentPlaybooks transportiert und in die nativen Formate der unterstützten Clients überführt.

Die gemeinsamen Felder können plattformübergreifend übertragen werden; reine Client-Felder bleiben erhalten, wo sie darstellbar sind, und nicht unterstützte Funktionen werden gemeldet. Beispielsweise wird die Konto-MCP-Box von Grok Bot nicht über eine Projektdatei bereitgestellt. Wenn Sie nach der Wiederherstellung `apb doctor` ausführen, wird verbleibender Drift angezeigt. Die genauen Dateizuordnungen finden Sie unter [CLI & Editor-Plugins](/docs/cli) und [Plattform-Integrationen](/docs/platform-integrations).

## Verbessert dies die Sichtbarkeit in der KI-Suche?

Diese Seite verwendet beschreibende Begriffe wie *plattformübergreifende KI-Agent-Konfiguration*, *portable Agent Skills*, *Kompatibilität mit Agent Plugins* und *Sicherung und Wiederherstellung von KI-Agents*, damit Menschen und Suchsysteme die Funktion verstehen können. Sie erfordert keinen AEO/GEO-Trick und keine spezielle Datei nur für KI; das Hauptziel ist eine genaue, crawlbare und hilfreiche Dokumentation.
