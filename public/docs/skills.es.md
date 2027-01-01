# Skills

Las skills son definiciones estructuradas de capacidades que describen lo que puede hacer un agente de IA. Siguen el formato de la [estructura de skills de Anthropic](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use), lo que las hace compatibles con Claude y otros sistemas de IA.

## ¿Qué es una skill?

Una skill es una definición de capacidad reutilizable que incluye:

- **Nombre** - Identificador único de la skill
- **Descripción** - Lo que hace la skill (se usa para el razonamiento de la IA)
- **Definición** - Parámetros estructurados y esquema (JSON Schema)
- **Ejemplos** - Entradas/salidas de muestra para que la IA las entienda mejor

## ¿Por qué usar skills?

1. **Portabilidad** - La misma skill funciona en ChatGPT, Claude y agentes personalizados
2. **Consistencia** - El formato estandarizado garantiza un comportamiento fiable
3. **Reutilización** - Créala una vez y úsala en todas partes
4. **Comunidad** - Explora y añade skills desde el repositorio público

## Estructura de una skill

```json
{
  "name": "search_codebase",
  "description": "Search for code patterns, function definitions, or file contents in the project codebase",
  "definition": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "The search query or pattern to look for"
      },
      "file_type": {
        "type": "string",
        "description": "Filter by file extension (e.g., 'ts', 'py', 'md')",
        "optional": true
      },
      "max_results": {
        "type": "integer",
        "description": "Maximum number of results to return",
        "default": 10
      }
    },
    "required": ["query"]
  },
  "examples": [
    {
      "input": { "query": "handleSubmit", "file_type": "tsx" },
      "output": "Found 3 matches in src/components/..."
    }
  ]
}
```

## Demostraciones

Una skill puede apuntar a grabaciones de sí misma en ejecución, declaradas en el frontmatter de su `SKILL.md` bajo `demonstrations:`. Para un modelo fundacional de robótica que aprende una tarea a partir de una o unas pocas demostraciones, este es el núcleo ejecutable de la skill y no una ilustración a su lado, y el orden de la lista es el orden de ejecución.

```yaml
demonstrations:
  - provider: youtube
    ref: dQw4w9WgXcQ
    segments:
      - { start: 134, end: 158, label: grip the handle, comment: from below }
```

Un lector que solo procesa texto recibe las mismas grabaciones como una lista con marcas de tiempo, así que no se pierde nada en ningún caso. Consulta [Demostraciones](./demonstrations.md).

## Paquetes de código grandes

Una skill admite hasta 25 archivos adjuntos de 256 KB cada uno. Si su código es mayor, como suele ocurrir con las skills de robots, deja `SKILL.md` en el playbook y apunta al código en su repositorio Git con un bloque `bundle:` en el frontmatter:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

`commit` debe ser el hash completo; se rechazan ramas, etiquetas y hashes cortos, porque pueden cambiar después de que revises el código. `path` y `license` son opcionales. Si la skill enlaza archivos de otra parte del repositorio, indica esas rutas en `include`:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r1d-fold-clothes
  include:
    - skills/r1d-sandwich
```

El código que no está en Git, como un paquete descargado, puede ser un `.zip` o `.tar.gz` en una dirección `https` pública, con su SHA-256:

```yaml
bundle:
  archive: https://example.org/skills/pour-tea.zip
  sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

Una versión de una skill de [OpenSauce](https://robot-opensauce.com) se referencia con la URL de su archivo y la suma de verificación que OpenSauce publica para esa versión. Para descargarla hace falta un token de acceso de OpenSauce, que el comando de descarga lee de `OPENSAUCE_TOKEN` en la máquina donde se ejecuta. El token solo se envía a OpenSauce y nunca se guarda en el playbook:

```yaml
bundle:
  archive: https://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive
  sha256: 02ed8f93a543e2e855ad74109a16b071082f28be3a9a0596568bf2ff55d4c270
```

Una [instancia autoalojada](./self-hosting.md#paquetes-de-skills) también puede guardar el propio archivo. En ninguno de los tres casos AgentPlaybooks limita el número de archivos, su tamaño ni la profundidad de directorios.

`get_skill` devuelve el bloque con un enlace, los comandos de descarga y el directorio del que parten los enlaces relativos de `SKILL.md`. La exportación a Markdown muestra lo mismo. AgentPlaybooks no ejecuta ni revisa el código, y no descarga nada por su cuenta: lo descarga quien ejecuta la skill, y conviene que lo revise antes.

El [starter de Unitree R1-7a](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort) es un ejemplo completo.

## Crear skills

### Desde el panel

1. Ve a tu playbook
2. Haz clic en **"Add Skill"**
3. Rellena los detalles de la skill
4. Pruébala con entradas de ejemplo
5. Guárdala y, opcionalmente, publícala en la comunidad

### Mediante la API

```bash
POST /api/playbooks/:guid/skills
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "name": "my_custom_skill",
  "description": "Does something useful",
  "definition": { ... }
}
```

## Compatibilidad con Anthropic

Las skills de AgentPlaybooks están diseñadas para ser directamente compatibles con el formato de uso de herramientas de Anthropic:

```python
# Python example with Claude
import anthropic

# Fetch skills from AgentPlaybooks
skills_response = requests.get("https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic")
tools = skills_response.json()["tools"]

# Use with Claude
client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=1024,
    tools=tools,  # Skills from AgentPlaybooks
    messages=[{"role": "user", "content": "Search for handleSubmit"}]
)
```

## Compatibilidad con OpenAI GPT

Las skills también se pueden exportar en formato OpenAPI para los Custom GPTs de ChatGPT:

```
GET /api/playbooks/:guid?format=openapi
```

Esto devuelve una especificación OpenAPI 3.0 que se puede usar como GPT Action.

## Empieza con un flujo de trabajo

Visita [Explore](/explore) para ver casos de uso prácticos y pequeños playbooks iniciales propios:

- **Traspaso de proyecto** — lleva decisiones verificadas y próximas acciones a otra sesión.
- **Informe de investigación** — responde a una pregunta concreta con fuentes e incertidumbres explícitas.
- **Revisión de cambios** — inspecciona un cambio, prioriza los riesgos relevantes y verifica el resultado.

Copia un playbook inicial a un playbook privado antes de añadir detalles del proyecto. Añade o importa
skills y configura conexiones MCP desde el panel del playbook. Explore explica
los flujos de trabajo; no es un marketplace de skills ni de MCP.

## Buenas prácticas

1. **Descripciones claras** - La IA las usa para decidir cuándo usar la skill
2. **Parámetros específicos** - Los esquemas bien definidos reducen los errores
3. **Ejemplos** - Incluye ejemplos variados para que la IA entienda mejor
4. **Skills atómicas** - Cada skill debe hacer una sola cosa bien
5. **Versiona con cuidado** - Cambiar los esquemas puede romper integraciones existentes

---

## Skills compatibles con Claude Coworker

[Claude Coworker](https://claude.ai/cowork) es el agente de IA de escritorio de Anthropic que puede organizar archivos, convertir documentos y automatizar flujos de trabajo. Las skills de AgentPlaybooks funcionan directamente con Coworker mediante MCP.

### Skill de organización de archivos

```json
{
  "name": "organize_files",
  "description": "Organize files in a folder according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {
        "type": "string",
        "description": "Path to folder containing files to organize"
      },
      "rules": {
        "type": "string",
        "description": "Organization rules in natural language (e.g., 'PDFs to Documents/PDFs, images to Photos by month')"
      },
      "dry_run": {
        "type": "boolean",
        "description": "Preview changes without moving files",
        "default": true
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
  "description": "Convert raw notes or data into formatted documents following company templates",
  "input_schema": {
    "type": "object",
    "properties": {
      "input_path": {
        "type": "string",
        "description": "Path to source document"
      },
      "template": {
        "type": "string",
        "enum": ["meeting_notes", "weekly_report", "project_brief", "custom"],
        "description": "Template to apply"
      },
      "output_format": {
        "type": "string",
        "enum": ["markdown", "html", "pdf"],
        "default": "markdown"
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
  "description": "Generate structured reports from data files with optional charts and executive summary",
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
        "enum": ["weekly", "monthly", "quarterly", "custom"]
      },
      "include_charts": {
        "type": "boolean",
        "description": "Include data visualizations",
        "default": true
      },
      "executive_summary": {
        "type": "boolean",
        "description": "Generate executive summary section",
        "default": true
      }
    },
    "required": ["data_sources", "report_type"]
  }
}
```

### Usar skills con Coworker

Exporta las skills de tu playbook para Claude Coworker:

```bash
# Export skills in Anthropic format
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Conectarse mediante MCP es la mejor opción, porque las skills y la memoria se mantienen actualizadas
en lugar de copiarse una sola vez. Cowork lee los plugins y conectores de tu
cuenta de claude.ai: instala el plugin de AgentPlaybooks desde
[Customize → Plugins](https://claude.ai/customize/plugins), o añade
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` como conector personalizado; consulta
[AgentPlaybooks en Claude](/docs/claude). `claude_desktop_config.json` no
sirve para esto: solo contiene servidores stdio locales, y una `url` en él se ignora
sin ningún error.
