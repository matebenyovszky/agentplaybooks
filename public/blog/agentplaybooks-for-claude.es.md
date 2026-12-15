---
title: Tus playbooks en todos los Claude — un plugin, sin API key
description: AgentPlaybooks ya tiene un plugin de Claude y un conector OAuth. Cada playbook de tu cuenta llega a claude.ai, Claude Desktop, Cowork, Claude Code y el móvil, sin nada que pegar y sin que Claude vea jamás un secreto.
date: 2026-09-30
author: Mate Benyovszky
---

# Tus playbooks en todos los Claude — un plugin, sin API key

Hasta hoy, la respuesta honesta a «¿cómo uso mi playbook en Claude Desktop?»
era: no puedes, no como es debido. Nuestra propia documentación decía otra cosa.
Indicaba poner una URL y una cabecera `Authorization` en `claude_desktop_config.json`
— un archivo que solo describe programas *locales*. Claude Desktop ignoraba la
entrada, no decía nada y el servidor nunca aparecía. Cuatro páginas de
documentación y el dashboard lo repetían.

Eso ya está corregido.

## Qué ha cambiado

**Cada endpoint de playbook es ahora un recurso protegido por OAuth.** Apunta
cualquier cliente que hable autorización MCP a `https://agentplaybooks.ai/api/mcp/<guid>`
— o a `/api/mcp/manage` para toda la cuenta — y descubrirá nuestro inicio de
sesión, se registrará y te pedirá que inicies sesión. Ninguna clave que crear,
copiar, pegar ni rotar. Funciona en claude.ai, Claude Desktop, Cowork, las apps
móviles, Claude Code, Cursor y VS Code.

**Hay un plugin de Claude.** Incluye tres cosas:

- el **conector de cuenta**, para que cada playbook que posees o que te han
  dado esté a una conexión de distancia — incluido el que un compañero comparta
  contigo la semana que viene;
- un **skill de playbooks**, que enseña a Claude los hábitos que hacen
  funcionar un playbook compartido: encontrar el playbook correcto antes de
  actuar, adoptar su persona cuando se lo pides, guardar los datos duraderos en
  la memoria en lugar de repetirlos, y preguntar antes de cambiar algo de lo que
  dependen otras personas;
- **`/agentplaybooks:doctor` y `/agentplaybooks:sync`** para Claude Code, que
  auditan y sincronizan los archivos de configuración de agentes de un proyecto.

Un plugin que añades en claude.ai queda en tu cuenta, así que está en el chat,
en Cowork y — al iniciar la siguiente sesión — en Claude Code sin volver a
instalarlo.

## Cómo conseguirlo

**Hoy, desde el repositorio.** En claude.ai o en la app de escritorio, abre
**Customize → Plugins → Add → Add marketplace**, introduce
`matebenyovszky/agentplaybooks` y añade AgentPlaybooks. Después abre la pestaña
**Connectors** del plugin y selecciona **Connect**. En Claude Code:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

**Desde el directorio de Anthropic.** El plugin está construido según las
reglas del directorio y entra ahora en su revisión. Una vez listado, aparecerá
en **Discover** en los planes Pro, Max, Team y Enterprise.

**¿Solo un playbook?** Añádelo como conector personalizado en **Customize →
Connectors** con su URL de la pestaña **Integrations** del playbook. Esa vía
también aplica la persona y las instrucciones del playbook como prompt propio
del servidor. La pestaña Integrations incluye ahora los pasos para Claude y
botones de un clic para Cursor y VS Code.

Todo está en la nueva guía: [AgentPlaybooks en Claude](/docs/claude).

## Qué puede y qué no puede hacer Claude con él

El conector actúa como tú, y no más que tú: llega a lo que tu cuenta puede
alcanzar. Cada herramienta declara si solo lee, así que Claude puede ejecutar
lecturas — listar, buscar, abrir un playbook — sin preguntar, y pregunta antes
de usar una herramienta que cambia algo, salvo que hayas elegido permitir
siempre esa herramienta. Borrar y llamar a servicios conectados están marcados
como destructivos.

Las credenciales se quedan donde están. `list_secrets` devuelve nombres.
`use_secret` pide al servidor de AgentPlaybooks que haga la petición con el
valor inyectado allí, y solo vuelve la respuesta. Claude nunca ve la clave, y
tampoco la transcripción de la conversación.

## Construirlo según las reglas del directorio

Dos cosas del plugin existente lo habrían dejado completamente fuera de
claude.ai, y vale la pena conocerlas si construyes uno:

- **Una carpeta `bin/` de primer nivel hace que claude.ai y Cowork rechacen el
  plugin entero.** Nuestro plugin de la CLI distribuía así su ejecutable. El
  plugin de Claude no lleva ejecutables; sus comandos ejecutan la CLI publicada
  mediante `npx`, fijada a la versión exacta con la que se publicó, y la
  comprobación de versión falla si una versión fijada se queda atrás.
- **Cada herramienta necesita un título y sus indicaciones de solo lectura y
  destructiva.** El portal del directorio las lee para decidir qué puede
  ejecutar Claude sin preguntar. Nuestras cincuenta herramientas declaran ambas,
  y un test rompe el build si alguna deja de hacerlo.

El plugin son catorce kilobytes de markdown y JSON. Todo lo que hace está en el
[README del plugin](https://github.com/matebenyovszky/agentplaybooks/tree/main/plugins/agentplaybooks).
