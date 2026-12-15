# Hermes para organizaciones

Ejecuta un Hermes Agent por empleado y gestiona desde un solo lugar lo que
comparten. Un **playbook bundle** contiene la configuración base de la
organización: proveedores de LLM, servidores MCP, skills, los bots que instalar
y el conocimiento compartido que leer. `apb hermes sync` lo aplica a una
máquina. Cada bot es su propio playbook.

Esta guía trata del mecanismo de entrega. Para la memoria en sí, consulta
[Proveedor de memoria para Hermes](./hermes-memory.md).

## Las piezas

| Playbook | Visibilidad | Contiene |
|---|---|---|
| Bundle (uno por organización) | no listado en una instancia de intranet | `config.hermes`, skills de la organización |
| Uno por bot | no listado | persona, instrucciones, skills, servidores MCP |
| Conocimiento compartido | no listado | memorias curadas: solo principios y métodos |
| Uno por empleado | **privado** | la memoria de esa persona |

Los playbooks bundle y de bot se leen desde el endpoint de agentes
(`GET /api/playbooks/<guid>?format=json`). Responde de forma anónima para los
playbooks públicos y no listados, así que en una instancia a la que solo se
puede llegar desde la intranet, ningún empleado necesita una credencial para
recibir la configuración base. No pongas nada secreto en un bundle: su `config`
lo puede leer cualquiera que pueda llegar a la instancia.

## `config.hermes`

Defínelo en el campo `config` del playbook bundle. Todas las claves son
opcionales.

```json
{
  "hermes": {
    "managed": {
      "providers": {
        "local": { "name": "Local Ollama", "base_url": "http://llm.intranet:11434/v1",
                   "api_key": "no-auth", "models": ["qwen3.8:27b"], "discover_models": false }
      },
      "mcp_servers": { "sql": { "url": "http://sql-mcp.intranet:8006/mcp", "timeout": 120 } }
    },
    "defaults": { "model": { "default": "qwen3.8:27b", "provider": "local" } },
    "env": { "MSGRAPH_CLIENT_ID": "00000000-0000-0000-0000-000000000000" },
    "bots": ["<bot-playbook-guid>"],
    "shared_memory": ["<shared-knowledge-guid>"]
  }
}
```

| Clave | Se convierte en |
|---|---|
| `managed` | El **ámbito gestionado** de Hermes (`config.yaml` en el directorio gestionado). Fijado: ni Hermes ni su aplicación de escritorio pueden cambiar estas claves. |
| `defaults` | Se fusiona en el `config.yaml` propio de cada perfil, solo donde la clave no está definida. Los usuarios pueden seguir eligiendo otro modelo por defecto. |
| `env` | El `.env` gestionado, que Hermes carga en último lugar. Valores de una sola línea y no secretos. |
| `bots` | Playbooks de bot, cada uno instalado como un perfil de Hermes. |
| `shared_memory` | Fuentes compartidas de solo lectura para el proveedor de memoria. |
| `secrets` | Nombres de secretos del propio vault del bundle, por ejemplo `["PROVIDER_API_KEY"]`. La sincronización lee sus valores con `--key-env` y los escribe en el `.env` gestionado. En el bundle solo viven los nombres. |
| `plugins` | Plugins de Hermes que se instalan en cada perfil sincronizado que no los tenga: nombres del catálogo (`"agentplaybooks-tools"`) o `{ "name", "source", "ref" }` con un commit de 40 caracteres. `agentplaybooks-memory` se instala en cambio con `--memory`. |

Un playbook de bot puede definir `config.hermes.profile_name`. Si no, el nombre
del perfil se deriva del nombre del playbook, en minúsculas y sin acentos.
También puede definir `config.hermes.version`.

## Sincronizar una máquina

```bash
apb hermes sync <bundle-guid> --url=https://agents.example.org \
  --managed-dir="%LOCALAPPDATA%\example\hermes-managed" \
  --memory=<personal-memory-guid> --apply
```

Sin `--apply`, el comando solo muestra su plan. Con él:

1. Escribe `config.yaml` y `.env` en el directorio gestionado. Los skills del
   bundle van a `skills/`, que se fija como `skills.external_dirs`.
2. Escribe cada bot como una distribución de perfil en `bots/<name>/`. Hermes
   lo instala con `hermes profile install`, o con `hermes profile update` una
   vez que existe. Un perfil con el mismo nombre que no se instaló desde una
   distribución se deja tal cual.
3. Fusiona `defaults`, más los servidores MCP propios de un bot, en el
   `config.yaml` de cada perfil donde no estén definidos.
4. Con `--memory`, configura el proveedor de memoria en cada uno de esos
   perfiles: el playbook personal, más `shared_memory`. Lee la clave personal
   de `AGENTPLAYBOOKS_MEMORY_API_KEY` una vez y la guarda en el `.env`
   gestionado.
5. Registra `state.json`: bundle, hora, skills, bots y cualquier fallo.

Las credenciales nunca proceden de la configuración del bundle. Guarda las
compartidas en el vault del bundle y lista sus nombres en
`config.hermes.secrets`: cada sincronización las lee con la clave de
`--key-env`, de modo que un valor rotado llega a cada máquina en su siguiente
sincronización. Eso requiere una clave con `secrets:read`: una clave de usuario
del propietario del bundle o de un editor, o una clave del playbook bundle, y
cada secreto debe permitir el revelado mediante API key. Un secreto que no se
puede leer conserva su valor anterior, y la sincronización indica por qué; uno
que el bundle deja de listar se elimina. Un secreto del vault también tiene
prioridad sobre el mismo nombre en `--env-file`.

Pasa las demás credenciales con
`--env-file=<file>`: un archivo `KEY=VALUE` que solo puedan leer las personas
previstas, por ejemplo en un recurso compartido protegido. Sus valores van al
`.env` gestionado y se quedan ahí para sincronizaciones posteriores, incluso
cuando no se puede acceder al archivo. Una clave que el `env` del bundle
definía y ya no define se elimina.

Los playbooks bundle y de bot privados se leen con una API key:
`--key-env=<VAR>` nombra la variable de entorno que la contiene. Usa una clave
de usuario (`playbooks:read`) de alguien con quien se compartan los playbooks, o
una clave del playbook que pueda leerlo entero (`playbooks:read`,
`personas:read`, `skills:read`). La misma clave lee el bundle y todos los bots,
así que una clave de playbook solo sirve para un bundle sin bots. La clave se
envía con cada lectura y nunca se escribe en el directorio gestionado; una
sincronización programada la necesita en su entorno cada vez.

Hermes solo lee la capa gestionada cuando `HERMES_MANAGED_DIR` apunta al
directorio gestionado. Defínela una vez, como variable de entorno de usuario, en
tu instalador. En una instancia de intranet sin TLS, añade
`--allow-insecure-http`; consulta [Autoalojamiento](./self-hosting.md).

Ejecuta el mismo comando desde una tarea programada, por ejemplo al iniciar
sesión y a diario. Así cada máquina se mantiene en el bundle actual. Una
actualización de un bot nunca toca las sesiones ni las memorias del bot.

## Aprender sin filtrar casos

Hermes sigue aprendiendo en local. Su propio `MEMORY.md` y el playbook privado
del empleado pueden contener detalles de casos. El conocimiento compartido se
mantiene aparte:

- Todos los perfiles leen el playbook de conocimiento compartido. No pueden
  escribir en él.
- Las lecciones solo llegan a él mediante revisión. Una persona propone un
  principio o método generalizado, sin nombres, números de caso ni contenido de
  documentos. Un curador lo revisa y lo promueve.
- Nada se promueve automáticamente.

## Límites de esta versión

- Un directorio gestionado a nivel de usuario es orientativo: el empleado puede
  editarlo. Una aplicación real requiere un `HERMES_MANAGED_DIR` a nivel de
  máquina que los usuarios solo puedan leer, definido por tu sistema de gestión
  de dispositivos.
- Sin `--key-env`, los playbooks bundle y de bot deben ser públicos o no
  listados. Está prevista una visibilidad limitada a la organización.
- Cada empleado crea una vez su playbook de memoria privado y su clave, en la
  aplicación web.
