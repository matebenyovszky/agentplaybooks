# Equipos de bots portátiles: Grok Bot y el modo Bot de Hermes

Última verificación: **2026-08-18**

Grok Bot y el modo Bot de Hermes (Hermes Bot Mode) tratan a los agentes como
compañeros de equipo persistentes en lugar de chats desechables. AgentPlaybooks
puede complementarlos como fuente de verdad neutral respecto al proveedor para
la definición del agente, mientras cada plataforma sigue siendo el entorno de
ejecución.

Esta página separa las integraciones que funcionan hoy de las funciones de
despliegue que tenemos intención de construir. No da a entender ninguna API ni
conector que una plataforma no haya publicado.

## Capacidades verificadas de las plataformas

### Grok Bot

xAI anunció [Grok Bot](https://x.ai/news/introducing-grok-bot) en beta temprana
el 11 de agosto de 2026. El lanzamiento describe:

- un ordenador en la nube siempre encendido para cada Bot;
- trabajo en sitios web y aplicaciones, incluidas superficies sin API ni
  servidor MCP;
- conversaciones compartidas entre escritorio y móvil;
- rutinas aprendidas observando a un usuario realizar un flujo de trabajo;
- varios Bots trabajando en paralelo, mensajes directos de Bot a Bot y chats de
  grupo;
- traspasos para aprobación cuando se necesita criterio humano.

El material del lanzamiento **no** documenta una API pública de gestión de
Bots, un punto de conexión MCP ni un formato portátil de importación/exportación
de Bots. Trata cualquier conexión actual de AgentPlaybooks como basada en la
web/el uso del ordenador, no como un adaptador nativo de Grok Bot.

### Modo Bot de Hermes

[Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
está integrado en Hermes Desktop. Un Bot es un
[perfil de Hermes](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/profiles.md),
con configuración, modelo, `SOUL.md`, memoria, sesiones, skills, credenciales,
tareas cron y estado de gateway aislados.

El modo Bot añade una lista de Bots, un Bot Chat persistente, rutinas,
menciones directas, chats de grupo y pares entre máquinas. Hermes también admite
Agent Skills estándar y
[servidores MCP locales o remotos](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/features/mcp.md).

Los perfiles de Hermes se pueden exportar o publicar como distribuciones Git
específicas de Hermes, y así es como un playbook se convierte ahora en un Bot.
Una distribución de Hermes es una salida de despliegue; el playbook sigue siendo
portátil a otros entornos de ejecución.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

Los dos primeros comandos son de AgentPlaybooks, el tercero es el propio
instalador de Hermes, y el cuarto da al nuevo Bot una configuración que
funciona. Ese último paso no es opcional: a diferencia de
`hermes profile create`, `profile install` no copia ningún `config.yaml`, así
que un Bot instalado desde una distribución no tiene proveedores ni modelo
hasta que algo los inicialice. `sync --profile=<bot>` lo inicializa a partir de
la configuración de la propia instalación y fusiona en ella los servidores MCP
del playbook.

Una distribución no lleva deliberadamente un `config.yaml` propio, porque
`profile install` reemplaza ese archivo en lugar de fusionarlo: incluir uno
sobrescribiría los proveedores para los que está configurada la máquina y
fijaría el modelo del Bot a lo que fuera válido cuando se exportó. Qué modelo
ejecuta un Bot es una decisión local.

Los cambios posteriores viajan de la misma forma. Vuelve a ejecutar `pull` y
`export hermes`, y luego `hermes profile update research`: los archivos de la
distribución se reemplazan, y las sesiones, memorias y configuración del Bot no
se tocan.

Como un Bot es un playbook, compartir el playbook comparte el Bot. Un compañero
que acepta una invitación de colaboración ejecuta los mismos cuatro comandos y
tiene el mismo agente, con su propia memoria e historial.

## Estado de la integración

| Capacidad | Grok Bot | Modo Bot de Hermes |
|---|---|---|
| Leer un playbook público | Disponible mediante exportaciones web/Markdown | Disponible mediante exportaciones web o MCP |
| Usar el MCP de un playbook alojado | Ningún punto de conexión documentado | Admitido como MCP HTTP remoto |
| Usar Agent Skills en local | Ninguna superficie de importación documentada | La CLI sincroniza skills estándar, con los archivos que incluyen, en `~/.hermes/skills/` o en el propio perfil de un Bot |
| Crear un Bot/perfil de la plataforma | No disponible mediante una API externa documentada | `apb export hermes` escribe la distribución que lee `hermes profile install` |
| Despliegue completo del playbook | Previsto cuando exista una superficie de xAI admitida | Disponible: persona, skills y sus archivos incluidos como distribución, servidores MCP y modelo mediante `sync --profile` |
| Detección de divergencias | Prevista | Detección de divergencias de skills existente; detección de divergencias del perfil completo prevista |

## Modelo de producto recomendado

No conviertas un Bot específico de un entorno de ejecución en el objeto canónico.

### Playbook

Un playbook define un agente:

- persona e instrucciones permanentes;
- Agent Skills;
- conexiones MCP y OpenAPI;
- memoria duradera y política de memoria;
- nombres y requisitos de secretos, nunca valores secretos portátiles;
- convenciones de flujos de trabajo y artefactos.

### Despliegue

Un despliegue vincula un playbook a una instancia de un entorno de ejecución:

```json
{
  "playbook": "research-agent-guid",
  "target": "hermes",
  "externalId": "researcher",
  "sourceRevision": "sha256:...",
  "lastSyncedAt": "2026-08-18T10:00:00Z",
  "status": "in_sync"
}
```

El despliegue es dueño de los ajustes específicos del destino y hace el
seguimiento de las divergencias. No se convierte en la fuente de verdad del
agente.

### Equipo o flota

Un equipo combina varios playbooks sin fusionar sus identidades ni sus
memorias:

```yaml
name: product-launch
members:
  - playbook: coordinator
    role: chief-of-staff
  - playbook: researcher
    role: research
  - playbook: writer
    role: communications
groups:
  - name: launch-room
    members: [coordinator, researcher, writer]
handoffs:
  - from: researcher
    to: writer
    artifact: research-brief
```

Este es el equivalente portátil de un grupo de Grok Bot o de la lista de Bots del
modo Bot de Hermes. Cada miembro sigue pudiendo desplegarse de forma
independiente.

## Correspondencia del despliegue en Hermes

La primera implementación nativa debería apuntar a Hermes, porque los formatos y
comandos relevantes son abiertos.

| Componente de AgentPlaybooks | Salida del despliegue en Hermes |
|---|---|
| Persona | `SOUL.md` del perfil |
| Instrucciones generales | se conservan como instrucciones de la distribución/del proyecto |
| Skills | `skills/<name>/SKILL.md` del perfil |
| Servidores MCP | `mcp.json` del perfil o entradas `mcp_servers` de `config.yaml` |
| Secretos requeridos | `.env.EXAMPLE`; los valores se quedan en local |
| Rutinas | definiciones `cron/` del perfil cuando las rutinas entren en el esquema portátil |
| Memoria en tiempo de ejecución | [proveedor de memoria nativo](./hermes-memory.md) opcional respaldado por un playbook privado por perfil; la memoria local existente no se importa en bloque |

CLI propuesta:

```bash
# Preview only
apb deploy <id-or-guid> --target=hermes --profile=researcher

# Apply after reviewing the plan
apb deploy <id-or-guid> --target=hermes --profile=researcher --apply

# Compare target state with the canonical playbook
apb deployments diff --target=hermes --profile=researcher
```

El adaptador debe mantener las garantías actuales de la CLI: primero el plan,
copias de seguridad, conflictos explícitos, ninguna sobrescritura silenciosa y
ningún valor secreto en el manifiesto portátil.

## Puente para Grok Bot

Hasta que xAI publique una superficie de integración de Bots admitida, usa la
vía con menos privilegios que se ajuste a la tarea:

1. Para material público y de solo lectura, dale al Bot la URL Markdown del
   playbook:

   ```text
   https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
   ```

2. Para el trabajo en el navegador, deja que el Bot use la aplicación de
   AgentPlaybooks como usaría cualquier otro sitio web. No pongas API keys de
   toda la cuenta en mensajes de chat.
3. Para flujos privados o de escritura, espera a las concesiones de acceso con
   alcance limitado o usa una credencial dedicada limitada al playbook mediante
   un flujo de credenciales seguro.
4. Mantén la persona canónica, los skills y la memoria duradera seleccionada en
   el playbook, para que un futuro conector nativo pueda desplegarlos sin
   migración.

El modelo de concesiones de acceso previsto es especialmente importante para los
Bots que usan el ordenador: una concesión de corta duración y revocable debería
autorizar a un Bot, un playbook, una lista explícita de operaciones permitidas
y, opcionalmente, una ejecución de un flujo de trabajo.

## Superficie de API compartida

Ambos adaptadores de entorno de ejecución deberían llamar a las mismas
operaciones canónicas del playbook que ya impulsan el dashboard:

```text
User control-plane MCP:  POST /api/mcp/manage
Playbook MCP:            POST /api/mcp/:guid
User OpenAPI/REST:       POST /api/control/:operation
Playbook OpenAPI/REST:   POST /api/playbooks/:guid/operations/:operation
Playbook OpenAPI spec:   GET  /api/playbooks/:guid?format=openapi
```

Un adaptador de plataforma traduce la configuración y las credenciales. No debe
reimplementar la lógica de negocio del playbook.

## Hoja de ruta de entrega

1. Añadir la primitiva de concesión de acceso con alcance limitado para un uso
   seguro del ordenador y el acceso de agentes externos.
2. Ampliar la CLI con un adaptador de despliegue de Hermes que tenga en cuenta
   los perfiles.
3. Introducir registros de despliegue, hashes de revisión e informes de
   divergencias en ambos sentidos.
4. Añadir un manifiesto portátil de equipo/flota y un esquema de rutinas.
5. Construir un adaptador nativo de Grok Bot solo cuando xAI exponga una API o
   superficie de importación/exportación admitida.

Este orden da rápidamente a los usuarios de Hermes una integración concreta y
prepara un modelo de conexión seguro para Grok Bot sin hacer ingeniería inversa
de una beta privada.
