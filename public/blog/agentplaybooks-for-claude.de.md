---
title: Ihre Playbooks in jedem Claude — ein Plugin, kein API-Key
description: AgentPlaybooks hat jetzt ein Claude-Plugin und einen OAuth-Connector. Jedes Playbook in Ihrem Konto erreicht claude.ai, Claude Desktop, Cowork, Claude Code und die Mobil-Apps, ohne dass Sie etwas einfügen müssen und ohne dass Claude je ein Secret zu sehen bekommt.
date: 2026-09-30
author: Mate Benyovszky
---

# Ihre Playbooks in jedem Claude — ein Plugin, kein API-Key

Bis heute lautete die ehrliche Antwort auf „Wie nutze ich mein Playbook in Claude Desktop?“:
gar nicht, jedenfalls nicht richtig. Unsere eigene Dokumentation behauptete etwas anderes. Sie
empfahl, eine URL und einen `Authorization`-Header in `claude_desktop_config.json` einzutragen — eine
Datei, die nur *lokale* Programme beschreibt. Claude Desktop ignorierte den Eintrag,
meldete nichts, und der Server tauchte nie auf. Vier Dokumentationsseiten und das
Dashboard wiederholten das.

Das ist behoben.

## Was sich geändert hat

**Jeder Playbook-Endpunkt ist jetzt eine OAuth-geschützte Ressource.** Richten Sie einen beliebigen Client,
der MCP-Autorisierung beherrscht, auf `https://agentplaybooks.ai/api/mcp/<guid>` — oder
auf `/api/mcp/manage` für das gesamte Konto —, dann erkennt er unsere Anmeldung,
registriert sich selbst und bittet Sie, sich anzumelden. Kein Schlüssel muss erstellt, kopiert, eingefügt oder
rotiert werden. Das funktioniert in claude.ai, Claude Desktop, Cowork, den Mobil-Apps,
Claude Code, Cursor und VS Code.

**Es gibt ein Claude-Plugin.** Es bündelt drei Dinge:

- den **Konto-Connector**, sodass jedes Playbook, das Ihnen gehört oder freigegeben wurde, nur eine
  Verbindung entfernt ist — auch eines, das ein Kollege nächste Woche mit Ihnen teilt;
- einen **Playbooks-Skill**, der Claude die Gewohnheiten beibringt, mit denen ein gemeinsames
  Playbook funktioniert: vor dem Handeln das richtige Playbook finden, dessen Persona übernehmen, wenn
  Sie darum bitten, dauerhafte Fakten in die Memory schreiben, statt sie zu wiederholen, und fragen,
  bevor etwas geändert wird, auf das sich andere verlassen;
- **`/agentplaybooks:doctor` und `/agentplaybooks:sync`** für Claude Code, die
  die Agent-Konfigurationsdateien in einem Projekt prüfen und synchronisieren.

Ein Plugin, das Sie auf claude.ai hinzufügen, landet in Ihrem Konto. Es ist also im Chat, in
Cowork und — beim nächsten Sitzungsstart — in Claude Code verfügbar, ohne dass Sie es
erneut installieren müssen.

## So bekommen Sie es

**Heute, aus dem Repository.** Öffnen Sie in claude.ai oder der Desktop-App
**Customize → Plugins → Add → Add marketplace**, geben Sie
`matebenyovszky/agentplaybooks` ein und fügen Sie AgentPlaybooks hinzu. Öffnen Sie dann den
Tab **Connectors** des Plugins und wählen Sie **Connect**. In Claude Code:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

**Aus dem Verzeichnis von Anthropic.** Das Plugin ist nach den Regeln des Verzeichnisses gebaut und
geht jetzt in dessen Prüfung. Sobald es gelistet ist, erscheint es unter **Discover** in den Tarifen Pro,
Max, Team und Enterprise.

**Nur ein einzelnes Playbook?** Fügen Sie es als benutzerdefinierten Connector unter **Customize →
Connectors** hinzu, mit der URL aus dem Tab **Integrations** des Playbooks. Auf diesem Weg
werden außerdem Persona und Anweisungen des Playbooks als eigener Prompt des Servers angewendet.
Der Integrations-Tab enthält jetzt die Schritte für Claude und Ein-Klick-Schaltflächen für Cursor
und VS Code.

Alles steht im neuen Leitfaden: [AgentPlaybooks in Claude](/docs/claude).

## Was Claude damit tun kann und was nicht

Der Connector handelt als Sie und nicht mehr als Sie: Er erreicht, was Ihr Konto
erreichen kann. Jedes Werkzeug gibt an, ob es nur liest. So kann Claude Lesevorgänge ausführen —
auflisten, suchen, ein Playbook öffnen —, ohne zu fragen, und fragt vor einem Werkzeug,
das etwas ändert, es sei denn, Sie haben entschieden, dieses Werkzeug immer zuzulassen.
Löschen und Aufrufe an verbundene Dienste sind als destruktiv gekennzeichnet.

Zugangsdaten bleiben, wo sie sind. `list_secrets` gibt Namen zurück. `use_secret` bittet
den AgentPlaybooks-Server, die Anfrage mit dem dort eingesetzten Wert auszuführen, und
nur die Antwort kommt zurück. Claude sieht den Schlüssel nie, und das Gesprächsprotokoll ebenso wenig.

## Nach den Regeln des Verzeichnisses gebaut

Zwei Dinge im bestehenden Plugin hätten es komplett von claude.ai ferngehalten,
und sie sind wissenswert, wenn Sie selbst eines bauen:

- **Ein `bin/`-Ordner auf oberster Ebene führt dazu, dass claude.ai und Cowork das gesamte Plugin ablehnen.**
  Unser CLI-Plugin lieferte seine ausführbare Datei auf diese Weise aus. Das Claude-Plugin enthält keine
  ausführbaren Dateien; seine Befehle starten die veröffentlichte CLI über `npx`, fixiert auf die
  exakte Version, mit der es veröffentlicht wurde, und der Release-Check schlägt fehl, wenn eine Fixierung
  zurückfällt.
- **Jedes Werkzeug braucht einen Titel sowie seine Read-only- und Destructive-Hinweise.** Das
  Portal des Verzeichnisses liest sie aus, um zu entscheiden, was Claude ohne Nachfrage ausführen darf. Alle
  fünfzig unserer Werkzeuge deklarieren beides, und ein Test lässt den Build fehlschlagen, wenn eines damit aufhört.

Das Plugin besteht aus vierzehn Kilobyte Markdown und JSON. Alles, was es tut, steht in der
[README des Plugins](https://github.com/matebenyovszky/agentplaybooks/tree/main/plugins/agentplaybooks).
