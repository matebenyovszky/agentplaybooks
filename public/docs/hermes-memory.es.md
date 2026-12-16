# Proveedor de memoria para Hermes

![Tarjeta del plugin AgentPlaybooks Hermes Memory](/plugin-catalog/hermes-memory.png)

AgentPlaybooks se puede seleccionar como proveedor de memoria nativo en Hermes
Agent. Guarda hechos duraderos en un playbook privado, los pone a disposición
entre sesiones y te permite inspeccionarlos, corregirlos, archivarlos o
borrarlos en AgentPlaybooks.
Para los skills de playbooks, las herramientas MCP y OpenAPI y la autenticación
en Hermes, consulta el
[plugin AgentPlaybooks Tools](./hermes-portable-agents.md), que es independiente.

## Instalación y configuración

Usa Hermes **0.22.4 o posterior**. La compatibilidad se prueba contra la
revisión upstream fijada en nuestro [flujo de trabajo de compatibilidad](https://github.com/matebenyovszky/agentplaybooks/blob/main/.github/workflows/hermes-memory.yml).

1. Crea un **playbook privado para este perfil de Hermes** en AgentPlaybooks.
2. En la pestaña **Integrations** de ese playbook, crea una API key limitada al
   playbook con los permisos `memory:read` y `memory:write`. El rol **Coworker**
   incluye ambos. Una clave de gestión de la cuenta no sustituye a una clave de
   playbook.
3. Instala el plugin en el perfil de Hermes previsto:

```bash
hermes plugins install agentplaybooks-memory
hermes memory setup
hermes memory status
```

Selecciona **agentplaybooks-memory** en el asistente de configuración e
introduce el GUID del playbook privado, la API key y la URL del servicio (por
defecto `https://agentplaybooks.ai`). Hermes Desktop también expone los ajustes
de memoria nativos del proveedor. La configuración vive en
`$HERMES_HOME/agentplaybooks/config.json`; la clave va en el almacén de secretos
del perfil de Hermes como `AGENTPLAYBOOKS_MEMORY_API_KEY`, no en ese archivo
JSON. Si tienes varios perfiles, selecciona el perfil previsto con `HERMES_HOME`
antes de instalar y configurar el plugin. La entrada del catálogo fija el commit
de código fuente revisado. La instalación directa desde el repositorio también
funciona con
`hermes plugins install matebenyovszky/agentplaybooks/packages/hermes-memory/agentplaybooks`;
puedes fijar esa vía con `--ref <full-commit-sha>`.

**Estado en la tienda de plugins, 23 de septiembre de 2026:**
[Hermes fusionó la entrada del catálogo](https://github.com/NousResearch/hermes-agent/pull/119450),
y `agentplaybooks-memory` tiene una [página de plugin publicada](https://hermes-agent.nousresearch.com/docs/plugins/agentplaybooks-memory).
Las instalaciones más antiguas de Hermes pueden necesitar actualizar el catálogo
o actualizarse para ver la nueva entrada.

### Instalación mediante la CLI de AgentPlaybooks

Instala la CLI 0.11.1 y luego previsualiza y aplica la configuración limitada al
perfil:

```bash
npm install -g @agentplaybooks/cli@0.11.1
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work --apply
HERMES_HOME=~/.hermes/profiles/work hermes memory setup
HERMES_HOME=~/.hermes/profiles/work hermes memory status
```

`--hermes-home` selecciona el directorio de la instalación; `--profile`
selecciona su perfil con nombre. Los archivos de plugin existentes que difieran
deben actualizarse mediante Hermes o conciliarse explícitamente. La
configuración nunca los sobrescribe ni migra la memoria existente.
Memory 0.3.0 usa el `previous_content` exacto de Hermes para el reemplazo y la
eliminación reflejados. Una identidad ambigua o ausente falla de forma cerrada y
requiere conciliación.

Memory 0.3.1 comprueba la visibilidad privada y el acceso a la memoria en una
única petición de API autenticada `private_check=1`, sin el 404 anónimo esperado
de los clientes más antiguos. Identifica las peticiones como
`AgentPlaybooks-Hermes-Memory/0.3.1`. Cada escritura sigue volviendo a comprobar
la privacidad y las credenciales; los servidores más antiguos mantienen la
comprobación heredada. Los plugins ya instalados y los paquetes fijados del
catálogo/npm necesitan una actualización para usar este comportamiento;
desplegar solo el servidor no los actualiza.

## Uso diario

Memory 0.4.0 usa por defecto `recall_mode: explicit`: solo las llamadas a las
herramientas de memoria realizan búsquedas. La inicialización y las callbacks de
precarga no usadas no generan tráfico de red. Para una recuperación automática en
cada turno, establece `recall_mode` en `automatic` en los ajustes del proveedor
de memoria. Es necesario actualizar el proveedor instalado; un despliegue del
servidor no cambia el comportamiento del cliente. Después de cambiar la clave de
la cuenta o el playbook, reinicia el perfil de Hermes seleccionado para descartar
los clientes antiguos y el estado de recuperación.

| Herramienta | Propósito |
|---|---|
| `apb_memory_search` | Busca texto literal, u omite la consulta para listar las memorias actuales |
| `apb_memory_read` | Lee una clave conocida, incluida una entrada archivada |
| `apb_memory_write` | Crea o actualiza una clave con un valor JSON, un resumen y un nivel |
| `apb_memory_history` | Inspecciona las versiones anteriores de una clave |
| `apb_memory_archive` | Oculta una entrada de la búsqueda normal conservando su contenido e historial |
| `apb_memory_delete` | Elimina de forma permanente una entrada y su historial remoto |

Como primera comprobación, pide a Hermes que guarde `project_language` con el
valor `{"language":"Hungarian"}` usando `apb_memory_write`. Inicia una sesión
nueva y pídele que lea esa clave. Corrige el valor en el editor de
AgentPlaybooks, luego pide a Hermes que lo lea de nuevo e inspeccione su
historial. Archiva la entrada de prueba, verifica que la búsqueda normal la
excluye y bórrala cuando termines.

El proveedor también refleja las nuevas escrituras explícitas y correctas hechas
mediante la herramienta de memoria integrada de Hermes. Se admiten adiciones,
reemplazos y eliminaciones; los reemplazos conservan la clave de la entrada
remota y su historial. Las escrituras llevan metadatos de agente, sesión, autor,
plataforma y origen. Solo escriben los contextos del agente principal.

Los archivos locales `MEMORY.md` y `USER.md` de Hermes siguen activos. **Una
corrección remota no reescribe una copia local.** Si un hecho se reflejó desde
la memoria local, corrígelo o elimínalo también allí. Olvidar de forma
permanente requiere eliminar ambas copias; archivar conserva la información.

## Límites del perfil y conocimiento compartido

Usa un playbook de memoria privado por perfil. Todas las personas que pueden
usar ese perfil comparten su memoria, incluidos los participantes que usan su
gateway de mensajería. Los metadatos de autor registran la procedencia; no crean
restricciones de acceso por persona. Usa perfiles y playbooks privados separados
cuando los usuarios necesiten memorias aisladas.

El ajuste opcional `shared_playbooks` de la configuración acepta GUID de
playbooks separados por comas. Estas fuentes son de solo lectura y se
seleccionan mediante el argumento `source` de una herramienta; la recuperación
automática busca en los playbooks personales y de equipo configurados; las
fuentes de solo lectura se consultan explícitamente. El equivalente en la CLI es
`--shared=<guid>,<guid>`.

Las fuentes compartidas públicas no requieren clave. Para una fuente compartida
privada, configura una clave de solo lectura separada en el entorno de secretos
del perfil:
`AGENTPLAYBOOKS_SHARED_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY`. El proveedor
nunca reutiliza la clave del playbook personal para las fuentes compartidas.

Las escrituras personales rechazan los playbooks públicos y no listados.
Mantén el playbook privado: cambiar su visibilidad más adelante expone el
contenido existente según el modelo de acceso del servicio. Las comprobaciones
de visibilidad y las escrituras son peticiones separadas, no un bloqueo atómico
de la visibilidad.

### Memoria de equipo

Un equipo que trabaja en el mismo asunto puede compartir una memoria **con
escritura**: un playbook privado para ese equipo. Inclúyelo en `team_playbooks`
(CLI: `--team=<guid>`) y da al perfil de cada miembro su clave como
`AGENTPLAYBOOKS_TEAM_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY`. Sirve una clave
limitada al playbook con `memory:read` y `memory:write`.

- La escritura, el archivado y el borrado llegan a él con `source` establecido
  en el GUID del equipo. Sin `source`, las escrituras siguen yendo a la memoria
  personal.
- La recuperación automática busca en la memoria personal y en hasta siete
  playbooks de equipo configurados. Los resultados de equipo se etiquetan con el
  GUID del equipo.
- Las escrituras de equipo se rechazan si el playbook es público o no listado,
  igual que las personales. Una fuente incluida como compartida sigue siendo de
  solo lectura. Un GUID incluido a la vez como compartido y como de equipo
  cuenta como de equipo.
- El reflejo de la memoria integrada de Hermes siempre va a la memoria personal.

Cuando el asunto se cierre, archiva o borra el playbook del equipo y quítalo de
`team_playbooks`.

## Búsqueda y límites actuales

La recuperación automática opcional extrae hasta cuatro palabras clave, busca en
las fuentes personales y de equipo de forma concurrente (hasta ocho fuentes y
ocho peticiones de búsqueda en total, cuatro workers, un presupuesto de cuatro
segundos), y ordena y deduplica las coincidencias. Inyecta como máximo ocho
registros breves y 8.000 caracteres; usa `apb_memory_read` para el contenido
completo. Las fuentes lentas no suprimen los resultados ya completados. Se
filtran las palabras vacías en inglés y en húngaro; se trata de coincidencia
léxica, no de embeddings ni de búsqueda morfológica/semántica. La búsqueda
explícita con `apb_memory_search` sigue siendo literal y no cambia.

El plugin no sube conversaciones completas, no extrae hechos automáticamente, no
importa en bloque las memorias locales existentes ni añade una caché de
resultados, una cola sin conexión o reintentos automáticos. Las consultas
automáticas repetidas se suprimen durante 30 segundos; un 401/403 pausa las
peticiones autenticadas durante 60 segundos. Las operaciones de API explícitas
que fallan se informan en lugar de ponerse en cola para más tarde.

Consulta la [guía de la API de memoria](./memory.md) para los niveles, las
marcas de tiempo, el historial y el archivado, y el
[código fuente y las pruebas del proveedor](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory)
para los detalles de implementación. Las comprobaciones automatizadas ejercitan
el contrato REST y el cargador real de Hermes, el esquema de Desktop, la
inyección de herramientas, los hooks de escritura de memoria y el cambio de
perfil contra un servidor HTTP de prueba local; no usan una cuenta real.

## Evitar tráfico innecesario (0.3.2)

No hay temporizador de sondeo. Los acuses de recibo breves en inglés o húngaro
(incluidos `köszönöm`, `rendben` y `oké`) omiten la recuperación automática. La
misma consulta en la misma sesión y con el mismo conjunto de fuentes se suprime
durante 30 segundos; solo se conserva un digest acotado en memoria, y ningún
contenido recuperado se guarda en caché ni se reproduce. Una mutación explícita
de memoria correcta elimina esta supresión. Las herramientas explícitas de
búsqueda/lectura siempre siguen disponibles.

La recuperación automática serializa las palabras clave dentro de cada fuente
mientras busca en distintas fuentes en paralelo. Una fuente que falla se detiene
de inmediato y se omite durante 60 segundos, de modo que un fallo no se
multiplica en cuatro peticiones. Las demás fuentes continúan. La siguiente
recuperación desencadenada por el usuario tras ese intervalo puede volver a
intentarlo; no se programa ningún reintento en segundo plano. La visibilidad
privada se sigue comprobando de nuevo antes de cada escritura.
