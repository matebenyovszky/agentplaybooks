# AgentPlaybooks Tools para Hermes

![AgentPlaybooks Tools para Hermes](/plugin-catalog/hermes-tools.png)

El plugin **AgentPlaybooks Tools** ayuda a Hermes a usar skills y herramientas
de tus playbooks. Te guía para conectar herramientas MCP alojadas, incluidos
servicios MCP y OpenAPI federados, configurar la autenticación y sincronizar
skills privados en el perfil de Hermes seleccionado. Complementa al plugin
independiente [AgentPlaybooks Memory](./hermes-memory.md).

El plugin instala un skill, no un servicio en segundo plano. Usa la CLI `apb`,
instalada por separado, para hacer cambios revisados en el perfil de Hermes
seleccionado. Las credenciales se configuran en el entorno de secretos de ese
perfil o en el vault de AgentPlaybooks; el plugin nunca te pide que pegues un
secreto en el chat.

## Instalación

El paquete del catálogo de Hermes se llama `agentplaybooks-tools`:

```bash
hermes plugins install agentplaybooks-tools --no-enable
hermes plugins enable agentplaybooks-tools
npm install -g @agentplaybooks/cli@0.11.0
apb --version
```

La CLI requiere Node.js 20 o posterior. Para un gateway de Hermes remoto, instala
Node.js y `apb` en el host/contenedor del gateway. Instalar este skill en un
perfil remoto no instala la CLI en tu Mac ni en el gateway.

## Configuración guiada (CLI 0.8.0)

Ejecuta estos comandos en el host/contenedor del gateway, en el directorio del
proyecto. `--profile=work` selecciona un perfil con nombre dentro del directorio
de la instalación; `--hermes-home=/path` selecciona explícitamente el directorio
de la instalación. Usa la misma selección para setup, connect, memory setup y
los diagnósticos.

```bash
apb login
apb hermes setup <playbook-guid> . --profile=work
apb hermes setup <playbook-guid> . --profile=work --apply
apb hermes doctor <playbook-guid> . --profile=work --check
```

La vista previa comprueba Node.js, Hermes, los permisos de destino y la
presencia de credenciales, y luego lista los archivos del playbook que se van a
restaurar y la configuración del perfil que se va a fusionar. La restauración
incluye los árboles completos de skills y sus recursos incluidos. Las
definiciones MCP/OpenAPI alojadas se quedan detrás del único endpoint MCP del
playbook. Los conflictos existentes detienen toda la configuración. Las
herramientas alojadas usan una única conexión MCP al playbook; las claves de los
servicios upstream se quedan en el vault de AgentPlaybooks.

La conexión por defecto hace referencia a `APBKS_KEY_AGENTPLAYBOOKS`. Configura
una clave limitada al playbook en el entorno de secretos del perfil
seleccionado; `apb login` autentica por separado las descargas de skills con la
clave de tu cuenta. `--tools-only` omite la restauración de archivos y el inicio
de sesión de la cuenta. Las claves nunca se copian en la configuración.

`--apply` verifica la inicialización de MCP y el listado de herramientas usando
el entorno de claves de este proceso, sin invocar ninguna herramienta. Una clave
ausente o rechazada da el código de salida 2 aunque los archivos se hayan
instalado: configura la clave, reinicia el gateway y vuelve a ejecutar
`doctor --check` desde ese entorno. Una variable declarada en el `.env` del
perfil se informa por separado; eso no demuestra que el gateway en ejecución la
haya cargado. `doctor` sin `--check` no hace ninguna llamada de red.

## Conectar las herramientas de un playbook

Autentica la CLI y luego previsualiza una conexión con alcance limitado:

```bash
apb login
apb connect <playbook-guid> --target=hermes
```

Revisa el plan. Muestra el nombre de la variable de entorno para la API key
limitada al playbook que se necesita. Añade ese secreto al perfil de Hermes
seleccionado y luego aplica la conexión:

```bash
apb connect <playbook-guid> --target=hermes --apply
```

La conexión expone las herramientas MCP alojadas del playbook, incluidos los
servicios MCP y OpenAPI federados configurados. Las credenciales de los
servicios upstream se quedan en el vault de AgentPlaybooks; Hermes recibe acceso
a las herramientas sin que los valores secretos upstream se copien en su
configuración.

## Añadir skills privados

Descarga los archivos de skills revisados en el proyecto y sincronízalos con
Hermes:

```bash
apb pull <playbook-guid> .
apb pull <playbook-guid> . --apply
apb sync . --target=hermes
apb sync . --target=hermes --apply
```

Cada comando sin `--apply` previsualiza sus cambios. Revisa el plan antes de
aplicarlo. Los skills públicos también se pueden instalar directamente desde la
URL `/.well-known/skills/` de un playbook.

Para más detalles sobre la CLI y los alcances de autenticación, consulta la
[guía de la CLI](./cli.md) y la [guía de memoria de Hermes](./hermes-memory.md).

## Conexiones de Hermes sin tráfico HTTP inactivo

La CLI 0.8.1 crea las conexiones de Hermes mediante `apb mcp stdio`. Hermes se
comunica con este proceso local por stdin/stdout; el relé contacta con el
endpoint MCP JSON de AgentPlaybooks solo para las peticiones reales. Las
peticiones `ping` locales nunca llegan al servidor alojado. No hay keepalive de
red, sondeo ni reintento automático. Las claves proceden del entorno del perfil
seleccionado, nunca de los argumentos del comando.

Las entradas HTTP directas existentes se informan como conflictos, no se
reemplazan en silencio. Para migrar, haz una copia de seguridad de la
configuración del perfil y reemplaza solo la entrada elegida por la definición
stdio revisada de `apb connect --target=hermes`. Conserva su variable de
credencial y su endpoint. Reinicia el gateway/dashboard después de la migración.
No establezcas `keepalive_interval: 0` en HTTP: Hermes 0.22.5 lo ajusta a cinco
segundos.
