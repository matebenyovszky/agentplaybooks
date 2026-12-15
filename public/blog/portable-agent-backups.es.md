---
title: La configuración de tu agente de IA debería sobrevivir a un cambio de herramientas
description: Haz una copia de seguridad de Agent Skills, agentes personalizados, referencias MCP e instrucciones de proyecto una sola vez, y restáuralos en las herramientas de codificación con IA compatibles con AgentPlaybooks.
date: 2026-09-23
author: Mate Benyovszky
---

# La configuración de tu agente de IA debería sobrevivir a un cambio de herramientas

Un agente de codificación con IA es más que una ventana de chat. Su contexto útil vive en las instrucciones del proyecto, los skills, los agentes personalizados y las definiciones de servidores MCP. Esas piezas suelen estar dispersas entre Claude Code, Cursor, Codex, Gemini CLI y otros clientes. Pasarte a un editor nuevo —o reinstalar un portátil— no debería significar reconstruir esa configuración de memoria.

AgentPlaybooks conecta ahora su flujo existente de `doctor` y `sync` con una **copia de seguridad central, privada y versionada**. La CLI audita lo que hay en disco, detecta copias en conflicto y guarda una instantánea portátil de la configuración compartida. Puedes restaurar esa instantánea en un proyecto nuevo y generar los archivos nativos de los clientes que uses allí.

## De archivos dispersos a un playbook recuperable

```bash
apb doctor . --strict
apb push .                 # inspect the upload plan
apb push . --apply         # save the hosted playbook and private snapshot
apb backups PLAYBOOK_GUID  # list backup revisions

apb pull PLAYBOOK_GUID ../recovered --apply
apb sync ../recovered --target=claude,cursor,codex,copilot,gemini --apply
```

La instantánea conserva `AGENTS.md`, el manifiesto portátil, las carpetas completas de Agent Skills (incluidos scripts, referencias y recursos), los agentes personalizados portátiles, las definiciones MCP y una persona opcional. Para recuperar una revisión anterior, pasa `--snapshot=SNAPSHOT_ID` a `pull`. El propietario puede seguir recuperando la copia privada por GUID después de que se borre el registro del playbook.

Esto es más que copiar un archivo `SKILL.md`. Los recursos de apoyo de un skill viajan con él, mientras `doctor` y `sync` siguen mostrando dónde han divergido las copias de cada plataforma. AgentPlaybooks también importa y exporta paquetes [Agent Plugins 1.0](https://agent-plugins.org/specification); su extensión de vinculación de secretos lleva referencias, no valores secretos.

## La seguridad y la compatibilidad tienen límites

La copia de seguridad no incluye los valores secretos de tu vault. Las credenciales MCP deberían ser referencias de entorno o de vault, y se rechazan las subidas que probablemente contengan credenciales incrustadas. La detección es heurística, así que revisa los recursos de los skills antes de subirlos. Las instantáneas son privadas aunque el playbook asociado sea público.

El puente cubre el **modelo de configuración compartido**, no cada capacidad exclusiva de un proveedor. Las anulaciones locales, la configuración de permisos, los hooks, los worktrees y los datos arbitrarios de aplicaciones no forman parte de esta copia de seguridad. Una conexión MCP solo alojada puede no tener tampoco un archivo local equivalente. La CLI informa de los conflictos en lugar de sobrescribir en silencio archivos distintos.

El resultado es una forma práctica de hacer copias de seguridad y migrar la configuración de agentes de IA sin atar toda la configuración a una sola herramienta de codificación. Empieza con la [guía de copias de seguridad y migración](/docs/portable-agent-backups), o consulta la [referencia de la CLI](/docs/cli) para ver los comandos exactos y las plataformas compatibles.
