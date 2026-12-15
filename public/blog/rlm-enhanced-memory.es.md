---
title: Presentamos la memoria mejorada con RLM - Contexto jerárquico para agentes de IA
description: AgentPlaybooks ahora admite los principios de los Modelos de Lenguaje Recursivos con niveles de memoria jerárquicos, plegado de contexto y archivado inteligente.
date: 2026-01-31
author: Mate Benyovszky
---

# Presentamos la memoria mejorada con RLM

Nos complace anunciar una actualización importante del sistema de memoria de AgentPlaybooks, inspirada en la investigación sobre **Modelos de Lenguaje Recursivos (RLM)**. Tus agentes de IA ahora pueden gestionar activamente su contexto mediante una organización jerárquica de la memoria.

## El desafío de la ventana de contexto

Todo modelo de IA tiene una ventana de contexto finita. A medida que las conversaciones crecen y las tareas se acumulan, los agentes pierden el acceso a la información anterior, un fenómeno conocido como **deterioro del contexto** (context rot). Los enfoques tradicionales truncan el historial o se basan en una recuperación ingenua, y a menudo pierden matices críticos.

## Nuestra solución: niveles de memoria inteligentes

El nuevo sistema de memoria introduce tres niveles que reflejan cómo gestionan la información los equipos eficaces:

### 🔥 Memoria de trabajo
Contexto de la tarea activa. Siempre se carga por completo en los prompts. Piensa en ella como el «bloc de notas» de tu agente para la tarea actual.

### 📋 Memoria contextual
Decisiones recientes y contexto de fondo. El agente ve **resúmenes** en su vista de contexto, con todos los detalles disponibles bajo demanda.

### 📚 Memoria a largo plazo
Conocimiento archivado y trabajo completado. Indexada y con búsqueda, pero no se carga automáticamente. Lo conserva todo sin inflar el contexto activo.

## Nuevas capacidades del agente

Tus agentes obtienen nuevas y potentes herramientas MCP:

| Herramienta | Qué hace |
|------|--------------|
| `consolidate_memories` | Combina memorias relacionadas en un único resumen |
| `promote_memory` | Eleva información importante a la memoria de trabajo |
| `get_memory_context` | Obtiene una vista de todos los niveles optimizada en tokens |
| `archive_memories` | Mueve el trabajo completado al almacenamiento a largo plazo |
| `get_memory_tree` | Visualiza las relaciones padre-hijo entre memorias |

## Ejemplo: gestión inteligente del contexto

```
Agent: "I've completed the user research phase. Let me consolidate these findings."

→ Calls consolidate_memories:
  - Combines 15 individual interview notes
  - Creates parent: "user_research_summary"
  - Archives details, keeps summary active
  
Result: Context reduced by 80%, key insights preserved
```

## Qué permite esto

1. **Sesiones más largas**: los agentes pueden trabajar en proyectos complejos de varias etapas sin perder el contexto inicial.

2. **Uso eficiente de tokens**: solo la información relevante ocupa la ventana de contexto.

3. **Acumulación de conocimiento**: el trabajo completado no se pierde: queda organizado y recuperable.

4. **Base de conocimiento del equipo**: los playbooks compartidos construyen memoria institucional con el tiempo.

## Primeros pasos

Las nuevas funciones de memoria funcionan automáticamente con los playbooks existentes. Para aprovecharlas al máximo:

1. **Usa los niveles de forma explícita**: al escribir memorias, especifica `tier: "working"` para las tareas activas.

2. **Añade resúmenes**: incluye campos `summary` para cargar el contexto rápidamente.

3. **Consolida con regularidad**: al terminar cada fase, consolida las memorias relacionadas.

## Próximos pasos

Seguimos mejorando el sistema de memoria con:

- **Editor visual de memoria**: vista de árbol y asistente de consolidación en la interfaz
- **Archivado automático**: procesos en segundo plano para una gestión inteligente de los niveles
- **Búsqueda semántica**: embeddings vectoriales para consultas de memoria en lenguaje natural

---

El sistema de memoria mejorado con RLM ya está disponible para todos los usuarios de AgentPlaybooks. [Crea un playbook](/dashboard) y dale a tus agentes la gestión de contexto que merecen.
