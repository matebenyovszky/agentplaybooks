---
title: Ihr Obsidian-Vault kann die Bibliothek Ihres Agents sein, nicht seine Laufzeitumgebung
description: Obsidian ist für Menschen optimiert, AgentPlaybooks für Maschinen. Wo sich beide überschneiden, was Obsidian besser kann und wie Sie Skills aus einem Vault in Claude Code, Cursor und Codex veröffentlichen, während Ihre Notizen in Obsidian bleiben.
date: 2026-08-03
author: Mate Benyovszky
---

# Ihr Obsidian-Vault kann die Bibliothek Ihres Agents sein, nicht seine Laufzeitumgebung

Wenn Sie Notizen in Obsidian führen, haben Sie wahrscheinlich schon versucht, den Vault
Agent-Arbeit erledigen zu lassen. Ein `Prompts/`-Ordner. Eine Notiz pro Skill. Vielleicht ein Dateisystem-MCP-Server,
der auf den Vault zeigt, damit Claude ihn lesen kann. Es funktioniert halbwegs, und es ist schwer
zu sagen, warum genau nur halbwegs.

Hier ist die Nahtstelle, klar ausgesprochen: **Obsidian ist für Menschen optimiert.
AgentPlaybooks ist für Maschinen optimiert.** Ein Vault ist eine hervorragende Bibliothek. Er ist
keine Laufzeitumgebung. Alles, was sich an einem Setup mit dem Vault als Agent-Gehirn fast richtig
anfühlt, lässt sich auf genau diesen einen Satz zurückführen.

Nichts im Folgenden verlangt, dass Sie Ihre Notizen verschieben.

## Die Überschneidung ist real

Beide Seiten behandeln Markdown mit Frontmatter als Grundbaustein — eine Obsidian-Notiz
und eine `SKILL.md` sind physisch dieselbe Art von Datei. Beide geben dasselbe Versprechen
zum Lock-in: auf der einen Seite Ihre Dateien, Ihr Ordner, für immer; auf der anderen bleiben Ihre Agents
auf jeder Plattform Ihre. Beide werden am Ende zu dem Ort, an dem sich das wiederverwendbare
Prozesswissen eines Teams ansammelt.

Diese Überschneidung ist der Grund, warum sich beide fast kostenlos kombinieren lassen, und sie ist auch der Grund, warum Menschen
immer wieder erwarten, dass das eine das andere ersetzt.

## Was Obsidian besser kann

Das sei zuerst gesagt, weil es stimmt:

- **Schreiben und Lesen.** Der Editor, Backlinks, die Graphansicht, die mobile App.
- **Unstrukturiertes Wissen.** Sie müssen nie wissen, was eine Notiz ist, bevor Sie
  anfangen, sie zu schreiben. Ein Skill ist ein Vertrag, also müssen Sie es dort wissen.
- **Keine Infrastruktur.** Kein Konto, keine Datenbank, kein Netzwerk. Für manche Menschen
  ist das die Anforderung, nicht nur eine Annehmlichkeit.
- **Ein weit größeres Plugin-Ökosystem** und eine viel größere Community.
- **Jahre persönlicher Notizen.** Agent-Memory ist dafür nicht gebaut und sollte es auch nicht
  sein.

Wenn Sie allein arbeiten, auf einem Rechner, mit einer Agent-Plattform, und kein API-Key
im Spiel ist — dann ist ein Vault plus ein Dateisystem-MCP-Server ein wirklich ausreichendes Setup.
Eine Plattform hinzuzufügen wäre Overhead. Das ist eine ehrliche Empfehlung, und sie
gilt, bis Ihr zweiter Rechner, Ihr erstes Teammitglied oder Ihre ersten Zugangsdaten
auftauchen.

## Was ein Vault strukturell nicht kann

Das sind keine fehlenden Funktionen. Sie ergeben sich daraus, was ein Ordner voller Notizen *ist*:

**Auf mehr als eine Agent-Plattform ausrollen.** Derselbe Skill muss in
`.claude/skills/`, `.cursor/skills/`, `.codex/skills/` plus einer `config.toml`,
`.agents/skills/` und `~/.hermes/config.yaml` landen — jeweils mit der richtigen Struktur
und mit tatsächlich erkanntem Drift zwischen den Kopien. Ein Vault kennt kein Konzept eines
Deployment-Ziels. Dafür gibt es `apb sync`.

**Zugangsdaten sicher aufbewahren.** Das ist der heikle Punkt. Sobald ein Vault-basiertes KI-Setup
einen API-Key braucht, landet dieser Schlüssel im Klartext in
`.obsidian/plugins/<name>/data.json`. Von dort in Sync. Und in die Git-Historie,
wenn der Vault versioniert ist. AgentPlaybooks hält den Wert verschlüsselt und setzt
ihn serverseitig ein, sodass der Klartext nie die Platte oder den Kontext des Agents erreicht.

**Zwei Agents gleichzeitig schreiben lassen.** Ein Canvas-Dokument nimmt eine `expectedVersion` entgegen
und gibt bei einem veralteten Schreibvorgang HTTP `409` zurück, sodass der unterlegene Agent *weiß*, dass er verloren hat. Zwei
Agents, die eine Notiz über einen Datei-Sync-Dienst bearbeiten, bekommen ihre Schreibvorgänge zusammengeführt oder
nebeneinander gespeichert, je nach Dienst — und keiner erfährt, dass der andere
da war.

**Berechtigungen ausdrücken.** Wer einen Vault teilt, teilt ihn komplett. In einem Ordner gibt es kein
„dieses Teammitglied darf Skills bearbeiten, aber keine Secrets rotieren“.

## Beides nutzen, heute, ohne Plugin

`apb push` liest Skills aus jedem Ordner, der die Form `<name>/SKILL.md` hat. Ein Vault-Ordner
kann genau diese Form haben:

```text
MyVault/
  Skills/
    code-review/SKILL.md
    release-notes/SKILL.md
```

```bash
cd MyVault
apb login
apb push --apply
```

Sie schreiben in Obsidian; das Playbook bringt die Skills in die Projekte Ihrer Teammitglieder
(siehe den letzten Abschnitt). Die andere Richtung funktioniert ebenfalls: `apb pull`
holt geteilte Skills als einfaches Markdown nach `.agents/skills/` — ein versteckter
Ordner, den Obsidian nicht anzeigt —, kopieren Sie also die gewünschten nach `Skills/`, um sie
wie jede andere Notiz zu lesen und zu verlinken, und die Projektnotiz kann auf den Skill verlinken,
der das Projekt automatisiert.

Und wenn ein Agent eine lange Aufgabe abschließt, ist auch sein Canvas-Dokument Markdown.
Der Agent schreibt dort, wo Schreiben sicher und versioniert ist; Sie lesen dort, wo Lesen
angenehm ist.

## Eine Regel hält beides sauber

**Vault für dauerhaftes menschliches Wissen. Playbook-Memory für Maschinenzustand.**

Entscheidungen, Besprechungsnotizen, Recherchen, halb ausgegorene Ideen: Vault. Zwischenstand der Arbeitsebene,
Aufgabengraphen, Run-Status, strukturierte Fakten, die ein Agent in der nächsten Sitzung
wieder liest: Playbook-Memory.

Brechen Sie diese Regel in die eine Richtung, bekommen Sie einen verschmutzten Graphen und einen Strom von
Sync-Konflikten. Brechen Sie sie in die andere, bekommen Sie einen Key-Value-Speicher, in dem Sie nicht
denken können.

## Probieren Sie es mit einem Vault aus, den Sie bereits haben

Nur lesend, nichts wird geschrieben:

```bash
apb doctor /path/to/MyVault
```

Es meldet Verstöße gegen die Agent-Skills-Spezifikation, wahrscheinlich hartkodierte Zugangsdaten (nur
Zeilennummern, niemals Werte) und Definitionen, die zwischen Kopien auseinandergedriftet sind.
Es liest Skills, Agent-Anweisungen und MCP-Konfigurationen — nicht die Einstellungen anderer
Plugins —, daher müssen Sie nach einem Schlüssel in der `data.json` irgendeines Plugins von Hand
suchen.

Im Vault werden Skills geschrieben; Agent-Werkzeuge lesen sie aus Ihren
Projekten. Sobald die Skills gepusht sind, führen Sie in jedem Projekt Folgendes aus:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

`pull` legt die Skills in `.agents/skills/` ab, und `sync` schreibt sie in die
Werkzeuge, die Sie angeben — hier `.claude/skills/` und `.codex/skills/`. Nur eine `SKILL.md`
mit `name` und `description` im Frontmatter, in einem nach dem
Skill benannten Ordner, zählt als Skill; der Rest eines `Prompts/`-Ordners bleibt unberührt.

Ihre Notizen bewegen sich nie. Behalten Sie Obsidian.
