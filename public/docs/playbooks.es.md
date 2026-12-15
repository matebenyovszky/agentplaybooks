# ¿Qué es un playbook?

Un **playbook** es el entorno operativo completo de un agente de IA: todo lo que necesita para trabajar con eficacia, reunido en un único paquete portable. Piensa en él como el "perfil de trabajo" de una IA que viaja con ella a cualquier plataforma.

## El problema que resuelven los playbooks

Cuando usas asistentes de IA en distintas plataformas (ChatGPT, Claude, Gemini Gems/Gem agents, LLMs locales), te enfrentas a estos problemas:

- **Fragmentación del conocimiento** - Cada plataforma tiene su propia memoria y su propio contexto
- **Configuración repetida** - Recrear system prompts y configuraciones en todas partes
- **Dependencia de la plataforma** - El conocimiento acumulado por tu IA queda atrapado en un solo servicio
- **Sin portabilidad** - Cambiar de plataforma significa empezar de cero

AgentPlaybooks resuelve esto ofreciendo un **vault independiente de la plataforma** al que cualquier IA puede acceder.

## Componentes de un playbook

Un playbook combina los elementos que, en conjunto, definen el entorno de trabajo completo de un agente de IA:

### 1. Persona - Personalidad y estilo

La personalidad base del agente, su estilo de comunicación y su system prompt. Define **CÓMO** se comporta y responde el agente.

```markdown
# Persona Example

You are a senior software architect with 15 years of experience.
You:
- Write clean, well-documented code
- Explain complex concepts simply
- Ask clarifying questions before making assumptions
- Prefer simplicity over cleverness
```

**Casos de uso:**
- Voz de marca coherente en todas las interacciones con la IA
- Comportamiento específico de un rol (programador, redactor, analista)
- Estilos de interacción personalizados (formal, informal, técnico)

### 2. Instrucciones del proyecto - Cómo funciona este proyecto

Las reglas operativas siempre activas de un proyecto o espacio de trabajo: comandos de compilación,
convenciones, cosas que no se deben tocar. Es el contenido que las herramientas de agentes locales guardan en
`AGENTS.md` o `CLAUDE.md`, y cada sesión lo carga completo.

```markdown
# Project instructions

- Use pnpm, never npm.
- Run the test suite before committing.
- Do not edit anything under `/legacy` without asking.
```

Las instrucciones y la persona son campos deliberadamente separados. La persona es
*quién es el agente* y te acompaña de un proyecto a otro; las instrucciones son *cómo
funciona este proyecto* y se quedan con el proyecto. Un entorno de ejecución que necesite un único system
prompt los compone poniendo primero la persona.

A diferencia de las skills, las instrucciones nunca se seleccionan bajo demanda: siempre están en
el contexto, y por eso tienen su propio espacio en lugar de ir en una skill
llamada "main".

**Casos de uso:**
- Convenciones del repositorio y comandos de compilación
- Reglas de revisión y de publicación que comparte todo un equipo
- Barreras de protección ("nunca toques datos de producción")

### 3. Skills - Conocimiento y capacidades

Instrucciones y conocimiento portables en formato SKILL.md que el agente puede cargar. Las skills describen **CÓMO** abordar una tarea; las operaciones de red ejecutables corresponden a las integraciones MCP/OpenAPI.

```json
{
  "name": "Code review guide",
  "description": "Use when reviewing code for correctness and security",
  "content": "# Code review\nUse this checklist...",
  "licence": "MIT",
  "priority": 80
}
```

**Casos de uso:**
- Definiciones de tareas estructuradas
- Procedimientos específicos de la empresa
- Conocimiento experto de un dominio (jurídico, médico, técnico)
- Archivos incluidos (scripts, referencias, plantillas) que viajan con la skill
- [Demostraciones](./demonstrations.md): grabaciones de la tarea mientras se realiza, en orden de ejecución, para agentes que aprenden observando

### 4. Servidores MCP - Herramientas e integraciones

Herramientas y APIs externas a las que el agente puede acceder mediante el [Model Context Protocol](https://modelcontextprotocol.io/). MCP ofrece una forma estandarizada de que la IA use herramientas externas.

**Importante:** AgentPlaybooks descubre y ejecuta las operaciones MCP/OpenAPI configuradas a través de su proxy federado. El agente solo necesita el endpoint MCP del playbook.

```json
{
  "name": "database_tools",
  "tools": [
    {
      "name": "query_database",
      "description": "Execute a read-only SQL query",
      "inputSchema": {
        "type": "object",
        "properties": {
          "query": { "type": "string" },
          "database": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "db://schema",
      "name": "Database Schema",
      "mimeType": "application/json"
    }
  ]
}
```

**Casos de uso:**
- Acceso a bases de datos
- Operaciones del sistema de archivos
- Integraciones de APIs
- Definiciones de herramientas personalizadas

### 5. Canvas - Documentos de trabajo

Documentos markdown estructurados que sirven como espacio de trabajo persistente del agente. Notas, borradores, archivos del proyecto: documentos que el agente puede leer y escribir entre sesiones.

```markdown
# Project: Website Redesign

## Status
In Progress - Phase 2

## Key Decisions
- Using Next.js 16 with App Router
- Tailwind CSS for styling
- Supabase for backend

## Open Questions
- [ ] Confirm color palette with design team
- [ ] Review performance requirements

## Notes
2024-01-15: Initial meeting with stakeholders...
```

**Casos de uso:**
- Documentación del proyecto
- Notas y resúmenes de reuniones
- Borradores de documentos
- Notas de investigación
- Blocs de notas persistentes

### 6. Memoria - Contexto persistente

Almacenamiento clave-valor para recordar hechos, preferencias y estado entre sesiones. Es la memoria a largo plazo del agente para datos estructurados.

```json
{
  "user_preferences": {
    "code_style": "functional",
    "preferred_language": "TypeScript",
    "verbosity": "concise"
  },
  "project_context": {
    "name": "AgentPlaybooks",
    "stack": ["Next.js", "Supabase", "Cloudflare"],
    "last_task": "Implemented i18n support"
  }
}
```

**Casos de uso:**
- Preferencias del usuario
- Estado de la sesión
- Hechos acumulados
- Datos de configuración

### 7. Secretos - Credenciales seguras

Vault clave-valor cifrado para almacenar API keys, contraseñas y tokens. Los valores se cifran con AES-256-GCM. De forma predeterminada, nunca se exponen en texto plano a los agentes de IA (solo proxy). En su lugar, los agentes usan la herramienta MCP `use_secret` para inyectar estas credenciales en solicitudes HTTP del lado del servidor. Opcionalmente, los usuarios pueden habilitar **API Key Reveal** para cada secreto si un agente necesita explícitamente el valor sin procesar.

```json
{
  "OPENAI_API_KEY": "sk-...",
  "DB_PASSWORD": "super-secret-password"
}
```

**Casos de uso:**
- Autenticación de APIs (OpenAI, Anthropic, GitHub)
- Cadenas de conexión a bases de datos
- Secretos de firma de webhooks
- Tokens de servicios de terceros

## Cómo encaja todo

```
┌─────────────────────────────────────────────────────────────┐
│                        PLAYBOOK                             │
│  "My Coding Assistant"                                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   PERSONA   │  │   SKILLS    │  │ MCP SERVERS │         │
│  │             │  │             │  │             │         │
│  │ How I act   │  │ What I know │  │ Tools I use │         │
│  │ & respond   │  │ & can do    │  │ & connect   │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                     INSTRUCTIONS                      │  │
│  │                                                       │  │
│  │     Always-on rules for THIS project (AGENTS.md)      │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │         CANVAS          │  │         MEMORY          │  │
│  │                         │  │                         │  │
│  │   Working documents     │  │   Persistent facts      │  │
│  │   Notes, drafts, files  │  │   Key-value storage     │  │
│  └─────────────────────────┘  └─────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                       SECRETS                         │  │
│  │                                                       │  │
│  │      Encrypted keys, tokens, and credentials          │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
              Works on ANY AI platform:
         ChatGPT • Claude • Gemini • Local LLMs
              • Custom Agents • Future Robots
```

## Acceder a tu playbook

Una vez publicado, tu playbook está disponible en varios formatos:

| Formato | URL | Caso de uso |
|--------|-----|----------|
| JSON | `/api/playbooks/GUID` | Acceso programático |
| Markdown | `/api/playbooks/GUID?format=markdown` | Legible para personas |
| OpenAPI | `/api/playbooks/GUID?format=openapi` | ChatGPT Actions |
| Anthropic | `/api/playbooks/GUID?format=anthropic` | Claude API |
| MCP | `/api/mcp/GUID` | Model Context Protocol |

## Crear tu primer playbook

1. **Regístrate** en [apbks.com](https://apbks.com)
2. **Crea un playbook** desde el panel
3. **Añade una persona** - Define la personalidad de tu IA
4. **Añade skills** - Define lo que puede hacer
5. **Publica** - Hazlo accesible
6. **Conecta** - Dale la URL a tu IA

Consulta [Primeros pasos](./getting-started.md) para ver instrucciones detalladas.

## Trabajar en equipo

El propietario de un playbook puede invitar como editores a personas que hayan iniciado sesión desde la pestaña **Sharing**. Un playbook aceptado aparece en el panel del editor con una insignia **Shared** y se puede editar junto con sus propios playbooks.

Los editores pueden trabajar en el nombre, la descripción, la configuración, la persona, las skills, los servidores MCP, los adjuntos, el canvas y la memoria del playbook. Los editores también pueden gestionar secretos e inspeccionar los metadatos de las API keys. El propietario conserva el control exclusivo sobre la visibilidad, los colaboradores, la creación/rotación/revocación de API keys y la eliminación del playbook.

La colaboración entre personas está deliberadamente separada del acceso de los agentes. No envíes a una persona una API key de Admin o de Coworker como sustituto de una invitación: las API keys son credenciales de tipo bearer, mientras que una invitación de editor está vinculada a la cuenta que la acepta y se puede revocar de forma independiente.

Consulta [Colaboración en equipo](./team-collaboration.md) para ver el flujo de invitación, la matriz de permisos y el modelo de seguridad.

## Buenas prácticas

### Personas
- Sé específico sobre el estilo de comunicación
- Incluye ejemplos de buenas respuestas
- Define lo que la IA NO debe hacer

### Skills
- Usa nombres claros y descriptivos
- Incluye descripciones de los parámetros
- Añade ejemplos para las skills complejas

### Canvas
- Usa una estructura de documento coherente
- Incluye marcas de tiempo en las notas
- Organiza con encabezados claros

### Memoria
- Usa nombres de clave descriptivos
- Mantén los valores estructurados (JSON)
- Documenta qué almacena cada clave

## Próximos pasos

- [Integraciones con plataformas](./platform-integrations.md) - Conecta con ChatGPT, Claude, Gemini
- [Integración MCP](./mcp-integration.md) - Análisis en profundidad del Model Context Protocol
- [Referencia de la API](./api-reference.md) - Documentación completa de los endpoints

