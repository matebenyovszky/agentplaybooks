# Integraciones con plataformas

Esta guía explica cómo conectar tus AgentPlaybooks con diversas plataformas de IA, tanto a través de interfaces web como de APIs programáticas.

Para compañeros de equipo multiagente persistentes, consulta
[Equipos de bots portables: Grok Bot y Hermes Bot Mode](./bot-platform-integrations.md).
Esa guía distingue las integraciones disponibles hoy de los adaptadores de
despliegue nativos planificados.

## Memoria nativa de Hermes

Hermes Agent puede usar AgentPlaybooks como proveedor de memoria nativo a través de su CLI
y de la configuración de Desktop. Sigue la [guía de memoria de Hermes](./hermes-memory.md) para
instalar el plugin y conectar un playbook **privado** con una clave limitada al playbook.
Los requisitos previos de playbooks públicos que aparecen a continuación no se aplican a la memoria personal de Hermes.

## Requisitos previos para integraciones de playbooks públicos

Antes de integrar, asegúrate de tener:

1. Un playbook publicado con una URL pública: `https://apbks.com/api/playbooks/YOUR_GUID`
2. (Opcional) Una API key para la funcionalidad de escritura de vuelta (write-back)
3. La URL del formato que prefieras a mano:
   - **JSON**: `/api/playbooks/YOUR_GUID` (recomendado para Gemini Gems)
   - **Markdown**: `/api/playbooks/YOUR_GUID?format=markdown`
   - **OpenAPI**: `/api/playbooks/YOUR_GUID?format=openapi`
   - **Anthropic**: `/api/playbooks/YOUR_GUID?format=anthropic`
   - **MCP**: `/api/mcp/YOUR_GUID`

Nota: el manifiesto MCP (`/api/playbooks/YOUR_GUID?format=mcp`) es una exportación estática, mientras que el endpoint del servidor MCP (`/api/mcp/YOUR_GUID`) es un servicio MCP en vivo.

---

# Parte 1: Integraciones mediante interfaz web

Estas son instrucciones paso a paso para conectar playbooks a través de las interfaces web de las plataformas de IA.

---

## OpenAI ChatGPT (Custom GPTs)

Los usuarios de ChatGPT Plus, Team o Enterprise pueden crear Custom GPTs que usen tu playbook.

### Paso 1: Crea un nuevo GPT

1. Ve a [chat.openai.com](https://chat.openai.com)
2. Haz clic en el icono de tu perfil → **My GPTs** → **Create a GPT**
3. O ve directamente a [chatgpt.com/gpts/editor](https://chatgpt.com/gpts/editor)

### Paso 2: Configura el GPT

En la pestaña **Create**, rellena:

- **Name**: el nombre de tu asistente
- **Description**: una breve descripción de lo que hace
- **Instructions**: este es tu system prompt

### Paso 3: Añade las instrucciones del sistema

En el campo **Instructions**, añade:

```
You are an AI assistant configured with a playbook from AgentPlaybooks.

IMPORTANT: At the start of each conversation, fetch your configuration:
1. Call the "getPlaybook" action to retrieve your personas, skills, and memory
2. Apply the persona(s) defined in the response
3. Use the skills as guidelines for your capabilities
4. Reference the memory for persistent context

Always follow the system prompts and guidelines defined in your playbook.
If the playbook contains memory entries, use them as context for your responses.
```

### Paso 4: Añade una acción (integración de API)

1. Desplázate hasta **Actions** → haz clic en **Create new action**
2. Haz clic en **Import from URL**
3. Introduce tu URL de OpenAPI:
   ```
   https://apbks.com/api/playbooks/YOUR_GUID?format=openapi
   ```
4. Haz clic en **Import**

Esto crea una acción llamada `getPlaybook` que obtiene tu configuración.

### Paso 5: Habilita capacidades adicionales

Habilita estas opciones para obtener los mejores resultados:

- ✅ **Web Browsing** - Para obtener actualizaciones del playbook
- ✅ **Code Interpreter** - Para ejecutar skills relacionadas con código
- ✅ **DALL-E Image Generation** - Si tu playbook incluye skills relacionadas con imágenes

### Paso 6: Configuración del modelo y del razonamiento

Para obtener los mejores resultados con playbooks complejos:

1. Si está disponible, selecciona **GPT-4o** o **GPT-4** como modelo base
2. Para tareas de razonamiento, considera habilitar el modo **Reasoning** (modelos o1/o3)

### Paso 7: Prueba y publica

1. Prueba en el panel de vista previa (Preview)
2. Haz clic en **Create** / **Update**
3. Elige la visibilidad: **Only me**, **Anyone with a link** o **Public**

### Avanzado: escritura de memoria de vuelta

Para permitir que tu GPT guarde memorias de vuelta en el playbook:

1. Añade otra acción con este esquema OpenAPI:

```yaml
openapi: 3.1.0
info:
  title: AgentPlaybooks Memory API
  version: "1.0"
servers:
  - url: https://apbks.com
paths:
  /api/playbooks/{guid}/memory/{key}:
    put:
      operationId: writeMemory
      summary: Store a memory entry
      parameters:
        - name: guid
          in: path
          required: true
          schema:
            type: string
          description: Your playbook GUID
        - name: key
          in: path
          required: true
          schema:
            type: string
          description: Memory key name
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                value:
                  type: object
                  description: The value to store
      responses:
        "200":
          description: Memory saved successfully
      security:
        - bearerAuth: []
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
```

2. En la configuración de la acción, establece **Authentication** en **API Key**
3. Introduce tu API key de AgentPlaybooks (formato: `apb_live_xxx...`)

---

## Anthropic Claude (claude.ai)

### Recomendado: el plugin o un connector

Claude se conecta a un playbook en vivo mediante MCP —en la web, en Claude Desktop, en
Cowork y en el móvil— e inicia sesión con tu cuenta de AgentPlaybooks, así que no hay
ninguna clave que pegar:

- **El plugin de AgentPlaybooks** llega a todos los playbooks de tu cuenta y añade una
  skill para usarlos. Añádelo desde
  [Customize → Plugins](https://claude.ai/customize/plugins).
- **Un connector personalizado** llega a un solo playbook —de modo que se aplican su persona
  y sus instrucciones— o a toda la cuenta. Añade `https://agentplaybooks.ai/api/mcp/YOUR_GUID`
  en [Customize → Connectors](https://claude.ai/customize/connectors).

[AgentPlaybooks en Claude](/docs/claude) tiene las instrucciones paso a paso para ambos, incluidos
los planes Team y Enterprise. Los métodos siguientes copian en cambio un playbook en un Project;
funcionan sin connector, pero la memoria y las skills no se mantienen en vivo.

### Método 1: Usar Projects

Los usuarios de Claude Pro y Team pueden crear Projects con instrucciones personalizadas.

#### Paso 1: Crea un Project

1. Ve a [claude.ai](https://claude.ai)
2. Haz clic en **Projects** en la barra lateral
3. Haz clic en **+ New Project**
4. Ponle nombre a tu proyecto

#### Paso 2: Añade las instrucciones del Project

En el campo **Project Instructions**, añade:

```
## Your Configuration

Fetch your playbook configuration from:
https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Follow the personas, skills, and guidelines defined there.

## Initial Setup

At the start of each conversation:
1. Reference the playbook context provided above
2. Apply the persona defined in the playbook
3. Use the skills as your capability guidelines
4. Check memory entries for persistent context

## Memory Management

To view current memories:
https://apbks.com/api/playbooks/YOUR_GUID/memory

When you need to remember something for future conversations, inform the user
that they can manually update the playbook memory, or provide them with the
data to save.
```

#### Paso 3: Añade archivos de conocimiento (opcional)

1. Haz clic en **Add content** → **Add files**
2. Descarga tu playbook como archivo de texto:
   ```
   curl https://apbks.com/api/playbooks/YOUR_GUID?format=markdown -o playbook.md
   ```
3. Sube `playbook.md` al proyecto

#### Paso 4: Configura los ajustes del modelo

Para obtener los mejores resultados:
- Usa **Claude Sonnet 4** o **Claude Opus 4** para tareas complejas
- Habilita **Extended thinking** para playbooks con mucho razonamiento
- Establece un **Thinking budget** adecuado (más alto para análisis complejos)

### Método 2: System prompt manual

Para conversaciones individuales sin Projects:

1. Inicia un nuevo chat
2. En tu primer mensaje, incluye:

```
Please configure yourself with this playbook:

[Paste the content from: https://apbks.com/api/playbooks/YOUR_GUID?format=markdown]

Follow these instructions as your operational guidelines for this conversation.
```

---

## Google Gemini (Gems / Gem agent)

### Usar Gems (Gemini Advanced)

Los usuarios de Gemini Advanced pueden crear Gems con instrucciones personalizadas.

#### Paso 1: Crea un Gem

1. Ve a [gemini.google.com](https://gemini.google.com)
2. Haz clic en **Gem manager** en la barra lateral
3. Haz clic en **+ New Gem**

#### Paso 2: Configura el Gem

- **Name**: el nombre de tu asistente
- **Instructions**: añade tu system prompt

#### Paso 3: Añade las instrucciones del sistema (JSON funciona bien para Gems)

```
You are an AI assistant configured with an AgentPlaybooks playbook.

## Your Configuration

At the start of each conversation, reference your playbook configuration.
For Gemini Gems, the JSON format works well:
https://apbks.com/api/playbooks/YOUR_GUID

## Personas
[Copy the personas section from your playbook's markdown export]

## Skills
[Copy the skills section from your playbook's markdown export]

## Memory
Check for persistent context at: https://apbks.com/api/playbooks/YOUR_GUID/memory

## Operating Guidelines
1. Always follow your defined persona(s)
2. Use your skills as capability guidelines
3. Reference memory for context about the user or project
4. Be consistent with your playbook's defined behavior
```

#### Paso 4: Habilita extensiones

Si tu playbook incluye skills relacionadas con la web:
- Habilita la extensión **Google Search**
- Habilita la extensión **Google Workspace** para skills de documentos

#### Paso 5: Ajustes del modelo

Para playbooks con mucho razonamiento:
- Se recomienda Gemini 2.0 Flash with Thinking para tareas complejas
- Habilita Deep Research para playbooks orientados a la investigación

### Alternativa: Google AI Studio

Para tener más control, usa [aistudio.google.com](https://aistudio.google.com):

1. Crea un nuevo prompt
2. Añade el contenido de tu playbook como instrucción del sistema
3. Guárdalo como prompt ajustado para reutilizarlo

---

## xAI Grok

### Grok Bot (beta temprana)

[Grok Bot](https://x.ai/news/introducing-grok-bot) da a cada Bot un ordenador
en la nube siempre activo y le permite trabajar a través de sitios web y aplicaciones, incluidas
superficies sin API ni servidor MCP. Los Bots pueden aprender rutinas que se les demuestran,
trabajar en paralelo, enviarse mensajes entre sí y coordinarse en chats de grupo.

A fecha de 18 de agosto de 2026, el material de lanzamiento de xAI no documenta ninguna API
pública de gestión de Bots, punto de conexión MCP ni formato portable de importación/exportación. Por
tanto, el puente actual se basa en la web y en el uso del ordenador (computer use), no en un connector nativo.

Para un playbook público de solo lectura, dale al Bot esta URL:

```text
https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
```

Pídele que lea el playbook antes de empezar la tarea y que trate la persona,
las instrucciones y las skills como su contexto operativo. Como el Bot puede trabajar en
aplicaciones web, también puede usar el panel de AgentPlaybooks como cualquier otro
sitio.

No pegues una API key de toda la cuenta en una conversación con un Bot. Los flujos de trabajo
privados y de escritura de vuelta deben usar una credencial dedicada limitada al playbook mediante
un flujo de credenciales seguro, o las concesiones de acceso de corta duración planificadas.

### Chat de Grok y API del modelo

Para chats normales de Grok o aplicaciones creadas con la API de modelos de xAI, obtén el
playbook como Markdown y úsalo como contexto del sistema:

```
You are an AI assistant operating according to an AgentPlaybooks configuration.

## Playbook URL
https://apbks.com/api/playbooks/YOUR_GUID

## Instructions
1. Fetch and follow the playbook configuration at the start of each conversation
2. Apply the persona(s) defined in the playbook
3. Use skills as your capability guidelines
4. Reference memory for persistent context

## Persona
[Paste your persona content here]

## Skills
[List your skills here]

## Memory Context
Check: https://apbks.com/api/playbooks/YOUR_GUID/memory
```

Grok Bot y la API de modelos de xAI son superficies de integración separadas. No des por hecho
que las herramientas de la API del modelo pasan automáticamente a estar disponibles para un Grok Bot.

---

## Nous Hermes Agent y Bot Mode

[Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
convierte los perfiles de Hermes en una plantilla de Bots persistentes. Cada perfil puede tener
su propio modelo, `SOUL.md`, memoria, skills, servidores MCP, credenciales, sesiones
y rutinas.

Compatibilidad actual de AgentPlaybooks:

```bash
# Synchronize standard Agent Skills into the Hermes skill store
apb sync --target=hermes --apply
```

Hermes también puede conectarse a un playbook alojado como servidor MCP HTTP remoto
añadiendo el endpoint del playbook a la configuración `mcp_servers` del perfil
seleccionado:

```yaml
mcp_servers:
  agentplaybooks:
    url: "https://agentplaybooks.ai/api/mcp/YOUR_GUID"
    headers:
      Authorization: "Bearer ${AGENTPLAYBOOKS_PLAYBOOK_KEY}"
```

El destino actual de la CLI sincroniza las skills con el almacén predeterminado de Hermes; todavía
no crea ni configura por completo un perfil de Bot Mode con nombre. El adaptador planificado
consciente de perfiles asignará la persona a `SOUL.md`, las skills al directorio de skills
del perfil, las definiciones MCP a la configuración del perfil y los nombres de secretos a
un `.env.EXAMPLE` sin copiar los valores. Consulta el
[diseño de equipos de bots portables](./bot-platform-integrations.md) para conocer el estado exacto
y la hoja de ruta.

---

## Claude Cowork y Claude Desktop

Cowork es el modo agente de la aplicación de escritorio de Claude, capaz de organizar archivos,
convertir documentos y ejecutar flujos de trabajo de varios pasos. Lee los plugins y connectors
de tu cuenta de claude.ai, así que un playbook conectado allí ya está disponible
en Cowork y en el chat de Claude Desktop.

### Método 1: Plugin o connector (recomendado)

Instala el plugin de AgentPlaybooks desde
[Customize → Plugins](https://claude.ai/customize/plugins), o añade
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` como connector personalizado en
[Customize → Connectors](https://claude.ai/customize/connectors), y después inicia sesión.
Consulta [AgentPlaybooks en Claude](/docs/claude). En Cowork, los comandos del plugin se ejecutan
como `/agentplaybooks:doctor` y `/agentplaybooks:sync`.

No lo añadas a `claude_desktop_config.json`: ese archivo solo contiene servidores
stdio locales, y una `url` escrita allí se ignora sin ningún error.

Cowork tendrá acceso a:
- **Herramientas**: todas las skills del playbook como funciones invocables
- **Recursos**: personas, memoria y definiciones de skills
- **Memoria persistente**: contexto que se mantiene entre sesiones

### Método 2: Exportación a una carpeta de skills

Exporta las skills de tu playbook a una carpeta local:

```bash
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Indica a Claude Coworker esta carpeta en la configuración de la aplicación.

### Método 3: System prompt mediante documento de referencia

1. Exporta como markdown:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown" > ~/Documents/playbook.md
   ```

2. Añade `playbook.md` a las carpetas designadas de Coworker como referencia.

### Skills de ejemplo para Claude Coworker

```json
{
  "name": "organize_files",
  "description": "Organize files according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {"type": "string", "description": "Folder containing files to organize"},
      "rules": {"type": "string", "description": "Organization rules in natural language"}
    },
    "required": ["source_folder"]
  }
}
```

```json
{
  "name": "generate_report",
  "description": "Generate structured reports from data files with charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {"type": "array", "items": {"type": "string"}},
      "report_type": {"type": "string", "enum": ["weekly", "monthly", "quarterly"]}
    },
    "required": ["data_sources", "report_type"]
  }
}
```

---

## Clawdbot (asistente de IA autoalojado)

Clawdbot es un asistente de IA de código abierto y autoalojado que conecta WhatsApp, Telegram y Discord con las APIs de Claude/ChatGPT/Gemini. Ofrece compatibilidad completa con MCP y se ejecuta en hardware local para preservar la privacidad.

### Paso 1: Obtén tu endpoint MCP

Cada playbook público ofrece un endpoint MCP:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### Paso 2: Configura Clawdbot

Añade a tu `config.yaml` de Clawdbot:

```yaml
llm:
  provider: anthropic
  model: claude-sonnet-4-20250514

mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Paso 3: Habilita la escritura de memoria de vuelta (opcional)

Para una sincronización bidireccional de la memoria, añade autenticación:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx  # Your AgentPlaybooks API key
    write_enabled: true
```

### Paso 4: Verifica la conexión

```bash
clawdbot status

# Output:
# MCP Servers:
#   ✓ agent-playbook (connected)
#     - Tools: 5 available
#     - Resources: 3 available
```

### Lo que Clawdbot hereda de tu playbook

| Componente del playbook | Función de Clawdbot |
|-------------------|------------------|
| Skills | Accesibles mediante las herramientas list_skills / get_skill |
| Personas | Comportamiento del system prompt |
| Memoria | Estado compartido entre plataformas |

### Playbook de ejemplo listo para Clawdbot

```json
{
  "name": "Clawdbot Personal Assistant",
  "personas": [{
    "name": "Assistant",
    "system_prompt": "You are a helpful personal assistant. Be concise in messaging contexts."
  }],
  "skills": [
    {"name": "quick_search", "description": "Search web and return brief summary"},
    {"name": "set_reminder", "description": "Create reminder via current platform"},
    {"name": "manage_task", "description": "Add, complete, or list tasks"}
  ],
  "memory": {
    "preferred_language": "en",
    "notification_hours": "09:00-22:00"
  }
}
```

---

## Tabla comparativa: interfaces web

| Plataforma | Instrucciones personalizadas | Acciones/herramientas | Memoria | Modo de razonamiento |
|----------|-------------------|---------------|--------|----------------|
| ChatGPT (GPT) | ✅ System prompt | ✅ Acciones OpenAPI | ✅ Mediante API | ✅ Modelos o1/o3 |
| Claude (web, Desktop, móvil) | ✅ Instrucciones del playbook mediante connector | ✅ Herramientas MCP | ✅ Mediante MCP | ✅ Extended thinking |
| Gemini | ✅ Gems | ⚠️ Solo extensiones | 📥 Solo lectura | ✅ Modo thinking |
| Grok | ✅ Projects | ⚠️ Limitado | 📥 Solo lectura | ✅ Modo thinking |
| Claude Cowork | ✅ Plugin o connector | ✅ Herramientas MCP | ✅ Mediante MCP | ✅ Integrado |
| Clawdbot | ✅ Configuración MCP | ✅ Herramientas MCP | ✅ Bidireccional | ✅ Mediante el LLM de backend |

---

# Parte 2: Integraciones programáticas / mediante API

Estas son instrucciones para desarrolladores que integran playbooks en sus aplicaciones.

---

## Cursor IDE

Cursor es un editor de código con IA y compatibilidad nativa con MCP. Conectar un playbook de AgentPlaybooks da al agente de IA de Cursor acceso a las herramientas, los recursos y la memoria de tu playbook.

**Con un clic:** [Añade tu cuenta de AgentPlaybooks a Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D), o usa **Add to Cursor** en la pestaña **Integrations** de un playbook para ese playbook concreto. VS Code tiene los mismos enlaces: consulta [instalación con un clic](/docs/mcp-integration). Los pasos siguientes son la vía manual, con una API key.

### Paso 1: Obtén tu endpoint MCP

El endpoint MCP de tu playbook:

```
https://apbks.com/api/mcp/YOUR_GUID
```

> **Consejo:** ve a la pestaña **Integrations** del panel de tu playbook para obtener una configuración lista para copiar con el GUID correcto.

### Paso 2: Añade la configuración MCP

Crea o edita `.cursor/mcp.json` en la raíz de tu proyecto (a nivel de proyecto) o `~/.cursor/mcp.json` (global):

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Para **playbooks privados**, añade cabeceras de autenticación:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

### Paso 3: Reinicia Cursor

Después de guardar la configuración, reinicia Cursor o recarga la ventana. Las herramientas MCP del playbook aparecerán en el panel de herramientas de Cursor.

### Paso 4: Verifica la conexión

Deberías ver las herramientas integradas de tu playbook en la lista cuando Cursor muestre las herramientas MCP disponibles. Las herramientas integradas incluyen `list_skills`, `get_skill`, `read_memory`, `write_memory`, `search_memory`, `read_canvas`, etc. Las skills son accesibles mediante las herramientas `list_skills` y `get_skill`; no se exponen como herramientas separadas.

### Lo que Cursor obtiene de tu playbook

| Componente del playbook | Integración en Cursor |
|---|---|
| Skills | Accesibles mediante las herramientas list_skills / get_skill y el recurso Skills |
| Personas | Contexto del system prompt mediante recursos |
| Memoria | Almacenamiento clave-valor persistente (lectura/escritura) |
| Canvas | Espacio de trabajo de documentos estructurados |
| Secretos | Proxy de credenciales del lado del servidor |

### Notas sobre autenticación

- **Playbooks públicos**: no se necesita API key para el acceso de lectura
- **Playbooks privados**: requieren una Playbook API Key en la cabecera `Authorization`
- **Operaciones de escritura** (memoria, canvas): siempre requieren una API key con los permisos adecuados
- Genera las API keys desde la pestaña **Integrations** del panel de tu playbook

### Solución de problemas

- Asegúrate de que `.cursor/mcp.json` sea JSON válido (sin comas finales, con las comillas correctas)
- Comprueba que el GUID coincida con tu playbook
- Para playbooks privados, verifica que la API key empiece por `apb_live_` y que no se haya revocado
- Prueba el endpoint: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

---

## Claude Code (agente de CLI)

Claude Code es la herramienta de CLI agéntica de Anthropic para tareas de programación.

### Método 1: Usar la configuración MCP

La integración más limpia es mediante MCP (Model Context Protocol).

#### Paso 1: Configura MCP

Añade el playbook y luego inicia sesión desde `/mcp`; el endpoint usa OAuth, así que no
se necesita ninguna clave:

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

O instala el plugin, que añade el connector de la cuenta (todos los playbooks) y los
comandos `/agentplaybooks:doctor` y `/agentplaybooks:sync`:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Para un `.mcp.json` que el equipo comparte en el repositorio, `apb connect YOUR_GUID --apply`
escribe en cambio una entrada que lee una API key desde una variable de entorno, para
trabajos de CI y clientes que no pueden ejecutar un inicio de sesión en el navegador. `claude_desktop_config.json`
es un archivo de otra aplicación y solo acepta servidores stdio locales.

#### Paso 2: Verifica la conexión

```bash
claude mcp list
```

Deberían aparecer las herramientas y los recursos de tu playbook.

#### Paso 3: Úsalo en Claude Code

Al ejecutar Claude Code, tendrá acceso automáticamente a:
- Las herramientas de tu playbook (a partir de las skills)
- Los recursos de tu playbook (personas, memoria, skills)

```bash
claude "Use my playbook configuration to review this code"
```

### Método 2: Archivo de system prompt

Crea un archivo `.claude` o `CLAUDE.md` en tu proyecto:

```markdown
# Project Configuration

## Playbook
This project uses AgentPlaybooks configuration from:
https://apbks.com/api/playbooks/YOUR_GUID

## Persona
[Paste your persona here]

## Skills
[Paste your skills here]

## Guidelines
1. Follow the persona defined above
2. Use skills as your capability reference
3. Check memory at the URL above for context
```

### Método 3: System prompt por línea de comandos

```bash
claude --system-prompt "$(curl -s https://apbks.com/api/playbooks/YOUR_GUID?format=markdown)" "Your task here"
```

---

## OpenAI Responses API (GPT-5 / GPT-4.1)

La Responses API es la nueva API agéntica de OpenAI, compatible con herramientas y conversaciones de varios turnos.

### Integración básica

```python
import openai
import requests

# Fetch playbook configuration
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = openai.OpenAI()

# Create response with playbook context
response = client.responses.create(
    model="gpt-4.1",  # or gpt-5
    instructions=playbook["system_prompt"],
    input="Your user message here",
    tools=convert_anthropic_to_openai_tools(playbook["tools"]),
    # Enable reasoning for complex tasks
    reasoning={
        "effort": "high"  # low, medium, high
    }
)

print(response.output_text)
```

### Función auxiliar de conversión de herramientas

```python
def convert_anthropic_to_openai_tools(anthropic_tools):
    """Convert Anthropic tool format to OpenAI format"""
    openai_tools = []
    for tool in anthropic_tools:
        openai_tools.append({
            "type": "function",
            "function": {
                "name": tool["name"],
                "description": tool["description"],
                "parameters": tool["input_schema"]
            }
        })
    return openai_tools
```

### Con escritura de memoria de vuelta

```python
import requests

def write_memory(guid, key, value, api_key):
    """Write a memory entry to the playbook"""
    response = requests.put(
        f"https://apbks.com/api/playbooks/{guid}/memory/{key}",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        },
        json={"value": value}
    )
    return response.json()

# Use in your agent loop
write_memory("YOUR_GUID", "last_task", {"summary": "Completed code review"}, "apb_live_xxx")
```

### Ejemplo completo de bucle agéntico

```python
import openai
import requests
from typing import Generator

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def get_playbook():
    """Fetch current playbook configuration"""
    response = requests.get(
        f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    )
    return response.json()

def run_agent(user_input: str) -> Generator[str, None, None]:
    """Run the agent with playbook configuration"""
    playbook = get_playbook()
    client = openai.OpenAI()
    
    response = client.responses.create(
        model="gpt-4.1",
        instructions=playbook["system_prompt"],
        input=user_input,
        tools=convert_anthropic_to_openai_tools(playbook.get("tools", [])),
        reasoning={"effort": "high"},
        stream=True
    )
    
    for event in response:
        if event.type == "response.output_text.delta":
            yield event.delta

# Usage
for chunk in run_agent("Review this code for security issues"):
    print(chunk, end="", flush=True)
```

---

## Anthropic Claude API

### Usar la Messages API con herramientas

```python
import anthropic
import requests

# Fetch playbook in Anthropic format
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-sonnet-4-20250514",  # or claude-opus-4
    max_tokens=8192,
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Your message here"}
    ]
)

print(message.content)
```

### Con Extended Thinking

Para tareas de razonamiento complejas:

```python
message = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=16000,
    thinking={
        "type": "enabled",
        "budget_tokens": 10000  # Adjust based on complexity
    },
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Analyze this complex problem..."}
    ]
)

# Access thinking process
for block in message.content:
    if block.type == "thinking":
        print("Thinking:", block.thinking)
    elif block.type == "text":
        print("Response:", block.text)
```

### Bucle agéntico con ejecución de herramientas

```python
import anthropic
import requests

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def run_claude_agent(task: str):
    """Run Claude agent with playbook and tool handling"""
    playbook_url = f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    playbook = requests.get(playbook_url).json()
    
    client = anthropic.Anthropic()
    messages = [{"role": "user", "content": task}]
    
    while True:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=8192,
            system=playbook["system_prompt"],
            tools=playbook.get("tools", []),
            messages=messages
        )
        
        # Check for tool use
        tool_use_blocks = [b for b in response.content if b.type == "tool_use"]
        
        if not tool_use_blocks:
            # No more tools, return final response
            return "".join(b.text for b in response.content if b.type == "text")
        
        # Handle tool calls
        messages.append({"role": "assistant", "content": response.content})
        
        tool_results = []
        for tool_use in tool_use_blocks:
            result = execute_tool(tool_use.name, tool_use.input)
            tool_results.append({
                "type": "tool_result",
                "tool_use_id": tool_use.id,
                "content": str(result)
            })
        
        messages.append({"role": "user", "content": tool_results})

def execute_tool(name: str, input_data: dict):
    """Execute a tool - implement based on your playbook's skills"""
    # Example: memory operations
    if name == "read_memory":
        return requests.get(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory"
        ).json()
    elif name == "write_memory":
        return requests.put(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory/{input_data['key']}",
            headers={"Authorization": f"Bearer {API_KEY}"},
            json={"value": input_data["value"]}
        ).json()
    else:
        return {"error": f"Unknown tool: {name}"}
```

---

## xAI Grok API

### Integración básica

```python
import requests

GROK_API_KEY = "your_grok_api_key"
PLAYBOOK_GUID = "YOUR_GUID"

# Fetch playbook
playbook = requests.get(
    f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=markdown"
).text

# Call Grok API
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3",  # or grok-3-thinking
        "messages": [
            {
                "role": "system",
                "content": playbook
            },
            {
                "role": "user",
                "content": "Your message here"
            }
        ],
        "temperature": 0.7
    }
)

print(response.json()["choices"][0]["message"]["content"])
```

### Con modo thinking

```python
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3-thinking",  # Enable thinking
        "messages": [
            {"role": "system", "content": playbook},
            {"role": "user", "content": "Analyze this complex problem..."}
        ],
        "reasoning_effort": "high"  # low, medium, high
    }
)
```

---

## Google Gemini API

### Integración básica

```python
import google.generativeai as genai
import requests

genai.configure(api_key="YOUR_GEMINI_API_KEY")

# Fetch playbook
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown"
).text

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash-thinking-exp",  # With thinking
    system_instruction=playbook
)

response = model.generate_content("Your message here")
print(response.text)
```

### Con function calling

```python
import google.generativeai as genai
import requests

# Fetch playbook with tools
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
).json()

# Convert to Gemini format
def convert_to_gemini_tools(anthropic_tools):
    tools = []
    for tool in anthropic_tools:
        tools.append({
            "name": tool["name"],
            "description": tool["description"],
            "parameters": tool["input_schema"]
        })
    return tools

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash",
    system_instruction=playbook["system_prompt"],
    tools=convert_to_gemini_tools(playbook.get("tools", []))
)

chat = model.start_chat()
response = chat.send_message("Your message here")
print(response.text)
```

---

## Plantilla de integración genérica

Para cualquier LLM que admita system prompts:

```python
import requests
from typing import Any

class PlaybookAgent:
    def __init__(self, playbook_guid: str, api_key: str = None):
        self.guid = playbook_guid
        self.api_key = api_key
        self.base_url = "https://apbks.com/api"
    
    def get_playbook(self, format: str = "anthropic") -> dict:
        """Fetch playbook configuration"""
        response = requests.get(
            f"{self.base_url}/playbooks/{self.guid}?format={format}"
        )
        return response.json() if format != "markdown" else {"content": response.text}
    
    def get_system_prompt(self) -> str:
        """Get just the system prompt"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("system_prompt", "")
    
    def get_tools(self) -> list:
        """Get tools in Anthropic format"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("tools", [])
    
    def get_memory(self, key: str = None) -> Any:
        """Read memory entries"""
        url = f"{self.base_url}/playbooks/{self.guid}/memory"
        if key:
            url += f"?key={key}"
        return requests.get(url).json()
    
    def write_memory(self, key: str, value: Any) -> dict:
        """Write a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for write operations")
        
        return requests.put(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            },
            json={"value": value}
        ).json()
    
    def delete_memory(self, key: str) -> dict:
        """Delete a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for delete operations")
        
        return requests.delete(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={"Authorization": f"Bearer {self.api_key}"}
        ).json()


# Usage example
agent = PlaybookAgent("YOUR_GUID", "apb_live_xxx")

# Get system prompt for any LLM
system_prompt = agent.get_system_prompt()

# Get tools (convert format as needed for your LLM)
tools = agent.get_tools()

# Read/write memory
memories = agent.get_memory()
agent.write_memory("last_session", {"task": "code review", "completed": True})
```

---

## Tabla comparativa: integraciones mediante API

| Plataforma | SDK/API | Compatibilidad con herramientas | Thinking/razonamiento | Mejor formato |
|----------|---------|---------------|-------------------|-------------|
| Cursor IDE | MCP | ✅ Herramientas MCP | ✅ Integrado | `mcp` |
| OpenAI Responses | `openai` | ✅ Funciones | ✅ reasoning.effort | `anthropic` |
| Anthropic Claude | `anthropic` | ✅ Herramientas | ✅ thinking.budget | `anthropic` |
| Google Gemini | `google-generativeai` | ✅ Funciones | ✅ Modelos thinking | `anthropic` |
| xAI Grok | API REST | ✅ Funciones | ✅ reasoning_effort | `markdown` |
| Claude Code | MCP | ✅ Herramientas MCP | ✅ Integrado | `mcp` |

---

## Ajustes recomendados por caso de uso

### Para tareas de razonamiento complejas

| Plataforma | Modelo | Ajustes |
|----------|-------|----------|
| OpenAI | gpt-4.1 / o3 | `reasoning.effort: "high"` |
| Anthropic | claude-opus-4 | `thinking.budget_tokens: 10000+` |
| Google | gemini-2.0-flash-thinking | Thinking habilitado por defecto |
| xAI | grok-3-thinking | `reasoning_effort: "high"` |

### Para tareas rápidas y sencillas

| Plataforma | Modelo | Ajustes |
|----------|-------|----------|
| OpenAI | gpt-4.1-mini | `reasoning.effort: "low"` |
| Anthropic | claude-sonnet-4 | Sin thinking |
| Google | gemini-2.0-flash | Predeterminado |
| xAI | grok-3 | Predeterminado |

### Para flujos de trabajo agénticos

| Plataforma | Modelo | Configuración recomendada |
|----------|-------|-------------------|
| OpenAI | gpt-4.1 | Responses API con herramientas |
| Anthropic | claude-sonnet-4 | Messages API con bucle de herramientas |
| Claude Code | claude-sonnet-4 | Integración MCP |
| Google | gemini-2.0-flash | Function calling |

---

## Solución de problemas

### Problemas habituales

**Error "Playbook not found"**
- Asegúrate de que tu playbook esté configurado como **Public**
- Verifica que el GUID sea correcto
- Comprueba el formato de la URL

**Las herramientas no funcionan**
- Verifica que las skills estén bien definidas en tu playbook
- Comprueba que el parámetro de formato coincida con lo que espera tu plataforma
- Prueba con `?format=anthropic` para la mayoría de las plataformas

**Falla la escritura en memoria**
- Asegúrate de tener una API key con el permiso `memory:write`
- Comprueba el formato de la cabecera Authorization: `Bearer apb_live_xxx`
- Verifica que la API key esté activa y no haya caducado

**Limitación de frecuencia (rate limiting)**
- Los límites a nivel de aplicación están planificados y actualmente la API no los garantiza
- Gestiona las respuestas `429 Too Many Requests` con retroceso exponencial (exponential backoff)
- Almacena en caché la configuración del playbook cuando proceda

### Obtener ayuda

- [Referencia de la API](./api-reference.md) - Documentación completa de los endpoints
- [Integración MCP](./mcp-integration.md) - Detalles del Model Context Protocol
- [GitHub Issues](https://github.com/matebenyovszky/agentplaybooks/issues) - Informa de errores


