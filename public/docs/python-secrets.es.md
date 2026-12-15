---
title: Secretos en Python — Aplicaciones locales, Docker y CI
---

# Secretos de Python al iniciar la aplicación

El paquete de Python `agentplaybooks-secrets` carga las credenciales del vault directamente en la
memoria de la aplicación. Necesita Python 3.10+ y no tiene dependencias de tiempo de ejecución ni requiere
Node.js. Las aplicaciones existentes pueden conservar su configuración basada en `os.environ`:

```python
from apb_secrets import load_env
load_env(["DATABASE_URL", "SERVICE_API_KEY"])

# Import application settings and start the app after loading succeeds.
```

Las variables de entorno existentes tienen prioridad, incluidas las cadenas vacías. Cuando CI/CD ya
proporciona todas las variables seleccionadas, esta llamada no requiere credenciales de APBKS ni red.
Las variables que faltan se cargan en una sola solicitud; los fallos dejan el entorno sin cambios
y lanzan `SecretsError`. Se admiten nombres opcionales y asignaciones de nombres locales a nombres del vault.

## Instalación desde el código fuente

El paquete todavía no está publicado en PyPI. Desde el repositorio de AgentPlaybooks:

```sh
python -m pip install ./packages/python-secrets
```

Para producción, compila un wheel o fija un commit revisado del repositorio que contenga el
paquete. Consulta la [guía del paquete](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets)
para la instalación, la configuración y ejemplos ejecutables.

## API keys

Establece `AGENTPLAYBOOKS_PLAYBOOK_GUID` y proporciona una clave limitada al playbook con `secrets:read`
mediante `AGENTPLAYBOOKS_PLAYBOOK_KEY` o un `AGENTPLAYBOOKS_PLAYBOOK_KEY_FILE` montado.
La clave de gestión de la cuenta no es un sustituto. Habilita **Allow API Key Reveal** en
cada secreto que se use localmente; los secretos de solo proxy permanecen en el servidor.

## Certificados de cliente (mTLS)

Para la autenticación con certificado, establece estas rutas en lugar de una API key:

```text
AGENTPLAYBOOKS_CLIENT_CERT_FILE=/run/secrets/apb_client_cert
AGENTPLAYBOOKS_CLIENT_KEY_FILE=/run/secrets/apb_client_key
```

En el panel **API Keys** del playbook, abre **Certificate access for applications**.
Registra la huella digital SHA-256 del certificado de la aplicación, los nombres exactos de los secretos
permitidos y una caducidad de acceso opcional. El propio certificado también debe ser válido y
estar verificado por Cloudflare para el nombre de host de la API. El indicador de revelación existente se aplica
tanto al acceso en tiempo de ejecución con API key como con mTLS.

```sh
openssl x509 -in apb-client.crt -noout -fingerprint -sha256
```

Pega la huella digital hexadecimal que aparece después de `=`; nunca subas la clave privada. Usa un
certificado distinto para cada aplicación/entorno. La revocación en este panel
bloquea la siguiente carga, pero no puede eliminar las credenciales que ya tengan las aplicaciones en ejecución.
Rota los secretos del vault y reinicia los consumidores cuando los valores entregados anteriormente deban cambiar.

Los despliegues alojados toman la identidad únicamente del contexto TLS de confianza de Cloudflare/OpenNext
y nunca de las cabeceras `Client-Cert` / `Cf-Cert-*` enviadas por el cliente.
Los orígenes Node/Docker autoalojados habilitan los clientes con certificado con `MTLS_MODE=proxy`
detrás de nginx, Caddy o Traefik; consulta [mTLS autoalojado](./self-hosted-mtls.md).
Los clientes locales de Python y Docker pueden conectarse tanto a un despliegue de Cloudflare como a
ese terminador de confianza.

## Docker y CI existente

El paquete incluye ejemplos de Compose separados para API key y para mTLS. Las credenciales se
montan en tiempo de ejecución en `/run/secrets`, no se incluyen en la imagen. Los secretos de archivo de Compose
usan montajes bind del host; protege los archivos de origen y da al usuario de la aplicación
acceso de lectura. El mismo cargador funciona en una estación de trabajo con rutas de archivo protegidas normales.

Si conservas `load_dotenv()` durante la migración, ejecútalo antes de `load_env()` para preservar
la precedencia local. Usa `override=True` solo cuando quieras sustituir deliberadamente valores
de entorno existentes. Elimina los secretos migrados de `.env` después de cambiar los consumidores.

Llama al cargador antes de importar los módulos que leen la configuración y antes de iniciar
hilos de trabajo. Los procesos hijos heredan los valores de entorno. Para un valor
que solo deba permanecer en Python:

```python
from apb_secrets import SecretsClient

vault = SecretsClient.from_env()
password = vault.get("DB_PASSWORD")
# Pass password directly to the existing database driver or SDK.
```

Las conexiones SQL siguen siendo conexiones directas a través del controlador de base de datos habitual.
El proxy HTTP de APBKS no transporta tráfico SQL nativo. La carga al iniciar no tiene
actualización automática ni caché en disco; la rotación afecta a la siguiente carga o reinicio.

## Despliegue en el servidor

Aplica la migración `secret_clients` mediante el despliegue de Supabase existente
y luego despliega la API de tiempo de ejecución. A partir de ahí ya se puede usar el modo API key. Para mTLS en Cloudflare,
habilita la verificación de certificados de cliente en el nombre de host de la API elegido, registra la
identidad de cada aplicación y prueba desde su entorno de ejecución real. Para Docker/local, establece
`MTLS_MODE=proxy` detrás de un terminador como en [mTLS autoalojado](./self-hosted-mtls.md).
No es necesario forzar el tráfico existente del navegador y de API key detrás de una
regla solo mTLS.

Endpoint de tiempo de ejecución: `POST /api/playbooks/:guid/secrets/resolve`, con `names`, `optional_names`
opcional y `auth_mode` (`api_key` o `mtls`). Se aceptan como máximo 100 nombres
distintos. Si tiene éxito, devuelve `values` y `missing_optional`; si falla, no devuelve
ningún valor secreto. Un nombre opcional tolera la ausencia, nunca un fallo de autorización.

Gestión solo para el propietario: `GET/POST /api/playbooks/:guid/secret-clients` y
`DELETE /api/playbooks/:guid/secret-clients/:id`. El registro acepta `name`,
`certificate_sha256`, `secret_names` y `expires_at` opcional. Las API keys y los
clientes con certificado no pueden inscribirse a sí mismos. El registro es exclusivo del rol de servicio
con RLS; los eventos de auditoría conservan los nombres y la identidad, nunca los valores.

La [guía completa del paquete y los ejemplos](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets)
incluyen la lista de comprobación del despliegue, los comandos de Docker y las limitaciones.
