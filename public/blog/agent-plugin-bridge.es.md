---
title: Un playbook, Agent Plugins portátiles y skills MCP en vivo
description: AgentPlaybooks conecta Agent Plugins 1.0, Agent Skills, servidores MCP, la sincronización de configuración entre plataformas y copias de seguridad privadas de agentes de IA sin exportar valores secretos.
date: 2026-09-24
author: Mate Benyovszky
---

# Un playbook, Agent Plugins portátiles y skills MCP en vivo

La configuración de un agente de IA rara vez es un solo archivo. Los skills viven en directorios, las herramientas se conectan mediante MCP, las instrucciones específicas de cada editor divergen y los secretos deben quedarse fuera de los paquetes. AgentPlaybooks reúne estas piezas en un modelo de distribución de dos niveles: un plugin de proyecto estable más una exportación portátil para cada playbook.

La acción **Export as Agent Plugin** crea un paquete Agent Plugins 1.0 con `plugin.json`, `mcp.json` y archivos `skills/<name>/SKILL.md` basados en el estándar. Incluye los archivos de apoyo seguros de los skills y la persona e instrucciones del playbook en una extensión específica de AgentPlaybooks. No incluye el contenido de la memoria, los datos del canvas, las ejecuciones ni los valores de las credenciales. La conexión MCP usa autenticación gestionada por el host en lugar de una clave incrustada en un ZIP.

Para los clientes que implementan la [extensión MCP Skills](https://github.com/modelcontextprotocol/ext-skills/blob/main/specification/stable/skills.mdx), el endpoint MCP de un playbook puede listar skills, devolver su frontmatter y sus manifiestos de archivos, y servir cada archivo con un digest SHA-256 para su verificación. Otros clientes pueden instalar el paquete exportado o usar las herramientas y recursos MCP existentes. Algunos directorios de plugins toman una instantánea de los skills importados en el momento de la revisión; los cambios en vivo de un playbook no se saltan esa revisión.

La CLI sigue encargándose del puente de configuración. `apb doctor` detecta divergencias; `apb sync` traslada los skills, instrucciones, agentes personalizados y referencias MCP compatibles entre editores. `apb push`, `apb backups` y `apb pull` ofrecen una vía de recuperación separada y privada. Una exportación como plugin sirve para instalar y compartir, no sustituye a una copia de seguridad central.

Esto es **portabilidad de agentes de IA entre plataformas**, **migración de Agent Skills**, **distribución de servidores MCP** y **copia de seguridad de la configuración de agentes de IA** con límites claros: el estándar común viaja ampliamente, mientras que las funciones exclusivas de cada proveedor siguen siendo explícitas. La [guía de distribución de versiones](/docs/release-distribution) sigue el estado de npm, los registros MCP, los marketplaces de plugins, el descubrimiento de skills, la memoria de Hermes, la documentación y las revisiones, para que una nueva versión sea verificable en todos los lugares donde dice estar disponible.
