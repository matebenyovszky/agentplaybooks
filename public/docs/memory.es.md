# Memoria

La memoria es un sistema de almacenamiento persistente y jerárquico en el que los agentes de IA pueden leer y escribir. Permite a los agentes mantener el contexto entre sesiones, gestionar planes de tareas complejos y compartir información entre plataformas de IA.

## Proveedor de memoria nativo para Hermes

Sigue la [guía de configuración de memoria de Hermes](./hermes-memory.md) para la instalación directa,
la configuración, una comprobación en la primera sesión y el estado actual en la tienda de plugins.

AgentPlaybooks incluye un proveedor nativo para Hermes en
[`packages/hermes-memory`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory).
Se integra con `hermes memory setup` y con la configuración de memoria de Hermes Desktop,
replica las escrituras explícitas en la memoria integrada y expone herramientas de lectura/escritura/búsqueda de memoria,
archivo, eliminación e historial. Usa un **playbook privado distinto por perfil**.
Los playbooks compartidos se configuran explícitamente como fuentes de solo lectura.

Actualmente, el proveedor usa la búsqueda literal de esta API. No realiza recuperación
semántica, no sube conversaciones completas ni implementa caché ni reintentos. Los archivos
locales MEMORY.md/USER.md de Hermes siguen activos: corregir un dato replicado de forma remota no
reescribe la copia local. Corrige o elimina ambas copias cuando sea necesario.

Desde una versión de la CLI que contenga el proveedor:

```bash
apb memory setup <private-playbook-guid> --target=hermes
apb memory setup <private-playbook-guid> --target=hermes --apply
hermes memory setup
```

Define la `AGENTPLAYBOOKS_MEMORY_API_KEY` con ámbito de playbook mediante la configuración de secretos
de Hermes. El proveedor figura en el catálogo de plugins de Hermes; la instalación desde el código fuente y
desde el catálogo se documenta en la guía enlazada arriba.

## Niveles de memoria

La memoria usa una jerarquía de 3 niveles inspirada en la memoria humana:

| Nivel | Propósito | Prioridad predeterminada |
|------|---------|-----------------|
| **working** | Bloc de notas activo para las tareas actuales | La más alta |
| **contextual** | Contexto de fondo e información reciente (predeterminado) | Media |
| **longterm** | Conocimiento duradero y trabajo completado | La más baja |

El nivel y el estado de archivo son independientes. Una memoria activa de largo plazo sigue siendo buscable; una memoria archivada queda oculta en la búsqueda y el contexto normales.

## Tipos de memoria

- **flat** (predeterminado) — Pares clave-valor sencillos para hechos, preferencias y estado
- **hierarchical** — Grafos de tareas con relaciones padre-hijo y seguimiento del estado

## Casos de uso

### Memoria simple (flat)

Almacena hechos, preferencias y contexto:

```json
PUT /api/playbooks/:guid/memory/user_profile
{
  "value": {
    "name": "John Smith",
    "role": "Senior Developer",
    "preferences": { "language": "TypeScript" }
  },
  "tier": "contextual",
  "tags": ["profile", "preferences"]
}
```

### Grafos de tareas (hierarchical)

Crea planes de tareas de varios pasos en los que enjambres de agentes pueden trabajar en paralelo:

```json
// Via MCP tool: create_task_graph
{
  "plan_key": "refactor-auth",
  "plan_summary": "Refactor authentication to use JWT",
  "tasks": [
    { "key": "research", "description": "Research JWT best practices" },
    { "key": "implement", "description": "Implement JWT middleware", "depends_on": ["research"] },
    { "key": "test", "description": "Write integration tests", "depends_on": ["implement"] }
  ]
}
```

Cada tarea obtiene su propio nodo de memoria con seguimiento del estado (`pending` → `running` → `completed`). Cuando todos los hijos se completan, el padre se completa automáticamente.

## Leer la memoria

### Mediante la API (buscar y listar)

```bash
GET /api/playbooks/:guid/memory
GET /api/playbooks/:guid/memory?tier=working
GET /api/playbooks/:guid/memory?memory_type=hierarchical
GET /api/playbooks/:guid/memory?search=coffee&limit=50&offset=0
GET /api/playbooks/:guid/memory?after=2026-09-01T00:00:00Z&before=2026-09-30T23:59:59Z
```

La búsqueda abarca claves, valores JSON completos, descripciones y resúmenes. No distingue mayúsculas de minúsculas y trata el texto de búsqueda de forma literal, incluidos `%` y `_`. Los filtros de etiquetas coinciden con cualquiera de las etiquetas solicitadas. De forma predeterminada, los resultados son las 100 entradas **actuales y no archivadas** más recientes, ordenadas por `memory_at` de forma descendente; `limit` acepta 1–200 y `offset` permite la paginación. `after` y `before` son límites inclusivos sobre `memory_at` y requieren una marca de tiempo ISO con zona horaria. REST incluye los hijos de forma predeterminada; `search_memory` de MCP devuelve por defecto las entradas raíz (`include_children: true` incluye los hijos).

La migración añade índices por playbook y tiempo en ambos motores de almacenamiento. Las tablas heap estándar de Postgres también reciben índices de búsqueda por trigramas; OrioleDB usa la misma semántica de búsqueda literal con los filtros B-tree compatibles, sin cambiar el motor de almacenamiento existente.

### Mediante la API (clave específica)

```bash
GET /api/playbooks/:guid/memory?key=user_profile
```

Una lectura directa por clave devuelve la entrada actual aunque esté archivada. Las demás búsquedas devuelven un array.

## Tiempo de la memoria

`memory_at` es la única marca de tiempo de la memoria que se puede escribir. Indícala cuando la memoria se refiera a un momento concreto; omítela al escribir un valor para usar la hora de guardado. Las lecturas la devuelven y el editor la muestra en hora local. Los cambios que solo archivan y los cambios administrativos la conservan. El contexto como la confianza, la fuente o fechas adicionales va en el valor JSON si el agente lo necesita.

```json
{
  "value": { "location": "hallway drawer" },
  "memory_at": "2026-09-11T10:21:00+02:00"
}
```

Durante la migración, las entradas existentes reciben su `updated_at` anterior como `memory_at`. El historial empieza cuando se aplica la migración; los valores sobrescritos en el pasado no se pueden recuperar.

## Archivo e historial

Las ediciones de contenido guardan la versión anterior automáticamente en la misma transacción de base de datos. Leer una memoria o cambiar solo su nivel, prioridad o estado de archivo no genera una revisión. Los cambios explícitos en `memory_at` sí la generan. La entrada conserva su identidad y el historial queda vinculado a ella.

```text
GET /api/playbooks/:guid/memory?scope=archived&search=drawer
GET /api/playbooks/:guid/memory?scope=all&search=drawer
GET /api/playbooks/:guid/memory?history_key=user_profile
```

- `scope=active` (predeterminado): entradas actuales no archivadas.
- `scope=archived`: entradas archivadas manualmente **y** versiones anteriores.
- `scope=all`: ambos grupos.
- `history_key`: versiones anteriores de una entrada, identificada por su clave actual. No lo combines con `key` ni con `id`.

Los resultados de búsqueda incluyen `memory_id` (la entrada original) y `history_id` (null para una entrada actual, un ID de revisión para una versión anterior). Las búsquedas por ámbito se ordenan por el tiempo de la memoria; el historial por entrada se ordena por las horas de actualización de las versiones guardadas. El historial sigue los mismos permisos de lectura del playbook que la memoria actual. Archivar no es una frontera de privacidad.

Usa las acciones **Archive**, **Memory history** y **Restore this version** del editor para mantener las entradas. Los clientes MCP pueden archivar claves seleccionadas con `archive_memories`, inspeccionar versiones con `get_memory_history` y restaurar una versión escribiendo su contenido y su `memory_at` original en la clave actual con `is_archived: false`. Esto también guarda el contenido sustituido como historial. `promote_memory` restaura la visibilidad sin sustituir el contenido.

La API de gestión acepta un cambio que solo archiva sin volver a enviar el valor:

```text
PUT /api/manage/playbooks/:id/memory/:key
{ "is_archived": true }
```

El endpoint público de escritura por clave y `write_memory` de MCP requieren `value`; también aceptan `is_archived`. Una eliminación permanente borra la entrada **y su historial**. Usa el archivo para conservar ambos.

## Escribir en la memoria

Escribir requiere una API key con el permiso `memory:write`.

### Definir/actualizar un valor

```bash
PUT /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "value": { "name": "Updated Name" },
  "tier": "working",
  "priority": 80,
  "tags": ["important"],
  "summary": "Updated user profile",
  "memory_type": "flat",
  "status": null,
  "parent_key": null,
  "metadata": {}
}
```

### Eliminar un valor

```bash
DELETE /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
```

## Herramientas de memoria de MCP

Cuando usas AgentPlaybooks mediante MCP, están disponibles estas herramientas:

| Herramienta | Descripción |
|------|-------------|
| `read_memory` | Lee una memoria concreta por su clave |
| `search_memory` | Busca por texto, etiquetas, nivel, tipo, estado, tiempo de la memoria y ámbito de archivo |
| `get_memory_history` | Lee las versiones anteriores de una clave actual |
| `write_memory` | Escribe un valor con tiempo de la memoria y estado de archivo opcionales; conserva el contenido anterior |
| `delete_memory` | Elimina de forma permanente una entrada de memoria y su historial |
| `create_task_graph` | Crea un plan de tareas completo con subtareas |
| `update_task_status` | Actualiza el estado de una tarea (completa automáticamente al padre) |
| `consolidate_memories` | Combina memorias relacionadas en un padre |
| `promote_memory` | Mueve a un nivel superior o aumenta la prioridad |
| `get_memory_context` | Vista optimizada para el contexto a través de los niveles |
| `archive_memories` | Oculta memorias de la búsqueda/el contexto normales y las mueve al nivel longterm |
| `get_memory_tree` | Visualiza la estructura jerárquica |

## Campos de la memoria

| Campo | Tipo | Predeterminado | Descripción |
|-------|------|---------|-------------|
| `key` | string | obligatorio | Identificador único |
| `value` | JSON | obligatorio | Datos almacenados |
| `memory_at` | Marca de tiempo ISO con zona horaria | hora de guardado | Momento que representa esta memoria; se devuelve y se puede buscar |
| `is_archived` | boolean | false | Oculta en las búsquedas y el contexto predeterminados; se conserva para lecturas explícitas |
| `tags` | string[] | `[]` | Etiquetas de categorización |
| `description` | string | null | Descripción legible por personas |
| `tier` | working/contextual/longterm | contextual | Nivel de la jerarquía de memoria |
| `priority` | 1-100 | 50 | Clasificación de importancia |
| `parent_key` | string | null | Memoria padre para la jerarquía |
| `summary` | string | null | Resumen de texto compacto |
| `memory_type` | flat/hierarchical | flat | Tipo de estructura de la memoria |
| `status` | pending/running/completed/failed/blocked | null | Estado de la tarea |
| `metadata` | JSON | `{}` | Formato libre. Dos claves tienen una forma definida; consulta más abajo |

### Memorias episódicas

`metadata` es de formato libre, con dos convenciones que las herramientas entienden:

- **`metadata.episode`** — `{ location, task, outcome }`: dónde ocurrió un episodio y qué resultó de él. El *cuándo* es el `memory_at` de la memoria. `get_memory_context` filtra por `location` y `task`, y por `after` y `before` para `memory_at`, que es como un agente recuerda lo que hizo en algún lugar.
- **`metadata.recording`** — una grabación del episodio, con la misma forma que usan las `demonstrations` de una skill. Se devuelve con sus enlaces resueltos.

```json
{
  "key": "2026-08-20-fire-door-B2",
  "summary": "Opened the B2 fire door on the second attempt.",
  "memory_at": "2026-08-20T14:32:00Z",
  "metadata": {
    "episode": {
      "location": "building-B/floor-2",
      "task": "open-fire-door",
      "outcome": "completed"
    },
    "recording": [{ "provider": "youtube", "ref": "dQw4w9WgXcQ", "role": "reference" }]
  }
}
```

Conserva el resumen escrito en cualquier caso. Es lo que busca el índice de texto completo y lo que lee un agente que solo procesa texto; la grabación es un puntero a su lado, nunca un sustituto. Consulta [Demostraciones](./demonstrations.md).

## Buenas prácticas

1. **Usa los niveles de forma intencionada** — `working` para las tareas activas, `longterm` para el conocimiento duradero; el estado de archivo controla la visibilidad
2. **Usa claves descriptivas** — `user_profile` frente a `data1`
3. **Usa etiquetas para búsquedas transversales** — `["auth", "security"]`
4. **Consolida cuando el contexto crezca** — Usa `consolidate_memories` para fusionar
5. **Define resúmenes** — Permiten vistas eficientes con `get_memory_context`
6. **Usa grafos de tareas para el trabajo complejo** — `create_task_graph` gestiona la estructura
7. **Mantén las entradas concisas y accionables** — Guarda hechos duraderos, decisiones y próximos pasos útiles, con un resumen breve. Enlaza a las fuentes detalladas en lugar de copiar transcripciones o repetir información ya almacenada.
8. **Actualiza los hechos obsoletos mientras trabajas** — Cuando la evidencia actual corrija una memoria con la que te encuentres, actualiza su clave existente con `write_memory` y renueva su resumen. Evita añadir un duplicado contradictorio; el contenido anterior permanece en el historial.
9. **Archiva las entradas obsoletas** — Cuando se confirme que una entrada está obsoleta o ha sido reemplazada, archiva su clave concreta con `archive_memories` para mantenerla fuera del contexto normal conservando el historial. Prefiere esto a la eliminación permanente para la limpieza rutinaria. La antigüedad por sí sola no hace que una memoria quede obsoleta: conserva el conocimiento que sigue siendo válido y señala la incertidumbre cuando no puedas verificar un hecho. Centra este mantenimiento en las memorias relevantes para el trabajo actual.

## Seguridad

- La memoria es de **lectura pública** de forma predeterminada en los playbooks públicos
- La memoria es **privada** en los playbooks no públicos
- **Las operaciones de escritura siempre requieren una API key**
- Las API keys se almacenan con hash
- Las claves pueden tener permisos granulares
