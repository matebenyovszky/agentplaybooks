---
title: Einführung der RLM-erweiterten Memory - Hierarchischer Kontext für KI-Agenten
description: AgentPlaybooks unterstützt jetzt Prinzipien von Recursive Language Models mit hierarchischen Memory-Ebenen, Kontextfaltung und intelligenter Archivierung.
date: 2026-01-31
author: Mate Benyovszky
---

# Einführung der RLM-erweiterten Memory

Wir freuen uns, ein großes Upgrade des Memory-Systems von AgentPlaybooks anzukündigen, inspiriert von der Forschung zu **Recursive Language Models (RLM)**. Ihre KI-Agenten können ihren Kontext jetzt durch eine hierarchische Organisation der Memory aktiv verwalten.

## Die Herausforderung des Kontextfensters

Jedes KI-Modell hat ein begrenztes Kontextfenster. Wenn Gespräche wachsen und Aufgaben sich häufen, verlieren Agenten den Zugriff auf frühere Informationen — ein Phänomen, das als **Context Rot** bekannt ist. Herkömmliche Ansätze kürzen entweder den Verlauf oder verlassen sich auf naives Retrieval und verlieren dabei oft entscheidende Nuancen.

## Unsere Lösung: Intelligente Memory-Ebenen

Das neue Memory-System führt drei Ebenen ein, die widerspiegeln, wie effektive Teams mit Informationen umgehen:

### 🔥 Arbeitsgedächtnis (Working Memory)
Aktiver Aufgabenkontext. Wird immer vollständig in Prompts geladen. Betrachten Sie es als den „Notizblock“ Ihres Agents für die aktuelle Aufgabe.

### 📋 Kontextuelle Memory (Contextual Memory)
Jüngste Entscheidungen und Hintergrundkontext. Der Agent sieht in seiner Kontextansicht **Zusammenfassungen**, die vollständigen Details sind bei Bedarf abrufbar.

### 📚 Langzeit-Memory (Long-Term Memory)
Archiviertes Wissen und abgeschlossene Arbeit. Indexiert und durchsuchbar, aber nicht automatisch geladen. Bewahrt alles auf, ohne den aktiven Kontext aufzublähen.

## Neue Fähigkeiten für Agents

Ihre Agents erhalten leistungsfähige neue MCP-Werkzeuge:

| Werkzeug | Was es tut |
|------|--------------|
| `consolidate_memories` | Fasst verwandte Erinnerungen zu einer einzigen Zusammenfassung zusammen |
| `promote_memory` | Hebt wichtige Informationen ins Arbeitsgedächtnis |
| `get_memory_context` | Liefert eine token-optimierte Ansicht aller Ebenen |
| `archive_memories` | Verschiebt abgeschlossene Arbeit in den Langzeitspeicher |
| `get_memory_tree` | Visualisiert Eltern-Kind-Beziehungen zwischen Erinnerungen |

## Beispiel: Intelligentes Kontextmanagement

```
Agent: "I've completed the user research phase. Let me consolidate these findings."

→ Calls consolidate_memories:
  - Combines 15 individual interview notes
  - Creates parent: "user_research_summary"
  - Archives details, keeps summary active
  
Result: Context reduced by 80%, key insights preserved
```

## Was dies ermöglicht

1. **Längere Sitzungen**: Agents können an komplexen, mehrstufigen Projekten arbeiten, ohne den frühen Kontext zu verlieren.

2. **Effiziente Token-Nutzung**: Nur relevante Informationen belegen das Kontextfenster.

3. **Wissensaufbau**: Abgeschlossene Arbeit geht nicht verloren — sie ist organisiert und abrufbar.

4. **Team-Wissensbasis**: Geteilte Playbooks bauen mit der Zeit ein institutionelles Gedächtnis auf.

## Erste Schritte

Die neuen Memory-Funktionen arbeiten automatisch mit bestehenden Playbooks. Um sie voll auszuschöpfen:

1. **Ebenen explizit verwenden**: Geben Sie beim Schreiben von Erinnerungen für aktive Aufgaben `tier: "working"` an.

2. **Zusammenfassungen hinzufügen**: Fügen Sie `summary`-Felder für schnelles Laden des Kontexts hinzu.

3. **Regelmäßig konsolidieren**: Konsolidieren Sie verwandte Erinnerungen nach Abschluss einer Phase.

## Wie es weitergeht

Wir bauen das Memory-System weiter aus mit:

- **Visueller Memory-Editor**: Baumansicht und Konsolidierungsassistent in der Oberfläche
- **Automatische Archivierung**: Hintergrundprozesse für intelligente Verwaltung der Ebenen
- **Semantische Suche**: Vektor-Embeddings für Memory-Abfragen in natürlicher Sprache

---

Das RLM-erweiterte Memory-System ist ab sofort für alle Nutzer von AgentPlaybooks verfügbar. [Erstellen Sie ein Playbook](/dashboard) und geben Sie Ihren Agents das Kontextmanagement, das sie verdienen.
