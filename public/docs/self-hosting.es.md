# Guía de autoalojamiento

Despliega AgentPlaybooks en tu propia infraestructura.

> ## Limitaciones actuales — lee esto primero
>
> *Última verificación: 2026-10-01.*
>
> **1. Inicia un proyecto nuevo a partir de `supabase/schema.sql`, no de
> `supabase/migrations/`.** La carpeta de migraciones es solo incremental — no
> tiene ningún `CREATE TABLE` para las tablas principales ni lo tuvo nunca, así que aplicarla a una
> base de datos vacía falla en la primera sentencia. `supabase/schema.sql` es una
> instantánea de todo el esquema actual y es lo único que necesita un proyecto nuevo; las
> migraciones son el historial posterior a partir de esa instantánea.
>
> Las bases de datos inicializadas a partir de un `schema.sql` anterior a octubre de 2026 carecen de los
> objetos de historial de memoria (`memory_entries`, `memory_history`, `memory_at`,
> `is_archived`), y la búsqueda en memoria falla en ellas. Aplica
> `20260911042912_memory_time_and_history.sql` y después
> `20260913173449_harden_public_functions.sql` si
> `select to_regclass('public.memory_entries')` devuelve null.
>
> **2. "Autoalojado" significa ejecutar tu propio Supabase, no solo tu propio
> Postgres.** Cada ruta de la API consulta la Supabase Data API y la autenticación
> es Supabase Auth, así que un servidor PostgreSQL sin más no basta. Para un
> despliegue on-premise, ejecuta el
> [stack de Supabase autoalojado](https://supabase.com/docs/guides/self-hosting/docker)
> y apunta `NEXT_PUBLIC_SUPABASE_URL` a él. La aplicación no necesita cambios.
>
> **3. Un contenedor PostgreSQL sin más no sirve.** `docker-compose.yml` antes
> incluía uno; se eliminó porque la aplicación nunca lo consultaba, y su
> paso de inicialización pasaba migraciones de Supabase que llaman a `auth.uid()` a un
> `postgres:16-alpine` estándar, lo que produce un error. Ejecuta en su lugar el stack completo de Supabase.

## Requisitos previos

- Node.js 20+
- Un proyecto de Supabase (el plan gratuito sirve)
- Una cuenta de Cloudflare (el plan gratuito sirve)
- Git

## Opción 1: Cloudflare Pages (recomendada)

La forma más sencilla de autoalojar AgentPlaybooks.

### Paso 1: haz un fork del repositorio

Haz un fork de [github.com/matebenyovszky/agentplaybooks](https://github.com/matebenyovszky/agentplaybooks) en tu cuenta.

### Paso 2: crea un proyecto de Supabase

1. Ve a [supabase.com](https://supabase.com) y crea un proyecto nuevo
2. Anota la URL de tu proyecto y la anon key desde Settings > API
3. Inicializa una base de datos nueva a partir de `supabase/schema.sql`. Para un
   despliegue existente, aplica solo las migraciones más recientes que su esquema actual. La
   API de copias de seguridad portátiles requiere
   `20260922213700_portable_playbook_snapshots.sql` antes de que la nueva CLI se
   publique o se use para `push`:

```bash
# Fresh Supabase project: run supabase/schema.sql in the SQL editor.
# Existing project: apply the pending forward migration(s), then deploy the API.
```

### Paso 3: conecta con Cloudflare Pages

1. Ve al [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Navega a **Workers & Pages**
3. Haz clic en **Create application** > **Pages** > **Connect to Git**
4. Selecciona tu repositorio bifurcado
5. Configura los ajustes de compilación:

| Ajuste | Valor |
|---------|-------|
| Preajuste de framework | Next.js |
| Comando de compilación | `npm run build:worker` |
| Directorio de salida de la compilación | `.open-next` |

6. Añade las variables de entorno:

| Variable | Valor |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Tu URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tu anon key de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Tu service role key de Supabase |

7. ¡Despliega!

### Paso 4: configura los proveedores de autenticación

En Supabase Dashboard > Authentication > Providers:

1. Habilita Email/Password
2. (Opcional) Configura OAuth de Google, GitHub, LinkedIn (OIDC) o Microsoft (Azure)

Establece las URLs de redirección en `https://your-domain.pages.dev/*`

La página de inicio de sesión pregunta a Supabase Auth qué proveedores están habilitados (`/auth/v1/settings`) y muestra solo esos. Una instancia con solo inicio de sesión por correo muestra solo el formulario de correo; una con solo Microsoft muestra solo el botón de Microsoft. Desactivar el inicio de sesión por correo oculta el formulario de correo, y desactivar los registros oculta el enlace de registro.

#### Microsoft Entra ID (Supabase autoalojado)

Registra una aplicación web en Microsoft Entra ID con el URI de redirección `https://<your-supabase-auth-host>/auth/v1/callback`, crea un secreto de cliente y luego establece lo siguiente en el contenedor de Supabase Auth (GoTrue) y reinícialo:

```bash
GOTRUE_EXTERNAL_AZURE_ENABLED=true
GOTRUE_EXTERNAL_AZURE_CLIENT_ID=<application (client) id>
GOTRUE_EXTERNAL_AZURE_SECRET=<client secret value>
GOTRUE_EXTERNAL_AZURE_URL=https://login.microsoftonline.com/<tenant id>
GOTRUE_EXTERNAL_AZURE_REDIRECT_URI=https://<your-supabase-auth-host>/auth/v1/callback
```

Establecer el tenant en `GOTRUE_EXTERNAL_AZURE_URL` limita el inicio de sesión a tu organización. Entra ID exige un URI de redirección HTTPS para todo lo que no sea localhost, así que el endpoint de Supabase Auth necesita un certificado. Añade la URL de tu aplicación a `GOTRUE_URI_ALLOW_LIST` para que el inicio de sesión pueda volver a ella.

#### Agentes de escritorio con inicio de sesión único (Hermes, CLI)

El mismo inicio de sesión de Entra ID puede servir a los agentes de escritorio, de modo que nadie del equipo maneje una clave `apb_`. El agente inicia sesión en Entra ID una vez en el navegador (en una máquina Windows unida a Entra, Edge lo completa a partir del inicio de sesión de Windows, sin preguntar) y después renueva en silencio. Cada renovación obtiene un token nuevo de Entra ID y lo intercambia en `POST /api/auth/entra` por una sesión de corta duración del mismo usuario que produce el inicio de sesión web. El agente ve exactamente los playbooks, la memoria y los secretos de runtime a los que puede acceder ese usuario, y el registro de auditoría nombra al usuario.

1. En el **mismo** registro de aplicación que el inicio de sesión web, añade la plataforma **Mobile and desktop applications** con el URI de redirección `http://localhost`, y establece **Allow public client flows** en *Yes*. Usa un único registro: la claim `sub` de Entra difiere por aplicación, así que un segundo registro crearía una segunda cuenta para la misma persona.
2. Añade las claims opcionales del token de ID `email` y `xms_edov`, y concede el consentimiento de administrador para `openid`, `profile`, `email`, `offline_access` y `User.Read`.
3. En la aplicación, establece:

   ```bash
   ENTRA_TENANT_ID=<tenant id>
   ENTRA_CLIENT_ID=<application (client) id>
   ```

   No son secretos: `GET /api/auth/entra` los publica para que la CLI solo necesite la URL de la instancia.
4. En cada máquina:

   ```bash
   agentplaybooks login --entra --url=https://<your-server>
   ```

   Después apunta los clientes a la sesión en lugar de a una clave:
   - MCP sobre stdio: `agentplaybooks mcp stdio --entra --url=https://<your-server>/api/mcp/<guid>`
   - Proveedor de memoria de Hermes: establece `token_command` en `agentplaybooks/config.json` (o `AGENTPLAYBOOKS_TOKEN_COMMAND`) con un array JSON como `["node", "<cli>/bin/agentplaybooks.js", "token", "--entra", "--json", "--url=https://<your-server>"]`. Los playbooks de memoria de equipo y compartida usan entonces el mismo inicio de sesión; una clave configurada sigue teniendo prioridad para su playbook.
   - Los secretos de runtime (`/api/playbooks/<guid>/secrets/resolve`) aceptan la sesión del propietario del playbook o de un editor. Cada secreto debe seguir permitiendo la revelación en runtime.

El refresh token de Entra y el access token actual se almacenan en `~/.agentplaybooks/entra.json`, cifrados con DPAPI de Windows en Windows (modo de archivo 0600 en los demás sistemas). El refresh token de Supabase no se entrega. Cada renovación pasa por Entra ID, así que un usuario deshabilitado allí pierde el acceso cuando caduca el access token actual (una hora por defecto, `GOTRUE_JWT_EXP`). `agentplaybooks whoami --entra` muestra quién ha iniciado sesión, y `agentplaybooks logout --entra` elimina el inicio de sesión.

**Compartir con grupos de Entra ID.** Un playbook puede compartirse con un grupo de seguridad de Entra ID (Dashboard → Groups → *Register an Entra ID group*, por su object id, y después la pestaña Sharing del playbook). Los miembros se toman de la claim `groups` del token de ID en cada inicio de sesión y renovación de escritorio, de modo que el acceso sigue al directorio sin un permiso adicional de Microsoft Graph:

- En **Token configuration** del registro de aplicación, añade la claim *groups* para el token de ID y elige **Groups assigned to the application**; después, en **Users and groups** de la Enterprise application, asigna los grupos con los que vayas a compartir. De lo contrario, un usuario que pertenezca a más de unos 200 grupos no recibe ninguna lista en el token (un "overage"), y sus pertenencias derivadas de Entra se eliminan en ese inicio de sesión hasta que el inquilino filtre grupos, use roles de aplicación o emita solo los grupos asignados a la aplicación.
- `ENTRA_GROUP_MAX_AGE_HOURS` (por defecto `168`) es cuánto tiempo cuenta una pertenencia después del inicio de sesión que la confirmó. Alguien eliminado del grupo en Entra conserva el acceso a través de él como máximo ese tiempo, incluso sin volver a iniciar sesión. Los agentes de escritorio renuevan en silencio, así que para ellos se confirma muchas veces al día.
- Solo se registran los grupos registrados en la instancia; los demás grupos del token se ignoran.

Cada renovación abre una sesión nueva de Supabase Auth. Establece `GOTRUE_SESSIONS_INACTIVITY_TIMEOUT` (por ejemplo `8h`) para que se limpien las que no se usan. Si Supabase Auth rechaza el token de ID por su nonce, establece `GOTRUE_EXTERNAL_AZURE_SKIP_NONCE_CHECK=true`. El contenedor de Supabase Auth necesita HTTPS saliente hacia `login.microsoftonline.com` para las claves de firma de tokens.

## Opción 2: Docker

Para ejecutarlo en tus propios servidores.

### Microsoft SQL Server

SQL Server **no es compatible**. Aquí existía antes una capa experimental de Drizzle/SQL Server.
Se eliminó porque solo dos funciones llegaron a consultar a través de
ella, así que `DB_DIALECT=mssql` producía un despliegue con split-brain — la lista de playbooks
se leía de SQL Server mientras que todo lo demás, incluidas todas las comprobaciones de autorización,
se seguía leyendo de Supabase — y arrancaba sin errores.

Los esquemas, la migración y el stack de Compose siguen en el historial de git; el último commit
antes de la eliminación es `08cb203`, así que `git checkout 08cb203 -- src/lib/db drizzle`
los recupera.

Dar soporte a SQL Server de forma adecuada significa migrar todas las llamadas restantes a la Supabase Data
API y sustituir Supabase Auth, ya que GoTrue no tiene equivalente para SQL
Server. Si hoy necesitas una base de datos on-premise, ejecuta en su lugar el
[stack de Supabase autoalojado](https://supabase.com/docs/guides/self-hosting/docker)
— la aplicación funciona con él sin cambios.

### docker-compose.yml y Dockerfile

Ambos están en la raíz del repositorio; esta guía no los duplica, para que
no puedan quedarse desactualizados aquí.

`docker-compose.yml` ejecuta solo la aplicación. Deliberadamente **no**
incluye un servicio PostgreSQL: la aplicación habla con la Supabase Data API y con Auth, no
directamente con una base de datos, así que un contenedor Postgres sin más no le serviría. Apunta
`NEXT_PUBLIC_SUPABASE_URL` a un proyecto alojado o a tu propio stack de Supabase
autoalojado.

Ten en cuenta que `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` son
argumentos de compilación además de variables de runtime — Next.js los incrusta en el
bundle del cliente. Deben ser los valores que el *navegador* puede alcanzar, y cambiarlos
requiere una recompilación, no un reinicio.

Establece `NEXT_PUBLIC_APP_URL` con el origen propio de la instancia (por ejemplo
`https://agents.example.org`) antes de compilar, por el mismo motivo. Sin ella,
la imagen anuncia `https://agentplaybooks.ai` como recurso OAuth de MCP en
`/.well-known/oauth-protected-resource`, y en los enlaces generados.

### Instancia de intranet sin TLS

El proveedor de memoria de Hermes y `apb memory setup` rechazan HTTP sin cifrar excepto en
localhost, porque la clave del playbook viaja con cada solicitud. Para una
instancia interna de pruebas que todavía no tiene certificado, actívalo explícitamente por
perfil de Hermes:

```bash
apb memory setup <guid> --target=hermes --url=http://agents.intranet:8007 --allow-insecure-http --apply
```

Esto registra `"allow_insecure_http": true` en el
`agentplaybooks/config.json` del perfil. Pon la instancia detrás de HTTPS antes del uso
en producción.

### Carga de secretos con certificado de cliente (mTLS)

Las API keys funcionan contra el origen Node/Docker sin cambios. Los clientes con certificado
no: por defecto, el origen solo confía en el contexto TLS de Cloudflare, así que mTLS se cierra
ante fallos hasta que un terminador verifique los certificados de cliente y se establezca `MTLS_MODE=proxy`.

La [guía de mTLS autoalojado](./self-hosted-mtls.md) cubre nginx, Caddy y
Traefik, un ejemplo de `deploy/self-host/docker-compose.mtls.yml` y comandos
openssl para una CA de prueba. En húngaro: [Önhosztolt mTLS](./self-hosted-mtls.hu.md).

### Paquetes de skills

Una skill de robot puede tener cientos de archivos con modelos binarios grandes. Una instancia autoalojada guarda el directorio completo de esa skill como un único `.zip` o `.tar.gz` en su propio disco, sin límite de tamaño, número de archivos ni profundidad de directorios. El servicio alojado no tiene disco y solo admite [referencias](./skills.md#paquetes-de-código-grandes).

Para subirlo necesitas una clave con `skills:write`. `-h` sustituye los enlaces a skills vecinas por los propios archivos:

```bash
tar -czhf r1d-chess.tar.gz r1d-chess
curl -f -T r1d-chess.tar.gz -X POST \
  -H "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY" \
  https://agents.example.org/api/playbooks/<guid>/bundles
```

La respuesta contiene el bloque `bundle:` para el frontmatter de la skill. `path` es el directorio dentro del archivo:

```yaml
bundle:
  archive: <sha256>.tar.gz
  path: r1d-chess
```

Después, `get_skill` devuelve los comandos para descargarlo y descomprimirlo. Leen la clave de `$AGENTPLAYBOOKS_API_KEY`, y la dirección de la instancia de `$AGENTPLAYBOOKS_URL` si `NEXT_PUBLIC_APP_URL` no estaba definida al compilar. Quien puede leer las skills del playbook puede descargar el archivo.

- La subida debe terminar en cinco minutos, el límite de Node para una petición. Un proxy inverso también puede limitar el tamaño; en nginx, define `client_max_body_size 0`.
- No hay cuota: quien puede editar skills puede llenar el disco.
- `scripts/self-host/backup.sh` no incluye este volumen. Guárdalo aparte:

```bash
docker compose exec -T app tar -C /data/skill-bundles -cf - . > skill-bundles.tar
```

- Cada archivo pertenece a un playbook. Al copiar un playbook no se copia, y al borrarlo queda en el volumen el directorio con el identificador del playbook.

### Ejecución

```bash
docker compose up -d --build
```

## Opción 3: Vercel

Aunque está optimizada para Cloudflare, la aplicación también funciona en Vercel.

1. Importa tu repositorio bifurcado en Vercel
2. Establece las variables de entorno
3. Despliega

**Nota:** algunas funciones específicas de Cloudflare no funcionarán en Vercel.

## Migraciones de la base de datos

### Configuración inicial

Ejecuta `supabase/schema.sql` una vez sobre la base de datos vacía, en el editor SQL de Supabase
o con `psql`:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f supabase/schema.sql
```

### Actualizaciones

Aplica, en el orden de los nombres de archivo, cada archivo de `supabase/migrations/` que sea más reciente que
el esquema a partir del cual se creó la base de datos. No ejecutes `supabase db push` contra
una base de datos vacía: el historial incremental no puede crear las tablas principales.

## Variables de entorno

| Variable | Obligatoria | Descripción |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Anon key (pública) de Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Service role key de Supabase (secreta) |
| `NEXT_PUBLIC_APP_URL` | Sí, para el autoalojamiento | El origen propio de esta instancia. Se incrusta en tiempo de compilación; si no está definida, los metadatos OAuth y los enlaces generados apuntan a `https://agentplaybooks.ai`. |
| `SECRETS_ENCRYPTION_KEY` | Sí, para el vault de secretos | 64 caracteres hexadecimales. Rotarla hace que los secretos existentes no se puedan descifrar — todavía no hay herramientas de recifrado. |
| `ALLOWED_ORIGINS` | No | Orígenes, separados por comas, a los que se permite hacer llamadas a la API entre orígenes con credenciales. Establecerla **sustituye** la lista predeterminada, que es lo que quiere una instancia autoalojada — de lo contrario, los dominios propios del proyecto siguen siendo de confianza. Si no está definida, se mantiene el comportamiento anterior. |
| `SECRETS_REQUIRE_ALLOWED_HOSTS` | No | `true` rechaza el uso saliente de cualquier secreto que no haya declarado `allowed_hosts`. El `docker-compose.yml` incluido la establece en `true` por defecto; el servicio alojado la deja desactivada. |
| `OUTBOUND_DNS_CHECK` | No | Activada por defecto en un proceso Node: antes de enviar una credencial, se resuelve el nombre del destino y se rechaza si alguna dirección es interna. Establécela en `false` solo cuando la salida de red se controle en su lugar en la capa de red. |
| `AUDIT_RETENTION_DAYS` | No | Número entero positivo de días durante los que se conservan los `audit_logs`. Sin definir, `0` o `forever` conservan todas las filas. Eliminar un playbook, un servidor o una cuenta no elimina su registro. Requiere un programador que llame a `POST /api/cron/audit-purge`. |
| `AUDIT_CRON_SECRET` | No | Token bearer para el endpoint de purga de la instancia. Si no está definida, el endpoint se oculta. También se acepta `CRON_SECRET`. |
| `AUDIT_SYSLOG_URL` | No | Reenviador RFC 5424 opcional: `udp://host:514`, `tcp://host:514` o `tls://host:6514`. Desactivado por defecto. |
| `AUDIT_SIEM_WEBHOOK_URL` | No | POST HTTPS opcional de cada evento de auditoría. Desactivado por defecto. Requiere `AUDIT_SIEM_WEBHOOK_SECRET` (≥32 bytes aleatorios, no una contraseña) para una cabecera HMAC `X-Audit-Signature`. |
| `NO_EGRESS` | No | Establécela en `true` en una instancia aislada (air-gapped) para deshabilitar las llamadas salientes opcionales (hoy: búsqueda en el registro MCP), salvo que `MCP_REGISTRY_URL` apunte a un espejo interno. Si no está definida, se mantiene el comportamiento predeterminado del servicio alojado. |
| `SKILL_BUNDLE_DIR` | No | Directorio donde se guardan los paquetes de skills subidos. El `docker-compose.yml` incluido lo apunta a un volumen. Sin definir o vacía, se rechazan las subidas. Consulta [Paquetes de skills](#paquetes-de-skills). |
| `MCP_REGISTRY_URL` | No | Sustituye el destino de `GET /api/mcp-registry/search`. Si no está definida, se usa el registro oficial. Vacía, lo deshabilita. Una URL interna se usa incluso cuando `NO_EGRESS=true`. |
| `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` | No | Inicio de sesión único de Microsoft Entra ID para agentes de escritorio (`POST /api/auth/entra`). Ambas deben ser GUID, y el client id debe ser el que usa el proveedor `azure` de Supabase Auth. Si no están definidas, el endpoint se deshabilita. Consulta [Agentes de escritorio con inicio de sesión único](#agentes-de-escritorio-con-inicio-de-sesi-n-nico-hermes-cli). |
| `MTLS_MODE` | No | Autenticación por certificado de los clientes de secretos. Por defecto `cloudflare` (producción alojada). Establece `proxy` detrás de un terminador TLS que verifique los certificados de cliente; `off` deshabilita la autenticación por certificado. Los valores desconocidos se cierran ante fallos. Consulta [mTLS autoalojado](./self-hosted-mtls.md). |
| `MTLS_PROXY_FINGERPRINT_HEADER` | No | Obligatoria cuando `MTLS_MODE=proxy`. Cabecera que el terminador establece tras verificar el certificado de cliente (SHA-256 hexadecimal o PEM). |
| `MTLS_PROXY_VERIFY_HEADER` | No | Obligatoria en modo proxy. Esa cabecera debe ser igual a `SUCCESS`; de lo contrario, mTLS se rechaza. |
| `MTLS_TRUSTED_PROXIES` | No | Obligatoria cuando `MTLS_MODE=proxy`. IPs/CIDR del terminador, separados por comas. La X-APB-Proxy-Address autenticada debe coincidir; también requiere MTLS_PROXY_SHARED_SECRET. |

Las bases de datos existentes necesitan `20261024120000_audit_logs_compliance.sql` (relleno retroactivo de la cadena de hash, rol de auditor, puntos de control de retención). Esa migración reescribe todas las filas de `audit_logs` y **no debe aplicarse en producción sin aprobación y sin una copia de seguridad**. Sigue [`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/main/scripts/ops/audit-migration/RUNBOOK.md). Aplícala **antes** de fusionar/desplegar el cambio de la aplicación; la aplicación desplegada anteriormente tolera el esquema aditivo. Consulta [Registros de auditoría](./audit-logs.md).

Tres migraciones posteriores no reescriben filas y se aplican de la forma habitual:

- `20261025124500_audit_logs_tamper_resistance.sql` — el registro ya no tiene claves foráneas, así que eliminar un playbook, un servidor MCP o una cuenta conserva sus filas y su cadena de hash; DELETE y TRUNCATE se rechazan salvo desde la función de retención; los puntos de control son inmutables.
- `20261025130000_audit_config_changes.sql` — los cambios en playbooks (incluida la visibilidad), skills, servidores MCP, API keys y colaboradores se registran mediante triggers, sea cual sea la ruta de la API que los hizo, con el actor que autenticó la aplicación.
- `20261025140000_private_instance.sql` — el interruptor de instancia privada que se describe a continuación.

### Instancia privada

Una instancia para una sola organización normalmente no tiene nada que publicar. Activa el
interruptor de instancia privada y ningún playbook podrá ser público o no listado, de modo que los
listados públicos, el endpoint MCP de un playbook público y la lectura de un playbook no listado
por su GUID no tienen nada que servir sin inicio de sesión. Establecer un
parámetro de la base de datos requiere un superusuario; en la imagen oficial de Supabase
autoalojado ese es `supabase_admin`, no `postgres`:

```bash
docker exec -i supabase-db psql -U supabase_admin -d postgres <<'SQL'
ALTER DATABASE postgres SET agentplaybooks.private_instance = 'on';
UPDATE public.playbooks SET visibility = 'private' WHERE visibility <> 'private';
SQL
docker restart supabase-rest
```

El reinicio hace que las conexiones agrupadas (pool) de la Data API adopten el ajuste; hasta
entonces, las conexiones abiertas antes no lo aplican. Con independencia del interruptor, una API key con ámbito de playbook — la
credencial de un agente — no puede hacer que un playbook sea público o no listado.

### Aislado (air-gapped) / sin salida de red

Un despliegue local o gubernamental no debe abrir ninguna vía hacia fuera de la
red del operador. El Dockerfile de producción ya establece `NEXT_TELEMETRY_DISABLED=1`.
Establece `NO_EGRESS=true` (y `SECRETS_REQUIRE_ALLOWED_HOSTS=true` si los agentes no deben
elegir destinos arbitrarios para `use_secret`). El workflow de GitHub Actions **No egress**
(`deploy/airgap/`) es la prueba automatizada: el stack se ejecuta en una red de Docker
con `internal: true`, un sumidero DNS solo permite los nombres de los servicios de compose,
y el job falla si se intenta cualquier resolución externa o cualquier paquete
saliente.

| Llamada | Cuándo | Deshabilitar / fijar |
| --- | --- | --- |
| Fuentes Geist (`next/font/local`) | **En tiempo de compilación.** Fuentes variables incluidas en el repositorio en `src/app/fonts/` (fusionado en #200). `next build` no descarga Google Fonts. | No hay nada que deshabilitar. `npm ci` sigue necesitando un registro (o una caché sin conexión). |
| Telemetría de Next.js | Deshabilitada en la imagen de producción (`NEXT_TELEMETRY_DISABLED=1`). | Mantén esa variable de entorno establecida. |
| Registro MCP oficial (`registry.modelcontextprotocol.io`) | Solo `GET /api/mcp-registry/search`, cuando alguien usa la búsqueda del panel. | `NO_EGRESS=true`, o `MCP_REGISTRY_URL=` para deshabilitarlo, o `MCP_REGISTRY_URL=http://…` para un espejo interno. |
| `use_secret` / proxy de secretos | Siempre que un agente o un cliente de la API indica una URL. Esa es la función. | Fija cada secreto con `allowed_hosts`; establece `SECRETS_REQUIRE_ALLOWED_HOSTS=true` para que los secretos no fijados no puedan salir. |
| Intercambio de tokens OAuth (Google, Microsoft, LinkedIn, X) | Solo si configuras esos proveedores y completas un flujo de consentimiento. | Deja los proveedores deshabilitados (el valor predeterminado en el autoalojamiento). |
| Entra ID / otro SSO | El inicio de sesión redirige al IdP. | No habilites IdP externos en una instancia aislada; usa autenticación por correo contra GoTrue local, o un IdP interno. |
| Scripts de datos iniciales / importación | Herramientas manuales (`scripts/seed-data.ts` habla con GitHub). | No los ejecutes en el host aislado. |
| URLs del producto alojado en el texto generado (`agentplaybooks.ai` en los metadatos OAuth, la exportación de plugins, los enlaces a la documentación) | Construcción de cadenas, no una llamada de red. | Establece `NEXT_PUBLIC_APP_URL` con esta instancia en tiempo de **compilación**. |

El job de CI air-gap sigue compilando y descargando imágenes **antes** de aislar la
red (`npm ci` y las descargas de imágenes base lo necesitan). Las fuentes ya no. El runtime de
esa imagen, con `NO_EGRESS=true`, es lo que mide el observador.

### Fijar un secreto a destinos concretos

`use_secret` y `POST /api/playbooks/:guid/secrets/proxy` inyectan una credencial
descifrada en una solicitud cuya URL proporciona quien llama. El agente nunca ve
el texto plano, pero sí elige el destino — así que quien llama con una clave
`secrets:read`, incluido un agente que siga instrucciones inyectadas en su
contexto, puede indicar cualquier host.

Por eso, un secreto puede fijarse a sí mismo:

```bash
curl -X PUT 'https://your-domain.com/api/playbooks/GUID/secrets/GITHUB_TOKEN' \
  -H "Authorization: Bearer apb_your_key" \
  -H "Content-Type: application/json" \
  -d '{"allowed_hosts": ["api.github.com", "*.githubusercontent.com"]}'
```

Las entradas son nombres de host que no distinguen mayúsculas de minúsculas. Un `*.` inicial coincide con los subdominios, pero
no con el dominio sin más, así que incluye ambos si necesitas los dos. Una lista sin definir o vacía significa
cualquier destino, lo que mantiene los secretos existentes funcionando sin cambios; establece
`SECRETS_REQUIRE_ALLOWED_HOSTS=true` para que la fijación sea obligatoria en tu instancia
(el `docker-compose.yml` incluido lo hace).

Una API key puede restringir la lista de un secreto, pero no ampliarla ni vaciarla, y no puede
activar la revelación mediante API key: esas son decisiones del propietario. Del mismo modo, apuntar la configuración
de un servidor MCP a secretos del vault requiere al propietario o una clave con
`secrets:read`, porque la configuración decide adónde se envían.

Los destinos se rechazan cuando son internos: direcciones de loopback, privadas,
link-local y de NAT de nivel de operador (carrier-grade NAT) en cualquier escritura IPv4 o IPv6,
nombres de una sola etiqueta como un servicio de Docker, y nombres `*.local` / `*.internal`.
El nombre también se resuelve, y se rechaza si alguna de las direcciones a las que resuelve
es interna. Un nombre cuya respuesta DNS cambie entre esa comprobación y la
conexión no queda cubierto; ejecuta el contenedor de la aplicación sin una ruta hacia
redes internas que no necesite, para que la política de salida de red también lo cubra.

### Dar de baja a un usuario

Cuando alguien se va, deshabilita la cuenta y revoca todo lo que respalda en
un solo paso:

```bash
SUPABASE_URL=https://supabase.example.org SUPABASE_SERVICE_ROLE_KEY=...   python3 scripts/self-host/offboard-user.py person@example.org
```

Bloquea la cuenta en Supabase Auth y desactiva las API keys de usuario de la cuenta,
así como las API keys y los clientes con certificado de los playbooks de los que es propietaria. La API
también rechaza las credenciales restantes y los tokens de sesión no caducados de una cuenta bloqueada o eliminada
a partir de su siguiente solicitud, así que bloquearla solo en el panel de Auth
ya los detiene; el script hace que la revocación sea duradera y visible
en el registro de auditoría (`api_key.revoke`). Los playbooks y el registro de auditoría se conservan;
reasigna o elimina los playbooks por separado. Con un IdP externo (Entra ID),
elimina también allí a la persona.

Un usuario que haya perdido un dispositivo puede revocar sus propias credenciales con
`POST /api/user/credentials/revoke-all` desde una sesión iniciada.

## Dominio personalizado

### Cloudflare Pages

1. Ve a tu proyecto de Pages > Custom domains
2. Añade tu dominio
3. Configura el DNS (Cloudflare o externo)

### SSL

Cloudflare Pages proporciona certificados SSL automáticamente.

## Actualización

### Cloudflare Pages

Haz push a tu rama principal. Cloudflare recompilará y desplegará automáticamente.

### Docker

```bash
git pull
docker-compose build
docker-compose up -d
```

## Monitorización

### Cloudflare Analytics

Analíticas integradas disponibles en el Cloudflare Dashboard.

### Supabase Dashboard

Supervisa el uso de la base de datos, los eventos de autenticación y las llamadas a la API.

## Copia de seguridad

La copia de seguridad on-prem de la base de datos (incluidas las tablas del vault), el almacenamiento de objetos y la
configuración — con la clave maestra de cifrado guardada por separado — está documentada en
[Copia de seguridad y restauración on-prem](./backup-restore.md). Ese runbook cubre
la programación, el cifrado de los archivos, la retención, la copia externa, el RPO/RTO, el procedimiento de restauración
en una máquina vacía y el simulacro de restauración automatizado (`scripts/self-host/backup.sh`,
`restore.sh`, `restore-drill.sh`).

Los proyectos de Supabase alojados pueden seguir usando el panel o la CLI como complemento:

```bash
# Using Supabase CLI (hosted project)
supabase db dump > backup.sql

# Or use Supabase Dashboard > Database > Backups
```

Un `supabase db dump` en SQL no sustituye al archivo cifrado y externo
del runbook, y no incluye `SECRETS_ENCRYPTION_KEY`.

## Solución de problemas

### La compilación falla

1. Comprueba la versión de Node.js (se necesita 20+)
2. Borra node_modules y vuelve a instalar
3. Comprueba que las variables de entorno estén establecidas

### La autenticación no funciona

1. Verifica la URL y las claves de Supabase
2. Comprueba las URLs de redirección en los ajustes de Supabase Auth
3. Asegúrate de que las políticas RLS estén aplicadas
4. Falta el botón de un proveedor: la página de inicio de sesión muestra solo los proveedores que `/auth/v1/settings` indica como habilitados. Si no se puede acceder a ese endpoint, solo se muestra el formulario de correo.

### La API devuelve 500

1. Comprueba la service role key de Supabase
2. Verifica que las migraciones de la base de datos se hayan ejecutado correctamente
3. Comprueba los registros del Cloudflare Worker

## Lista de comprobación de seguridad

- [ ] Las variables de entorno están establecidas como secretos (no en el código)
- [ ] SUPABASE_SERVICE_ROLE_KEY nunca se expone al cliente
- [ ] RLS está habilitado en todas las tablas
- [ ] Los proveedores de autenticación están configurados con las URLs de redirección correctas
- [ ] El dominio personalizado usa HTTPS
- [ ] Las copias de seguridad cifradas de la base de datos y del almacenamiento se ejecutan de forma programada, con una copia externa
- [ ] `SECRETS_ENCRYPTION_KEY` se guarda por separado del archivo de copia de seguridad
- [ ] Se ha ejecutado el simulacro de restauración en máquina vacía y se ha registrado el RTO
- [ ] Las notificaciones de vulnerabilidades siguen [SECURITY.md](https://github.com/matebenyovszky/agentplaybooks/blob/main/SECURITY.md); la notificación de incidentes usa el [runbook de incidentes](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/incident-runbook.md) (el operador es la entidad notificante)
- [ ] Los SBOM de las versiones se verifican con [`cosign verify-blob`](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/supply-chain.md) antes del despliegue en producción

El paquete de evaluación de proveedores (arquitectura, afirmaciones criptográficas, inventario de activos, plantilla de riesgos 7/2024 MK r. / NIST, carencias conocidas) está en [`docs/security/`](../../docs/security/README.md). El húngaro es el idioma de referencia (`*.hu.md`). Tras un cambio en compose, actualiza el inventario en vivo con `npm run inventory:self-host`. Resumen breve en el sitio web: [Paquete de documentación de seguridad](./security.md).
