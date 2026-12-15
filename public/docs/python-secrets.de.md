---
title: Python-Secrets — lokale Apps, Docker und CI
---

# Python-Secrets beim Anwendungsstart

Das Python-Paket `agentplaybooks-secrets` lädt Vault-Zugangsdaten direkt in den
Anwendungsspeicher. Es benötigt Python 3.10+ und hat weder Laufzeitabhängigkeiten noch eine Node.js-Anforderung.
Bestehende Anwendungen können ihre `os.environ`-Konfiguration beibehalten:

```python
from apb_secrets import load_env
load_env(["DATABASE_URL", "SERVICE_API_KEY"])

# Import application settings and start the app after loading succeeds.
```

Vorhandene Umgebungsvariablen haben Vorrang, auch leere Strings. Wenn CI/CD bereits
alle ausgewählten Variablen bereitstellt, benötigt dieser Aufruf weder APBKS-Zugangsdaten noch Netzwerk.
Fehlende Variablen werden in einer Anfrage geladen; bei Fehlern bleibt die Umgebung unverändert
und es wird `SecretsError` ausgelöst. Optionale Namen und Zuordnungen lokaler Namen zu Vault-Namen werden unterstützt.

## Aus dem Quellcode installieren

Das Paket ist noch nicht auf PyPI veröffentlicht. Aus dem AgentPlaybooks-Repository:

```sh
python -m pip install ./packages/python-secrets
```

Für die Produktion bauen Sie ein Wheel oder pinnen Sie einen geprüften Repository-Commit, der das
Paket enthält. Installation, Konfiguration und lauffähige Beispiele finden Sie im [Paket-Leitfaden](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets).

## API-Keys

Setzen Sie `AGENTPLAYBOOKS_PLAYBOOK_GUID` und stellen Sie einen playbookbezogenen Key mit `secrets:read`
über `AGENTPLAYBOOKS_PLAYBOOK_KEY` oder eine eingebundene `AGENTPLAYBOOKS_PLAYBOOK_KEY_FILE` bereit.
Der Kontoverwaltungsschlüssel ist kein Ersatz dafür. Aktivieren Sie **Allow API Key Reveal** für
jedes lokal verwendete Secret; reine Proxy-Secrets bleiben serverseitig.

## Client-Zertifikate (mTLS)

Für die Zertifikatsauthentifizierung setzen Sie statt eines API-Keys diese Pfade:

```text
AGENTPLAYBOOKS_CLIENT_CERT_FILE=/run/secrets/apb_client_cert
AGENTPLAYBOOKS_CLIENT_KEY_FILE=/run/secrets/apb_client_key
```

Öffnen Sie im Bereich **API Keys** des Playbooks **Certificate access for applications**.
Registrieren Sie den SHA-256-Fingerabdruck des Anwendungszertifikats, die genauen erlaubten Secret-Namen
und ein optionales Zugriffsablaufdatum. Das Zertifikat selbst muss außerdem gültig sein und
von Cloudflare für den API-Hostnamen verifiziert werden. Das vorhandene Reveal-Flag gilt sowohl
für den Laufzeitzugriff per API-Key als auch per mTLS.

```sh
openssl x509 -in apb-client.crt -noout -fingerprint -sha256
```

Fügen Sie den hexadezimalen Fingerabdruck nach `=` ein; laden Sie niemals den privaten Schlüssel hoch. Verwenden Sie
für jede Anwendung/Umgebung ein eigenes Zertifikat. Ein Widerruf in diesem Bereich
blockiert das nächste Laden, kann aber Zugangsdaten, die laufende Apps bereits halten, nicht entfernen.
Rotieren Sie Vault-Secrets und starten Sie die Verbraucher neu, wenn sich zuvor ausgelieferte Werte ändern müssen.

Gehostete Deployments übernehmen die Identität ausschließlich aus dem vertrauenswürdigen TLS-Kontext
von Cloudflare/OpenNext und niemals aus vom Client gesendeten `Client-Cert`- / `Cf-Cert-*`-Headern.
Selbst gehostete Node/Docker-Origins aktivieren Zertifikat-Clients mit `MTLS_MODE=proxy`
hinter nginx, Caddy oder Traefik – siehe [Self-hosted mTLS](./self-hosted-mtls.md).
Lokale Python- und Docker-Clients können sich entweder mit einem Cloudflare-Deployment oder
mit diesem vertrauenswürdigen Terminator verbinden.

## Docker und bestehende CI

Das Paket enthält getrennte Compose-Beispiele für API-Key und mTLS. Zugangsdaten werden
zur Laufzeit unter `/run/secrets` eingebunden, nicht in das Image aufgenommen. Compose-Datei-Secrets
verwenden Host-Bind-Mounts; schützen Sie die Quelldateien und geben Sie dem Anwendungsbenutzer
Lesezugriff. Derselbe Loader funktioniert auf einer Workstation mit gewöhnlichen geschützten Dateipfaden.

Wenn Sie `load_dotenv()` während der Migration beibehalten, führen Sie es vor `load_env()` aus, um die
lokale Vorrangregel zu wahren. Verwenden Sie `override=True` nur, wenn Sie vorhandene
Umgebungswerte bewusst ersetzen. Entfernen Sie migrierte Secrets aus `.env`, nachdem Sie die Verbraucher umgestellt haben.

Rufen Sie den Loader auf, bevor Sie Module importieren, die Einstellungen lesen, und bevor Sie
Worker-Threads starten. Umgebungswerte werden von Kindprozessen geerbt. Für einen Wert,
der nur in Python bleiben soll:

```python
from apb_secrets import SecretsClient

vault = SecretsClient.from_env()
password = vault.get("DB_PASSWORD")
# Pass password directly to the existing database driver or SDK.
```

SQL-Verbindungen bleiben direkte Verbindungen über den üblichen Datenbanktreiber.
Der HTTP-Proxy von APBKS transportiert keinen nativen SQL-Verkehr. Das Laden beim Start hat keine
automatische Aktualisierung und keinen Festplatten-Cache; eine Rotation wirkt sich beim nächsten Laden/Neustart aus.

## Server-Rollout

Wenden Sie die Migration `secret_clients` über das bestehende Supabase-Deployment an
und deployen Sie anschließend die Laufzeit-API. Der API-Key-Modus kann dann verwendet werden. Für mTLS auf Cloudflare
aktivieren Sie die Client-Zertifikatsprüfung auf dem gewählten API-Hostnamen, registrieren Sie jede
Anwendungsidentität und testen Sie aus deren tatsächlicher Laufzeitumgebung. Für Docker/lokal setzen Sie
`MTLS_MODE=proxy` hinter einem Terminator wie in [Self-hosted mTLS](./self-hosted-mtls.md).
Bestehender Browser- und API-Key-Verkehr muss nicht hinter eine
reine mTLS-Regel gezwungen werden.

Laufzeit-Endpunkt: `POST /api/playbooks/:guid/secrets/resolve`, mit `names`, optional
`optional_names` und `auth_mode` (`api_key` oder `mtls`). Es werden höchstens 100 verschiedene Namen
akzeptiert. Bei Erfolg werden `values` und `missing_optional` zurückgegeben; bei einem Fehler werden keine
Secret-Werte zurückgegeben. Ein optionaler Name toleriert das Fehlen, niemals einen Autorisierungsfehler.

Verwaltung nur durch den Eigentümer: `GET/POST /api/playbooks/:guid/secret-clients` und
`DELETE /api/playbooks/:guid/secret-clients/:id`. Die Registrierung akzeptiert `name`,
`certificate_sha256`, `secret_names` und optional `expires_at`. API-Keys und
Zertifikat-Clients können sich nicht selbst registrieren. Die Registry ist nur für die Service-Rolle zugänglich
und durch RLS geschützt; Audit-Ereignisse speichern Namen und Identität, niemals Werte.

Der vollständige [Paket-Leitfaden mit Beispielen](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets)
enthält die Rollout-Checkliste, Docker-Befehle und Einschränkungen.
