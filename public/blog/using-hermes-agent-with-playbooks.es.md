---
title: Usar Hermes Agent con AgentPlaybooks
description: Hermes Agent es un agente personal autoalojado y con licencia MIT de Nous Research. Así es como un playbook se convierte en sus skills, sus servidores MCP y su identidad — y cómo controlar a qué recurre primero.
date: 2026-06-15
author: Mate Benyovszky
---

# Usar Hermes Agent con AgentPlaybooks

**Hermes Agent** es el agente personal de código abierto (MIT) de Nous Research. Un
único núcleo de agente funciona detrás de una CLI, una TUI, una app de escritorio
Electron y una pasarela de mensajería para Telegram, Discord, Slack y unas veinte
plataformas más. Todo lo que sabe vive en un único directorio de perfil —
`~/.hermes`, o `$HERMES_HOME` si usas varios perfiles. Las llamadas al modelo y
las integraciones remotas configuradas, incluidos los servidores MCP y los
proveedores de memoria, pueden enviar datos a sus servicios.

> **Actualización de septiembre de 2026:** AgentPlaybooks incluye ahora un proveedor
> de memoria nativo para Hermes. Lee [Dale a Hermes una memoria que puedas inspeccionar y compartir](/blog/hermes-native-memory)
> y la [guía de configuración](/docs/hermes-memory). El proveedor está disponible en
> el catálogo de plugins de Hermes como `agentplaybooks`.

> **Actualización de agosto de 2026:** Hermes Agent incluye ahora un Bot Mode basado
> en perfiles, con bots persistentes, rutinas, chats de grupo, pares entre máquinas,
> Agent Skills y MCP. Para el mapa actual de capacidades y nuestro plan de
> despliegue de perfiles, lee [Tu bot no es tu agente](/blog/your-bot-is-not-your-agent)
> y la [guía de equipos de bots portátiles](/docs/bot-platform-integrations).

> **Dos cosas distintas se llaman Hermes.** Este artículo trata de *Hermes Agent*,
> el cliente que instalas. Los modelos *Hermes* (Hermes 3, Hermes 4) son un
> lanzamiento aparte de Nous Research; puedes usar uno como modelo detrás de
> cualquier cliente compatible con MCP, incluido este, pero eso es una elección de
> modelo y no lo que hace portátil un playbook.

Esa estructura de perfil es exactamente lo que sincroniza AgentPlaybooks:

| Lo que contiene un playbook | Dónde lo lee Hermes Agent |
|---|---|
| Persona | `~/.hermes/SOUL.md` — posición n.º 1 del prompt del sistema |
| Instrucciones del proyecto | `AGENTS.md` en el proyecto (lectura nativa) |
| Agent Skills | `~/.hermes/skills/`, más cada directorio de `skills.external_dirs` |
| Servidores MCP | `mcp_servers:` en `~/.hermes/config.yaml` |

## Sincroniza un playbook en un perfil de Hermes

Descarga el playbook y luego pásaselo a Hermes:

```bash
apb pull <playbook-guid> --apply
apb sync --target=hermes --apply
```

El plan te dice exactamente qué ocurrirá antes de escribir nada. Hay tres cosas
que conviene saber sobre el destino hermes:

**Los skills se registran, no se copian.** En lugar de duplicar cada skill en
`~/.hermes/skills/`, sync añade el almacén portátil del proyecto a
`skills.external_dirs` en `config.yaml`. Así Hermes lee los skills donde ya
están. No se duplica nada, así que nada puede divergir; el siguiente `apb pull`
entra en vigor de inmediato, sin un segundo sync.

**Los servidores MCP se fusionan en `config.yaml`.** El documento se edita en
lugar de regenerarse, así que tus comentarios, el orden de las claves y todos los
ajustes no relacionados se conservan. Un servidor que ya existe con una definición
distinta se informa como conflicto y se deja tal cual — sync nunca sobrescribe una
conexión que configuraste a mano.

**La persona se convierte en `SOUL.md`.** Hermes crea un `SOUL.md` predeterminado
en la primera ejecución, y sync no lo sobrescribirá. Si quieres que la persona del
playbook sea la identidad del agente, borra el archivo creado (o fusiona ambos a
mano) y vuelve a ejecutar sync. Es la identidad de tu agente — esa decisión no
debería tomarla una herramienta.

## A qué recurre Hermes primero

Hermes no tiene una prioridad numérica de skills. El orden surge de cuatro
mecanismos, y juntos te dan lo que normalmente quieres — primero los skills
propios del agente, y justo detrás el playbook de tu organización:

1. **Precedencia ante una colisión de nombres.** `~/.hermes/skills/` gana sobre
   cualquier cosa de `external_dirs`. Como el playbook está registrado como
   directorio externo, los skills integrados y los que Hermes ha escrito él mismo
   quedan delante, y el playbook es lo siguiente que ve.
2. **Los archivos de instrucciones.** `SOUL.md` y `AGENTS.md` son donde dices en
   voz alta qué fuente manda — por ejemplo, que los skills del playbook son las
   reglas de la organización y prevalecen sobre los hábitos propios del modelo.
   Esto es disciplina de prompts, y en la práctica es lo que decide.
3. **Bundles.** Un bundle de Hermes agrupa varios skills bajo un único comando
   slash y tiene precedencia sobre los skills individuales cuando coinciden los
   slugs.
4. **`hermes skills config`.** Activación/desactivación por plataforma, para
   apagar el ruido que instalaste desde un marketplace y nunca usaste.

Una trampa específica de Hermes que ahora la CLI te informa: Hermes carga
exactamente **un** archivo de contexto de proyecto, gana la primera coincidencia,
en el orden `.hermes.md` → `AGENTS.md` → `CLAUDE.md` → `.cursorrules`. Un proyecto
con `.hermes.md` y `AGENTS.md` a la vez incluye instrucciones que Hermes nunca
leerá. `apb sync --target=hermes` lo señala como conflicto en lugar de dejar que
lo descubras más tarde.

## Instala skills directamente desde un playbook

Hermes puede instalar skills desde cualquier sitio que los publique en la ruta
well-known, sin registro ni alta de por medio. Todos los playbooks públicos lo
hacen:

```bash
hermes skills search https://agentplaybooks.ai/playbooks/<guid> --source well-known
hermes skills install well-known:https://agentplaybooks.ai/playbooks/<guid>/.well-known/skills/<name>
```

También hay un índice de todo el sitio, en
`https://agentplaybooks.ai/.well-known/skills/index.json`. Ambos sirven documentos
`SKILL.md` reales — el mismo formato Agent Skills
([agentskills.io](https://agentskills.io/specification)) que leen todos los demás
clientes, con los campos fuera de la especificación que Hermes entiende
(`version`, `platforms`, `metadata.hermes.*`) conservados exactamente como los
escribió el autor.

Solo los playbooks públicos se publican así. Un playbook privado o no listado se
queda detrás de `apb pull`, y eso es precisamente la idea, no una limitación.

## El playbook como servidor MCP

La otra dirección es igual de útil: un playbook es en sí mismo un servidor MCP,
así que Hermes puede llamarlo como herramienta en lugar de solo leer archivos de
él. Añádelo a `~/.hermes/config.yaml`:

```yaml
mcp_servers:
  my-playbook:
    url: "https://apbks.com/api/mcp/YOUR_PLAYBOOK_GUID"
    headers:
      Authorization: "Bearer ${PLAYBOOK_API_KEY}"
```

Guarda la clave en sí en `~/.hermes/.env`, no en `config.yaml`. Hermes resuelve
las referencias `${VAR}` primero desde el entorno y luego desde ese archivo, así
que la configuración que subes al repositorio o compartes nunca contiene una
credencial.

A través de MCP, Hermes obtiene la memoria y el canvas del playbook como recursos,
y sus skills e integraciones como herramientas. Si una herramienta necesita una
credencial de un servicio externo, el Secrets Vault del playbook ejecuta la
llamada en nombre del agente: el valor en bruto nunca llega al modelo, ni acaba
en la máquina.

## Próximos pasos

- [La referencia de la CLI](/docs/cli) — cada destino, y lo que sync escribe para cada uno
- [Integraciones de plataforma](/docs/platform-integrations) — el mismo playbook en otros clientes
- [Documentación de Hermes Agent](https://hermes-agent.nousresearch.com/docs) — perfiles, plugins, backends de terminal
