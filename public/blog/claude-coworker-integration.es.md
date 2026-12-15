---
title: Potencia Claude Coworker con AgentPlaybooks
description: Descubre cómo mejorar el nuevo Claude Coworker de Anthropic con skills portátiles, personas y memoria persistente de AgentPlaybooks.
date: 2026-01-20
author: Mate Benyovszky
---

# Potencia Claude Coworker con AgentPlaybooks

Anthropic acaba de lanzar **Claude Coworker** (también conocido como Claude Cowork) — un agente de IA revolucionario que funciona directamente en tu Mac. A diferencia de los asistentes basados en chat, Coworker puede *hacer* cosas de verdad: organizar archivos, convertir documentos, generar informes y automatizar flujos de trabajo sin que muevas un dedo.

Pero aquí está el reto: ¿cómo te aseguras de que Coworker siga las directrices específicas de tu empresa? ¿Cómo compartes una configuración de agente bien ajustada con tu equipo? Ahí es exactamente donde entra **AgentPlaybooks**.

## ¿Qué es Claude Coworker?

Claude Coworker es la versión preliminar de investigación de Anthropic de un agente de IA autónomo que:

- **Accede a tu sistema de archivos** — lee, escribe y organiza archivos en carpetas designadas
- **Ejecuta tareas de varios pasos** — planifica y completa flujos de trabajo complejos de forma autónoma
- **Usa conectores** — se integra con servicios externos y fuentes de datos
- **Aprende de skills** — sigue paquetes modulares de instrucciones (Claude Skills)

Está construido sobre la misma tecnología que Claude Code (la herramienta CLI de Anthropic orientada a desarrolladores), pero está pensado para todo el mundo — desde profesionales del marketing hasta responsables de operaciones.

## El poder de los Claude Skills

Los Claude Skills son paquetes de instrucciones que enseñan a Coworker a gestionar tareas concretas. Piensa en ellos como **experiencia portátil**. Un skill podría definir:

- Cómo organizar los informes de gastos por trimestre
- Cómo dar formato a las notas de reunión según una plantilla concreta
- Cómo generar informes de estado semanales a partir de datos sin procesar

AgentPlaybooks lleva este concepto más lejos al ofrecer una **plataforma universal** para crear, gestionar y compartir estos skills.

## Integrar AgentPlaybooks con Claude Coworker

### Método 1: Exportar skills en formato Claude Skills

Los skills de AgentPlaybooks ya son compatibles con el formato de herramientas de Anthropic. Para usarlos con Coworker:

1. **Exporta tu playbook** en formato Anthropic:
   ```
   https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic
   ```

2. **Convierte los skills en una carpeta local de skills** a la que Coworker pueda acceder:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
     | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
   ```

3. **Indica a Coworker dónde están tus skills** en la configuración de la app de Claude.

### Método 2: Integración MCP (recomendado)

La integración más potente es mediante el **Model Context Protocol (MCP)**. AgentPlaybooks ofrece un endpoint MCP en vivo para cada playbook:

```
https://apbks.com/api/mcp/YOUR_GUID
```

Configura los ajustes MCP de Claude Coworker:

```json
{
  "mcpServers": {
    "my-playbook": {
      "transport": "http",
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Ahora Coworker tiene acceso a:
- **Herramientas** — Todos los skills de tu playbook como funciones invocables
- **Recursos** — Personas, memoria y definiciones de skills
- **Memoria persistente** — Tu agente recuerda el contexto entre sesiones

### Método 3: Inyección en el prompt del sistema

Para configuraciones más sencillas, incluye tu playbook en el contexto de trabajo de Coworker:

1. Exporta como markdown:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown" > ~/Documents/playbook.md
   ```

2. Añádelo a tus carpetas designadas de Coworker como documento de referencia.

## Casos de uso reales

### 🏢 Trabajadores del conocimiento en empresas

*Problema*: El asistente de IA de cada empleado se comporta de forma diferente.
*Solución*: Crea un playbook de empresa con personas y skills estandarizados. Compártelo mediante una sola URL. El Coworker de todos sigue las mismas directrices.

### 📊 Automatización de informes

*Problema*: Los informes semanales tardan horas en elaborarse.
*Solución*: Crea un playbook con skills para:
- `extract_metrics` — Extraer datos de hojas de cálculo
- `format_report` — Aplicar la plantilla de la empresa
- `summarize_findings` — Generar un resumen ejecutivo

Coworker los ejecuta de forma autónoma cada viernes por la mañana.

### 📁 Organización de documentos

*Problema*: Archivos dispersos entre Descargas, el Escritorio y carpetas al azar.
*Solución*: Un playbook con reglas de organización en memoria:
- Facturas → `/Documents/Finance/Invoices/2026/`
- Capturas de pantalla → `/Documents/Screenshots/{date}/`
- Notas de reunión → `/Documents/Meetings/{project}/`

## Skills de ejemplo para Claude Coworker

Aquí tienes tres skills listos para producción que puedes añadir a tu playbook de AgentPlaybooks:

### Skill de organización de archivos

```json
{
  "name": "organize_files",
  "description": "Organize files in a folder according to predefined rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {
        "type": "string",
        "description": "Path to the folder containing files to organize"
      },
      "rules": {
        "type": "string",
        "description": "Organization rules in natural language"
      }
    },
    "required": ["source_folder"]
  }
}
```

### Skill de formato de documentos

```json
{
  "name": "format_document",
  "description": "Convert raw notes or data into a formatted document following company templates",
  "input_schema": {
    "type": "object",
    "properties": {
      "input_path": {
        "type": "string",
        "description": "Path to the source document"
      },
      "template": {
        "type": "string",
        "description": "Template name to apply (e.g., 'meeting_notes', 'weekly_report')"
      },
      "output_path": {
        "type": "string",
        "description": "Where to save the formatted document"
      }
    },
    "required": ["input_path", "template"]
  }
}
```

### Skill de generación de informes

```json
{
  "name": "generate_report",
  "description": "Generate a structured report from data files, including charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {
        "type": "array",
        "items": {"type": "string"},
        "description": "Paths to data files (CSV, Excel, JSON)"
      },
      "report_type": {
        "type": "string",
        "enum": ["weekly", "monthly", "quarterly", "custom"],
        "description": "Type of report to generate"
      },
      "include_charts": {
        "type": "boolean",
        "description": "Whether to include data visualizations"
      }
    },
    "required": ["data_sources", "report_type"]
  }
}
```

## ¿Por qué AgentPlaybooks + Claude Coworker?

| Reto | Solución de AgentPlaybooks |
|-----------|------------------------|
| Fragmentación de skills | Biblioteca de skills centralizada y versionada |
| Inconsistencia en el equipo | Playbooks compartidos mediante URL |
| Dependencia del proveedor | Exportación a cualquier formato (Anthropic, OpenAI, MCP) |
| Pérdida de contexto | Memoria persistente entre sesiones |
| Falta de visibilidad | Dashboard para gestionar todas las configuraciones de agentes |

## Primeros pasos

1. **Crea un playbook** en [apbks.com/dashboard](/dashboard)
2. **Añade tus skills y personas** con nuestro editor intuitivo
3. **Exporta mediante MCP** para conectarlo con Claude Coworker
4. **Compártelo con tu equipo** — una URL, sincronización instantánea

---

Claude Coworker representa el futuro de la asistencia con IA — agentes que de verdad *trabajan* a tu lado. Con AgentPlaybooks, te aseguras de que ese trabajo sea consistente, transferible y esté bajo tu control.

¿Listo para potenciar a tu compañero de trabajo con IA? [Empieza a construir tu playbook hoy →](/dashboard)
