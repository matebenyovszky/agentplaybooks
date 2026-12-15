---
title: Grok Bot ya lee tu playbook — te presentamos el destino `grok`
description: Grok Bot de xAI descubre skills desde el almacén portátil .agents/skills y carga AGENTS.md de forma nativa, así que un proyecto sincronizado está listo para Grok sin archivo puente. El nuevo destino de la CLI lo hace explícito — y dice en voz alta lo único que un archivo no puede aprovisionar.
date: 2026-08-19
author: Mate Benyovszky
---

# Grok Bot ya lee tu playbook

Aproximadamente cada dos semanas aterriza un agente nuevo en tu máquina, y
cada uno hace la misma pregunta: *¿dónde pongo mis skills esta vez?* La
respuesta honesta para la mayoría ha sido «en otra carpeta, en otro formato,
sincronizado a mano».

Grok Bot, el agente de escritorio de xAI, es una agradable excepción — y el
destino `grok` que llega hoy a la CLI de AgentPlaybooks básicamente se limita
a hacer explícito ese hecho.

## Lo que encontramos

Grok Bot descubre skills desde un conjunto fijo de raíces. Leída de la
aplicación distribuida, esa lista es:

```
.cursor/skills/   .cursor/skills-cursor/   .agents/skills/
.claude/skills/   .codex/skills/           .claude/plugins/
```

`.agents/skills/` — el almacén portátil en el que AgentPlaybooks lleva
escribiendo desde el principio — está ahí, clasificado como fuente de skills
del espacio de trabajo. Y su prompt del sistema carga `AGENTS.md`
directamente, indicando al modelo que el archivo puede contener detalles del
entorno, pautas de código, «una visión general de las reglas o skills
importantes y de cuándo deben usarse», y que siempre debe seguirlas.

Lo que significa que la parte interesante de la integración ya estaba hecha.
Si has ejecutado `agentplaybooks sync` en un proyecto, o has descargado un
playbook en una máquina nueva, Grok Bot ve esos skills y esas instrucciones
sin archivo puente, sin paso de copia y sin conversión de formato.

## El nuevo destino

```bash
agentplaybooks sync . --target=grok --apply
```

| Destino | Skills | Servidores MCP | Instrucciones |
|---|---|---|---|
| `grok` — Grok Bot (xAI) | `.agents/skills/<name>/SKILL.md` | — (MCP Box de la cuenta) | lee `AGENTS.md` de forma nativa |

Ya podías llegar a los mismos archivos con el destino `antigravity`, porque
ambos leen el almacén portátil — pero llamar «Antigravity» al destino de Grok
es el tipo de pequeña mentira que más tarde le cuesta una hora a alguien.
`doctor` y `sync` ahora detectan la app por su perfil `~/.grokbot` y sugieren
el destino por su nombre.

## Lo único que un archivo no puede hacer

Los servidores MCP. Grok Bot solo guarda un array de **ids** de servidores en
`~/.grokbot/settings.json`:

```json
{ "mcpBoxServers": [], "mcpCustomInstructionsByServerId": {}, "mcpDisabledToolsByServerId": {} }
```

Las definiciones detrás de esos ids viven en el MCP Box de tu cuenta, no en
disco. Ningún archivo de proyecto las aprovisiona, lo que significa que `sync`
realmente no puede entregar los servidores MCP de un playbook a este destino.

Lo que hace en su lugar es decirlo:

```
[conflict:grok] mcp 'deploy': Grok Bot's MCP servers live in the account's
MCP Box, not in a project file. Add the playbook's own MCP endpoint
(POST /api/mcp/<guid>) to the Box once, and its tools reach every Grok Bot
session.
```

Un playbook cuyos servidores MCP no llegaron sin hacer ruido parece
exactamente un playbook que no tiene ninguno — y quien lo descubre es la
persona que depura una herramienta que falta en el peor momento. Por eso la
CLI informa del hueco en lugar de saltárselo en silencio. Solo lo informa
cuando de verdad había algo que habría entregado; un playbook sin servidores
MCP no dice nada.

La forma de sortearlo es una entrada, una sola vez. Añade el endpoint MCP
propio de tu playbook — `POST /api/mcp/<guid>` — al Box, y todo lo que
contiene el playbook llega a través de ese único servidor: skills, memoria,
documentos del canvas y `use_secret` para las credenciales que el agente
debe poder *usar* sin leerlas nunca. Las instrucciones personalizadas por
servidor y las herramientas desactivadas por servidor son ajustes locales de
Grok Bot, así que aún puedes afinar lo que expone ese único servidor.

## Pruébalo

```bash
npx agentplaybooks doctor .
npx agentplaybooks sync . --target=grok
```

Primero el plan; no se escribe nada hasta que añades `--apply`. Si el
proyecto ya tiene skills en `.claude/skills/` o `.cursor/skills/`, el plan
mostrará cómo llegan a `.agents/skills/` — y esa es toda la migración.
