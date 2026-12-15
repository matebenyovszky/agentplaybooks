---
title: "Ihr Bot ist nicht Ihr Agent: Portable Teams für Grok Bot und den Hermes Bot Mode"
description: Grok Bot und der Hermes Bot Mode machen dauerhafte Agent-Teams real. AgentPlaybooks kann Identität, Skills, Werkzeuge und Memory hinter diesen Bots portabel halten, statt sie der Plattform zu überlassen.
date: 2026-08-18
author: Mate Benyovszky
---

# Ihr Bot ist nicht Ihr Agent

Grok Bot und der Hermes Bot Mode sind aus zwei sehr unterschiedlichen Richtungen
bei fast derselben Produktidee angekommen: einen Agent nicht mehr wie einen Wegwerf-Chat zu behandeln,
ihm einen Namen und eine Aufgabe zu geben, ihn sich erinnern zu lassen und ihn lange genug zu behalten,
damit er nützlich wird.

Das ist eine echte Verschiebung. Sie macht die Portabilität von Agents aber auch deutlich dringlicher.

Wenn Sie wochenlang einem Recherche-Bot beibringen, wie Sie arbeiten, Werkzeuge anbinden,
Skills verfeinern und nützliche Memory aufbauen — gehört dieser Agent dann Ihnen? Oder ist er
nur eine Konfiguration, gefangen in der Laufzeitumgebung, in der Sie ihn erstellt haben?

Unsere Position ist einfach:

> Ein Bot ist ein Ort, an dem ein Agent läuft. Der Agent selbst sollte Ihnen gehören.

## Zwei wichtige Markteinführungen

[Grok Bot](https://x.ai/news/introducing-grok-bot), am 11. August als frühe Beta
angekündigt, gibt jedem Bot einen Cloud-Computer. Er kann sich bei Websites und
Apps anmelden, sich durch Oberflächen arbeiten, die weder API noch MCP-Server haben, weitermachen, während
Sie weg sind, Routinen durch Zuschauen lernen und sich mit anderen Bots in
Direktnachrichten oder Gruppenchats abstimmen.

Der [Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
geht einen offenen, profilbasierten Weg. Ein Hermes-Bot ist ein Hermes-Profil mit
eigenem Modell, `SOUL.md`, eigener Memory, eigenen Skills, Zugangsdaten, MCP-Konfiguration, Sitzungen,
Cron-Routinen und Avatar. Bots können einander Nachrichten schicken, in Gruppen beraten
und auf verschiedenen Rechnern leben, während sie in einer einzigen Desktop-Liste erscheinen.

Die Produkte überschneiden sich, aber ihre Stärken sind unterschiedlich:

| | Grok Bot | Hermes Bot Mode |
|---|---|---|
| Laufzeit | Verwalteter Cloud-Computer | Quelloffene lokale, entfernte oder Cloud-Laufzeit |
| Werkzeugzugriff | Arbeitet über Apps und Websites, auch ohne APIs | Native Werkzeuge, Agent Skills, MCP, Terminal-Backends |
| Persistenz | Gespräche, gelernte Vorlieben, vorgeführte Routinen | Profildateien, Memory, Sitzungen, Cron-Jobs, Konfiguration |
| Teams | Parallele Bots, Direktnachrichten, Gruppenchats | Profile, Bot-zu-Bot-Nachrichten, Gruppenchats, Peers über mehrere Rechner |
| Grenze der Portabilität | In der Beta-Ankündigung noch nicht dokumentiert | Profilexport und Hermes-native Git-Distributionen |

Beide sind nützlich. Keines ist eine neutrale, plattformübergreifende Quelle der Wahrheit.

## Die fehlende Schicht ist keine weitere Agent-Laufzeit

AgentPlaybooks sollte nicht mit der Computer-Nutzung von Grok Bot oder der Laufzeit von Hermes
konkurrieren. Diese Systeme führen Arbeit aus. Die fehlende Schicht ist die portable Steuerungsebene
darüber.

Das Modell, auf das wir hinarbeiten, lautet:

- **Ein Playbook definiert einen Agent:** Identität, Anweisungen, Skills, MCP- und
  OpenAPI-Verbindungen, Memory-Richtlinie und Secret-Anforderungen.
- **Ein Deployment führt dieses Playbook irgendwo aus:** als Hermes-Profil, als
  Grok Bot oder in einer anderen Agent-Laufzeit.
- **Ein Team-Manifest verbindet mehrere Playbooks:** Rollen, Gruppen, Übergaben,
  gemeinsame Ressourcen und geplante Routinen.

Das Deployment kann sich ändern, ohne dass sich die Agent-Definition ändern muss.
Betreiben Sie denselben Rechercheur in Hermes auf Ihrer Workstation, verschieben Sie ihn für eine Woche in einen verwalteten
Bot, oder nutzen Sie beides gleichzeitig. Die Laufzeit mag lokalen Ausführungszustand
behalten, aber die kanonische Definition und ausgewähltes dauerhaftes Wissen bleiben unter
Ihrer Kontrolle.

Das ist dasselbe herstellerneutrale Versprechen, mit dem wir für Coding-Agents begonnen haben,
erweitert von einem Agent auf ein Team.

## Was heute funktioniert

AgentPlaybooks stellt jedes Playbook bereits sowohl über MCP als auch über OpenAPI bereit. Eine
Laufzeit kann Persona und Anweisungen lesen, Skills und angebundene
Werkzeuge entdecken, mit dauerhafter Memory arbeiten und Artefakte auf ein Canvas schreiben, das auf einen Run beschränkt ist.
Die Benutzer-Steuerungsebene kann außerdem ein Playbook erstellen und sofort alle
seine Operationen anwenden.

Die CLI synchronisiert derzeit Standard-Agent-Skills in den Skill-Speicher von Hermes.
Hermes kann sich außerdem mit einem gehosteten Playbook als entferntem HTTP-MCP-Server verbinden. Das
ist heute nützlich, aber noch kein vollständiges Bot-Mode-Deployment: Die CLI erstellt
derzeit kein benanntes Hermes-Profil und bildet nicht das vollständige Playbook auf dessen
`SOUL.md`, Profil-MCP-Konfiguration, Cron-Jobs und Metadaten ab.

Grok Bot ist aus Integrationssicht in einem früheren Stadium. Laut der Ankündigung
können Bots in Websites und Apps auch ohne saubere API oder MCP arbeiten. Das bedeutet,
ein Bot kann AgentPlaybooks über dessen Weboberfläche oder öffentliche
Playbook-Exporte nutzen. xAI hat in den Materialien zum Start jedoch weder eine externe Bot-Konfigurations-API
noch einen MCP-Anknüpfungspunkt noch ein Import-/Exportformat dokumentiert. Wir werden
nicht so tun, als gäbe es einen nativen Connector, bevor es ihn gibt.

## Was wir als Nächstes bauen sollten

Der erste konkrete Adapter sollte das Hermes-Profil-Deployment sein, weil dessen
Grundbausteine offen und explizit sind:

| Playbook | Hermes-Profil |
|---|---|
| Persona | `SOUL.md` |
| Skills | `skills/<name>/SKILL.md` |
| MCP-Server | Profil-`mcp.json` / `config.yaml` |
| Secret-Anforderungen | `.env.EXAMPLE`-Referenzen, niemals Secret-Werte |
| Routinen | `cron/`-Jobs des Profils |
| Deployment-Metadaten | Distributionsmetadaten des Profils plus Sync-Hash |

Der Befehl sollte vor dem Schreiben planen und stilles Überschreiben verweigern, genau wie
die bestehende CLI:

```bash
apb deploy <playbook> --target=hermes --profile=researcher
apb deploy <playbook> --target=hermes --profile=researcher --apply
```

Danach brauchen wir einen Deployment-Datensatz und einen Drift-Bericht: welche Playbook-Version
wo läuft, was die Laufzeit lokal geändert hat und ob gepullt, gepusht oder
die Abweichung bewusst beibehalten werden soll.

Für Grok Bot ist die sichere kurzfristige Brücke ein eingeschränkter Zugriffslink, mit dem ein
Bot ein Playbook nutzen kann, ohne einen kontoweiten API-Key zu erhalten. Ein nativer
Adapter sollte folgen, wenn xAI eine unterstützte Bot-API oder eine portable
Konfigurationsschnittstelle veröffentlicht.

## Die Frage, die wir überprüfen wollen

Die interessante Frage ist nicht mehr, ob Menschen dauerhafte KI-Teamkollegen
nutzen werden. Grok und Hermes haben beide darauf gesetzt.

Die Frage ist, ob der Agent hinter diesem Teamkollegen einen
Wechsel der Laufzeit überstehen soll.

Würden Sie für denselben Bot eine herstellerneutrale Definition über Hermes,
Grok, Coding-Agents und künftige Laufzeiten hinweg verwenden? Sollte ein Team eine Sammlung
unabhängiger Playbooks sein, oder sollte die gesamte Besetzung ein größeres Bundle bilden? Und
welche Teile der Memory sollten mitreisen und welche privater Ausführungszustand bleiben?

Wir entwickeln das offen. Lesen Sie das
[Integrationsdesign](/docs/bot-platform-integrations), sehen Sie sich das
[GitHub-Repository](https://github.com/matebenyovszky/agentplaybooks) an und sagen Sie
uns, wo die Abstraktion bricht.
