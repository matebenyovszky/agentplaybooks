# AgentPlaybooks en Claude

Tus playbooks funcionan en todas las superficies de Claude — claude.ai en la web,
Claude Desktop, Cowork, Claude Code y las aplicaciones móviles — a través de un
único endpoint MCP que inicia tu sesión con tu cuenta de AgentPlaybooks. No hay
ninguna API key que crear, copiar o rotar para Claude.

Hay tres formas de entrar. Elige según lo que quieras que Claude alcance:

| Vía | Alcanza | Funciona en | Configuración |
|---|---|---|---|
| [**El plugin de AgentPlaybooks**](#el-plugin) | Todos los playbooks de tu cuenta, más un skill que enseña a Claude a usarlos | Chat, Cowork, Claude Code | Instalar una vez, iniciar sesión |
| [**Un conector personalizado**](#un-conector-personalizado) | Un playbook o toda la cuenta | Web, Desktop, Cowork, móvil | Pegar una URL, iniciar sesión |
| [**Solo Claude Code**](#claude-code) | Un playbook o la cuenta, más `doctor` y `sync` locales | Claude Code | Un comando |

## El plugin

El plugin incluye cuatro cosas:

- el **conector de AgentPlaybooks** para el endpoint de la cuenta
  (`https://agentplaybooks.ai/api/mcp/manage`). A través de él se puede llegar a
  todos los playbooks que posees o que te han dado — incluido uno compartido
  contigo después de instalarlo — y cada llamada a una herramienta nombra el
  playbook al que va dirigida;
- un **skill de playbooks**, para que Claude sepa buscar el playbook correcto,
  adoptar su persona e instrucciones cuando se lo pidas, guardar hechos
  duraderos en su memoria en lugar de repetirlos y preguntar antes de cambiar
  cualquier cosa compartida;
- los **comandos `/agentplaybooks:doctor` y `/agentplaybooks:sync`** para
  Claude Code, que auditan y sincronizan los archivos de configuración de
  agentes de un proyecto;
- en Claude Code, una **conexión local a tus propios servidores**: cada servidor
  de AgentPlaybooks en el que inicies sesión con la CLI, incluido uno dentro de
  una red privada — consulta [Instancias autoalojadas](#instancias-autoalojadas).

**Desde claude.ai o la aplicación de escritorio.**

1. Abre [Customize → Plugins](https://claude.ai/customize/plugins).
2. Cuando el plugin aparezca en el directorio de Anthropic, busca
   **AgentPlaybooks** en **Discover** y selecciona **Add**. Hasta entonces — o en
   un plan sin el directorio — elige **Add → Add marketplace**, introduce
   `matebenyovszky/agentplaybooks` y añade **AgentPlaybooks** desde ahí.
3. Abre la pestaña **Connectors** del plugin. Añadir un plugin no inicia sesión
   en nada: selecciona **Add** si el conector muestra *Not added*, luego
   **Connect**, e inicia sesión en AgentPlaybooks.

Un plugin añadido a tu cuenta está disponible en el chat, en Cowork y — al
iniciar la siguiente sesión — en Claude Code. En los planes Team y Enterprise,
un Owner decide qué fuentes de plugins ven los miembros, y añade el conector
para la organización si los miembros no pueden hacerlo.

**Desde la línea de comandos, en Claude Code.**

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Después ejecuta `/mcp`, elige **agentplaybooks-account** e inicia sesión.

El plugin no lleva ejecutables a propósito — claude.ai y Cowork rechazan un
plugin con un directorio `bin/` — así que sus comandos ejecutan la CLI publicada
mediante `npx`, fijada a la versión con la que se publicó el plugin. Para los
demás comandos de la CLI (`connect`, `pull`, `push`, `backups`), instálala desde
npm: consulta [CLI](/docs/cli).

## Un conector personalizado

Usa esta opción para darle a Claude un playbook concreto — de modo que su
persona e instrucciones lleguen como el prompt propio del servidor — o cuando no
quieras el plugin.

1. Abre [Customize → Connectors](https://claude.ai/customize/connectors) y
   elige **Add custom connector**. En un plan Team o Enterprise, un Owner lo
   añade en [Organization settings → Connectors](https://claude.ai/admin-settings/connectors)
   (**Add → Custom → Web**), y luego los miembros se conectan con su propia
   cuenta. El plan Free permite un conector personalizado.
2. Pega la URL:
   - un playbook: `https://agentplaybooks.ai/api/mcp/<guid>` — cópiala de la
     pestaña **Integrations** del playbook;
   - toda la cuenta: `https://agentplaybooks.ai/api/mcp/manage`.
3. Deja vacíos el client ID y el secret de OAuth. Si el diálogo pregunta cómo
   autenticarse, elige **Sign in now** (con la etiqueta **Always required** en
   algunas versiones del diálogo); si pregunta cómo se identifica Claude, elige
   **Register automatically**.
4. Selecciona **Add**, luego **Connect**, e inicia sesión en AgentPlaybooks.

Un conector añadido en claude.ai también está disponible en Claude Desktop,
Cowork y las aplicaciones móviles. En un chat, actívalo desde
**+ → Connectors**.

### Qué concede el inicio de sesión

El conector actúa como tú. Puede leer y cambiar lo que tu cuenta puede leer y
cambiar, en cada playbook al que puede llegar — nada más. Cada herramienta
declara si solo lee: las herramientas de solo lectura — listar, buscar, obtener —
se ejecutan sin preguntar, y Claude pregunta antes de usar una herramienta que
cambia un playbook que otras personas pueden compartir, salvo que elijas
**Always allow** para esa herramienta. Borrar y llamar a un servicio conectado
se marcan como destructivos.

Los valores de los secretos nunca llegan a Claude. `list_secrets` devuelve solo
nombres, y `use_secret` hace la petición con el valor inyectado en el servidor de
AgentPlaybooks.

## Claude Code

Añade un playbook o la cuenta con un solo comando y luego inicia sesión desde
`/mcp`:

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/<guid>
```

```bash
claude mcp add --transport http agentplaybooks-account https://agentplaybooks.ai/api/mcp/manage
```

Para una configuración que todo el equipo comparte a través del repositorio, usa
en su lugar `apb connect <guid> --apply` o `apb connect --account --apply` —
consulta [CLI](/docs/cli). Estos comandos escriben entradas en `.mcp.json` que
leen una API key de una variable de entorno, para clientes y trabajos de CI que
no pueden ejecutar un inicio de sesión en el navegador.

## El archivo de configuración de Claude Desktop no sirve para esto

`claude_desktop_config.json` describe solo servidores **locales**: un `command`
y sus argumentos, lanzados en tu máquina. Un `url` y unos `headers` escritos ahí
se ignoran — el servidor nunca aparece y nada informa de un error. Versiones
anteriores de esta documentación recomendaban justamente eso. Usa el plugin o un
conector personalizado; ambos funcionan en Claude Desktop.

## Instancias autoalojadas

Un servidor de AgentPlaybooks autoalojado funciona igual cuando su Supabase Auth
tiene habilitado el servidor OAuth: añade `https://<your-server>/api/mcp/manage`
o `.../api/mcp/<guid>` como conector personalizado. Claude se conecta desde la
infraestructura de Anthropic, no desde tu máquina, así que el servidor tiene que
ser accesible desde ahí — para un servidor dentro de una red privada, los
[MCP tunnels](https://claude.com/docs/connectors/mcp-tunnels/overview) de Claude
son la vía admitida.

En Claude Code, el plugin llega a tus propios servidores sin nada de eso. Su
conexión **agentplaybooks-servers** se ejecuta en tu máquina y sirve cada
servidor de AgentPlaybooks para el que hayas guardado una API key de usuario con
la CLI — sin necesidad de servidor OAuth, y con tantos servidores como aquellos
en los que inicies sesión:

```bash
npx --yes @agentplaybooks/cli@0.11.1 login --url=https://<your-server>
```

La CLI toma la clave de `AGENTPLAYBOOKS_API_KEY`, o te la pide sin mostrar el
valor. Introduce la clave en local; no la pegues en una conversación.

Después vuelve a conectar **agentplaybooks-servers** desde `/mcp`. Con más de un
servidor, `list_playbooks` marca cada playbook con su servidor, una llamada que
nombra un `playbook_id` va al servidor que lo tiene, y `create_playbook`
pregunta en qué servidor. Cada clave va solo al servidor para el que se guardó,
por HTTPS (o HTTP hacia tu propia máquina), y `logout --url=<your-server>` la
retira de nuevo. Un servidor cuyo certificado procede de una CA ajena al almacén
del sistema operativo necesita `NODE_EXTRA_CA_CERTS` en el bloque `env` de
`~/.claude/settings.json`, y en la terminal donde ejecutes `login`.

## Solución de problemas

- **El conector muestra Connect o Reconnect, no Connected.** El inicio de sesión
  no terminó. Selecciónalo de nuevo y completa el inicio de sesión en
  AgentPlaybooks en la ventana que se abre.
- **No aparece ninguna herramienta.** Abre la página del conector y revisa
  **Tool permissions**. Si la lista está vacía, desconecta y vuelve a conectar.
- **Se rechaza una llamada a una herramienta.** El rechazo indica el permiso que
  falta o el motivo — por ejemplo, en un playbook compartido contigo como
  lector no se puede escribir. Pide al propietario del playbook que cambie tu
  rol.
- **Claude Code dice que el servidor necesita autenticación.** Ejecuta `/mcp`,
  elige el servidor y selecciona **Authenticate**.
