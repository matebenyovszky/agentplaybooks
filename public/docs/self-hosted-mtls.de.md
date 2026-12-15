---
title: Selbst gehostetes mTLS für Secret-Clients
---

# Selbst gehostetes mTLS für Secret-Clients

Das gehostete AgentPlaybooks authentifiziert Zertifikat-Clients aus dem
vertrauenswürdigen TLS-Kontext von Cloudflare. Selbst gehostete Docker-, Node-
und lokale Installationen haben diesen Kontext nicht, daher schlägt der
Zertifikatsmodus dort sicher fehl (fail-closed), es sei denn, ein TLS-Terminator
vor der App prüft das Client-Zertifikat und leitet die Identität weiter.

Die Authentifizierung per API-Key bleibt unverändert. Eine fehlgeschlagene
mTLS-Prüfung fällt nie auf einen Bearer-Key zurück.

## Umgebungsvariablen

| Variable | Standard | Beschreibung |
|----------|---------|-------------|
| `MTLS_MODE` | `cloudflare` | `cloudflare` (Produktionsstandard), `proxy` (vertrauenswürdiger Terminator) oder `off`. Unbekannte Werte schlagen sicher fehl. |
| `MTLS_PROXY_FINGERPRINT_HEADER` | nicht gesetzt | Anfrage-Header, den der Proxy nach der Prüfung setzt. Im `proxy`-Modus erforderlich. |
| `MTLS_PROXY_VERIFY_HEADER` | nicht gesetzt | Im Proxy-Modus erforderlich. Der Header muss `SUCCESS` sein, sonst wird die Anfrage abgelehnt. |
| `MTLS_TRUSTED_PROXIES` | nicht gesetzt | Kommagetrennte IPs oder CIDRs des TLS-Terminators. Im `proxy`-Modus erforderlich. Leere oder ungültige Einträge schlagen sicher fehl. |

`MTLS_MODE=cloudflare` ist der Produktionsstandard, damit bestehende
Cloudflare-Deployments unverändert bleiben. Aktivieren Sie `proxy` nicht auf der
öffentlichen gehosteten Instanz.

Der Origin bildet den SHA-256-Hash des Zertifikats-DER, passend zu
`openssl x509 -noout -fingerprint -sha256`. Der Fingerprint-Header kann sein:

- 64 Hexadezimalzeichen, mit oder ohne Doppelpunkte, in beliebiger Schreibweise
- das PEM (oder URI-maskierte PEM) des geprüften Client-Zertifikats

Das standardmäßige nginx-`$ssl_client_fingerprint` ist SHA-1 und passt zu keiner
Registrierung. Leiten Sie stattdessen `$ssl_client_escaped_cert` weiter oder
verwenden Sie den SHA-256-Platzhalter von Caddy.

## Vertrauensmodell

Der Fingerprint ist kein Geheimnis; er ist öffentliche Metadaten. Der Nachweis
besteht darin, dass der **Proxy geprüft hat, dass der Client den passenden
privaten Schlüssel vorgelegt hat**, die Identitäts-Header anschließend
**überschrieben** und den privaten Proxy-Kanal mit `MTLS_PROXY_SHARED_SECRET`
authentifiziert hat. Der Proxy setzt `X-APB-Proxy-Address`, das gegen
`MTLS_TRUSTED_PROXIES` geprüft wird; X-Forwarded-For und Request.ip sind keine
Transportauthentifizierung.

1. Veröffentlichen Sie den Port der App nicht. Nur der Proxy sollte ihn erreichen können.
2. Der Proxy muss vom Client gelieferte Kopien der Fingerprint- und
   Verify-Header **entfernen / überschreiben**. Verwenden Sie `proxy_set_header` /
   `header_up` mit Werten aus der TLS-Sitzung, niemals `$http_x_ssl_client_fingerprint`.
3. Setzen Sie die Proxy-Adresse auf die Allowlist (`172.28.0.10/32` im Beispiel),
   nicht die gesamte Docker-Bridge. Ein Client, der sich direkt mit gefälschten
   Headern verbindet, wird abgelehnt.
4. Ein unbekannter `MTLS_MODE`, eine fehlende Allowlist, ein fehlender Name des
   Fingerprint-Headers, ein fehlgeschlagener Verify-Header oder ein ungeprüftes
   Zertifikat schlagen alle sicher fehl.

`ssl_verify_client optional` (nginx), Caddy `mode verify_if_given` und Traefik
`VerifyClientCertIfGiven` lassen Dashboard und API-Keys auf demselben Host
weiter funktionieren. Verwenden Sie `on` / `require_and_verify` /
`RequireAndVerifyClientCert` nur auf einem dedizierten Laufzeit-Hostnamen.

## Test-CA und Client-Zertifikat erzeugen

```bash
./deploy/self-host/generate-test-certs.sh
```

Das Skript schreibt `deploy/self-host/certs/` (CA, Server, Client) und gibt den
SHA-256-Fingerprint des Clients aus. Registrieren Sie diesen Fingerprint unter
**API Keys → Certificate access for applications**. Laden Sie niemals den
privaten Schlüssel hoch.

Entsprechende openssl-Befehle:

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

Ersetzen Sie die Test-CA vor dem Produktiveinsatz durch die CA Ihrer Organisation.

## Docker Compose (nginx)

```bash
./deploy/self-host/generate-test-certs.sh
export MTLS_PROXY_SHARED_SECRET="$(openssl rand -hex 32)"
docker compose -f deploy/self-host/docker-compose.mtls.yml up --build
```

Das Beispiel bindet nginx an `172.28.0.10` und die App an `172.28.0.20` in einem
internen Netzwerk, veröffentlicht nur `8443:443` und setzt:

```bash
MTLS_MODE=proxy
MTLS_PROXY_FINGERPRINT_HEADER=X-SSL-Client-Fingerprint
MTLS_PROXY_VERIFY_HEADER=X-SSL-Client-Verify
MTLS_TRUSTED_PROXIES=172.28.0.10/32
# MTLS_PROXY_SHARED_SECRET: same private random token in app and proxy (43–128 URL-safe characters)
```

Konfigurationen: `deploy/self-host/nginx/nginx.conf`, `caddy/Caddyfile`,
`traefik/traefik.yml`, `traefik/dynamic.yml`.

Smoke-Test des Laufzeit-Endpunkts (ersetzen Sie GUID und Namen):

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

`proxy_set_header` ersetzt den eingehenden Header. Verwenden Sie nicht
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

Der Fingerprint-Platzhalter von Caddy ist bereits SHA-256-Hex. Ein leerer
Fingerprint, wenn kein Client-Zertifikat vorgelegt wurde, schlägt weiterhin
sicher fehl.

## Traefik

Traefik hat keine Variable für einen SHA-256-Fingerprint. Übergeben Sie das
geprüfte PEM und lassen Sie `MTLS_PROXY_FINGERPRINT_HEADER` auf
`X-Forwarded-Tls-Client-Cert` zeigen.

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

`passTLSClientCert` überschreibt `X-Forwarded-Tls-Client-Cert`. Der statische
Verify-Header `SUCCESS` ist nur deshalb sicher, weil Traefik `clientAuth`
bereits angewendet hat; ohne diese Option wäre er ein offenes Relay.

## Python-Client

Die Anwendung legt ihr Zertifikat weiterhin per TLS gegenüber dem Proxy vor:

```sh
export AGENTPLAYBOOKS_URL=https://secrets.example.org
export AGENTPLAYBOOKS_PLAYBOOK_GUID=YOUR_GUID
export AGENTPLAYBOOKS_CLIENT_CERT_FILE=/secure/apb-client.crt
export AGENTPLAYBOOKS_CLIENT_KEY_FILE=/secure/apb-client.key
export AGENTPLAYBOOKS_CA_BUNDLE=/secure/ca.crt
```

Siehe [Python Secrets](./python-secrets.md) und das
[README des Pakets](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets).


## Konfiguration des Proxy-Kanals (2026-10-25)

`MTLS_PROXY_SHARED_SECRET` ist in der App und im TLS-Terminator erforderlich. Erzeugen Sie es einmalig mit `openssl rand -hex 32`; bewahren Sie es getrennt von den Client-Anmeldedaten auf. Senden Sie es niemals an Clients und nehmen Sie es nicht in Zugriffsprotokolle auf. Überschreiben Sie `X-APB-Proxy-Token` und `X-APB-Proxy-Address` bei jeder weitergeleiteten Anfrage. Halten Sie den Zugriff auf den Origin privat; verwenden Sie TLS für den Abschnitt vom Proxy zum Origin, wenn er über Hosts hinweg verläuft. Das nginx-Compose-Beispiel rendert nur diese Umgebungsvariable in seine Vorlage. Rendern Sie für Traefik `dynamic.yml` mit `envsubst '${MTLS_PROXY_SHARED_SECRET}'` in eine geschützte Datei, bevor Sie sie einbinden; wenden Sie die Middleware strip-client-cert vor pass-client-cert an. Verwenden Sie Caddy 2.10+ mit `verify_if_given` und `trust_pool file`. Eine reine IP-Allowlist oder ein weitergeleiteter IP-Header kann den Proxy in einem standardmäßigen Next.js-Request nicht authentifizieren.
