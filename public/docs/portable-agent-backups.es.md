# Copias de seguridad multiplataforma de la configuración de agentes de IA

AgentPlaybooks conecta los agentes de programación con IA compatibles mediante un conjunto de trabajo portable. La CLI audita la configuración local con `apb doctor`, la normaliza con `apb sync` y guarda una revisión de copia de seguridad inmutable y privada cuando ejecutas `apb push`. En otra máquina, `apb pull` restaura ese conjunto de trabajo y `apb sync --target=... --apply` genera los archivos que espera cada cliente.

Esto resulta útil para la **migración de agentes de IA**, la **copia de seguridad de Agent Skills**, la **portabilidad de agentes personalizados** y la **recuperación de la configuración MCP**. Es un puente práctico para el modelo de configuración compartido, no una promesa de que todas las funciones específicas de cada proveedor se comporten de forma idéntica en todas partes.

## ¿Qué se incluye en la copia de seguridad?

Cada instantánea portable incluye:

- El archivo de instrucciones del proyecto elegido como `AGENTS.md` y el manifiesto `agentplaybook.json`.
- Los directorios completos de Agent Skills, incluidos `SKILL.md`, scripts, referencias y recursos binarios.
- Los agentes personalizados portables, incluidos sus campos de prompt comunes y las extensiones específicas de proveedor compatibles.
- Las definiciones de servidores MCP y las **referencias** a secretos como `${DOCS_TOKEN}`; la CLI no obtiene los valores del vault.
- El archivo de persona portable opcional.

La copia de seguridad se versiona por GUID del playbook y sigue disponible para el propietario aunque se elimine el registro del playbook. Una instantánea es privada aunque el propio playbook sea público. El servidor valida las rutas, las sumas de comprobación, los límites de número de archivos y de tamaño, y las credenciales literales evidentes antes de guardarla. Actualmente el límite es de 1000 archivos, 4 MiB en total y 1 MiB por archivo.

La detección de credenciales es necesariamente heurística para recursos de skills arbitrarios. Revisa el plan de subida y los archivos de una skill antes de hacer push; no coloques secretos en los recursos de las skills.

`CLAUDE.local.md`, `settings.local.json`, la configuración de permisos, los hooks, los worktrees y los datos de aplicación arbitrarios quedan deliberadamente fuera de esta copia de seguridad portable. Un servidor de federación OpenAPI alojado y la conexión MCP gestionada por la cuenta de una plataforma pueden no tener un equivalente en archivos locales.

## Haz la copia de seguridad, inspecciónala y restáurala

```bash
apb doctor . --strict
apb push .                 # review the upload plan
apb push . --apply         # hosted records + private portable snapshot
apb backups PLAYBOOK_GUID  # list backup revision IDs

apb pull PLAYBOOK_GUID ../recovered --apply
apb sync ../recovered --target=claude,cursor,codex,copilot,gemini --apply

# Restore an earlier revision without overwriting different local files:
apb pull PLAYBOOK_GUID ../older --snapshot=SNAPSHOT_ID --apply
```

`push` se niega a aplicar una copia de seguridad parcial cuando las definiciones entran en conflicto. `pull` crea los archivos que faltan e informa de los archivos existentes que son diferentes como conflictos. No los sobrescribe en silencio. Si se eliminó un playbook, su propietario puede seguir restaurando la última copia de seguridad por GUID y luego hacer push del proyecto recuperado a un playbook nuevo.

Las instantáneas privadas complementan las skills y las herramientas MCP en vivo del playbook alojado. No sustituyen a tu repositorio Git ni son una copia de seguridad del vault de secretos. Mantén segura la API key; para restaurar el acceso se necesita la misma cuenta.

## ¿Qué plataformas de agentes son compatibles?

Los adaptadores locales de `sync` cubren Claude Code, Cursor, OpenAI Codex, GitHub Copilot, Gemini CLI, Google Antigravity, Grok Bot y Hermes Agent. La importación/exportación de Agent Plugins 1.0 es una vía de paquetes independiente para skills y servidores MCP portables. Los agentes personalizados se transportan mediante la extensión de AgentPlaybooks y se generan en los formatos nativos de los clientes compatibles.

Los campos comunes pueden viajar entre plataformas; los campos exclusivos de un cliente se conservan cuando se pueden representar, y se informa de las funciones no compatibles. Por ejemplo, el MCP Box de la cuenta de Grok Bot no se aprovisiona mediante un archivo del proyecto. Ejecutar `apb doctor` después de la restauración muestra las divergencias que quedan. Consulta [CLI y plugins de editor](/docs/cli) e [Integraciones con plataformas](/docs/platform-integrations) para ver las correspondencias exactas de archivos.

## ¿Mejora esto la visibilidad en las búsquedas con IA?

Esta página usa términos descriptivos como *configuración multiplataforma de agentes de IA*, *Agent Skills portables*, *compatibilidad con Agent Plugins* y *copia de seguridad y restauración de agentes de IA* para que las personas y los sistemas de búsqueda puedan entender la función. No requiere ningún truco de AEO/GEO ni un archivo especial solo para IA; el objetivo principal es una documentación precisa, rastreable y útil.
