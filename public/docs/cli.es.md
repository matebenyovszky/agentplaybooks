# CLI y plugins de editor

La CLI de AgentPlaybooks (`@agentplaybooks/cli`, binario `agentplaybooks` o
`apb`) mantiene tu configuración de agentes — archivos de instrucciones,
Agent Skills y definiciones de servidores MCP — sana, consistente entre
herramientas de codificación con IA y compartible como playbook alojado. Es
un paquete Node.js (>= 20) sin dependencias, ubicado en [`packages/cli`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/cli).

## Configuración de la memoria nativa de Hermes

La CLI compilada desde el código fuente incluye `apb memory setup <private-playbook-guid> --target=hermes`.
Por defecto muestra una vista previa de la instalación; `--apply` instala el
proveedor en el perfil seleccionado. Después, configura su clave con
`hermes memory setup`. Usa `HERMES_HOME` o `--hermes-home=<directory>` para
seleccionar el perfil.

Consulta la [guía de memoria de Hermes](./hermes-memory.md) para ver los comandos
de compilación desde el código fuente, la instalación directa sin la CLI de
AgentPlaybooks, el alcance de las credenciales y el estado en la tienda de
plugins. Una versión de npm instalada más antigua puede no incluir este comando.

## Hermes para organizaciones

`apb hermes sync <bundle-guid> --managed-dir=<dir> [--memory=<guid>] --apply`
aplica el playbook bundle de una organización al Hermes de esta máquina. El
`config.hermes` del bundle se convierte en la capa gestionada de Hermes, sus
skills pasan a ser un directorio de skills fijado, y cada playbook de bot se
convierte en un perfil que Hermes instala o actualiza. `--memory` configura la
memoria personal en cada uno de esos perfiles. Consulta
[Hermes para organizaciones](./hermes-organizations.md).

## Doctor: audita tu configuración de agentes

```bash
apb doctor .            # human-readable health report
apb doctor . --json     # stable machine-readable output
apb doctor . --strict   # exit code 2 on high/critical findings (CI)
```

Doctor es de solo lectura y solo local. Descubre archivos `AGENTS.md`,
`CLAUDE.md`, `.cursorrules`, `SKILL.md` y configuraciones MCP en las carpetas
de plataforma, e informa de:

- Violaciones de la especificación de Agent Skills (name/description ausentes,
  nombres incorrectos)
- Credenciales probablemente incrustadas en el código, también en los scripts y
  referencias que incluye un skill (nunca se imprimen los valores, solo los
  números de línea)
- URLs MCP `http://` inseguras fuera de localhost
- Skills o servidores MCP homónimos cuyas definiciones divergen entre
  plataformas
- Una puntuación de salud determinista de 0 a 100

## Sync: un playbook, todos los agentes

```bash
apb sync .                       # plan only — shows what would be written
apb sync . --apply               # write the manifest and missing platform files
apb sync . --target=codex        # write only the named target(s) this run
```

Sync normaliza lo que encuentra en el manifiesto canónico `agentplaybook.json`
y luego genera los archivos que faltan en cada destino de despliegue
habilitado:

| Destino | Skills | Servidores MCP | Instrucciones |
|---|---|---|---|
| `claude` — Claude Code / Claude Cowork | `.claude/skills/<name>/SKILL.md` | `.mcp.json` | `CLAUDE.md` que importa `AGENTS.md` |
| `cursor` — Cursor | `.cursor/skills/<name>/SKILL.md` | `.cursor/mcp.json` | — |
| `codex` — ChatGPT / OpenAI Codex | `.codex/skills/<name>/SKILL.md` | `.codex/config.toml` | lee `AGENTS.md` de forma nativa |
| `copilot` — GitHub Copilot | `.github/skills/<name>/SKILL.md` | `.mcp.json` | instrucciones del proyecto / agentes nativos |
| `gemini` — Gemini CLI | `.gemini/skills/<name>/SKILL.md` | sección MCP de `.gemini/settings.json` | `GEMINI.md` / agentes nativos |
| `antigravity` — Google Antigravity | `.agents/skills/<name>/SKILL.md` | — (configuración global) | — |
| `grok` — Grok Bot (xAI) | `.agents/skills/<name>/SKILL.md` | — (MCP Box de la cuenta; se informa) | lee `AGENTS.md` de forma nativa |
| `hermes` — Hermes Agent (Nous Research) | `.agents/skills/<name>/SKILL.md`, registrado en `~/.hermes/config.yaml` | `mcp_servers:` en `~/.hermes/config.yaml` | lee `AGENTS.md` de forma nativa; persona → `~/.hermes/SOUL.md` |

Sin `--target`, las plataformas detectadas se habilitan automáticamente. Si
pasas `--target=<types>`, en esa ejecución solo se escriben los destinos
indicados, no además de los detectados automáticamente. `antigravity` y
`hermes` son opcionales — añade una entrada a `spec.targets` en
`agentplaybook.json`:

```json
{ "id": "codex", "type": "codex", "enabled": true, "config": {} }
```

### Sincronizar entre herramientas en lugar de dentro de un proyecto

Los skills de la mayoría de la gente no viven en ningún proyecto — están en
`~/.cursor/skills`, `~/.claude/skills` o en un perfil de Hermes. `--global`
planifica el mismo reparto entre esos almacenes del directorio personal:

```bash
apb sync --global --target=claude,cursor,hermes        # plan
apb sync --global --target=claude,cursor,hermes --apply
```

El almacén portátil del ámbito global es `~/.agents/skills`, y el manifiesto
vive en `~/.agentplaybooks/agentplaybook.json` en lugar de en tu directorio
personal. Dos límites deliberados:

- **Solo skills y agentes personalizados.** Una configuración MCP global
  contiene credenciales — una cabecera de autenticación, un token — y copiarla
  en dos archivos más en disco propagaría el secreto en lugar de resolver el
  problema. Ejecuta `apb doctor --global` para ver la divergencia de MCP entre
  tus clientes y decidir qué hacer al respecto.
- **Se excluyen los skills que trae el propio cliente**: el conjunto gestionado
  de Cursor y los skills incluidos en Hermes son archivos del proveedor, no tu
  configuración. Pasa `--include-vendored` si de verdad los quieres
  (`apb doctor --global --include-vendored` también los muestra).

### Publicar esta máquina como playbook

```bash
apb login                    # once, per remote
apb push --global            # plan
apb push --global --apply    # create or update the workstation playbook
```

Esto sube los skills propios de la máquina, vincula `~/.agentplaybooks/remote.json`
a ese playbook y deja la configuración MCP completamente en local — una
configuración MCP del directorio personal es donde viven las cabeceras de
autenticación, y un playbook es algo que compartes.

### Adoptar una credencial que ya está incrustada en el código

```bash
apb secrets adopt --global                                  # plan: read-only, no vault key needed
apb secrets adopt --global --apply                          # store in the vault, change no file
apb secrets adopt --global --apply --rewrite=.cursor/mcp.json  # also replace the literal with ${VAR}
```

El plan nombra cada credencial que encontró, el archivo y la ruta de clave en
la que está, su longitud y si está documentado que ese cliente expande
`${VAR}` — nunca el valor en sí. `--apply` por sí solo únicamente llena el
vault: nada cambia en disco, así que una configuración que funciona hoy sigue
funcionando. Un literal solo se reemplaza en un archivo que nombres
explícitamente.

A propósito, no se escribe ninguna copia de seguridad del original: sería una
segunda copia en texto plano de la credencial. Y una vez que un valor ha
estado en disco, conviene rotarlo — puede estar también en el historial de git,
en el historial de la shell y en las copias de seguridad del editor. Después,
el valor puede llegar a un cliente sin volver a escribirse nunca:

```bash
apb secrets run -- claude        # or: hermes chat, codex, ...
```

Reglas de seguridad:

- Todo es solo un plan salvo que pases `--apply` explícitamente.
- Las definiciones homónimas con contenido distinto son **conflictos**: se
  informan y se omiten, nunca se sobrescriben. Resuelve la divergencia y
  vuelve a ejecutar.
- Los archivos modificados se respaldan antes en `.agentplaybooks/backups/`.
- Los valores secretos nunca entran en el manifiesto — solo referencias de
  entorno.
- Los finales de línea se normalizan (CRLF se trata como LF), así que el mismo
  skill tiene el mismo digest en Windows, macOS y Linux. Un equipo con
  plataformas mixtas nunca ve divergencias fantasma por una diferencia en el
  checkout.

## Sincronización remota: comparte playbooks con tu equipo

```bash
export AGENTPLAYBOOKS_API_KEY=<your-user-api-key>
apb login               # verify and store the key (~/.agentplaybooks, 0600)
apb playbooks           # list playbooks your key can access
```

### Registro de auditoría: exportar y verificar

Una API key de usuario (o un colaborador auditor con la suya) puede exportar y
comprobar la cadena de hashes del playbook. Las claves de playbook que realizan
operaciones del vault no pueden leer el registro. Consulta
[Registros de auditoría](./audit-logs.md).

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv
apb audit verify <guid>
apb audit purge <guid> --days=365 --yes

apb push --apply        # hosted records + private versioned portable backup
apb backups <guid>      # list backup revision IDs
apb pull <guid> --apply # restore the latest portable backup
apb pull <guid> --snapshot=<id> --apply # restore an earlier revision
```

La copia de seguridad privada contiene las instrucciones, el árbol completo de
skills (incluidos scripts/recursos), los agentes personalizados, las referencias
MCP y el manifiesto. Es inmutable, sobrevive al borrado del registro del
playbook y el propietario puede recuperarla por GUID. Los valores del vault
nunca se traen a ella; revisa los recursos arbitrarios de los skills por si
contienen credenciales incrustadas. Los registros separados de skills y MCP del
playbook alojado siguen disponibles para el uso en vivo:

- **Local → alojado** (`push`): el archivo de instrucciones del proyecto, los
  skills y las definiciones de servidores MCP encontrados en cualquier carpeta
  de plataforma, más el manifiesto canónico, se suben al playbook vinculado (o
  a uno nuevo). `AGENTS.md` manda cuando hay varios archivos de instrucciones
  en la raíz; si se contradicen entre sí, es un conflicto, y los archivos de
  instrucciones anidados se quedan en local porque su alcance es un
  subdirectorio, no el proyecto. Los archivos locales tienen la autoridad sobre
  la conexión en sí (command, args, env, url, headers); los ajustes de
  federación que solo existen en el lado alojado — timeouts, autenticación,
  acceso, listas curadas de herramientas, descripciones — se preservan, no se
  sobrescriben. Las entradas remotas que ya no existen en local quedan
  intactas.
- **Alojado → local** (`pull` + `sync --apply`): una instantánea restaura los
  archivos portátiles en `AGENTS.md` y `.agents/`, y luego sync los reparte a
  las plataformas habilitadas. Los archivos existentes que difieren son
  conflictos, nunca se sobrescriben en silencio. Los playbooks más antiguos sin
  instantánea recurren a sus instrucciones heredadas, al contenido de SKILL.md
  y a los registros de servidores MCP.

`push` rechaza una subida incompleta si las definiciones de origen entran en
conflicto. La copia de seguridad está limitada a 1.000 archivos, 4 MiB en total
y 1 MiB por archivo. Consulta
[Copias de seguridad de agentes multiplataforma](/docs/portable-agent-backups)
para conocer el alcance exacto y los límites por plataforma; las anulaciones
locales, los hooks, los ajustes de permisos y los worktrees no son portátiles,
de forma deliberada.

Claude Code lee `CLAUDE.md` y no lee `AGENTS.md`, pero sí admite importaciones
con `@`. Así que el destino `claude` no copia tus instrucciones: escribe un
`CLAUDE.md` que contiene `@AGENTS.md`. Una única fuente de verdad, nada que
pueda divergir. Si ya tienes un `CLAUDE.md` sin esa importación, `sync` te lo
indica en lugar de reescribir tu archivo.

En una máquina recién estrenada el almacén portátil es lo único que hay en
disco, y no es un destino de despliegue — así que no se escribiría nada.
Habilita las herramientas que tengas:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

`sync` también lista las herramientas de agente que detecta para tu usuario
cuando no hay ningún destino habilitado, así sabes qué pasarle.

Los servidores de federación OpenAPI son una capacidad exclusiva del lado
alojado, sin equivalente en los clientes locales; `pull` los informa en lugar
de escribir una configuración a medio traducir. Los valores secretos no se
mueven en ninguna dirección — ver más abajo. Para despliegues autoalojados usa
`--url=<base>` o `AGENTPLAYBOOKS_URL`.

## Export: un playbook, un bot de Hermes

Un bot de Hermes Agent es un perfil: su propia persona, skills, modelo, memoria
e historial. Hermes instala y actualiza uno desde un directorio o una URL de
git, así que `export hermes` escribe ese directorio a partir de un playbook en
lugar de inventar un segundo mecanismo de entrega.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

Lo que llega al directorio es `distribution.yaml`, `SOUL.md` a partir de la
persona del playbook y `skills/<name>/` con el `SKILL.md` de cada skill y los
archivos que incluye. No se descarga nada: el origen es lo que `pull` ya
escribió, así que el mismo proyecto produce la misma distribución sin conexión.

**El cuarto comando no es opcional.** A diferencia de `hermes profile create`,
`profile install` no copia ningún `config.yaml`, así que un bot instalado desde
una distribución no tiene proveedores ni modelo y no puede responder nada.
`sync --profile=<bot>` inicializa la configuración del bot a partir de la de la
propia instalación y fusiona en ella los servidores MCP del playbook. El plan
indica cuándo está inicializando, en lugar de copiar en silencio una
configuración entera.

Una distribución no lleva un `config.yaml` propio a propósito. `profile
install` reemplaza ese archivo en lugar de fusionarlo, así que incluir uno
sobrescribiría los proveedores para los que está configurada la máquina y
fijaría el modelo del bot a lo que fuera válido en el momento de la
exportación. Qué modelo ejecuta un bot es una decisión local, y poder cambiarlo
por bot es gran parte de la razón de tener uno.

Para recoger un cambio posterior, vuelve a ejecutar `pull` y `export hermes`, y
luego:

```bash
hermes profile update research
```

Los archivos de la distribución se reemplazan; las sesiones, memorias, `.env` y
configuración del bot no se tocan. El manifiesto declara solo lo que la
exportación realmente incluye, así que un playbook sin persona no reclama
`SOUL.md` y una actualización no puede borrar un `SOUL.md` que alguien escribió
a mano.

Como el bot es un playbook, compartir el playbook comparte el bot. Un compañero
que acepta una invitación de colaboración ejecuta los mismos cuatro comandos y
tiene el mismo agente, con su propia memoria e historial.

## En qué playbook trabaja un comando

Lo decide el directorio de trabajo. `pull --apply` y `push` escriben
`.agentplaybooks/remote.json` en la raíz del proyecto, y todo comando que habla
con un playbook lee el guid de ahí:

```bash
apb secrets status                     # the playbook linked to this directory
apb secrets status ../other-project    # the playbook linked to that directory
apb secrets status --playbook=<guid>   # ignore the link, name the playbook
```

La credencial se resuelve por separado, y nunca desde el archivo de vínculo:
`AGENTPLAYBOOKS_PLAYBOOK_KEY` si está definida, y si no, la clave limitada al
playbook que `secrets login` guardó para ese servidor y ese guid. Una máquina
puede tener claves de varios playbooks sin que sean intercambiables, y un
vínculo a un playbook para el que no tienes clave es un error que indica el
comando que debes ejecutar.

Los comandos que escriben nombran primero su destino. Estar un directorio más
allá es un error fácil, y una credencial en el vault equivocado es tediosa de
deshacer.

## Secretos: ningún valor en texto plano toca nunca el disco

Para la introducción manual, haz que el agente prepare el
[asistente de subida con entrada oculta](./secure-secret-input.md) y ejecútalo
en tu propia terminal. Envía el valor directamente al vault seleccionado sin
pasar por el chat ni por los argumentos de las herramientas del agente, y
rechaza la entrada visible o las redirecciones. Usa la interfaz web del vault
cuando no sea posible la ejecución local.

```bash
apb secrets login <guid>     # a playbook-scoped key, stored 0600
apb secrets status           # what's needed vs in the vault vs in this shell
pass show deploy/api | apb secrets push DEPLOY_API_KEY
apb secrets run -- npm run deploy
```

- **`status`** solo imprime nombres y estado: lo que el playbook necesita, lo que
  hay en el vault, lo que el propietario marcó como revelable, lo que ya tienes
  definido en tu shell. Nunca un valor.
- **`push`** toma el valor de la entrada estándar o de `--from-env=<VAR>` — nunca
  de un argumento de línea de comandos, porque argv acaba en el historial de la
  shell y en la lista de procesos. Muestra el nombre, el playbook de destino y el
  número de caracteres, y luego te exige escribir `yes`. Un secreto existente se
  rota en su sitio, dejando intactos el indicador de revelado del propietario, la
  lista de hosts permitidos, la categoría y la caducidad.
- **`run`** trae los secretos declarados a memoria, los inyecta en un único
  proceso hijo y termina. No se escribe nada en ninguna parte. Los secretos que
  el propietario no haya marcado como revelables se quedan en el vault y se
  informan como omitidos.
- Estos comandos usan una API key **limitada al playbook** en lugar de tu clave
  de toda la cuenta, así que la credencial capaz de llegar a los secretos queda
  restringida a un único playbook. Usa `AGENTPLAYBOOKS_PLAYBOOK_KEY` para no
  guardarla en absoluto.

Si tu agente habla con el playbook alojado como servidor MCP, no necesitas nada
de esto: la herramienta `use_secret` hace que la plataforma inyecte la credencial
en el lado del servidor, así que el valor tampoco entra en el contexto del
agente.

### Conectar un proveedor OAuth

Algunas conexiones se autorizan en lugar de pegarse: necesitan un refresh token,
y el primero solo lo puede obtener un navegador. Eso es lo que hace `auth`, una
sola vez.

```bash
apb secrets push GOOGLE_CLIENT_SECRET   # the exchange needs it
apb auth gmail
```

Ejecuta authorization code + PKCE contra una redirección de loopback y luego
entrega el código al servidor, que realiza el intercambio y escribe el refresh
token directamente en el vault. Ni el client secret ni el refresh token tocan
esta máquina.

El `client_id` no es un secreto — viaja en la URL de autorización que abre tu
navegador — así que es un valor literal en
`transport_config.auth.client_id` del servidor MCP, que es también de donde lo
lee la federación. `auth` lee ese mismo campo, así que no hace falta pasarlo;
`--client-id=…` y `AGENTPLAYBOOKS_OAUTH_CLIENT_ID` lo sobrescriben. Todos los
detalles en [Herramientas MCP y OpenAPI federadas](./mcp-federation.md).

## El playbook lleva el contrato, no la credencial

Un playbook declara qué credenciales necesita; los valores se quedan donde
corresponde. `sync` recopila en `spec.secrets` todas las referencias de
entorno que encuentra en tu configuración MCP (`${VAR}`, `$VAR`, `env:VAR`):

```json
"secrets": [
  { "name": "DEPLOY_API_KEY", "ref": "env:DEPLOY_API_KEY", "required": true }
]
```

Eso hace que el playbook sea portátil y autodescriptivo: un compañero que lo
descargue sabe exactamente qué variables definir, sin que nadie transmita nunca
una clave. Si editas una entrada — apuntándola a un vault o marcándola como
opcional — tu versión se preserva en el siguiente sync. Los valores de
credenciales literales nunca se escriben en el manifiesto ni se suben;
`doctor` los señala y `push` se niega a ejecutarse hasta que se reemplacen por
referencias.

## Connect: llega al playbook en sí, no a una copia

`sync` y `pull` mueven el *contenido* de un playbook a los archivos que leen
tus herramientas. `connect` va en la dirección contraria: apunta una
herramienta al propio endpoint MCP del playbook, de modo que la memoria, los
skills y cada herramienta federada llegan en vivo por una sola conexión.

```bash
agentplaybooks connect 011d8a7fa0ec4016 --target=claude --name=apbks-dev --apply
```

Eso escribe la entrada y nada más:

```json
{
  "mcpServers": {
    "apbks-dev": {
      "type": "http",
      "url": "https://agentplaybooks.ai/api/mcp/011d8a7fa0ec4016",
      "headers": { "X-API-Key": "${APBKS_KEY_APBKS_DEV}" }
    }
  }
}
```

La clave nunca se escribe: la configuración lleva la referencia y la herramienta
la expande al arrancar. Dos detalles que conviene saber, porque ambos fallan en
silencio:

- **Define la variable antes de iniciar la herramienta.** Una variable añadida
  después es invisible para un proceso ya en marcha, y desde dentro eso es
  indistinguible de una clave rechazada: la conexión se establece, no aparece
  ninguna herramienta y la actualización falla.
- **La credencial va por defecto en `X-API-Key`**, no en `Authorization`. Un
  cliente puede reservarse `Authorization` para su propia gestión de la
  autenticación y descartar sin avisar lo que pongas ahí. El endpoint acepta
  ambas cabeceras; usa `--key-header=Authorization` si la prefieres.

## Plugin para Claude Code y Claude Cowork

El marketplace del repositorio instala el plugin de AgentPlaybooks para Claude:
el conector MCP de la cuenta (OAuth, sin clave), un skill de playbooks y
`/agentplaybooks:doctor` y `:sync`, que ejecutan esta CLI mediante un `npx` de
versión fijada. Funciona en el chat de claude.ai y en Cowork, además de en
Claude Code — en claude.ai, añádelo en
**Customize → Plugins → Add marketplace**. Consulta
[AgentPlaybooks en Claude](/docs/claude). En Claude Code:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Tras instalarlo, pídele a Claude cosas como *«audita mi configuración de
agentes»* o *«haz que mis skills de Claude estén disponibles en Cursor y
ChatGPT»* — el skill conoce el flujo seguro (primero el plan, la aplicación
tras tu aprobación).

## Otras plataformas

- **ChatGPT / Codex**: los skills van a `.codex/skills/` y los servidores MCP
  a `.codex/config.toml` — la CLI de Codex y el agente de codificación de
  ChatGPT los detectan automáticamente.
- **Google Antigravity**: lee los skills del proyecto desde `.agents/skills/`,
  que es exactamente el almacén portátil de AgentPlaybooks — un playbook
  descargado queda listo para Antigravity sin pasos extra.
- **Grok Bot (xAI)**: descubre los skills desde un conjunto fijo de raíces que
  ya incluye el almacén portátil `.agents/skills/` (junto a `.claude/skills/`,
  `.codex/skills/` y `.cursor/skills/`), y su system prompt carga `AGENTS.md`
  directamente — así que un proyecto sincronizado queda listo para Grok sin
  archivo puente. La **excepción son sus servidores MCP**: Grok Bot solo guarda
  un array de *ids* de servidor en `~/.grokbot/settings.json` (`mcpBoxServers`),
  y las definiciones viven en la MCP Box de tu cuenta, por lo que ningún
  archivo de proyecto puede aprovisionarlos. `sync` informa de los servidores
  que no pudo entregar en lugar de descartarlos en silencio. La forma de
  sortearlo es una sola entrada, una sola vez: añade el propio endpoint MCP del
  playbook (`POST /api/mcp/<guid>`) a la Box, y sus skills, memoria, canvas y
  `use_secret` llegarán a cada sesión de Grok Bot sin más configuración por
  servidor.
- **Hermes Agent**: todo lo de un perfil vive en `~/.hermes` (o
  `$HERMES_HOME`). En lugar de copiar los skills a ese perfil, sync registra el
  almacén portátil en `skills.external_dirs` dentro de `~/.hermes/config.yaml`,
  así que Hermes los lee donde están — no se duplica nada, y el siguiente `pull`
  surte efecto sin otro sync. Si coinciden los nombres, tienen prioridad los
  skills propios de Hermes en `~/.hermes/skills/`. Los servidores MCP se
  fusionan en ese mismo `config.yaml` (se conservan los comentarios y los
  ajustes no relacionados), y una persona descargada pasa a ser
  `~/.hermes/SOUL.md` — nunca se sobrescribe una existente, porque Hermes crea
  una por defecto ahí en el primer arranque. Las instrucciones se leen de
  `AGENTS.md` de forma nativa, pero Hermes solo carga el *primer* archivo de
  contexto del proyecto que encuentra (`.hermes.md` → `AGENTS.md` → `CLAUDE.md`
  → `.cursorrules`), así que un `.hermes.md` que oculte `AGENTS.md` se informa
  como conflicto.
  Los skills de un playbook público también se pueden instalar directamente
  desde la web:
  `hermes skills install well-known:https://agentplaybooks.ai/playbooks/<guid>/.well-known/skills/<name>`.
  Para convertir un playbook en un *Bot* en lugar de en parte del perfil
  principal, consulta `export hermes` más abajo.
- **Cursor**: skills en `.cursor/skills/`, servidores MCP en `.cursor/mcp.json`.
