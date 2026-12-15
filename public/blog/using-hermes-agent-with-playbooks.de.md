---
title: Hermes Agent mit AgentPlaybooks verwenden
description: Hermes Agent ist ein MIT-lizenzierter, selbst gehosteter persönlicher Agent von Nous Research. So wird ein Playbook zu seinen Skills, seinen MCP-Servern und seiner Identität — und so steuern Sie, wonach er zuerst greift.
date: 2026-06-15
author: Mate Benyovszky
---

# Hermes Agent mit AgentPlaybooks verwenden

**Hermes Agent** ist der quelloffene (MIT) persönliche Agent von Nous Research. Ein einziger Agent-Kern
läuft hinter einer CLI, einer TUI, einer Electron-Desktop-App und einem Messaging-Gateway für
Telegram, Discord, Slack und rund zwanzig weitere Plattformen. Alles, was er weiß,
liegt in einem einzigen Profilverzeichnis — `~/.hermes` oder `$HERMES_HOME`, wenn Sie
mehrere Profile betreiben. Modellaufrufe und konfigurierte entfernte Integrationen, einschließlich
MCP-Servern und Memory-Providern, können Daten an ihre Dienste senden.

> **Update September 2026:** AgentPlaybooks enthält jetzt einen nativen
> Memory-Provider für Hermes. Lesen Sie [Geben Sie Hermes eine Memory, die Sie einsehen und teilen können](/blog/hermes-native-memory)
> und den [Einrichtungsleitfaden](/docs/hermes-memory). Der Provider ist im
> Hermes-Plugin-Katalog als `agentplaybooks` verfügbar.

> **Update August 2026:** Hermes Agent enthält jetzt einen profilbasierten Bot Mode mit
> dauerhaften Bots, Routinen, Gruppenchats, Peers über mehrere Rechner hinweg, Agent Skills
> und MCP. Die aktuelle Übersicht der Fähigkeiten und unseren Plan für das Profil-Deployment finden Sie in
> [Ihr Bot ist nicht Ihr Agent](/blog/your-bot-is-not-your-agent) und im
> [Leitfaden für portable Bot-Teams](/docs/bot-platform-integrations).

> **Zwei verschiedene Dinge heißen Hermes.** In diesem Beitrag geht es um *Hermes Agent*,
> den Client, den Sie installieren. Die *Hermes*-Modelle (Hermes 3, Hermes 4) sind ein separates
> Release von Nous Research; Sie können eines davon als Modell hinter jedem MCP-fähigen
> Client betreiben, auch hinter diesem, aber das ist eine Modellwahl und nicht das, was ein
> Playbook portabel macht.

Genau diese Profilstruktur synchronisiert AgentPlaybooks:

| Was ein Playbook enthält | Wo Hermes Agent es liest |
|---|---|
| Persona | `~/.hermes/SOUL.md` — Slot #1 des System-Prompts |
| Projektanweisungen | `AGENTS.md` im Projekt (nativ gelesen) |
| Agent Skills | `~/.hermes/skills/` sowie jedes Verzeichnis in `skills.external_dirs` |
| MCP-Server | `mcp_servers:` in `~/.hermes/config.yaml` |

## Ein Playbook in ein Hermes-Profil synchronisieren

Ziehen Sie das Playbook und übergeben Sie es dann an Hermes:

```bash
apb pull <playbook-guid> --apply
apb sync --target=hermes --apply
```

Der Plan zeigt Ihnen genau, was passiert, bevor irgendetwas geschrieben wird. Drei Dinge
sollten Sie über das hermes-Ziel wissen:

**Skills werden registriert, nicht kopiert.** Statt jeden Skill nach
`~/.hermes/skills/` zu duplizieren, fügt sync den portablen Speicher des Projekts zu
`skills.external_dirs` in `config.yaml` hinzu. Hermes liest die Skills dann dort, wo sie
bereits liegen. Nichts wird dupliziert, also kann nichts auseinanderdriften; das nächste `apb pull`
ist sofort wirksam, ohne zweiten Sync.

**MCP-Server werden in `config.yaml` zusammengeführt.** Das Dokument wird bearbeitet statt
neu erzeugt, sodass Ihre Kommentare, die Reihenfolge der Schlüssel und jede nicht betroffene Einstellung erhalten bleiben. Ein
Server, der bereits mit einer anderen Definition existiert, wird als Konflikt gemeldet
und in Ruhe gelassen — sync überschreibt nie eine Verbindung, die Sie von Hand konfiguriert haben.

**Die Persona wird zu `SOUL.md`.** Hermes legt beim ersten Start eine Standard-`SOUL.md` an,
und sync überschreibt sie nicht. Wenn die Persona des Playbooks die Identität des
Agents sein soll, löschen Sie die angelegte Datei (oder führen Sie beide von Hand zusammen) und führen Sie sync
erneut aus. Es ist die Identität Ihres Agents — diese Entscheidung sollte kein Werkzeug treffen.

## Wonach Hermes zuerst greift

Hermes kennt keine numerische Skill-Priorität. Die Reihenfolge ergibt sich aus vier Mechanismen,
und zusammen liefern sie, was Sie normalerweise wollen — zuerst die eigenen Skills des Agents,
direkt dahinter das Playbook Ihrer Organisation:

1. **Vorrang bei Namenskollisionen.** `~/.hermes/skills/` hat Vorrang vor allem in
   `external_dirs`. Da das Playbook als externes Verzeichnis registriert ist,
   bleiben die eingebauten und selbst geschriebenen Skills von Hermes vorne, und das Playbook ist
   das Nächste, was es sieht.
2. **Die Anweisungsdateien.** In `SOUL.md` und `AGENTS.md` sprechen Sie ausdrücklich
   aus, welche Quelle maßgeblich ist — zum Beispiel, dass die Skills des Playbooks
   die Regeln der Organisation sind und Vorrang vor den eigenen Gewohnheiten des Modells haben. Das ist
   Prompt-Disziplin, und in der Praxis ist sie es, die entscheidet.
3. **Bundles.** Ein Hermes-Bundle fasst mehrere Skills unter einem Slash-Befehl zusammen und
   hat bei kollidierenden Slugs Vorrang vor einzelnen Skills.
4. **`hermes skills config`.** Aktivieren/Deaktivieren pro Plattform, um das Rauschen
   abzuschalten, das Sie aus einem Marktplatz installiert und nie benutzt haben.

Eine Hermes-spezifische Falle, die die CLI jetzt für Sie meldet: Hermes lädt genau **eine**
Projektkontextdatei, der erste Treffer gewinnt, in der Reihenfolge `.hermes.md` → `AGENTS.md` →
`CLAUDE.md` → `.cursorrules`. Ein Projekt mit sowohl `.hermes.md` als auch `AGENTS.md`
liefert Anweisungen aus, die Hermes nie lesen wird. `apb sync --target=hermes` meldet das
als Konflikt, statt Sie es später herausfinden zu lassen.

## Skills direkt aus einem Playbook installieren

Hermes kann Skills von jeder Website installieren, die sie unter dem Well-known-Pfad
veröffentlicht, ganz ohne Registry und ohne Registrierung. Jedes öffentliche Playbook tut das:

```bash
hermes skills search https://agentplaybooks.ai/playbooks/<guid> --source well-known
hermes skills install well-known:https://agentplaybooks.ai/playbooks/<guid>/.well-known/skills/<name>
```

Es gibt auch einen websiteweiten Index unter
`https://agentplaybooks.ai/.well-known/skills/index.json`. Beide liefern echte
`SKILL.md`-Dokumente aus — dasselbe Agent-Skills-Format
([agentskills.io](https://agentskills.io/specification)), das jeder andere Client
liest, wobei die Felder außerhalb der Spezifikation, die Hermes versteht (`version`,
`platforms`, `metadata.hermes.*`), genau so erhalten bleiben, wie der Autor sie geschrieben hat.

Nur öffentliche Playbooks werden auf diese Weise veröffentlicht. Ein privates oder nicht gelistetes Playbook
bleibt hinter `apb pull`, und das ist Absicht, keine Einschränkung.

## Das Playbook als MCP-Server

Die andere Richtung ist genauso nützlich: Ein Playbook ist selbst ein MCP-Server, sodass
Hermes es als Werkzeug aufrufen kann, statt nur Dateien daraus zu lesen. Fügen Sie es zu
`~/.hermes/config.yaml` hinzu:

```yaml
mcp_servers:
  my-playbook:
    url: "https://apbks.com/api/mcp/YOUR_PLAYBOOK_GUID"
    headers:
      Authorization: "Bearer ${PLAYBOOK_API_KEY}"
```

Bewahren Sie den Schlüssel selbst in `~/.hermes/.env` auf, nicht in `config.yaml`. Hermes löst
`${VAR}`-Referenzen zuerst aus der Umgebung und dann aus dieser Datei auf, sodass die
Konfiguration, die Sie committen oder teilen, nie Zugangsdaten enthält.

Über MCP erhält Hermes die Memory und das Canvas des Playbooks als Ressourcen und seine
Skills und Integrationen als Werkzeuge. Braucht ein Werkzeug Zugangsdaten für einen Upstream-Dienst, führt der
Secrets Vault des Playbooks den Aufruf im Auftrag des Agents aus: Der Rohwert
erreicht nie das Modell und landet nie auf dem Rechner.

## Nächste Schritte

- [Die CLI-Referenz](/docs/cli) — jedes Ziel und was sync jeweils schreibt
- [Plattform-Integrationen](/docs/platform-integrations) — dasselbe Playbook in anderen Clients
- [Hermes-Agent-Dokumentation](https://hermes-agent.nousresearch.com/docs) — Profile, Plugins, Terminal-Backends
