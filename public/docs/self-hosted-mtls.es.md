---
title: mTLS autoalojado para clientes de secretos
---

# mTLS autoalojado para clientes de secretos

AgentPlaybooks alojado autentica a los clientes con certificado a partir del
contexto TLS de confianza de Cloudflare. Las instalaciones autoalojadas con Docker, Node y
las locales no tienen ese contexto, así que allí el modo de certificado se cierra ante fallos (fail-closed),
salvo que un terminador TLS delante de la aplicación verifique el certificado del cliente y
reenvíe la identidad.

La autenticación con API key no cambia. Una comprobación mTLS fallida nunca recurre a
una clave bearer.

## Variables de entorno

| Variable | Valor predeterminado | Descripción |
|----------|---------|-------------|
| `MTLS_MODE` | `cloudflare` | `cloudflare` (valor predeterminado en producción), `proxy` (terminador de confianza) u `off`. Los valores desconocidos se cierran ante fallos. |
| `MTLS_PROXY_FINGERPRINT_HEADER` | sin definir | Cabecera de la solicitud que el proxy establece tras la verificación. Obligatoria en modo `proxy`. |
| `MTLS_PROXY_VERIFY_HEADER` | sin definir | Obligatoria en modo proxy. La cabecera debe ser igual a `SUCCESS`; de lo contrario, la solicitud se rechaza. |
| `MTLS_TRUSTED_PROXIES` | sin definir | IPs o CIDR del terminador TLS, separados por comas. Obligatoria en modo `proxy`. Las entradas vacías o no válidas se cierran ante fallos. |

`MTLS_MODE=cloudflare` es el valor predeterminado en producción, para que los despliegues
existentes en Cloudflare no cambien. No habilites `proxy` en la instancia alojada
pública.

El origen calcula el hash SHA-256 del DER del certificado, coincidiendo con
`openssl x509 -noout -fingerprint -sha256`. La cabecera de la huella digital puede ser:

- 64 caracteres hexadecimales, con o sin dos puntos, en mayúsculas o minúsculas
- el PEM (o el PEM con escape URI) del certificado de cliente verificado

La variable `$ssl_client_fingerprint` de nginx estándar es SHA-1 y no coincidirá con un
registro. Reenvía `$ssl_client_escaped_cert` en su lugar, o usa el marcador de posición
SHA-256 de Caddy.

## Modelo de confianza

La huella digital no es un secreto; es metadato público. La prueba es que el
**proxy verificó que el cliente presentó la clave privada correspondiente**, después
**sobrescribió** las cabeceras de identidad y autenticó el canal privado del proxy con `MTLS_PROXY_SHARED_SECRET`.
El proxy estampa `X-APB-Proxy-Address`, que se comprueba contra `MTLS_TRUSTED_PROXIES`;
X-Forwarded-For y Request.ip no son autenticación de transporte.

1. No publiques el puerto de la aplicación. Solo el proxy debe poder alcanzarlo.
2. El proxy debe **eliminar / sobrescribir** las copias de las cabeceras de huella digital
   y de verificación enviadas por el cliente. Usa `proxy_set_header` / `header_up` con valores de la
   sesión TLS, nunca `$http_x_ssl_client_fingerprint`.
3. Incluye en la lista de permitidos la dirección del proxy (`172.28.0.10/32` en el ejemplo), no todo el
   bridge de Docker. Un cliente que se conecte directamente con cabeceras falsificadas es rechazado.
4. Un `MTLS_MODE` desconocido, una lista de permitidos ausente, un nombre de cabecera de huella digital ausente,
   una cabecera de verificación fallida o un certificado no verificado se cierran ante fallos.

`ssl_verify_client optional` (nginx), `mode verify_if_given` de Caddy y
`VerifyClientCertIfGiven` de Traefik mantienen el panel y las API keys funcionando en el mismo
host. Usa `on` / `require_and_verify` / `RequireAndVerifyClientCert` solo en un
nombre de host de runtime dedicado.

## Genera una CA de prueba y un certificado de cliente

```bash
./deploy/self-host/generate-test-certs.sh
```

El script escribe `deploy/self-host/certs/` (CA, servidor, cliente) e imprime la
huella digital SHA-256 del cliente. Registra esa huella digital en **API Keys →
Certificate access for applications**. Nunca subas la clave privada.

Equivalente con openssl:

```bash
openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.crt -days 3650 -subj "/CN=AgentPlaybooks test CA"
openssl req -newkey rsa:2048 -nodes -keyout server.key -out server.csr -subj "/CN=localhost"
openssl x509 -req -in server.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out server.crt -days 3650 \
  -extfile <(printf "subjectAltName=DNS:localhost,IP:127.0.0.1\nextendedKeyUsage=serverAuth\n")
openssl req -newkey rsa:2048 -nodes -keyout client.key -out client.csr -subj "/CN=apb-secret-client"
openssl x509 -req -in client.csr -CA ca.crt -CAkey ca.key -CAcreateserial -out client.crt -days 3650 \
  -extfile <(printf "extendedKeyUsage=clientAuth\n")
openssl x509 -in client.crt -noout -fingerprint -sha256
```

Sustituye la CA de prueba por la CA de tu organización antes de pasar a producción.

## Docker Compose (nginx)

```bash
./deploy/self-host/generate-test-certs.sh
export MTLS_PROXY_SHARED_SECRET="$(openssl rand -hex 32)"
docker compose -f deploy/self-host/docker-compose.mtls.yml up --build
```

El ejemplo vincula nginx a `172.28.0.10` y la aplicación a `172.28.0.20` en una
red interna, publica solo `8443:443` y establece:

```bash
MTLS_MODE=proxy
MTLS_PROXY_FINGERPRINT_HEADER=X-SSL-Client-Fingerprint
MTLS_PROXY_VERIFY_HEADER=X-SSL-Client-Verify
MTLS_TRUSTED_PROXIES=172.28.0.10/32
# MTLS_PROXY_SHARED_SECRET: same private random token in app and proxy (43–128 URL-safe characters)
```

Configuraciones: `deploy/self-host/nginx/nginx.conf`, `caddy/Caddyfile`,
`traefik/traefik.yml`, `traefik/dynamic.yml`.

Haz una prueba rápida del endpoint de runtime (sustituye el GUID y los nombres):

```bash
curl --cacert deploy/self-host/certs/ca.crt \
  --cert deploy/self-host/certs/client.crt \
  --key deploy/self-host/certs/client.key \
  --resolve localhost:8443:127.0.0.1 \
  -H "Content-Type: application/json" \
  -d '{"names":["DATABASE_URL"],"auth_mode":"mtls"}' \
  https://localhost:8443/api/playbooks/GUID/secrets/resolve
```

## nginx

```nginx
ssl_client_certificate /etc/nginx/certs/ca.crt;
ssl_verify_client optional;
ssl_verify_depth 2;

location / {
    proxy_pass http://app:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
    proxy_set_header X-SSL-Client-Verify $ssl_client_verify;
    proxy_set_header X-SSL-Client-Fingerprint $ssl_client_escaped_cert;
    proxy_set_header X-APB-Proxy-Token "${MTLS_PROXY_SHARED_SECRET}";
    proxy_set_header X-APB-Proxy-Address $server_addr;
}
```

`proxy_set_header` sustituye la cabecera entrante. No uses
`$http_x_ssl_client_fingerprint`.

## Caddy

```caddy
example.org {
	tls /certs/server.crt /certs/server.key {
		client_auth {
			mode verify_if_given
			trust_pool file /certs/ca.crt
		}
	}
	reverse_proxy app:3000 {
		header_up X-SSL-Client-Fingerprint {http.request.tls.client.fingerprint}
		header_up X-SSL-Client-Verify SUCCESS
		header_up X-APB-Proxy-Token {$MTLS_PROXY_SHARED_SECRET}
		header_up X-APB-Proxy-Address 172.28.0.10
	}
}
```

El marcador de posición de huella digital de Caddy ya es hexadecimal SHA-256. Una huella digital vacía cuando
no se presentó ningún certificado de cliente sigue cerrándose ante fallos.

## Traefik

Traefik no tiene ninguna variable de huella digital SHA-256. Pasa el PEM verificado y apunta
`MTLS_PROXY_FINGERPRINT_HEADER` a `X-Forwarded-Tls-Client-Cert`.

```yaml
tls:
  options:
    mtls:
      clientAuth:
        caFiles:
          - /certs/ca.crt
        clientAuthType: VerifyClientCertIfGiven

http:
  middlewares:
    pass-client-cert:
      passTLSClientCert:
        pem: true
    mtls-verify:
      headers:
        customRequestHeaders:
          X-SSL-Client-Verify: "SUCCESS"
```

```bash
MTLS_PROXY_FINGERPRINT_HEADER=X-Forwarded-Tls-Client-Cert
MTLS_PROXY_VERIFY_HEADER=X-SSL-Client-Verify
```

`passTLSClientCert` sobrescribe `X-Forwarded-Tls-Client-Cert`. La cabecera de verificación
estática `SUCCESS` solo es segura porque Traefik ya ha aplicado
`clientAuth`; sin esa opción sería un relay abierto.

## Cliente Python

La aplicación sigue presentando su certificado al proxy a través de TLS:

```sh
export AGENTPLAYBOOKS_URL=https://secrets.example.org
export AGENTPLAYBOOKS_PLAYBOOK_GUID=YOUR_GUID
export AGENTPLAYBOOKS_CLIENT_CERT_FILE=/secure/apb-client.crt
export AGENTPLAYBOOKS_CLIENT_KEY_FILE=/secure/apb-client.key
export AGENTPLAYBOOKS_CA_BUNDLE=/secure/ca.crt
```

Consulta [Python Secrets](./python-secrets.md) y el
[README del paquete](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets).


## Configuración del canal del proxy (2026-10-25)

`MTLS_PROXY_SHARED_SECRET` es obligatorio en la aplicación y en el terminador TLS. Genéralo una sola vez con `openssl rand -hex 32`; guárdalo por separado de las credenciales de los clientes. Nunca lo envíes a los clientes ni lo incluyas en los registros de acceso. Sobrescribe `X-APB-Proxy-Token` y `X-APB-Proxy-Address` en cada solicitud reenviada. Mantén privado el acceso al origen; usa TLS para el salto del proxy al origen entre hosts. El ejemplo de compose de nginx solo renderiza esta variable de entorno en su plantilla. Para Traefik, renderiza `dynamic.yml` con `envsubst '${MTLS_PROXY_SHARED_SECRET}'` en un archivo protegido antes de montarlo; aplica el middleware strip-client-cert antes de pass-client-cert. Usa Caddy 2.10+ con `verify_if_given` y `trust_pool file`. Una lista de permitidos de IP sin más o una cabecera de IP reenviada no pueden autenticar el proxy en una Request estándar de Next.js.
