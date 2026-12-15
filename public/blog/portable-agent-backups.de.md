---
title: Ihr KI-Agent-Setup sollte einen Werkzeugwechsel überstehen
description: Sichern Sie Agent Skills, benutzerdefinierte Agents, MCP-Referenzen und Projektanweisungen einmal und stellen Sie sie dann mit AgentPlaybooks in unterstützten KI-Coding-Tools wieder her.
date: 2026-09-23
author: Mate Benyovszky
---

# Ihr KI-Agent-Setup sollte einen Werkzeugwechsel überstehen

Ein KI-Coding-Agent ist mehr als ein Chatfenster. Sein nützlicher Kontext steckt in Projektanweisungen, Skills, benutzerdefinierten Agents und MCP-Server-Definitionen. Diese Teile sind oft über Claude Code, Cursor, Codex, Gemini CLI und andere Clients verstreut. Der Umstieg auf einen neuen Editor – oder die Neuinstallation eines Laptops – sollte nicht bedeuten, dieses Setup aus dem Gedächtnis wieder aufzubauen.

AgentPlaybooks verbindet seinen bestehenden `doctor`- und `sync`-Workflow jetzt mit einem **privaten, versionierten, zentralen Backup**. Die CLI prüft, was auf der Platte liegt, erkennt widersprüchliche Kopien und speichert einen portablen Snapshot der gemeinsamen Konfiguration. Sie können diesen Snapshot in einem neuen Projekt wiederherstellen und dort die nativen Dateien für die Clients erzeugen, die Sie verwenden.

## Von verstreuten Dateien zu einem wiederherstellbaren Playbook

```bash
apb doctor . --strict
apb push .                 # inspect the upload plan
apb push . --apply         # save the hosted playbook and private snapshot
apb backups PLAYBOOK_GUID  # list backup revisions

apb pull PLAYBOOK_GUID ../recovered --apply
apb sync ../recovered --target=claude,cursor,codex,copilot,gemini --apply
```

Der Snapshot enthält `AGENTS.md`, das portable Manifest, vollständige Agent-Skills-Ordner (einschließlich Skripten, Referenzen und Assets), portable benutzerdefinierte Agents, MCP-Definitionen und eine optionale Persona. Um eine frühere Revision wiederherzustellen, übergeben Sie `--snapshot=SNAPSHOT_ID` an `pull`. Der Eigentümer kann das private Backup auch nach dem Löschen des Playbook-Datensatzes noch per GUID abrufen.

Das ist mehr als das Kopieren einer `SKILL.md`-Datei. Die unterstützenden Ressourcen eines Skills reisen mit, während `doctor` und `sync` weiterhin anzeigen, wo Plattformkopien auseinandergedriftet sind. AgentPlaybooks importiert und exportiert außerdem Pakete nach [Agent Plugins 1.0](https://agent-plugins.org/specification); seine Secret-Binding-Erweiterung transportiert Referenzen, keine Secret-Werte.

## Sicherheit und Kompatibilität haben Grenzen

Das Backup enthält keine Secret-Werte aus Ihrem Vault. MCP-Zugangsdaten sollten Umgebungs- oder Vault-Referenzen sein, und Uploads mit wahrscheinlich hartkodierten Zugangsdaten werden abgelehnt. Die Erkennung ist heuristisch, prüfen Sie Skill-Ressourcen also vor dem Hochladen. Snapshots sind privat, auch wenn das zugehörige Playbook öffentlich ist.

Die Brücke deckt das **gemeinsame Konfigurationsmodell** ab, nicht jede herstellerspezifische Funktion. Lokale Overrides, Berechtigungseinstellungen, Hooks, Worktrees und beliebige Anwendungsdaten sind nicht Teil dieses Backups. Eine rein gehostete MCP-Verbindung hat möglicherweise auch keine lokale Entsprechung als Datei. Die CLI meldet Konflikte, statt unterschiedliche Dateien stillschweigend zu überschreiben.

Das Ergebnis ist ein praktischer Weg, KI-Agent-Konfiguration zu sichern und zu migrieren, ohne das gesamte Setup an ein einziges Coding-Tool zu binden. Beginnen Sie mit dem [Leitfaden zu Backup und Migration](/docs/portable-agent-backups) oder sehen Sie in der [CLI-Referenz](/docs/cli) nach, welche Befehle und Plattformen genau unterstützt werden.
