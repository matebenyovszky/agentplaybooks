---
title: Ein Playbook, portable Agent Plugins und live MCP-Skills
description: AgentPlaybooks verbindet Agent Plugins 1.0, Agent Skills, MCP-Server, plattformübergreifenden Konfigurations-Sync und private KI-Agent-Backups, ohne Secret-Werte zu exportieren.
date: 2026-09-24
author: Mate Benyovszky
---

# Ein Playbook, portable Agent Plugins und live MCP-Skills

Ein KI-Agent-Setup besteht selten aus einer einzigen Datei. Skills liegen in Verzeichnissen, Werkzeuge werden über MCP angebunden, editorspezifische Anweisungen driften auseinander, und Secrets müssen aus Paketen herausgehalten werden. AgentPlaybooks fasst diese Teile in einem zweistufigen Verteilungsmodell zusammen: ein stabiles Projekt-Plugin plus ein portabler Export für jedes Playbook.

Die Aktion **Export as Agent Plugin** erzeugt ein Agent-Plugins-1.0-Paket mit `plugin.json`, `mcp.json` und standardkonformen `skills/<name>/SKILL.md`-Dateien. Es enthält sichere unterstützende Skill-Dateien sowie Persona und Anweisungen des Playbooks in einer AgentPlaybooks-spezifischen Erweiterung. Es enthält keine Memory-Inhalte, keine Canvas-Daten, keine Runs und keine Zugangsdatenwerte. Die MCP-Verbindung nutzt eine vom Host verwaltete Authentifizierung statt eines Schlüssels, der fest in einem ZIP steckt.

Für Clients, die die [MCP-Skills-Erweiterung](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/stable/skills.mdx) implementieren, kann ein Playbook-MCP-Endpunkt Skills auflisten, deren Frontmatter und Dateimanifeste zurückgeben und jede Datei mit einem SHA-256-Digest zur Überprüfung ausliefern. Andere Clients können das exportierte Paket installieren oder die bestehenden MCP-Werkzeuge und -Ressourcen verwenden. Manche Plugin-Verzeichnisse erstellen zum Zeitpunkt der Prüfung einen Snapshot importierter Skills; Live-Änderungen an einem Playbook umgehen diese Prüfung nicht.

Die CLI übernimmt weiterhin die Konfigurationsbrücke. `apb doctor` erkennt Drift; `apb sync` bildet unterstützte Skills, Anweisungen, benutzerdefinierte Agents und MCP-Referenzen über Editoren hinweg ab. `apb push`, `apb backups` und `apb pull` bieten einen separaten, privaten Wiederherstellungsweg. Ein Plugin-Export dient der Installation und dem Teilen, nicht als Ersatz für ein zentrales Backup.

Das ist **plattformübergreifende Portabilität von KI-Agents**, **Migration von Agent Skills**, **Verteilung von MCP-Servern** und **Backup der KI-Agent-Konfiguration** mit klaren Grenzen: Der gemeinsame Standard reist weit, während herstellerspezifische Funktionen explizit bleiben. Der [Leitfaden zur Release-Verteilung](/docs/release-distribution) verfolgt npm, MCP-Registries, Plugin-Marktplätze, Skill-Discovery, Hermes-Memory, Dokumentation und Prüfstatus, damit eine neue Version überall dort überprüfbar ist, wo sie angeblich verfügbar ist.
