---
title: Grok Bot liest Ihr Playbook bereits — das neue `grok`-Ziel
description: Grok Bot von xAI findet Skills im portablen .agents/skills-Speicher und lädt AGENTS.md nativ, sodass ein synchronisiertes Projekt ohne Brückendatei Grok-bereit ist. Das neue CLI-Ziel macht das explizit — und spricht offen aus, was eine Datei nicht bereitstellen kann.
date: 2026-08-19
author: Mate Benyovszky
---

# Grok Bot liest Ihr Playbook bereits

Etwa alle zwei Wochen landet ein neuer Agent auf Ihrem Rechner, und jeder stellt
dieselbe Frage: *Wohin kommen meine Skills diesmal?* Die ehrliche Antwort lautete bei
den meisten: „in einen weiteren Ordner, in einem weiteren Format, von Hand
synchron gehalten.“

Grok Bot, der Desktop-Agent von xAI, ist eine erfreuliche Ausnahme — und das `grok`-Ziel,
das heute mit der AgentPlaybooks-CLI ausgeliefert wird, macht diese Tatsache im Wesentlichen nur
explizit.

## Was wir herausgefunden haben

Grok Bot findet Skills in einer festen Menge von Wurzelverzeichnissen. Aus der ausgelieferten
Anwendung ausgelesen, lautet diese Liste:

```
.cursor/skills/   .cursor/skills-cursor/   .agents/skills/
.claude/skills/   .codex/skills/           .claude/plugins/
```

`.agents/skills/` — der portable Speicher, in den AgentPlaybooks von Anfang an
schreibt — ist dabei, eingestuft als Skill-Quelle des Workspace. Und sein System-Prompt
lädt `AGENTS.md` direkt und teilt dem Modell mit, dass die Datei Umgebungsdetails,
Code-Richtlinien und „an overview of important rules or
skills and when they should be used“ enthalten kann und dass es diese stets befolgen soll.

Das heißt, der interessante Teil der Integration war bereits erledigt. Wenn Sie
`agentplaybooks sync` in einem Projekt ausgeführt oder ein Playbook auf einen neuen
Rechner gezogen haben, sieht Grok Bot diese Skills und diese Anweisungen ohne Brückendatei,
ohne Kopierschritt und ohne Formatkonvertierung.

## Das neue Ziel

```bash
agentplaybooks sync . --target=grok --apply
```

| Ziel | Skills | MCP-Server | Anweisungen |
|---|---|---|---|
| `grok` — Grok Bot (xAI) | `.agents/skills/<name>/SKILL.md` | — (MCP Box des Kontos) | liest `AGENTS.md` nativ |

Dieselben Dateien hätten Sie auch schon über das `antigravity`-Ziel erreichen können, da
beide den portablen Speicher lesen — aber das Grok-Ziel „Antigravity“ zu nennen, ist
genau die Art kleiner Lüge, die später jemanden eine Stunde kostet. `doctor` und `sync`
erkennen die App jetzt an ihrem `~/.grokbot`-Profil und schlagen das Ziel namentlich vor.

## Das Eine, was eine Datei nicht kann

MCP-Server. Grok Bot speichert in `~/.grokbot/settings.json` nur ein Array von Server-**IDs**:

```json
{ "mcpBoxServers": [], "mcpCustomInstructionsByServerId": {}, "mcpDisabledToolsByServerId": {} }
```

Die Definitionen hinter diesen IDs liegen in der MCP Box Ihres Kontos, nicht auf der Platte.
Keine Projektdatei stellt sie bereit, und das bedeutet, dass `sync` die MCP-Server eines
Playbooks an dieses Ziel tatsächlich nicht ausliefern kann.

Stattdessen sagt es das:

```
[conflict:grok] mcp 'deploy': Grok Bot's MCP servers live in the account's
MCP Box, not in a project file. Add the playbook's own MCP endpoint
(POST /api/mcp/<guid>) to the Box once, and its tools reach every Grok Bot
session.
```

Ein Playbook, dessen MCP-Server stillschweigend nicht angekommen sind, sieht genauso aus wie ein
Playbook, das keine hat — und wer es herausfindet, ist derjenige, der im falschen Moment ein
fehlendes Werkzeug debuggt. Deshalb meldet die CLI die Lücke, statt sie stillschweigend
zu überspringen. Sie meldet sie nur, wenn es tatsächlich etwas gibt, das sie
ausgeliefert hätte; ein Playbook ohne MCP-Server meldet nichts.

Der Ausweg ist ein einziger Eintrag, einmalig. Fügen Sie den eigenen MCP-Endpunkt Ihres Playbooks —
`POST /api/mcp/<guid>` — zur Box hinzu, und alles, was das Playbook enthält, kommt
über diesen einen Server an: Skills, Memory, Canvas-Dokumente und `use_secret`
für Zugangsdaten, die der Agent *verwenden* können soll, ohne sie je zu lesen. Benutzerdefinierte
Anweisungen pro Server und deaktivierte Werkzeuge pro Server sind lokale Einstellungen in Grok
Bot, sodass Sie weiterhin feinjustieren können, was dieser eine Server bereitstellt.

## Probieren Sie es aus

```bash
npx agentplaybooks doctor .
npx agentplaybooks sync . --target=grok
```

Erst planen; nichts wird geschrieben, bis Sie `--apply` hinzufügen. Wenn das Projekt bereits
Skills in `.claude/skills/` oder `.cursor/skills/` hat, zeigt der Plan, wie sie
in `.agents/skills/` landen — und das ist die gesamte Migration.
