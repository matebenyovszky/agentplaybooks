# Registros de auditoría (exportación, retención, evidencia de manipulación)

## Descargar un paquete de evidencias

Los propietarios y los auditores pueden usar **Details → Download audit ZIP**, o la llamada autenticada
`GET /api/playbooks/:guid/audit/bundle` (las mismas credenciales que la exportación de auditoría).
La respuesta es private/no-store y no se guarda como archivo público.

El ZIP incluye JSONL y CSV seguro para hojas de cálculo, la verificación de esas mismas
filas, el checkpoint de retención, un manifiesto con sumas de comprobación SHA-256 de los archivos y
horas de recopilación, y un inventario de categorías de datos que abarca cuenta/autenticación,
perfiles/uso compartido, contenido, credenciales, registros de auditoría, datos del navegador y del proveedor.
Contiene metadatos de auditoría, no valores del vault ni una exportación completa de los datos de la cuenta.
Protégelo como datos potencialmente personales/confidenciales.

El paquete no acepta filtros e incluye hasta 500 filas retenidas. Por encima de
ese límite devuelve 413, nunca un ZIP truncado de forma silenciosa; en su lugar, solicita al operador una exportación
de la base de datos y una verificación de la cadena de hashes. Una cadena rota o que cambia
de forma simultánea devuelve 409; vuelve a intentarlo o investígalo. No es una instantánea
atómica de la base de datos. Hay que entender las purgas de retención y la eliminación de playbooks/cuentas:
las filas y los checkpoints de auditoría sobreviven a la eliminación; una purga elimina un prefijo de la cadena y
conserva un checkpoint. Las copias de seguridad y las copias en el SIEM tienen su propia retención.

Doctor es solo local y esta descarga no lo ejecuta. Conserva un informe
`apb doctor --json` independiente con la revisión del proyecto inspeccionada si lo necesitas.
Las sumas de comprobación y los enlaces de hash no son una firma, una marca de tiempo de confianza, una prueba de que todos
los eventos se registraron ni una protección contra la reescritura completa por parte de un operador
con privilegios. La preparación para ISO 27001/42001 y las revisiones aplicables de la AI Act/RGPD pueden usar
estos registros como evidencia de apoyo; esto no es una certificación ni una garantía
de cumplimiento legal. El operador determina la aplicabilidad y las obligaciones
organizativas.

La tabla `audit_logs` es el registro de auditoría del playbook: llamadas MCP federadas,
operaciones del vault (`secret.*`), cambios de configuración y escrituras en memoria/canvas
en un solo lugar, que se lee en
`GET /api/playbooks/:guid/audit`. Una fila nunca contiene el valor de un secreto, una URL
de salida completa ni una API key.

Esta página trata los controles de cumplimiento para despliegues en la UE y autoalojados:
exportación, reenvío opcional a un SIEM, retención, la cadena de hashes por playbook y
el rol de **auditor** de solo lectura.

## Quién puede leer el registro

| Llamante | Lectura / exportación / verificación de auditoría | Valores de secretos | Escrituras |
| --- | --- | --- | --- |
| Propietario (sesión o user API key con `playbooks:read` o `audit:read`) | Sí | Sí (reglas existentes del vault) | Sí |
| Colaborador auditor | Sí | No | No |
| API key de playbook con rol `auditor` | Sí | No | No |
| Colaborador editor (sesión) | No | Sí | Contenido y secretos; solo metadatos de las claves |
| API keys de playbook viewer/coworker/admin | No | Según los permisos existentes y la política de revelación | Según los permisos existentes |

Una API key de playbook que realiza operaciones del vault sigue sin poder leer el registro
de ellas. Invita a un auditor desde **Sharing**, o emite una API key de playbook con el
rol Auditor (solo `audit:read` + `playbooks:read`).

## Exportación

```http
GET /api/playbooks/:guid/audit?format=jsonl&since=2026-01-01T00:00:00.000Z&until=2026-12-31T23:59:59.000Z&actor=apb_live_abcd&action=secret.
GET /api/playbooks/:guid/audit/export?format=csv
Authorization: Bearer <jwt_or_user_api_key_or_auditor_playbook_key>
```

`format` es `json` (predeterminado en `/audit`), `jsonl` (predeterminado en `/export`) o
`csv`. Filtros: `action` (alias de `operation`), `actor` (`actor_id`),
`actor_type`, `since`, `until`, `secret`, `limit`.

CLI (user API key de `apb login` o `AGENTPLAYBOOKS_API_KEY`):

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv   # every playbook this key may audit
apb audit verify <guid>
```

## Cadena de hashes

Cada fila almacena `prev_hash` y `hash = sha256(canonical JSON of the row
including prev_hash)`. La primera fila de un playbook encadena desde 64 dígitos hexadecimales
cero. `GET /api/playbooks/:guid/audit/verify` y `apb audit verify` recalculan
la cadena en orden e informan del primer enlace roto (`prev_hash` o `hash`).

La verificación en línea comprueba como máximo 500 filas. Los registros más grandes devuelven HTTP 413
antes de que se cargue su contenido; un registro parcial nunca se notifica como verificado.
Los operadores pueden verificar el registro completo con `npm run audit:chain`, usando
`DATABASE_URL` o el entorno de Docker Compose documentado. Así, los cálculos de cadenas de hashes
grandes quedan fuera del presupuesto de CPU del Worker HTTP.

Una base de datos de producción necesita la migración `20261024120000_audit_logs_compliance.sql`
para añadir las columnas y rellenar las filas existentes. No la apliques sin aprobación
y sin una copia de seguridad. Los pasos del operador (comprobación previa, `pg_dump`, copia dentro de la base de datos, comprobación
posterior de la cadena de hashes, reversión) están en
[`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/cursor/audit-logs-compliance-adfd/scripts/ops/audit-migration/RUNBOOK.md).
Aplica esa migración **antes** de fusionar el cambio de la aplicación; la aplicación desplegada
anteriormente tolera el esquema aditivo.

## Retención

Dejar `AUDIT_RETENTION_DAYS` sin definir (o `0` / `forever`) mantiene el comportamiento actual:
los registros no caducan automáticamente. Sobreviven a la eliminación de playbooks/cuentas y
solo se eliminan mediante una purga de retención; los checkpoints se conservan.

Define un entero positivo para habilitar la purga programada. La purga elimina las filas anteriores
a la fecha de corte, escribe una fila en `audit_chain_checkpoints` con el último hash purgado
para que la cadena restante siga verificándose y, a continuación, inserta
`audit.retention_purge` como nueva entrada de la cadena.

```bash
# systemd / cron on a self-hosted instance
curl -X POST -H "Authorization: Bearer $AUDIT_CRON_SECRET" \
  https://your-instance/api/cron/audit-purge
```

Los propietarios también pueden purgar un playbook de forma explícita:

```bash
apb audit purge <guid> --days=365 --yes
```

## Reenvío opcional (desactivado por defecto)

Tras una inserción correcta, la API puede reenviar el evento sin bloquear al
llamante. Los fallos se reintentan con espera progresiva y se registran; un SIEM inaccesible no
hace fallar la llamada al vault ni la llamada federada.

| Variable | Predeterminado | Propósito |
| --- | --- | --- |
| `AUDIT_SYSLOG_URL` | sin definir (desactivado) | `udp://host:514`, `tcp://host:514` o `tls://host:6514` (RFC 5424) |
| `AUDIT_SYSLOG_HOSTNAME` | `agentplaybooks` | HOSTNAME de RFC 5424 |
| `AUDIT_SIEM_WEBHOOK_URL` | sin definir (desactivado) | HTTPS POST del objeto JSON de exportación |
| `AUDIT_SIEM_WEBHOOK_SECRET` | sin definir | Clave HMAC-SHA256 para el cuerpo. Aleatoria de alta entropía, **≥32 bytes** (`openssl rand -base64 32`), no una contraseña humana. Obligatoria cuando se define la URL del webhook; un valor más corto falla de forma cerrada. |
| `AUDIT_SIEM_HMAC_HEADER` | `X-Audit-Signature` | Cabecera que lleva `sha256=<hex>` |
| `AUDIT_RETENTION_DAYS` | sin definir (conservar para siempre) | Entero positivo para la purga programada |
| `AUDIT_CRON_SECRET` | sin definir (endpoint oculto) | Bearer token para `POST /api/cron/audit-purge` (también se acepta `CRON_SECRET`) |

Syslog usa sockets de Node (Node autoalojado). El webhook HTTPS también funciona en
Cloudflare Workers. El reenvío se hace con el mejor esfuerzo posible; usa la exportación por extracción si necesitas
una copia garantizada.

La escritura de la propia fila también se hace con el mejor esfuerzo posible —una caída de la auditoría no debe tumbar el
vault—, con una excepción: un `secret.reveal` correcto. El endpoint de revelación de
secretos y el cargador en tiempo de ejecución (`/secrets/resolve`) solo entregan el texto plano
después de que se haya escrito su fila de auditoría, y en caso contrario responden `503`.
