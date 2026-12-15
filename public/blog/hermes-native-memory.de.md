---
title: Geben Sie Hermes eine Memory, die Sie einsehen und teilen können
description: AgentPlaybooks ist jetzt ein nativer Memory-Provider für Hermes. Bewahren Sie dauerhafte Fakten in einem privaten Playbook auf, korrigieren Sie sie über Sitzungen hinweg und binden Sie gemeinsames Wissen explizit an.
date: 2026-09-22
author: Mate Benyovszky
---

# Geben Sie Hermes eine Memory, die Sie einsehen und teilen können

Ein Agent wird nützlicher, wenn Sie sich nicht ständig wiederholen müssen. Das Projekt
verwendet Ungarisch. Das Deployment-Ziel hat sich letzte Woche geändert. Eine Entscheidung aus der
vorherigen Sitzung ist heute noch relevant. Diese Fakten sollten einen neuen Chat überstehen,
und Sie sollten sehen können, was gespeichert wurde, und es korrigieren können, wenn es falsch wird.

AgentPlaybooks enthält jetzt einen **nativen Memory-Provider für Hermes Agent**.
Wählen Sie ihn in den Memory-Einstellungen von Hermes aus und verbinden Sie ein privates Playbook. Hermes kann
dort dauerhafte Fakten speichern, sie in späteren Sitzungen lesen und ihren Verlauf offenlegen.
Sie können diese Erinnerungen in AgentPlaybooks einsehen und korrigieren – mit derselben
Memory-API, die auch Ihren anderen autorisierten Agents zur Verfügung steht.

Unsere frühere [Hermes-Integration](/blog/using-hermes-agent-with-playbooks) bringt
Personas, Skills und MCP-Konfiguration in ein Hermes-Profil. Diese Ergänzung
verbindet die fortlaufende Memory des Profils mit AgentPlaybooks.

## Vom gemerkten Fakt zum bearbeitbaren Datensatz

Angenommen, Sie bitten Hermes, die bevorzugte Sprache Ihres Projekts unter dem Schlüssel
`project_language` zu speichern. In einer späteren Sitzung kann es diesen Schlüssel lesen, ohne sich auf
das vorherige Gespräch zu stützen. Wechselt das Team die Sprache, bearbeiten Sie die Memory in
AgentPlaybooks und bitten Hermes, sie erneut zu lesen. Der aktuelle Wert ändert sich, während
die vorherige Version im Verlauf verfügbar bleibt.

Der Provider fügt Werkzeuge für Suche, Lesen, Schreiben, Verlauf, Archivieren und
endgültiges Löschen hinzu. Er spiegelt außerdem neue erfolgreiche Ergänzungen, Ersetzungen und
Entfernungen, die über das eingebaute Memory-Werkzeug von Hermes vorgenommen werden. Wird ein gespiegelter Fakt ersetzt,
bleibt derselbe entfernte Schlüssel erhalten, sodass sein Verlauf zusammenbleibt.

Archivieren entfernt einen Datensatz aus der normalen Suche, behält aber seinen Inhalt.
Löschen entfernt den entfernten Eintrag und seinen Verlauf. Die lokalen Dateien `MEMORY.md`
und `USER.md` von Hermes bleiben aktiv: Existiert ein Fakt an beiden Orten, aktualisiert eine entfernte Bearbeitung
die lokale Kopie nicht. Korrigieren oder entfernen Sie bei Bedarf beide Kopien.

## Private Memory, explizit geteiltes Wissen

Beginnen Sie mit **einem privaten Playbook pro Hermes-Profil** und einem auf das Playbook beschränkten Schlüssel
mit Lese-/Schreibrechten für die Memory. Der Provider lehnt persönliche Schreibvorgänge in
öffentliche oder nicht gelistete Playbooks ab. Halten Sie das Memory-Playbook während der gesamten Nutzung privat.

Ein Profil ist zugleich die Grenze des Teilens. Alle, die es verwenden dürfen, teilen seine
Memory, auch Personen, die über ein Messaging-Gateway mit ihm sprechen. Erfasste
Metadaten zu Autor und Sitzung helfen zu erklären, woher eine Erinnerung stammt; getrennte
Profile und private Playbooks sorgen für Isolation zwischen Benutzern.

Sie können geteilte Playbooks als schreibgeschützte Wissensquellen hinzufügen und sie
über die Memory-Werkzeuge explizit auswählen. Private geteilte Quellen verwenden ihre eigenen Schlüssel.
So kann zum Beispiel ein Projekthandbuch mehreren Agents zur Verfügung stehen, während jeder
Agent sein persönliches Arbeitsgedächtnis in einem separaten Playbook führt.

## Probieren Sie es in Hermes aus

Mit Hermes 0.21.4 oder neuer installieren Sie das Plugin direkt aus unserem Repository:

```bash
hermes plugins install agentplaybooks
hermes memory setup
hermes memory status
```

Wählen Sie **agentplaybooks**, geben Sie die GUID Ihres privaten Playbooks ein und hinterlegen Sie dessen Schlüssel
über die Secret-Einrichtung von Hermes. Hermes Desktop bietet außerdem native
Konfigurationsfelder. Der [Einrichtungsleitfaden](/docs/hermes-memory) behandelt die Profilauswahl, geteilte
Quellen, die Installation einer aus dem Quellcode gebauten CLI und einen kurzen Test zum Speichern/Lesen/Korrigieren.

Am 23. September hat Hermes
[den Katalogeintrag von AgentPlaybooks gemergt](https://github.com/NousResearch/hermes-agent/pull/119450).
Das Plugin hat jetzt eine [live Katalogseite](https://hermes-agent.nousresearch.com/docs/plugins/agentplaybooks)
unter dem oben genannten Kurznamen. Sie
können es auch direkt aus dem
[Repository](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory/agentplaybooks)
installieren, falls Ihre Hermes-Installation den aktualisierten Katalog noch nicht übernommen hat.

## Was diese erste Version kann

Der Abruf nutzt derzeit die wörtliche Textsuche von AgentPlaybooks. Eine vollständige Frage passt
möglicherweise nicht zu einem gespeicherten Satz, daher funktionieren kurze Suchbegriffe oder ein bekannter Memory-Schlüssel
am besten. Semantischer Abruf und verbessertes Ranking sind nicht Teil dieses Releases.

Der Provider lädt keine vollständigen Gespräche hoch, extrahiert keine Fakten automatisch
und importiert keine vorhandenen lokalen Erinnerungen in großen Mengen. Caching, Wiederholungsversuche und Offline-Warteschlangen sind
ebenfalls nicht Teil dieser Version; fehlgeschlagene Vorgänge werden gemeldet, statt für eine
spätere Zustellung gespeichert zu werden.

Wir haben das REST-Verhalten des Providers überprüft und den echten Hermes-Loader,
das Einstellungsschema von Desktop, die Werkzeugregistrierung, die Memory-Write-Hooks und den Wechsel
zwischen Profilen gegen einen lokalen HTTP-Testserver durchgespielt. Die Prüfungen laufen im
[Hermes-Kompatibilitäts-Workflow](https://github.com/matebenyovszky/agentplaybooks/blob/main/.github/workflows/hermes-memory.yml) des Repositorys.
Es handelt sich um automatisierte Integrationsprüfungen, nicht um einen Produktionstest mit einem echten Konto.

## Gestalten Sie die nächste Version mit

Probieren Sie es mit einem kleinen privaten Playbook aus und sagen Sie uns, was funktioniert hat, was Sie überrascht hat
und was Sie sich als Nächstes wünschen. Fragen zur Einrichtung, Fragen zur Memory-Richtlinie und
Fehlerberichte sind gleichermaßen willkommen. Sie erreichen uns auch auf
[X](https://x.com/agent_playbooks) und
[LinkedIn](https://www.linkedin.com/company/agentplaybooksai/); Fragen und
Feedback sind dort ebenso willkommen wie auf GitHub.

Implementierung und Dokumentation sind offen in unserem
[GitHub-Repository](https://github.com/matebenyovszky/agentplaybooks) einsehbar. Für einen
reproduzierbaren Fehler [eröffnen Sie ein Issue](https://github.com/matebenyovszky/agentplaybooks/issues)
mit Ihrer Hermes-Version und den Schritten, die ihn ausgelöst haben, und lassen Sie dabei API-Keys
und private Memory-Inhalte weg.
