# Copia de seguridad y restauración on-prem

Copia de seguridad, continuidad del negocio y recuperación ante desastres para una instancia autoalojada de AgentPlaybooks. Este runbook respalda el **artículo 21, apartado 2, letra c) de NIS2** (gestión de copias de seguridad y recuperación ante desastres) para los operadores que ejecutan el producto en su propia infraestructura.

Esta es una guía operativa, **no asesoramiento jurídico**. Confirma las obligaciones de retención, clasificación y notificación con tu IBF (responsable de seguridad de la información) y tus asesores jurídicos antes del uso en producción.

El simulacro de restauración que exige el plan de pruebas — restaurar desde una copia de seguridad en una máquina vacía, confirmar que los secretos son legibles, confirmar el registro de auditoría, registrar el RTO — está automatizado como `scripts/self-host/restore-drill.sh` y `.github/workflows/self-host-restore-drill.yml`.

Relacionado: [Autoalojamiento](./self-hosting.md) (despliegue), [Copias de seguridad de agentes multiplataforma](./portable-agent-backups.md) (`apb push` / `apb pull` de archivos de playbook — **no** es una copia de seguridad del vault ni de la base de datos).

## Qué incluir en la copia de seguridad

Una instancia autoalojada tiene un contenedor de aplicación sin estado (`docker-compose.yml` en la raíz del repositorio) y un plano de datos con estado (Supabase autoalojado, o `scripts/self-host/compose.yml` para la mitad de Postgres + almacenamiento de objetos que usa este runbook).

| Componente | Por qué | Cómo lo respalda este repositorio |
| --- | --- | --- |
| **Base de datos Postgres / Supabase** | Playbooks, texto cifrado del vault (`public.secrets`), `public.audit_logs`, usuarios de autenticación, memoria, instantáneas | `pg_dump` en formato personalizado de toda la base de datos (todos los esquemas que no son de catálogo) |
| **Tablas del vault** | Texto cifrado AES-256-GCM, IV, etiqueta de autenticación. Inútiles sin la clave maestra | Incluidas en el volcado de la base de datos |
| **Almacenamiento de objetos** | Buckets de Supabase Storage / archivos subidos | tar del volumen de almacenamiento |
| **Paquetes de skills** | Archivos de skills subidos (`SKILL_BUNDLE_DIR`, volumen del contenedor de la aplicación) | **No incluido.** Guarda el volumen `skill-bundles` aparte, consulta [Paquetes de skills](./self-hosting.md#paquetes-de-skills) |
| **Configuración** | Archivos compose, `supabase/config.toml` | Solo la revisión del repositorio; los archivos del despliegue en vivo deben guardarse por separado |
| **Entorno / secretos** | URLs de conexión, JWT, clave service-role | Solo una copia **censurada** (valores sustituidos por `<redacted>`) |
| **Clave maestra de cifrado** (`SECRETS_ENCRYPTION_KEY`) | Entrada de HKDF para cada secreto del vault | **Nunca en el archivo.** Guárdala por separado (HSM, sobre sellado, gestor de contraseñas) con su propia copia externa |

La imagen de la aplicación se reconstruye a partir de este repositorio. No trates las capas del contenedor como la copia de seguridad de referencia.

Las instantáneas portátiles de `apb push` almacenan skills y **referencias** MCP, no valores del vault. No sustituyen a este runbook.

## Advertencia sobre la pérdida de la clave

**Si se pierde `SECRETS_ENCRYPTION_KEY`, todos los secretos almacenados se pierden.**

El vault deriva una clave AES-256-GCM por usuario con HKDF a partir de esa clave maestra hexadecimal de 64 caracteres, el id de usuario del propietario y (para el texto cifrado v2) el id del playbook y el nombre del secreto. La base de datos solo contiene texto cifrado. No hay herramientas de recifrado ni mecanismo de custodia de claves (key escrow) en el producto.

- Genera la clave una sola vez: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Guárdala **fuera** del archivo de copia de seguridad, bajo una lista de control de acceso distinta de la de `BACKUP_ENCRYPTION_PASSPHRASE`
- Rotarla sin un procedimiento de recifrado hace que las filas existentes no se puedan descifrar
- Una restauración correcta de la base de datos con la clave equivocada sigue pareciendo sana: los playbooks y las filas de auditoría vuelven, y `secret.encrypted_value` está presente — el descifrado solo falla cuando alguien lee un secreto

Trata la ausencia de la clave maestra como un incidente notificable según el proceso de tu organización, no como un reintento de restauración.

## Programación

| Desencadenante | Recomendación |
| --- | --- |
| Estado estable | Al menos un volcado completo diario; cada hora si la clase de seguridad o el RPO lo exigen |
| Tras migraciones de esquema | Haz una copia de seguridad completa adicional antes y después de aplicar `supabase/migrations/` |
| Tras cambios en la ceremonia de claves | Copia de seguridad **solo de la configuración y la base de datos** — sigue guardando la nueva clave maestra por separado |
| Tras un simulacro de restauración | Conserva el archivo del simulacro hasta el siguiente simulacro correcto |

Ejemplo de cron (host que puede ver el proyecto compose):

```bash
# /etc/cron.d/agentplaybooks-backup
SHELL=/bin/bash
# 02:15 local, every day
15 2 * * *  root  set -a; . /etc/agentplaybooks/backup.env; set +a; /opt/agentplaybooks/scripts/self-host/backup.sh >>/var/log/apb-backup.log 2>&1
```

Carga `scripts/self-host/backup.env.example` en `/etc/agentplaybooks/backup.env` (modo `0600`).

## Cifrado de las copias de seguridad

Los archivos se cifran en reposo con **AES-256-CBC, PBKDF2, 310 000 iteraciones**, mediante OpenSSL, usando `BACKUP_ENCRYPTION_PASSPHRASE`, y se **autentican** con una etiqueta HMAC-SHA256 añadida al final del archivo (encrypt-then-MAC; la clave MAC se deriva por separado de la misma frase de contraseña). `restore.sh` verifica la etiqueta en tiempo constante antes de descifrar nada y rechaza un archivo alterado o una frase de contraseña errónea. Un archivo creado antes de que se añadieran las etiquetas solo se restaura con `BACKUP_ALLOW_UNSEALED=1`, con una advertencia de que su integridad no está verificada.

- Esta frase de contraseña **no debe** ser `SECRETS_ENCRYPTION_KEY`
- Los archivos de copia de seguridad se escriben con modo `0600` en `BACKUP_DIR` (por defecto `./backups`, modo `0700`)
- `--no-encrypt` existe solo para depuración en laboratorios aislados; no lo uses en producción
- Opcionalmente, copia el archivo `.tar.gz.enc` a una ubicación externa que controles (`BACKUP_OFFSITE_RSYNC`)

El texto cifrado de los secretos del vault se cifra *de nuevo* dentro del archivo. Eso es defensa en profundidad, no un sustituto de la clave maestra.

## Retención

`backup.sh` elimina los archivos con más de `BACKUP_RETENTION_DAYS` días de antigüedad (por defecto 90) y después conserva solo los `BACKUP_KEEP_COUNT` más recientes (por defecto 14).

Elige valores que se ajusten a tu clasificación según el 7/2024 (VI. 24.) MK rendelet / la política de la organización. Un punto de partida que usan muchos operadores:

- 14 copias diarias in situ
- 4 copias semanales externas
- 6 copias mensuales externas

El script implementa un límite sencillo por días/número de copias, de modo que un calendario GFS completo puede residir en tu producto de copias de seguridad (Veeam, Borg, restic) que envuelva estos archivos. No reduzcas la retención para superar una comprobación de uso de disco.

## Copia externa

Establece `BACKUP_OFFSITE_RSYNC` con una segunda máquina o clúster (ejemplo: `backup@dr.example.org:/var/backups/agentplaybooks/`). `backup.sh` ejecuta `rsync -a` tras un cifrado correcto.

Sigue un patrón 3-2-1: tres copias, dos soportes, una externa. Los volúmenes compose del host principal **no** son una copia externa.

## Orientación sobre RPO / RTO

Estos son objetivos iniciales para una instancia on-prem. Endurécelos si tu clase de seguridad, tu IBF o tu contrato así lo indican.

| Métrica | Significado | Cómo ayuda este repositorio |
| --- | --- | --- |
| **RPO** (objetivo de punto de recuperación) | Pérdida de datos máxima aceptable | Igual al intervalo de copia de seguridad. Copias diarias ⇒ RPO ≤ 24 h. Cada hora ⇒ RPO ≤ 1 h |
| **RTO** (objetivo de tiempo de recuperación) | Tiempo de inactividad máximo aceptable | Tiempo real de `restore.sh` en una máquina vacía, impreso como `RTO_SECONDS` |

Registra el `RTO_SECONDS` de cada simulacro de restauración (registros de CI y tu carpeta del BCP). Si el RTO medido supera el objetivo, la solución es operativa (discos más rápidos, warm standby, base de datos más pequeña) — no un cambio que debilite la auditoría o las pruebas.

Un primer objetivo razonable para una instancia on-prem de clase sustancial: **RPO ≤ 24 h, RTO ≤ 4 h**. La clase alta suele necesitar un par más estricto y un warm standby documentado.

## Procedimiento de restauración (máquina vacía)

1. Instala Docker y clona este repositorio (o copia los archivos compose y los scripts).
2. Restaura **`SECRETS_ENCRYPTION_KEY`** desde el almacén de secretos separado en el entorno de la aplicación. No te saltes este paso.
3. Restaura **`BACKUP_ENCRYPTION_PASSPHRASE`** para que el archivo pueda descifrarse.
4. Copia el `.tar.gz.enc` más reciente desde la ubicación externa a la máquina.
5. Inicia un plano de datos vacío:

   ```bash
   docker compose -f scripts/self-host/compose.yml down -v
   docker compose -f scripts/self-host/compose.yml up -d
   ```

   Para el Supabase autoalojado oficial, inicia en su lugar ese stack con **volúmenes nuevos**, y apunta `COMPOSE_FILE` / `DB_SERVICE` / `STORAGE_SERVICE` a él.

6. Restaura:

   ```bash
   export BACKUP_ENCRYPTION_PASSPHRASE=…
   export SECRETS_ENCRYPTION_KEY=…
   ./scripts/self-host/restore.sh --archive backups/agentplaybooks-backup-YYYYMMDDTHHMMSSZ.tar.gz.enc
   ```

7. Inicia (o reconstruye) la aplicación a partir del `docker-compose.yml` de la raíz, con los mismos valores `NEXT_PUBLIC_SUPABASE_*` que el navegador puede alcanzar y con `SECRETS_ENCRYPTION_KEY` establecida.
8. Verifica:
   - Un playbook que existía antes del incidente sigue cargándose
   - Un secreto del vault se descifra (revelación o `use_secret` con un valor de prueba conocido)
   - El número de filas de `audit_logs` es al menos el anterior al incidente
   - Si el comando de verificación de la cadena de hash de auditoría existe en esta revisión, ejecútalo
9. Anota el `RTO_SECONDS` impreso en el registro del simulacro.

`restore.sh` **elimina y vuelve a crear** la base de datos de destino. No lo apuntes a una instancia en vivo que todavía necesites.

## Scripts

| Script | Propósito |
| --- | --- |
| `scripts/self-host/backup.sh` | Volcar Postgres + almacenamiento + configuración censurada; cifrar; retener; rsync externo opcional |
| `scripts/self-host/restore.sh` | Descifrar, volver a crear la base de datos, restaurar el volcado y el almacenamiento; imprimir el RTO |
| `scripts/self-host/restore-drill.sh` | Simulacro en máquina vacía usado en CI |
| `scripts/self-host/compose.yml` | Postgres 17 + volumen de almacenamiento, que se usa cuando no ejecutas el stack Docker completo de Supabase |
| `scripts/self-host/backup.env.example` | Plantilla de entorno (nunca hagas commit de una copia rellenada) |

```bash
# Backup (from the repository root)
set -a; . /etc/agentplaybooks/backup.env; set +a
./scripts/self-host/backup.sh

# Restore onto empty volumes
./scripts/self-host/restore.sh --archive backups/agentplaybooks-backup-….tar.gz.enc

# Automated drill (also run by CI)
./scripts/self-host/restore-drill.sh
```

Apunta los mismos scripts a un proyecto compose oficial de Supabase:

```bash
export COMPOSE_FILE=/opt/supabase/docker/docker-compose.yml
export COMPOSE_PROJECT_NAME=supabase
export DB_SERVICE=db
export STORAGE_SERVICE=storage
export STORAGE_PATH=/var/lib/storage
```

## Simulacro de restauración

El simulacro:

1. Inicia `scripts/self-host/compose.yml`
2. Aplica `supabase/schema.sql`
3. Inserta un playbook, un secreto AES-256-GCM, tres filas de `audit_logs` y un objeto de almacenamiento
4. Ejecuta `backup.sh`
5. `docker compose down -v` (los volúmenes deben desaparecer)
6. Inicia un stack nuevo y ejecuta `restore.sh`
7. Comprueba: el secreto se descifra al mismo texto plano, el nombre/GUID del playbook coinciden, el número de filas de `audit_logs` no cambia, el objeto de almacenamiento coincide
8. Si existe un comando de verificación de la cadena de hash de auditoría (`npm run audit:chain`, `scripts/verify-audit-chain.sh` o `scripts/verify-audit-hash-chain.ts`), lo ejecuta; si no, imprime un aviso y continúa
9. Imprime `RTO_SECONDS`

CI: `.github/workflows/self-host-restore-drill.yml` (pull request y `main` cuando cambian estos archivos, además de una programación semanal).


## Salvaguardas de restauración auditadas (2026-10-25)

Requiere Python 3.12+ en el host de copia de seguridad/restauración. Antes de sustituir cualquier base de datos,
la restauración valida el manifiesto, las sumas de comprobación de los componentes y las rutas de los miembros del archivo.
Las sumas de comprobación detectan la corrupción; no autentican un archivo procedente de una fuente
no fiable. Guarda los archivos cifrados en un almacenamiento con control de acceso.

Los permisos (grants) de la base de datos se restauran (sin `--no-acl`). Aprovisiona primero todos los roles de PostgreSQL
referenciados en el clúster de destino; las definiciones de roles del clúster no forman parte de
pg_dump. El simulacro verifica un playbook privado como service_role tras la restauración.

Un almacenamiento de objetos no disponible hace fallar la copia de seguridad/restauración. `backup.sh --skip-storage` es una
copia de seguridad explícita solo de la base de datos y registra el almacenamiento como excluido. No puede recuperar
objetos. Pausa las escrituras de la aplicación y del almacenamiento durante una copia de seguridad completa para obtener una
instantánea coherente de la base de datos y los objetos; los dos componentes no se capturan de forma atómica.

Los inventarios de configuración contienen solo nombres de variables de entorno; se omiten todos los valores, comentarios
y continuaciones. Los archivos Compose/TOML en vivo pueden contener credenciales en línea
y nunca se copian. Conserva la configuración del despliegue, los roles del clúster, la clave maestra
y las demás credenciales por separado en el almacén de configuración protegido del operador.
