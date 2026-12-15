# Arquitectura

Este documento describe la arquitectura técnica de AgentPlaybooks.

## Visión general del sistema

```
┌─────────────────────────────────────────────────────────────────┐
│                        AI Consumers                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐ │
│  │ ChatGPT  │  │  Claude  │  │  Custom  │  │  Enterprise AI   │ │
│  │  (GPTs)  │  │  (MCP)   │  │  Agents  │  │     Systems      │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘ │
│       │             │             │                 │           │
│       │  OpenAPI    │   MCP       │   REST/JSON/    │           │
│       ▼             ▼             ▼      Markdown   ▼           │
└───────┴─────────────┴─────────────┴─────────────────┴───────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Cloudflare Edge Network                      │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Cloudflare Workers                      │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐    │  │
│  │  │  REST API   │  │   OpenAPI   │  │   MCP Server    │    │  │
│  │  │   (Hono)    │  │  Generator  │  │    Endpoint     │    │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘    │  │
│  └───────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Cloudflare Pages                        │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐    │  │
│  │  │   Landing   │  │  Dashboard  │  │      Docs       │    │  │
│  │  │    Page     │  │   (React)   │  │     (MDX)       │    │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘    │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Supabase                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │    Auth     │  │  PostgreSQL │  │   Row Level Security    │  │
│  │  (JWT/OAuth)│  │  (Database) │  │      (RLS Policies)     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Stack tecnológico

| Capa | Tecnología | Propósito |
|-------|------------|---------|
| Frontend | Next.js 16 + React 19 | Renderizado del lado del servidor, App Router |
| Estilos | Tailwind CSS 4 | CSS basado en utilidades |
| Animación | Framer Motion | Animaciones fluidas |
| Componentes de UI | Aceternity UI | Componentes modernos y accesibles |
| i18n | next-intl | Compatibilidad multilingüe (EN/HU/DE/ES) |
| API | Hono | Framework de API rápido y ligero |
| Base de datos | Supabase PostgreSQL | Datos relacionales con RLS |
| Autenticación | Supabase Auth | JWT, OAuth (Google, GitHub) |
| Alojamiento | Cloudflare Pages/Workers | Computación en el edge, CDN global |
| Documentación | MDX | Markdown + componentes de React |

## Plano de operaciones unificado

MCP, OpenAPI/REST y el panel son proyecciones sobre el mismo modelo de operaciones
de playbook. Las reglas de negocio de los playbooks no pertenecen a un adaptador de protocolo.

- **Plano de control del usuario:** `POST /api/mcp/manage` puede crear/listar playbooks y
  expone todas las operaciones de playbook con un argumento `playbook_id` obligatorio.
- **Plano directo del playbook:** `POST /api/mcp/:guid` expone las mismas operaciones de
  playbook con la identidad del playbook vinculada en la URL.
- **Proyecciones OpenAPI/REST:** `POST /api/control/:operation` replica el plano de
  control del usuario; `POST /api/playbooks/:guid/operations/:operation` replica el
  plano directo del playbook.
- **Panel:** las rutas REST orientadas al panel usan la misma autenticación compartida y los mismos
  repositorios de playbooks para listar y crear. Los componentes del editor siguen
  consumiendo el contrato común `StorageAdapter`.

El catálogo canónico de herramientas genera tanto los esquemas MCP como las rutas de las operaciones
OpenAPI. Por tanto, añadir una operación de playbook la hace disponible en ambos ámbitos
sin copiar su implementación. Las herramientas dinámicas de los servidores MCP conectados
permanecen con espacio de nombres en el endpoint directo; la operación estable `call_connected_tool`
permite que el plano de control del usuario las llame después de crear un playbook.

```
                         shared playbook operation catalog
                                      │
                 ┌────────────────────┼────────────────────┐
                 ▼                    ▼                    ▼
        user MCP + playbook_id   direct MCP + :guid   OpenAPI/REST paths
                 │                    │                    │
                 └────────────────────┴────────────────────┘
                                      │
                          shared auth + repositories
                                      │
                                  Supabase
```

## Esquema de la base de datos

```
┌─────────────────┐       ┌─────────────────┐
│     users       │       │    playbooks    │
│  (auth.users)   │◄──────│                 │
├─────────────────┤  1:N  ├─────────────────┤
│ id (UUID)       │       │ id (UUID)       │
│ email           │       │ user_id (FK)    │
│ ...             │       │ guid (unique)   │
└─────────────────┘       │ name            │
                          │ is_public       │
                          └────────┬────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
    │    personas     │  │     skills      │  │   mcp_servers   │
    ├─────────────────┤  ├─────────────────┤  ├─────────────────┤
    │ id              │  │ id              │  │ id              │
    │ playbook_id(FK) │  │ playbook_id(FK) │  │ playbook_id(FK) │
    │ name            │  │ name            │  │ name            │
    │ system_prompt   │  │ content         │  │ tools (JSONB)   │
    │ metadata        │  │ licence/priority│  │ transport config│
    └─────────────────┘  └─────────────────┘  └─────────────────┘
              
              ┌────────────────────┼────────────────────┐
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
    │    memories     │  │    api_keys     │  │ playbook_public │
    ├─────────────────┤  ├─────────────────┤  │     _items      │
    │ id              │  │ id              │  ├─────────────────┤
    │ playbook_id(FK) │  │ playbook_id(FK) │  │ playbook_id     │
    │ key             │  │ key_hash        │  │ item_type       │
    │ value (JSONB)   │  │ permissions[]   │  │ item_id         │
    └─────────────────┘  └─────────────────┘  └─────────────────┘

    ┌─────────────────┐  ┌─────────────────┐
    │  public_skills  │  │ public_mcp_     │
    │                 │  │    servers      │
    ├─────────────────┤  ├─────────────────┤
    │ id              │  │ id              │
    │ author_id       │  │ author_id       │
    │ name            │  │ name            │
    │ tags[]          │  │ tags[]          │
    │ usage_count     │  │ usage_count     │
    │ is_verified     │  │ is_verified     │
    └─────────────────┘  └─────────────────┘
```

## Flujo de solicitudes

### Lectura de un playbook público

```
1. Client → GET /api/playbooks/:guid?format=mcp
2. Cloudflare Worker receives request
3. Hono router matches route
4. Query Supabase (uses anon key, RLS allows public playbooks)
5. Format response based on ?format parameter
6. Return to client
```

### Escritura de vuelta autenticada

```
1. AI Agent → PUT /api/playbooks/:guid/memory/:key
   Headers: Authorization: Bearer apb_live_xxx
2. Cloudflare Worker receives request
3. Extract API key from header
4. Hash key, query api_keys table (service role, bypass RLS)
5. Verify key exists, is active, has permissions
6. Check key belongs to requested playbook
7. Perform write operation
8. Update last_used_at
9. Return success
```

## Modelo de seguridad

### Row Level Security (RLS)

Todas las tablas tienen RLS habilitado. Políticas clave:

```sql
-- Playbooks: owner can do everything, public playbooks readable by all
CREATE POLICY "Users can manage own playbooks" ON playbooks
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public playbooks are readable" ON playbooks
    FOR SELECT USING (is_public = true);

-- Memories: owner only (API key access handled at API level)
CREATE POLICY "Owner access memories" ON memories
    FOR ALL USING (
        EXISTS (SELECT 1 FROM playbooks 
                WHERE playbooks.id = memories.playbook_id 
                AND playbooks.user_id = auth.uid())
    );
```

### Seguridad de las API keys

- Las claves se hashean con SHA-256 antes de almacenarse
- La clave en texto plano se muestra solo una vez, al generarla
- Las claves se pueden revocar al instante
- Fechas de caducidad opcionales
- Permisos granulares (`memory:write`, `skills:write`, etc.)

### Seguridad de la colaboración entre personas

- La pertenencia de editores humanos se almacena en `playbook_collaborators`, separada de las API keys de tipo bearer
- Los enlaces de invitación contienen 256 bits de aleatoriedad; solo se almacenan sus digests SHA-256
- Los enlaces son de un solo uso, caducan a las 72 horas y se vinculan de forma atómica a la cuenta que los acepta
- Los editores pueden editar el contenido, gestionar secretos e inspeccionar los metadatos de las API keys; la creación/rotación/revocación de API keys, la visibilidad, el uso compartido, la propiedad y la eliminación siguen reservados al propietario
- Eliminar una pertenencia revoca inmediatamente el acceso basado en la cuenta sin rotar las claves de integración

### Cifrado de secretos

- La clave maestra se almacena como variable de entorno `SECRETS_ENCRYPTION_KEY`
- Claves de cifrado por usuario derivadas mediante HKDF (HMAC-based Key Derivation Function)
- AES-256-GCM con IVs aleatorios; el texto cifrado, el IV y la etiqueta de autenticación se almacenan por separado
- Patrón de proxy: los agentes llaman a `use_secret` (lecturas) o `use_secret_write` (escrituras) → el servidor descifra → inyecta en la solicitud HTTP → devuelve solo la respuesta
- Las políticas RLS restringen el acceso a los secretos al propietario del playbook y al rol de servicio

## Despliegue

```
GitHub Repository
       │
       ▼
GitHub Actions (CI/CD)
       │
       ├──► Build Next.js ──► Cloudflare Pages
       │
       └──► Build Workers ──► Cloudflare Workers
```

Toda la aplicación podría desplegarse en la red edge de Cloudflare.

Los límites de confianza del autoalojamiento, las afirmaciones criptográficas (solo lo que hace el código) y las carencias conocidas están en el [paquete de documentación de seguridad](./security.md) (`docs/security/` en el repositorio; el `*.hu.md` en húngaro es el original para la evaluación de proveedores).
