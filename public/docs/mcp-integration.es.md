# Integración con MCP

Esta guía explica cómo usar AgentPlaybooks con el Model Context Protocol (MCP).

## ¿Qué es MCP?

El [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) es un estándar abierto desarrollado por Anthropic que permite a los asistentes de IA conectarse de forma segura a fuentes de datos y herramientas externas.

AgentPlaybooks ofrece un endpoint MCP directo para cada playbook y un plano de
control a nivel de usuario que puede crear un playbook y aplicarlo de inmediato.

| Ámbito | Endpoint MCP | Identidad del playbook |
|-------|--------------|-------------------|
| Plano de control del usuario | `https://agentplaybooks.ai/api/mcp/manage` | Argumento de herramienta `playbook_id` obligatorio |
| Playbook directo | `https://agentplaybooks.ai/api/mcp/YOUR_GUID` | Vinculado en la URL |
| Scripts, sin MCP | `https://agentplaybooks.ai/api/mcp/YOUR_GUID/llms.txt` | Vinculado en la URL |

La tercera fila es para agentes que escriben código en lugar de llamar a las herramientas de
una en una; algunos de ellos ni siquiera pueden llamar a herramientas MCP desde dentro de sus scripts.
`llms.txt` es una única petición que explica la autenticación y la convención de llamada
con un solo POST (`POST /api/playbooks/YOUR_GUID/operations/TOOL_NAME` con argumentos JSON), con un
ejemplo de una sola llamada por herramienta. La pestaña Integrations del panel muestra las tres.

OAuth 2.1 con PKCE es la opción predeterminada para los clientes interactivos. El endpoint
publica metadatos de recurso protegido, descubre el servidor de autorización de
AgentPlaybooks y muestra una pantalla de consentimiento antes de conceder el acceso
a la cuenta. Las API keys de usuario y de playbook siguen siendo compatibles para la automatización sin interfaz
y para los clientes sin OAuth.

Ambos ámbitos proyectan las mismas operaciones canónicas del playbook. El plano de control
del usuario es el endpoint publicado en registros como Glama porque admite
todo el ciclo de vida de la cuenta al playbook en una sola conexión.

## Inicio rápido

### 1. Obtén tu endpoint MCP

Después de crear y publicar un playbook, tu endpoint MCP es:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### 2. Configura tu cliente MCP

#### Instalación con un clic (Cursor, VS Code)

Ambos editores aceptan un enlace de instalación que abre su propio diálogo con el
servidor ya rellenado. El endpoint inicia tu sesión con tu cuenta de AgentPlaybooks
(OAuth), así que el enlace solo lleva la URL: no se escribe ninguna clave en la
configuración del editor.

**Toda tu cuenta** — cada playbook del que eres propietario o al que se te ha dado acceso:

- [Añadir AgentPlaybooks a Cursor](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D)
- [Añadir AgentPlaybooks a VS Code](vscode:mcp/install?%7B%22name%22%3A%22agentplaybooks%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fagentplaybooks.ai%2Fapi%2Fmcp%2Fmanage%22%7D)

**Un playbook** — abre la pestaña **Integrations** del playbook y usa allí **Add to
Cursor** o **Add to VS Code**; esos enlaces llevan la URL propia de ese playbook.

Para construir un enlace tú mismo, los formatos son:

```text
cursor://anysphere.cursor-deeplink/mcp/install?name=<entry>&config=<base64 of {"type":"http","url":"<endpoint>"}>
vscode:mcp/install?<URL-encoded {"name":"<entry>","type":"http","url":"<endpoint>"}>
```

`src/lib/mcp-install-links.ts` construye ambos, con pruebas. Si el inicio de sesión del editor
no se abre, usa en su lugar la configuración manual de abajo con una API key.

#### Cursor IDE

Añade a `.cursor/mcp.json` de tu proyecto o al global `~/.cursor/mcp.json`:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

Para **playbooks privados**, incluye tu API key en las cabeceras:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

Después de guardar, reinicia Cursor o recarga la ventana. Las herramientas y los recursos de tu playbook aparecerán en el panel de herramientas MCP.

> **Consejo:** Encontrarás la configuración lista para copiar en la pestaña **Integrations** del panel de tu playbook. El nombre del servidor usa el prefijo corto `apb-` para no superar el límite de 60 caracteres combinados de Cursor.

#### Claude (web, Desktop, Cowork, móvil)

Añade el endpoint como conector personalizado; no necesitas una API key, porque el endpoint
inicia tu sesión con tu cuenta de AgentPlaybooks mediante OAuth:

1. Abre [Customize → Connectors](https://claude.ai/customize/connectors) y
   elige **Add custom connector**.
2. Pega `https://agentplaybooks.ai/api/mcp/YOUR_GUID`, o
   `https://agentplaybooks.ai/api/mcp/manage` para todos los playbooks de tu cuenta.
3. Selecciona **Add**, luego **Connect**, e inicia sesión.

O instala el **plugin de AgentPlaybooks**, que añade el conector de cuenta y una
skill para usarlo. [AgentPlaybooks en Claude](/docs/claude) cubre ambas vías,
los planes Team y Enterprise, y los servidores autoalojados.

> **No `claude_desktop_config.json`.** Ese archivo describe solo servidores stdio
> locales: un `command` y sus argumentos. Una `url` y unos `headers` escritos ahí se
> ignoran, y nada informa de un error: el servidor nunca aparece. Versiones anteriores
> de esta página lo recomendaban; nunca podría haber funcionado.

#### Claude Code (CLI)

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

Después ejecuta `/mcp` y elige **Authenticate** para iniciar sesión.

Verifica la conexión:

```bash
claude mcp list
```

#### Cliente MCP personalizado

```typescript
import { Client } from "@modelcontextprotocol/sdk/client";

const client = new Client({
  name: "my-app",
  version: "1.0.0"
});

// Connect to playbook
await client.connect({
  transport: "http",
  url: "https://apbks.com/api/mcp/YOUR_GUID"
});

// List available tools
const tools = await client.listTools();

// Read resources
const memory = await client.readResource({
  uri: "playbook://YOUR_GUID/memory"
});
```

## Patrón de uso para agentes (recomendado)

Para cumplir los objetivos de AgentPlaybooks (agentes portables, actualizados y que se mejoran a sí mismos), ejecuta MCP en este ciclo:

1. **Inicializa e inspecciona una vez**
   - `initialize`
   - `tools/list`
   - `resources/list`
2. **Lee primero la guía**
   - `resources/read` para `playbook://YOUR_GUID/guide`
3. **Obtén solo lo que necesitas**
   - `read_memory` para claves conocidas
   - `search_memory` para descubrir
   - `read_canvas` / `get_canvas_toc` para documentos y planes más largos
4. **Ejecuta el trabajo con herramientas**
   - Usa las herramientas integradas del playbook y las herramientas de skills
5. **Escribe de vuelta los resultados**
   - `write_memory` para hechos/estado compactos
   - `write_canvas` / `patch_canvas_section` para runbooks detallados, análisis post mortem o planes largos

Esto mantiene el contexto actualizado, evita el desperdicio de tokens e impide repetir los mismos errores entre sesiones.

## Manifiesto del servidor MCP

Cuando accedes al endpoint MCP, devuelve un manifiesto del servidor:

```json
{
  "protocolVersion": "2024-11-05",
  "serverInfo": {
    "name": "My AI Assistant",
    "version": "1.0.0",
    "description": "A helpful coding assistant"
  },
  "capabilities": {
    "tools": {},
    "resources": {}
  },
  "tools": [
    {
      "name": "code_review",
      "description": "Review code for bugs and improvements",
      "inputSchema": {
        "type": "object",
        "properties": {
          "code": { "type": "string" },
          "language": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "playbook://abc123/personas",
      "name": "Personas",
      "description": "AI personalities and system prompts",
      "mimeType": "application/json"
    },
    {
      "uri": "playbook://abc123/memory",
      "name": "Memory",
      "description": "Persistent key-value memory storage",
      "mimeType": "application/json"
    }
  ],
  "_playbook": {
    "guid": "abc123",
    "personas": [
      {
        "name": "Coder",
        "systemPrompt": "You are a helpful coding assistant..."
      }
    ]
  }
}
```

## Herramientas disponibles

El servidor MCP expone herramientas integradas para interactuar con el playbook. Las skills **no** se exponen como herramientas independientes: son instrucciones y conocimiento que los agentes leen mediante las herramientas `list_skills`, `get_skill` o el recurso Skills.

### Categorías de herramientas integradas

| Categoría | Herramientas |
|----------|-------|
| **Skills** | `list_skills` (metadatos), `get_skill` (documento principal y manifiesto de archivos), `get_skill_reference` (un archivo/sección), `create_skill`, `update_skill`, `delete_skill`, `list_skill_versions`, `rollback_skill` |
| **Memoria** | `read_memory`, `write_memory`, `search_memory`, `delete_memory`, `consolidate_memories`, `promote_memory`, `get_memory_context`, `archive_memories`, `get_memory_tree`, `create_task_graph`, `update_task_status` |
| **Canvas** | `list_canvas`, `read_canvas`, `write_canvas`, `patch_canvas_section`, `get_canvas_toc`, `lock_canvas_section`, `unlock_canvas_section` |
| **Ejecuciones de flujos de trabajo** | `list_runs`, `create_run`, `update_run`, `delete_run` |
| **MCP/OpenAPI conectados** | `list_mcp_servers`, `create_mcp_server`, `update_mcp_server`, `delete_mcp_server`, `call_connected_tool` |
| **Secretos** | `list_secrets`, `use_secret`, `use_secret_write`, `reveal_secret`, `store_secret`, `rotate_secret`, `delete_secret` |
| **Playbook** | `update_playbook` |
| **Descubrimiento** | `find_tools` |

Los documentos del canvas están aislados por ejecución de flujo de trabajo. Pasa `run_id` a las herramientas
de canvas a nivel de documento; crea primero una ejecución con `create_run`. El plano de control además
requiere `playbook_id`, mientras que el endpoint directo obtiene el playbook de su URL.

### Toolsets: anuncia menos, mantén todo invocable

Un cliente conectado paga tokens por cada herramienta anunciada en cada llamada. El
parámetro de consulta `toolset` reduce lo que devuelve `tools/list`:

```text
https://agentplaybooks.ai/api/mcp/YOUR_GUID?toolset=runtime
```

| Toolset | Anuncia | Llamadas fuera de él |
|---------|-----------|------------------|
| *(ninguno)* / `full` | todo, más `find_tools` | permitidas: la vista predeterminada es ergonomía, no política |
| `runtime` | todo excepto las 12 herramientas de administración del playbook (CUD de skills/servidores/secretos/playbook), más `find_tools` | **rechazadas** |
| `memory` | solo las 9 herramientas de memoria | **rechazadas** |
| `admin` | solo las 12 herramientas de administración | **rechazadas** |

Basta con una conexión. En una conexión sin fijar, el agente descubre lo que
necesita con `find_tools(query)` —búsqueda por palabras clave en todo el catálogo, tanto
herramientas integradas como federadas, que devuelve nombre, descripción y esquema de entrada— y luego
llama al resultado si el host lo expone. El servidor acepta los nombres admitidos
aunque se omitan de su vista anunciada, pero los esquemas que devuelve
`find_tools` no registran nuevas funciones en el host. Los clientes que solo llaman a
herramientas anunciadas pueden usar la ruta REST autenticada de operaciones cuando hay un ejecutor HTTP
disponible. El catálogo completo sigue siendo una alternativa de compatibilidad que hay que activar expresamente. Añade el mismo
playbook dos veces solo cuando *quieras* conexiones con ámbitos distintos: un toolset
fijado es una frontera deliberada, y `find_tools` en una conexión fijada
busca solo dentro de él. Un nombre de toolset desconocido es un 400, nunca un retroceso
silencioso a `full`.

### Versionado del contrato de la API

Las versiones de los plugins, los contratos de la API de AgentPlaybooks y las versiones del protocolo de transmisión de MCP
son independientes. El contrato de operaciones existente es la base `1.0.0`;
el descubrimiento y los diagnósticos de secretos aditivos son la API `1.1.0`.

| Superficie | Selección de versión | Compatibilidad |
|---------|-------------------|---------------|
| Plugin publicado `0.9.1` | URL existente, sin cabecera de API | API `1.x`; las pruebas capturadas del contrato heredado siguen siendo obligatorias |
| Manifiesto de compatibilidad del plugin | Mínimo `1.0.0`, máximo exclusivo `2.0.0` | Las nuevas funciones opcionales declaran su propia versión `since` |
| Operaciones REST | `/api/v1/control/{operation}` o `/api/v1/playbooks/{guid}/operations/{operation}` | Fijadas explícitamente a la versión mayor `1`; mismos manejadores y comprobaciones de permisos |
| MCP | Endpoint canónico existente más `X-AgentPlaybooks-API-Version: 1` opcional | Sin cambio en la URL del recurso OAuth; si se omite la cabecera, sigue fijada a v1 |

`GET /api/versions` es un pequeño documento público de compatibilidad. Informa de la
revisión actual de la API, las versiones mayores admitidas, el alias permanente de v1 sin versión,
las versiones en que se introdujo cada función y la política de versionado. No contiene esquemas de
herramientas, datos de la cuenta ni datos del vault. `get_connection_info` también informa de esta
información a petición. Ninguno de los dos endpoints puede determinar qué versión del plugin
instaló realmente un host.

Solicita `X-AgentPlaybooks-API-Version: 1` para seleccionar la versión **mayor**, no la
revisión completa. Las respuestas indican la versión mayor en esa cabecera y la revisión completa
en `X-AgentPlaybooks-API-Revision: 1.1.0`. La cabecera no relacionada
`MCP-Protocol-Version` selecciona el protocolo de transporte de MCP; no selecciona
el contrato de operaciones de AgentPlaybooks. Las versiones mayores de la API no admitidas fallan antes de
la ejecución con `reason=unsupported_api_version`, las versiones mayores admitidas y un siguiente
paso. Una ruta v1 con una cabecera en conflicto falla con `api_version_conflict`.
No hay ninguna degradación silenciosa ni redirección que lleve credenciales.

Cada plugin empaquetado incluye
`skills/agentplaybooks/references/api-compatibility.json`, junto con su propia
versión de publicación del plugin. Esto declara sus límites de API y sus capacidades opcionales
sin usar campos no admitidos en los manifiestos MCP que pertenecen al host. Las comprobaciones de publicación
rechazan una discrepancia de rango de API entre plugin y servidor o un desacuerdo en las versiones de las funciones.
Un servidor sin metadatos de API se notifica como sin versión/desconocido, y no se supone
que admita todas las funciones nuevas.

Los cambios incompatibles requieren una nueva versión mayor **y manejadores independientes**, además de pruebas
de contrato; añadir un número a la lista de versiones admitidas no es una migración. Las URLs v1
existentes, los permisos, los argumentos obligatorios, los envoltorios de respuesta y los valores predeterminados se mantienen
estables. Las capacidades aditivas usan versiones menores; las correcciones de errores compatibles usan
versiones de parche. Las versiones de los plugins pueden cambiar de forma independiente mientras su rango de API
declarado siga siendo el mismo. Los servicios conectados de origen conservan sus propios contratos
de API; sus esquemas o permisos cambiantes no están cubiertos por el número de versión
de APB. La obsolescencia requiere documentación previa y una
migración explícita; los alias sin versión nunca deben seguir a v2 de forma silenciosa.

### Compatibilidad con plugins existentes

Los endpoints MCP, los recursos OAuth, los nombres de herramientas, los argumentos obligatorios y
los envoltorios de respuesta existentes siguen siendo compatibles. La vista compacta conserva las herramientas
anunciadas anteriormente y sus esquemas de entrada/salida. Los nuevos diagnósticos son aditivos.
Las llamadas heredadas a `find_tools` sin `include_schemas` siguen devolviendo los esquemas completos;
los resultados breves se solicitan explícitamente con `include_schemas=false`. Se conservan los códigos de estado
existentes de las operaciones REST y la precedencia del resultado de texto, con
campos de diagnóstico adicionales en los cuerpos de error. Las nuevas operaciones de secretos requieren
actualizar el catálogo o una skill actualizada para descubrirlas, no una migración de credenciales.

### Diagnóstico de la conexión de cuenta

El catálogo `core` predeterminado de la cuenta anuncia `get_secret_status`, `use_secret`
y `use_secret_write` directamente, con `playbook_id` obligatorio. Las comprobaciones de estado no
contienen valores; las llamadas de proxy inyectan las credenciales en el servidor. Se siguen aplicando la
autorización existente de la cuenta y del playbook y las anotaciones de efecto de lectura/escritura.
`reveal_secret` y la administración del vault siguen fuera del catálogo compacto.

Al desplegar una corrección del catálogo, verifica que estos nombres aparezcan tanto en
`get_connection_info.advertised_tools` como en `tools/list` de MCP en la conexión OAuth
existente. Después actualiza el catálogo de herramientas del cliente y verifica que el host
registre las funciones, abriendo un chat nuevo si es necesario. Un chat nuevo por sí solo no puede
corregir un catálogo del servidor que no ha cambiado, y `find_tools` no puede registrar funciones del host.
Este cambio de catálogo no requiere ninguna API key ni credencial OAuth nueva.

El endpoint de cuenta `/api/mcp/manage` ofrece por defecto 20 operaciones comunes con
descripciones breves. Los esquemas de entrada/salida y las anotaciones de seguridad existentes se
conservan por compatibilidad; las descripciones completas se cargan a petición; la vista completa tiene actualmente 56 operaciones. Las anotaciones de seguridad
siguen presentes en ambas vistas. Una vista de dominio fijada sigue restringiendo las llamadas; el
perfil público `directory` excluye la gestión de secretos y los diagnósticos del catálogo.

`find_tools({query, include_schemas:false})` devuelve resúmenes breves y anotaciones de
efecto. Solicita `include_schemas=true` solo para la operación seleccionada.
Por compatibilidad con versiones anteriores, omitir la opción devuelve los esquemas completos como antes. Los nombres
exactos de operaciones aparecen primero y después la cobertura de los términos de la consulta; las coincidencias parciales indican
`match=partial` y `missing_terms` en lugar de dar a entender una compatibilidad completa.

La documentación pública está disponible sin cuenta:

- `/api/tools?query=secret&limit=5` — resúmenes breves de las herramientas integradas, paginados por desplazamiento.
- `/api/tools/get_secret_status` — el esquema completo de una operación.
- Añade `?format=markdown` para una explicación legible en la web, o `?format=openapi`
  para el documento OpenAPI solo de esa operación.

Estos endpoints públicos nunca inspeccionan cuentas, servidores privados conectados,
playbooks ni secretos. El catálogo breve enlaza a documentación más detallada en lugar
de cargarla en cada conexión MCP.

Cuando un host no puede registrar una función MCP descubierta, un ejecutor HTTP
con credenciales puede llamar a `POST /api/control/{operation}` con los mismos argumentos,
incluido `playbook_id` para las operaciones con ámbito. Una credencial de playbook directa puede
usar `POST /api/playbooks/{guid}/operations/{operation}` sin `playbook_id`.
Estas rutas comparten las comprobaciones de permisos de MCP y devuelven sus motivos de fallo
estructurados. No copies los tokens OAuth que pertenecen al host ni cambies de transporte para eludir una
denegación. Sin un ejecutor HTTP autorizado, un catálogo completo y la actualización del host
siguen siendo una opción de compatibilidad y no la predeterminada.

Tras un fallo, `get_connection_info` informa de `catalog_revision`, `toolset`,
`credential_kind`, `account_permissions`, `advertised_tools` y `callable_tools`.
El servidor informa del registro en el host como desconocido: un `TypeError: ... is not
a function` local significa que el host no envió ninguna petición. Eso no demuestra un fallo del servidor,
de permisos ni de la política de revelación.

`apb connection check --json` comprueba la ruta HTTP/MCP e informa de la identidad/versión
del servidor, las capacidades de secretos anunciadas y los códigos de error RPC sin
copiar los cuerpos de error. No inspecciona el almacén de tokens OAuth del escritorio ni
demuestra que el host haya registrado una función concreta. Es normal que falten herramientas de secretos
en el catálogo compacto de inicio; carga la documentación seleccionada
solo cuando se necesite la operación.

Los fallos de ejecución de herramientas incluyen `error.data.catalog_revision`, `phase`,
`reason` y `next_steps`. Los diagnósticos de secretos distinguen `secrets_read_required`,
`proxy_only`, `expired`, `secret_not_found`, `secret_metadata_query_failed`,
`secret_query_failed`, `secret_decryption_failed` y `audit_unavailable`.
Los fallos heredados sin una clasificación específica usan `tool_execution_failed`.

## Recursos disponibles

Cada playbook expone estos recursos:

| URI del recurso | Descripción |
|--------------|-------------|
| `playbook://GUID/personas` | Todas las personas con sus prompts de sistema |
| `playbook://GUID/memory` | Todas las memorias almacenadas |
| `playbook://GUID/skills` | Todas las skills con sus definiciones |

## Métodos JSON-RPC

El endpoint MCP admite JSON-RPC 2.0 estándar:

### Versiones del protocolo

Los dos endpoints – el de un playbook (`/api/mcp/<guid>`) y el de la cuenta
(`/api/mcp/manage`) – atienden todas las revisiones de MCP desde `2024-11-05`
hasta `2026-07-28` en la misma URL. Eligen el protocolo según cómo abre la
conexión el cliente:

- **`2026-07-28` (sin estado).** Sin handshake y sin sesión. Cada petición lleva
  `_meta["io.modelcontextprotocol/protocolVersion"]` y
  `_meta["io.modelcontextprotocol/clientCapabilities"]`, repetidos en las
  cabeceras `MCP-Protocol-Version`, `Mcp-Method` y (en `tools/call` y
  `resources/read`) `Mcp-Name`. Empieza con `server/discover` para leer las
  versiones admitidas, las capacidades y las instrucciones. Todo resultado lleva
  `resultType`, y los resultados de listado y lectura llevan además `ttlMs` y
  `cacheScope`.
- **`2025-11-25` y anteriores.** La conexión se abre con `initialize`, como se
  describe abajo.

Una petición desde una página de navegador de otro sitio se rechaza con `403`.
Los clientes que se ejecutan en un servidor, como conectores, CLIs y pasarelas,
no envían cabecera `Origin` y no se ven afectados. Una instancia autoalojada
enumera sus propios orígenes web en `ALLOWED_ORIGINS`.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": { "name": "my-client", "version": "1.0.0" }
    }
  }
}
```

### Inicializar

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "clientInfo": {
      "name": "my-client",
      "version": "1.0.0"
    }
  }
}
```

### Listar herramientas

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list"
}
```

### Listar recursos

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "resources/list"
}
```

### Leer un recurso

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "resources/read",
  "params": {
    "uri": "playbook://abc123/memory"
  }
}
```

## Añadir servidores MCP a tu playbook

Puedes definir configuraciones de servidores MCP personalizados dentro de tu playbook:

1. Ve a la pestaña **MCP Servers** del editor del playbook
2. Haz clic en **"Add MCP Server"**
3. Define herramientas y recursos

Se fusionarán en el manifiesto MCP de tu playbook.

### Ejemplo de definición de servidor MCP

```json
{
  "name": "file_tools",
  "tools": [
    {
      "name": "read_file",
      "description": "Read contents of a file",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": { "type": "string" }
        },
        "required": ["path"]
      }
    }
  ],
  "resources": [
    {
      "uri": "file:///workspace",
      "name": "Workspace",
      "mimeType": "text/plain"
    }
  ]
}
```

## Vault de secretos

AgentPlaybooks incluye un vault de secretos integrado para almacenar credenciales cifradas. Los secretos se cifran con AES-256-GCM usando claves derivadas por usuario.

### Diseño de seguridad

De forma predeterminada, los agentes usan la herramienta `use_secret` como proxy del lado del servidor en lugar de leer directamente los valores de los secretos. Los propietarios pueden habilitar por separado, para un secreto concreto, el acceso de revelación mediante API key.

Para la salida incremental de modelos, los navegadores y los clientes HTTP pueden prescindir de MCP usando [`POST /api/playbooks/:guid/secrets/proxy` con `response_mode: "stream"`](./api-reference.md#streaming-rest-openapi-without-mcp). La clave del proveedor se sigue inyectando en el servidor. MCP admite el transporte SSE, pero las herramientas de secretos actuales de APB almacenan en búfer la respuesta del servicio de origen hasta un resultado final de la herramienta; el streaming HTTP directo evita ese almacenamiento en búfer.

1. El agente llama a `use_secret` con el nombre de un secreto y una URL de destino
2. El servidor descifra el secreto internamente
3. El servidor realiza la petición HTTP con el secreto inyectado como cabecera
4. Al agente solo se le devuelve la respuesta HTTP

El uso mediante proxy mantiene la credencial fuera del resultado de la herramienta. La revelación opcional
devuelve explícitamente un valor en bruto y, por tanto, requiere una decisión aparte sobre el acceso en bruto.

### Acceso en bruto opcional

`get_secret_status({secret_name})` comprueba un nombre conocido sin descifrarlo.
Tras la autorización, un nombre inexistente devuelve `exists=false` y
`reason=secret_not_found`. Si la consulta se rechaza o falla, la existencia es
desconocida; no debe notificarse como ausencia. Para un secreto existente,
`capabilities.reveal.reason=proxy_only` indica que la revelación está desactivada e incluye
un siguiente paso que el agente puede comentar con el usuario.

`list_secrets` nunca descifra un valor. Su `capabilities.reveal` informa de
`supported`, `allowed`, `reason` y `next_steps`; la idoneidad para el proxy se informa
por separado, y el destino solicitado aún tiene que superar `allowed_hosts`
y las comprobaciones de red. `allow_api_key_reveal=false` produce `proxy_only`, incluso
para el OAuth del propietario mediante MCP. Las peticiones de proxy no requieren revelación.

Usa `reveal_secret({secret_name})` solo cuando el usuario necesite acceso en bruto. El propietario
o un editor debe habilitar primero **Allow API keys to reveal the raw value** en la
interfaz del vault. MCP también rechaza los secretos caducados y retiene el texto plano si falla la
escritura de auditoría. El panel conserva su comportamiento de recuperación para propietarios/editores con
secretos caducados o solo de proxy; esa excepción no se aplica a MCP.
No repitas ni conserves los valores revelados. La inyección de cabeceras es distinta del inicio de sesión
en formularios web, que además necesita un flujo de trabajo de cliente adecuado.

### Herramientas MCP disponibles

| Herramienta | Descripción |
|------|-------------|
| `get_secret_status` | Comprueba un nombre sin descifrarlo: ausencia autorizada, política existente o existencia desconocida ante un error de permisos/servidor |
| `list_secrets` | Nombres, metadatos, `allow_api_key_reveal`, `allowed_hosts` y capacidades de proxy/revelación sin valores |
| `reveal_secret` | Devuelve un valor en bruto solo con habilitación por secreto, acceso secrets:read, caducidad válida y una escritura de auditoría correcta |
| `use_secret_write` | POST/PUT/PATCH/DELETE con inyección de credenciales en el servidor |
| `use_secret` | Realiza una petición HTTP con el secreto inyectado en el servidor |
| `store_secret` | Almacena un nuevo secreto cifrado |
| `rotate_secret` | Sustituye el valor de un secreto |
| `delete_secret` | Elimina un secreto de forma permanente |

### Ejemplo: usar un secreto

```json
{
  "method": "tools/call",
  "params": {
    "name": "use_secret",
    "arguments": {
      "secret_name": "OPENAI_API_KEY",
      "url": "https://api.openai.com/v1/models",
      "method": "GET",
      "header_name": "Authorization",
      "header_prefix": "Bearer "
    }
  }
}
```

El agente solo recibe la respuesta de la API; el valor del secreto permanece en el servidor.

### Añadir un secreto sin exponerlo al agente

No pidas al usuario que envíe un valor en el chat ni que lo ponga en un argumento de la herramienta `store_secret` /
`rotate_secret`: las entradas de las herramientas pueden quedar en la transcripción del agente.
Prepara un pequeño programa que solicite una entrada oculta y la suba directamente desde
el propio terminal del usuario, o reutiliza el script auxiliar revisado de la
[guía de entrada segura](./secure-secret-input.md). Rechaza la entrada con eco y las
redirecciones, verifica HTTPS, evita los archivos en texto plano y sanea la salida y los errores.
Confirma el destino y la elección entre crear o rotar usando solo metadatos. Los usuarios
sin terminal local pueden introducir el valor directamente en la interfaz web **Secrets**.
Verifica que se ha realizado correctamente mediante los metadatos en lugar de revelar el secreto.

## Autenticación

Los **playbooks públicos** no requieren autenticación para el acceso de lectura. Cualquiera puede conectarse al endpoint MCP y usar las herramientas y los recursos del playbook.

Los **playbooks privados** requieren una Playbook API Key. Genera una desde la pestaña **Integrations** del panel de tu playbook.

Incluye la clave en la cabecera `Authorization`:

```
Authorization: Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Las **operaciones de escritura de vuelta** (escribir memoria, canvas, etc.) siempre requieren una API key, incluso en los playbooks públicos. La clave debe tener los permisos adecuados (p. ej., `memory:write`).

Las conexiones públicas anónimas solo anuncian herramientas invocables de solo lectura en el manifiesto
JSON, en `tools/list` y en `find_tools`. Las herramientas respaldadas por credenciales, como
`list_secrets` y `use_secret`, la configuración de conexiones (`list_mcp_servers`),
las herramientas de escritura y `read_memory` (que actualiza
contadores de acceso) requieren autenticación y se omiten de ese catálogo público.
Usa `search_memory` para leer la memoria pública sin actualizar los contadores de acceso.
La misma restricción se aplica a las llamadas directas por nombre, incluidas las llamadas REST
federadas. Las herramientas conectadas solo son públicas cuando el propietario define explícitamente el
`access` de la conexión como `public` y el servicio de origen declara una herramienta de solo lectura.
Las herramientas desconocidas o destructivas requieren autenticación; las llamadas OpenAPI se comprueban
según su método HTTP real (GET o HEAD). Una credencial válida para el
playbook restaura el catálogo autenticado; se siguen aplicando los permisos existentes
por operación.

En un playbook privado, cualquier clave activa de ese playbook llega al endpoint MCP. Después, cada operación comprueba su propio permiso:

- Las lecturas de memoria necesitan `memory:read`, las lecturas de skills `skills:read`, las lecturas de canvas y de ejecuciones `canvas:read`, y la lista de servidores conectados `playbooks:read`.
- Una clave que tiene `memory:read` puede leerlo todo, como siempre ha podido.
- Un permiso de escritura incluye la lectura de la misma área: `memory:write` también lee la memoria y `skills:write` también lee las skills (igual con `personas`, `canvas` y `playbooks`). No lee nada más.
- Los secretos son la excepción: `secrets:write` almacena, rota y elimina credenciales, pero no las usa; usar un secreto mediante el proxy necesita `secrets:read`.
- Una clave sin lectura ni escritura de un área, por ejemplo una que solo usa secretos, llega al endpoint pero no lee nada.

El manifiesto de solo lectura (`GET /api/mcp/:guid`) y `llms.txt` siguen necesitando una clave con `memory:read`.

| Nivel de acceso | Playbook público | Playbook privado |
|---|---|---|
| Leer herramientas/recursos | No requiere autenticación | Requiere API key |
| Escribir memoria/canvas | Requiere API key | Requiere API key |
| Gestionar el playbook | User API key | User API key |

Las API keys tienen cuatro roles:
- **Viewer** — Acceso de solo lectura
- **Proposer** — Acceso de lectura; los cambios en la memoria y las skills esperan revisión
- **Coworker** — Acceso de lectura y escritura
- **Admin** — Acceso completo para modificar la estructura del playbook

### Propuestas

Una clave con `memory:propose` o `skills:propose` (el rol Proposer) puede sugerir cambios que no tiene permitido realizar. En ese caso, `write_memory`, `create_skill` y `update_skill` (y `PUT /api/playbooks/:guid/memory/:key`, que responde `202`) guardan el cambio como propuesta en lugar de aplicarlo:

```json
{ "status": "pending_review", "kind": "memory", "proposal_id": "…", "target": "lesson/check-the-register" }
```

Una propuesta no cambia nada hasta que se aprueba. No la devuelven las lecturas de memoria, la búsqueda, el contexto ni el historial, ni se lista como versión de una skill. El propietario y los editores ven las propuestas pendientes en la parte superior de las pestañas Memory y Skills y las aprueban o rechazan allí. Aprobar aplica la propuesta como una escritura ordinaria, de modo que el contenido anterior permanece en el historial. Las claves también pueden revisar: una clave con `memory:write` revisa las propuestas de memoria, y una con `skills:write` revisa las propuestas de skills:

```bash
GET  /api/playbooks/:guid/proposals?kind=memory|skill
POST /api/playbooks/:guid/proposals/:id   {"kind": "memory", "decision": "approve" | "reject"}
```

Un permiso de propuesta nunca concede lectura. Da también a un proposer `memory:read` / `skills:read` cuando necesite ver lo que ya existe; el rol Proposer los incluye.

## Buenas prácticas

1. **Mantén las herramientas enfocadas** - Cada herramienta debe hacer una sola cosa bien
2. **Escribe descripciones claras** - Los clientes MCP las usan para entender las capacidades
3. **Define los esquemas con cuidado** - Unos esquemas de entrada bien definidos ayudan a la IA a usar las herramientas correctamente
4. **Usa recursos para los datos** - Los recursos son mejores que las herramientas para el acceso a datos de solo lectura
5. **Empieza por el recurso de guía** - Lee `playbook://GUID/guide` antes de las tareas complejas
6. **Obtén lo mínimo** - Lee primero recursos/claves concretos, no volcados completos por defecto
7. **Cierra el ciclo** - Guarda en la memoria o el canvas las restricciones y soluciones alternativas descubiertas
8. **Prueba con Claude Desktop o Cursor** - Verifica que tu configuración MCP funciona antes de desplegarla

## Solución de problemas

### Problemas de conexión

**"Playbook not found" (404)**
- Asegúrate de que el playbook esté configurado como **Public**, o incluye una API key válida para los playbooks privados
- Verifica que el GUID de la URL sea correcto (consulta la pestaña Integrations)

**Fallos de autenticación (401/403)**
- Verifica que tu API key empiece por `apb_live_`
- Asegúrate de que la clave no se haya revocado
- Comprueba el formato de la cabecera `Authorization: Bearer`

### Problemas específicos de Cursor

**El servidor MCP no aparece**
- Asegúrate de que el JSON de `.cursor/mcp.json` sea válido (sin comas finales)
- Reinicia Cursor después de guardar los cambios de configuración
- Revisa los registros MCP de Cursor en busca de errores de conexión

**Advertencia "Naming issues": la longitud combinada del nombre del servidor y de la herramienta supera los 60 caracteres**
- Cursor limita `server_name + tool_name` a 60 caracteres en total
- Usa el prefijo corto `apb-` para el nombre de tu servidor (p. ej., `apb-my-playbook` en lugar de `agentplaybooks-my-playbook`)
- Las configuraciones listas para copiar de la pestaña Integrations ya usan el prefijo corto

**Las herramientas no se cargan**
- Verifica que el playbook tenga datos (skills, memoria, etc.); usa `list_skills` o `get_memory_context` para confirmarlo
- Prueba el endpoint directamente: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

### Problemas con Claude

**No aparece nada después de editar `claude_desktop_config.json`**
- Ese archivo no puede contener un servidor remoto. Añade el endpoint como conector personalizado
  o instala el plugin en su lugar; consulta [AgentPlaybooks en Claude](/docs/claude).

**El conector muestra Connect o Reconnect, no Connected**
- El inicio de sesión no terminó. Selecciónalo de nuevo y completa el inicio de sesión de AgentPlaybooks
  en la ventana que se abre.

**Se rechaza una llamada a una herramienta**
- El rechazo indica el permiso que falta o el motivo. Un playbook compartido
  contigo como viewer, por ejemplo, no se puede escribir.

---

## Integración con Clawdbot

[Clawdbot](https://github.com/steipete/clawdbot) es un asistente de IA popular, de código abierto y autoalojado, que conecta plataformas de mensajería (WhatsApp, Telegram, Discord) con APIs de LLM. Tiene compatibilidad completa con MCP.

### Conectar AgentPlaybooks a Clawdbot

Añade a `config.yaml` de Clawdbot:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook with skills and memory

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Con autenticación (para la escritura de vuelta en la memoria)

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx
    write_enabled: true
```

### Ventajas de Clawdbot + AgentPlaybooks

| Función | Descripción |
|---------|-------------|
| **Multiplataforma** | El mismo playbook en WhatsApp, Telegram y Discord |
| **Memoria compartida** | Las actualizaciones se sincronizan al instante en todas las plataformas |
| **Privacidad autoalojada** | Se ejecuta en tu propio hardware |
| **Backend flexible** | Cambia entre Claude, ChatGPT y Gemini |

Consulta [Integraciones de plataforma](./platform-integrations.md) para Claude Coworker y otras integraciones.
