# Self-Hosting-Leitfaden

Betreiben Sie AgentPlaybooks auf Ihrer eigenen Infrastruktur.

> ## Aktuelle Einschränkungen — bitte zuerst lesen
>
> *Zuletzt geprüft: 2026-10-01.*
>
> **1. Beginnen Sie ein neues Projekt mit `supabase/schema.sql`, nicht mit
> `supabase/migrations/`.** Der Migrationsordner ist rein inkrementell — er
> enthält kein `CREATE TABLE` für die Kerntabellen und hat es nie enthalten,
> daher schlägt seine Anwendung auf eine leere Datenbank bereits bei der ersten
> Anweisung fehl. `supabase/schema.sql` ist ein Snapshot des gesamten aktuellen
> Schemas und alles, was ein neues Projekt braucht; die Migrationen sind die
> fortlaufende Historie ab diesem Snapshot.
>
> Datenbanken, die aus einer `schema.sql` von vor Oktober 2026 initialisiert
> wurden, fehlen die Objekte der Memory-Historie (`memory_entries`,
> `memory_history`, `memory_at`, `is_archived`), und die Memory-Suche schlägt
> auf ihnen fehl. Wenden Sie
> `20260911042912_memory_time_and_history.sql` und danach
> `20260913173449_harden_public_functions.sql` an, wenn
> `select to_regclass('public.memory_entries')` null zurückgibt.
>
> **2. „Selbst gehostet“ bedeutet, Ihr eigenes Supabase zu betreiben, nicht nur
> Ihr eigenes Postgres.** Jede API-Route fragt die Supabase Data API ab, und die
> Anmeldung läuft über Supabase Auth, daher reicht ein reiner PostgreSQL-Server
> nicht aus. Für ein On-Premises-Deployment betreiben Sie den
> [selbst gehosteten Supabase-Stack](https://supabase.com/docs/guides/self-hosting/docker)
> und lassen `NEXT_PUBLIC_SUPABASE_URL` darauf zeigen. Die Anwendung benötigt
> keine Änderungen.
>
> **3. Ein reiner PostgreSQL-Container genügt nicht.** `docker-compose.yml`
> enthielt früher einen; er wurde entfernt, weil die Anwendung ihn nie
> abgefragt hat, und sein Init-Schritt speiste Supabase-Migrationen, die
> `auth.uid()` aufrufen, in ein unverändertes `postgres:16-alpine` ein, was mit
> einem Fehler abbricht. Betreiben Sie stattdessen den vollständigen
> Supabase-Stack.

## Voraussetzungen

- Node.js 20+
- Ein Supabase-Projekt (die kostenlose Stufe genügt)
- Ein Cloudflare-Konto (die kostenlose Stufe genügt)
- Git

## Option 1: Cloudflare Pages (empfohlen)

Der einfachste Weg, AgentPlaybooks selbst zu hosten.

### Schritt 1: Repository forken

Forken Sie [github.com/matebenyovszky/agentplaybooks](https://github.com/matebenyovszky/agentplaybooks) in Ihr Konto.

### Schritt 2: Supabase-Projekt erstellen

1. Gehen Sie zu [supabase.com](https://supabase.com) und erstellen Sie ein neues Projekt
2. Notieren Sie Ihre Projekt-URL und den Anon-Key unter Settings > API
3. Initialisieren Sie eine neue Datenbank aus `supabase/schema.sql`. Wenden Sie
   bei einem bestehenden Deployment nur Migrationen an, die neuer sind als sein
   aktuelles Schema. Die API für portable Backups benötigt
   `20260922213700_portable_playbook_snapshots.sql`, bevor die neue CLI
   veröffentlicht oder für `push` verwendet wird:

```bash
# Fresh Supabase project: run supabase/schema.sql in the SQL editor.
# Existing project: apply the pending forward migration(s), then deploy the API.
```

### Schritt 3: Mit Cloudflare Pages verbinden

1. Gehen Sie zum [Cloudflare Dashboard](https://dash.cloudflare.com)
2. Navigieren Sie zu **Workers & Pages**
3. Klicken Sie auf **Create application** > **Pages** > **Connect to Git**
4. Wählen Sie Ihr geforktes Repository aus
5. Konfigurieren Sie die Build-Einstellungen:

| Einstellung | Wert |
|---------|-------|
| Framework-Preset | Next.js |
| Build-Befehl | `npm run build:worker` |
| Build-Ausgabeverzeichnis | `.open-next` |

6. Fügen Sie Umgebungsvariablen hinzu:

| Variable | Wert |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Ihre Supabase-URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ihr Supabase-Anon-Key |
| `SUPABASE_SERVICE_ROLE_KEY` | Ihr Supabase-Service-Role-Key |

7. Deployen!

### Schritt 4: Anmeldeanbieter konfigurieren

Im Supabase Dashboard > Authentication > Providers:

1. Aktivieren Sie Email/Password
2. (Optional) Konfigurieren Sie Google-, GitHub-, LinkedIn- (OIDC) oder Microsoft- (Azure) OAuth

Setzen Sie die Redirect-URLs auf `https://your-domain.pages.dev/*`

Die Anmeldeseite fragt Supabase Auth, welche Anbieter aktiviert sind (`/auth/v1/settings`), und zeigt nur diese an. Eine Instanz, die nur die E-Mail-Anmeldung anbietet, zeigt nur das E-Mail-Formular; eine, die nur Microsoft anbietet, zeigt nur die Microsoft-Schaltfläche. Wird die E-Mail-Anmeldung deaktiviert, verschwindet das E-Mail-Formular, und werden Registrierungen deaktiviert, verschwindet der Registrierungslink.

#### Microsoft Entra ID (selbst gehostetes Supabase)

Registrieren Sie in Microsoft Entra ID eine Webanwendung mit der Redirect-URI `https://<your-supabase-auth-host>/auth/v1/callback`, erstellen Sie ein Client-Secret, setzen Sie dann diese Werte im Supabase-Auth-Container (GoTrue) und starten Sie ihn neu:

```bash
GOTRUE_EXTERNAL_AZURE_ENABLED=true
GOTRUE_EXTERNAL_AZURE_CLIENT_ID=<application (client) id>
GOTRUE_EXTERNAL_AZURE_SECRET=<client secret value>
GOTRUE_EXTERNAL_AZURE_URL=https://login.microsoftonline.com/<tenant id>
GOTRUE_EXTERNAL_AZURE_REDIRECT_URI=https://<your-supabase-auth-host>/auth/v1/callback
```

Wenn Sie den Tenant in `GOTRUE_EXTERNAL_AZURE_URL` angeben, ist die Anmeldung auf Ihre Organisation beschränkt. Entra ID verlangt für alles außer localhost eine HTTPS-Redirect-URI, daher benötigt der Supabase-Auth-Endpunkt ein Zertifikat. Fügen Sie die URL Ihrer App zu `GOTRUE_URI_ALLOW_LIST` hinzu, damit die Anmeldung dorthin zurückkehren kann.

#### Desktop-Agents mit Single Sign-on (Hermes, CLI)

Dieselbe Entra-ID-Anmeldung kann Desktop-Agents bedienen, sodass niemand im Team mit einem `apb_`-Key hantieren muss. Der Agent meldet sich einmal im Browser bei Entra ID an (auf einem Entra-verbundenen Windows-Rechner erledigt Edge dies über die Windows-Anmeldung, ohne Rückfrage) und erneuert die Anmeldung danach im Hintergrund. Jede Erneuerung holt ein frisches Entra-ID-Token und tauscht es bei `POST /api/auth/entra` gegen eine kurzlebige Sitzung desselben Benutzers ein, die auch die Web-Anmeldung erzeugt. Der Agent sieht genau die Playbooks, die Memory und die Laufzeit-Secrets, auf die dieser Benutzer zugreifen kann, und das Audit-Protokoll nennt den Benutzer.

1. Fügen Sie in **derselben** App-Registrierung wie für die Web-Anmeldung die Plattform **Mobile and desktop applications** mit der Redirect-URI `http://localhost` hinzu und setzen Sie **Allow public client flows** auf *Yes*. Verwenden Sie nur eine Registrierung: Der `sub`-Claim von Entra unterscheidet sich je Anwendung, daher würde eine zweite Registrierung ein zweites Konto für dieselbe Person anlegen.
2. Fügen Sie die optionalen ID-Token-Claims `email` und `xms_edov` hinzu und erteilen Sie die Administratorzustimmung für `openid`, `profile`, `email`, `offline_access` und `User.Read`.
3. Setzen Sie in der App:

   ```bash
   ENTRA_TENANT_ID=<tenant id>
   ENTRA_CLIENT_ID=<application (client) id>
   ```

   Dies sind keine Secrets: `GET /api/auth/entra` veröffentlicht sie, sodass die CLI nur die URL der Instanz benötigt.
4. Auf jedem Rechner:

   ```bash
   agentplaybooks login --entra --url=https://<your-server>
   ```

   Lassen Sie die Clients dann statt auf einen Key auf die Sitzung zeigen:
   - MCP über stdio: `agentplaybooks mcp stdio --entra --url=https://<your-server>/api/mcp/<guid>`
   - Hermes-Memory-Provider: Setzen Sie `token_command` in `agentplaybooks/config.json` (oder `AGENTPLAYBOOKS_TOKEN_COMMAND`) auf ein JSON-Array wie `["node", "<cli>/bin/agentplaybooks.js", "token", "--entra", "--json", "--url=https://<your-server>"]`. Team- und geteilte Memory-Playbooks verwenden dann dieselbe Anmeldung; ein konfigurierter Key hat für sein Playbook weiterhin Vorrang.
   - Laufzeit-Secrets (`/api/playbooks/<guid>/secrets/resolve`) akzeptieren die Sitzung des Playbook-Eigentümers oder eines Bearbeiters. Jedes Secret muss die Offenlegung zur Laufzeit weiterhin erlauben.

Das Entra-Refresh-Token und das aktuelle Access-Token werden in `~/.agentplaybooks/entra.json` gespeichert, unter Windows mit Windows DPAPI verschlüsselt (anderswo mit Dateimodus 0600). Das Supabase-Refresh-Token wird nicht herausgegeben. Jede Erneuerung läuft über Entra ID, sodass ein dort deaktivierter Benutzer den Zugriff verliert, sobald das aktuelle Access-Token abläuft (standardmäßig nach einer Stunde, `GOTRUE_JWT_EXP`). `agentplaybooks whoami --entra` zeigt, wer angemeldet ist, und `agentplaybooks logout --entra` entfernt die Anmeldung.

**Teilen mit Entra-ID-Gruppen.** Ein Playbook kann mit einer Entra-ID-Sicherheitsgruppe geteilt werden (Dashboard → Groups → *Register an Entra ID group*, über ihre Objekt-ID, dann im Sharing-Tab des Playbooks). Die Mitglieder werden bei jeder Desktop-Anmeldung und Erneuerung aus dem `groups`-Claim des ID-Tokens übernommen, sodass der Zugriff dem Verzeichnis folgt, ohne dass eine zusätzliche Microsoft-Graph-Berechtigung nötig ist:

- Fügen Sie in der **Token configuration** der App-Registrierung den *groups*-Claim für das ID-Token hinzu und wählen Sie **Groups assigned to the application**; weisen Sie dann unter **Users and groups** der Enterprise-Anwendung die Gruppen zu, mit denen Sie teilen werden. Ein Benutzer in mehr als etwa 200 Gruppen erhält sonst keine Liste im Token (ein „Overage“), und seine Entra-abgeleiteten Mitgliedschaften werden bei dieser Anmeldung entfernt, bis der Mandant Gruppen filtert, App-Rollen verwendet oder nur der Anwendung zugewiesene Gruppen ausgibt.
- `ENTRA_GROUP_MAX_AGE_HOURS` (Standard `168`) gibt an, wie lange eine Mitgliedschaft nach der Anmeldung, die sie bestätigt hat, gültig bleibt. Wer in Entra aus der Gruppe entfernt wird, behält den Zugriff über sie höchstens so lange, auch ohne sich erneut anzumelden. Desktop-Agents erneuern im Hintergrund, daher wird sie für sie mehrmals täglich bestätigt.
- Nur auf der Instanz registrierte Gruppen werden erfasst; die übrigen Gruppen des Tokens werden ignoriert.

Jede Erneuerung öffnet eine neue Supabase-Auth-Sitzung. Setzen Sie `GOTRUE_SESSIONS_INACTIVITY_TIMEOUT` (zum Beispiel `8h`), damit ungenutzte Sitzungen bereinigt werden. Wenn Supabase Auth das ID-Token wegen seiner Nonce ablehnt, setzen Sie `GOTRUE_EXTERNAL_AZURE_SKIP_NONCE_CHECK=true`. Der Supabase-Auth-Container benötigt ausgehendes HTTPS zu `login.microsoftonline.com`, um die Token-Signaturschlüssel abzurufen.

## Option 2: Docker

Für den Betrieb auf Ihren eigenen Servern.

### Microsoft SQL Server

SQL Server wird **nicht unterstützt**. Hier befand sich früher eine
experimentelle Drizzle/SQL-Server-Schicht. Sie wurde entfernt, weil nur zwei
Funktionen jemals über sie abfragten, sodass `DB_DIALECT=mssql` ein
Split-Brain-Deployment erzeugte — die Playbook-Liste wurde aus SQL Server
gelesen, während alles andere, einschließlich aller Berechtigungsprüfungen,
weiterhin aus Supabase las — und es startete ohne Fehler.

Die Schemas, die Migration und der Compose-Stack bleiben in der Git-Historie;
der letzte Commit vor der Entfernung ist `08cb203`, daher holt
`git checkout 08cb203 -- src/lib/db drizzle` sie zurück.

SQL Server ordentlich zu unterstützen hieße, jeden verbleibenden Aufruf der
Supabase Data API zu migrieren und Supabase Auth zu ersetzen, da GoTrue kein
SQL-Server-Äquivalent hat. Wenn Sie heute eine On-Premises-Datenbank benötigen,
betreiben Sie stattdessen den
[selbst gehosteten Supabase-Stack](https://supabase.com/docs/guides/self-hosting/docker)
— die Anwendung funktioniert damit unverändert.

### docker-compose.yml und Dockerfile

Beide liegen im Stammverzeichnis des Repositorys; dieser Leitfaden dupliziert
sie nicht, damit sie hier nicht veralten können.

`docker-compose.yml` startet nur die Anwendung. Es enthält bewusst **keinen**
PostgreSQL-Dienst: Die App spricht mit der Supabase Data API und Auth, nicht
direkt mit einer Datenbank, daher würde ein reiner Postgres-Container ihr
nicht dienen. Lassen Sie `NEXT_PUBLIC_SUPABASE_URL` entweder auf ein gehostetes
Projekt oder auf Ihren eigenen selbst gehosteten Supabase-Stack zeigen.

Beachten Sie, dass `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY`
sowohl Build-Argumente als auch Laufzeitvariablen sind — Next.js backt sie in
das Client-Bundle ein. Es müssen die Werte sein, die der *Browser* erreichen
kann, und eine Änderung erfordert einen Neu-Build statt eines Neustarts.

Setzen Sie aus demselben Grund `NEXT_PUBLIC_APP_URL` vor dem Build auf den
eigenen Origin der Instanz (zum Beispiel `https://agents.example.org`). Ohne
diesen Wert gibt das Image `https://agentplaybooks.ai` als MCP-OAuth-Ressource
in `/.well-known/oauth-protected-resource` und in generierten Links an.

### Intranet-Instanz ohne TLS

Der Hermes-Memory-Provider und `apb memory setup` verweigern reines HTTP außer
auf localhost, weil der Playbook-Key mit jeder Anfrage übertragen wird. Für
eine interne Testinstanz, die noch kein Zertifikat hat, aktivieren Sie dies
ausdrücklich pro Hermes-Profil:

```bash
apb memory setup <guid> --target=hermes --url=http://agents.intranet:8007 --allow-insecure-http --apply
```

Dies hinterlegt `"allow_insecure_http": true` in der
`agentplaybooks/config.json` des Profils. Stellen Sie die Instanz vor dem
Produktiveinsatz hinter HTTPS.

### Laden von Secrets mit Client-Zertifikat (mTLS)

API-Keys funktionieren gegen den Node/Docker-Origin unverändert.
Zertifikat-Clients nicht: Der Origin vertraut standardmäßig nur dem TLS-Kontext
von Cloudflare, daher schlägt mTLS sicher fehl (fail-closed), bis ein
Terminator Client-Zertifikate prüft und `MTLS_MODE=proxy` gesetzt ist.

Der [Leitfaden für selbst gehostetes mTLS](./self-hosted-mtls.md) behandelt
nginx, Caddy und Traefik, ein Beispiel `deploy/self-host/docker-compose.mtls.yml`
und openssl-Befehle für eine Test-CA. Ungarisch: [Önhosztolt mTLS](./self-hosted-mtls.hu.md).

### Skill-Pakete

Roboter-Skills können aus Hunderten Dateien mit großen Binärmodellen bestehen. Eine selbst gehostete Instanz speichert das ganze Verzeichnis eines solchen Skills als eine `.zip`- oder `.tar.gz`-Datei auf der eigenen Festplatte, ohne Grenze für Größe, Dateianzahl oder Verzeichnistiefe. Der gehostete Dienst hat keine Festplatte und nimmt nur [Verweise](./skills.md#große-code-pakete) an.

Zum Hochladen brauchen Sie einen Schlüssel mit `skills:write`. `-h` ersetzt Links auf benachbarte Skills durch die Dateien selbst:

```bash
tar -czhf r1d-chess.tar.gz r1d-chess
curl -f -T r1d-chess.tar.gz -X POST \
  -H "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY" \
  https://agents.example.org/api/playbooks/<guid>/bundles
```

Die Antwort enthält den `bundle:`-Block für das Frontmatter des Skills. `path` ist das Verzeichnis im Archiv:

```yaml
bundle:
  archive: <sha256>.tar.gz
  path: r1d-chess
```

`get_skill` liefert danach die Befehle zum Herunterladen und Entpacken. Sie lesen den Schlüssel aus `$AGENTPLAYBOOKS_API_KEY` und die Adresse der Instanz aus `$AGENTPLAYBOOKS_URL`, falls `NEXT_PUBLIC_APP_URL` beim Build nicht gesetzt war. Wer die Skills des Playbooks lesen darf, darf auch das Archiv herunterladen.

- Ein Upload muss innerhalb von fünf Minuten fertig sein, dem Limit von Node für eine Anfrage. Auch ein vorgeschalteter Reverse Proxy kann die Größe begrenzen; setzen Sie in nginx `client_max_body_size 0`.
- Es gibt kein Kontingent: Wer Skills bearbeiten darf, kann die Festplatte füllen.
- `scripts/self-host/backup.sh` sichert dieses Volume nicht. Sichern Sie es getrennt:

```bash
docker compose exec -T app tar -C /data/skill-bundles -cf - . > skill-bundles.tar
```

- Ein Archiv gehört zu einem Playbook. Beim Kopieren eines Playbooks wird es nicht mitkopiert, und nach dem Löschen bleibt das nach der Playbook-ID benannte Verzeichnis auf dem Volume.

### Ausführen

```bash
docker compose up -d --build
```

## Option 3: Vercel

Die App ist für Cloudflare optimiert, funktioniert aber auch auf Vercel.

1. Importieren Sie Ihr geforktes Repository in Vercel
2. Setzen Sie die Umgebungsvariablen
3. Deployen Sie

**Hinweis:** Einige Cloudflare-spezifische Funktionen funktionieren auf Vercel nicht.

## Datenbankmigrationen

### Ersteinrichtung

Führen Sie `supabase/schema.sql` einmal auf der leeren Datenbank aus, im
Supabase-SQL-Editor oder mit `psql`:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f supabase/schema.sql
```

### Upgrades

Wenden Sie in der Reihenfolge der Dateinamen jede Datei in `supabase/migrations/`
an, die neuer ist als das Schema, aus dem die Datenbank erstellt wurde. Führen
Sie `supabase db push` nicht gegen eine leere Datenbank aus: Die inkrementelle
Historie kann die Kerntabellen nicht anlegen.

## Umgebungsvariablen

| Variable | Erforderlich | Beschreibung |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Ja | URL des Supabase-Projekts |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ja | Supabase-Anon-Key (öffentlich) |
| `SUPABASE_SERVICE_ROLE_KEY` | Ja | Supabase-Service-Role-Key (geheim) |
| `NEXT_PUBLIC_APP_URL` | Ja beim Self-Hosting | Der eigene Origin dieser Instanz. Wird zur Build-Zeit eingebacken; ist er nicht gesetzt, zeigen OAuth-Metadaten und generierte Links auf `https://agentplaybooks.ai`. |
| `SECRETS_ENCRYPTION_KEY` | Ja für den Secrets-Vault | 64 Hexadezimalzeichen. Eine Rotation macht bestehende Secrets unentschlüsselbar — es gibt noch kein Werkzeug zur Neuverschlüsselung. |
| `ALLOWED_ORIGINS` | Nein | Kommagetrennte Origins, die Cross-Origin-API-Aufrufe mit Anmeldedaten durchführen dürfen. Das Setzen **ersetzt** die Standardliste, was eine selbst gehostete Instanz möchte — andernfalls bleiben die eigenen Domains des Projekts vertrauenswürdig. Nicht gesetzt bleibt das bisherige Verhalten erhalten. |
| `SECRETS_REQUIRE_ALLOWED_HOSTS` | Nein | `true` verweigert die ausgehende Verwendung jedes Secrets, das keine `allowed_hosts` deklariert hat. Die mitgelieferte `docker-compose.yml` setzt es standardmäßig auf `true`; der gehostete Dienst lässt es ausgeschaltet. |
| `OUTBOUND_DNS_CHECK` | Nein | In einem Node-Prozess standardmäßig aktiv: Bevor Anmeldedaten gesendet werden, wird der Name des Ziels aufgelöst und abgelehnt, wenn eine Adresse intern ist. Setzen Sie `false` nur, wenn ausgehender Verkehr stattdessen auf Netzwerkebene durchgesetzt wird. |
| `AUDIT_RETENTION_DAYS` | Nein | Positive Ganzzahl an Tagen, für die `audit_logs` aufbewahrt werden. Nicht gesetzt, `0` oder `forever` behält jede Zeile. Das Löschen eines Playbooks, Servers oder Kontos entfernt dessen Spur nicht. Erfordert einen Scheduler, der `POST /api/cron/audit-purge` aufruft. |
| `AUDIT_CRON_SECRET` | Nein | Bearer-Token für den instanzweiten Purge-Endpunkt. Nicht gesetzt blendet den Endpunkt aus. `CRON_SECRET` wird ebenfalls akzeptiert. |
| `AUDIT_SYSLOG_URL` | Nein | Optionaler RFC-5424-Forwarder: `udp://host:514`, `tcp://host:514` oder `tls://host:6514`. Standardmäßig aus. |
| `AUDIT_SIEM_WEBHOOK_URL` | Nein | Optionaler HTTPS-POST jedes Audit-Ereignisses. Standardmäßig aus. Erfordert `AUDIT_SIEM_WEBHOOK_SECRET` (≥32 zufällige Bytes, kein Passwort) für einen HMAC-Header `X-Audit-Signature`. |
| `NO_EGRESS` | Nein | Setzen Sie es auf einer Air-Gapped-Instanz auf `true`, um optionale ausgehende Aufrufe (derzeit: Suche in der MCP-Registry) zu deaktivieren, es sei denn, `MCP_REGISTRY_URL` zeigt auf einen internen Spiegel. Nicht gesetzt bleibt der gehostete Standard erhalten. |
| `SKILL_BUNDLE_DIR` | Nein | Verzeichnis für hochgeladene Skill-Pakete. Die mitgelieferte `docker-compose.yml` setzt es auf ein Volume. Nicht gesetzt oder leer lehnt Uploads ab. Siehe [Skill-Pakete](#skill-pakete). |
| `MCP_REGISTRY_URL` | Nein | Überschreibung für `GET /api/mcp-registry/search`. Nicht gesetzt wird die offizielle Registry verwendet. Leer deaktiviert sie. Eine interne URL wird auch bei `NO_EGRESS=true` verwendet. |
| `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` | Nein | Microsoft-Entra-ID-Single-Sign-on für Desktop-Agents (`POST /api/auth/entra`). Beide müssen GUIDs sein, und die Client-ID muss diejenige sein, die der `azure`-Provider von Supabase Auth verwendet. Nicht gesetzt deaktiviert den Endpunkt. Siehe [Desktop-Agents mit Single Sign-on](#desktop-agents-mit-single-sign-on-hermes-cli). |
| `MTLS_MODE` | Nein | Zertifikatsauthentifizierung für Secret-Clients. Standard `cloudflare` (gehostete Produktion). Setzen Sie `proxy` hinter einem TLS-Terminator, der Client-Zertifikate prüft; `off` deaktiviert die Zertifikatsauthentifizierung. Unbekannte Werte schlagen sicher fehl. Siehe [Selbst gehostetes mTLS](./self-hosted-mtls.md). |
| `MTLS_PROXY_FINGERPRINT_HEADER` | Nein | Erforderlich bei `MTLS_MODE=proxy`. Header, den der Terminator nach der Prüfung des Client-Zertifikats setzt (Hex-SHA-256 oder PEM). |
| `MTLS_PROXY_VERIFY_HEADER` | Nein | Im Proxy-Modus erforderlich. Dieser Header muss `SUCCESS` sein, sonst wird mTLS abgelehnt. |
| `MTLS_TRUSTED_PROXIES` | Nein | Erforderlich bei `MTLS_MODE=proxy`. Kommagetrennte IPs/CIDRs des Terminators. Die authentifizierte X-APB-Proxy-Address muss übereinstimmen; erfordert außerdem MTLS_PROXY_SHARED_SECRET. |

Bestehende Datenbanken benötigen `20261024120000_audit_logs_compliance.sql` (Nachfüllen der Hash-Kette, Auditor-Rolle, Aufbewahrungs-Checkpoints). Diese Migration schreibt jede Zeile von `audit_logs` neu und **darf nicht ohne Freigabe und Backup auf die Produktion angewendet werden**. Folgen Sie [`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/main/scripts/ops/audit-migration/RUNBOOK.md). Wenden Sie sie **vor** dem Mergen/Deployen der App-Änderung an; die zuvor deployte App toleriert das additive Schema. Siehe [Audit-Logs](./audit-logs.md).

Drei spätere Migrationen schreiben keine Zeilen neu und werden auf normalem Weg angewendet:

- `20261025124500_audit_logs_tamper_resistance.sql` — die Spur hat keine Fremdschlüssel mehr, sodass beim Löschen eines Playbooks, MCP-Servers oder Kontos dessen Zeilen und Hash-Kette erhalten bleiben; DELETE und TRUNCATE werden außer durch die Aufbewahrungsfunktion verweigert; Checkpoints sind unveränderlich.
- `20261025130000_audit_config_changes.sql` — Änderungen an Playbooks (einschließlich der Sichtbarkeit), Skills, MCP-Servern, API-Keys und Mitwirkenden werden durch Trigger erfasst, egal über welchen API-Pfad sie vorgenommen wurden, zusammen mit dem Akteur, den die Anwendung authentifiziert hat.
- `20261025140000_private_instance.sql` — der unten beschriebene Schalter für private Instanzen.

### Private Instanz

Eine Instanz für eine einzige Organisation hat in der Regel nichts zu
veröffentlichen. Schalten Sie den Schalter für private Instanzen ein, dann kann
kein Playbook öffentlich oder nicht gelistet sein, sodass die öffentlichen
Listen, der MCP-Endpunkt eines öffentlichen Playbooks und das Lesen eines nicht
gelisteten Playbooks über seine GUID ohne Anmeldung nichts mehr ausliefern. Das
Setzen eines Datenbankparameters erfordert einen Superuser; im offiziellen
Image des selbst gehosteten Supabase ist das `supabase_admin`, nicht `postgres`:

```bash
docker exec -i supabase-db psql -U supabase_admin -d postgres <<'SQL'
ALTER DATABASE postgres SET agentplaybooks.private_instance = 'on';
UPDATE public.playbooks SET visibility = 'private' WHERE visibility <> 'private';
SQL
docker restart supabase-rest
```

Durch den Neustart übernehmen die gepoolten Verbindungen der Data API die
Einstellung; bis dahin setzen Verbindungen, die zuvor geöffnet wurden, sie nicht
durch. Unabhängig vom Schalter kann ein Playbook-gebundener API-Key — die
Anmeldedaten eines Agents — ein Playbook nicht öffentlich oder nicht gelistet machen.

### Air-Gapped / ohne ausgehenden Verkehr

Ein lokales oder behördliches Deployment sollte keinen Weg aus dem Netzwerk des
Betreibers hinaus öffnen. Das Produktions-Dockerfile setzt bereits
`NEXT_TELEMETRY_DISABLED=1`. Setzen Sie `NO_EGRESS=true` (und
`SECRETS_REQUIRE_ALLOWED_HOSTS=true`, wenn Agents keine beliebigen
`use_secret`-Ziele wählen dürfen). Der GitHub-Actions-Workflow **No egress**
(`deploy/airgap/`) ist der automatisierte Nachweis: Der Stack läuft in einem
Docker-Netzwerk mit `internal: true`, ein DNS-Sink lässt nur die Namen der
Compose-Dienste zu, und der Job schlägt fehl, wenn eine externe Namensauflösung
oder ein ausgehendes Paket versucht wird.

| Aufruf | Wann | Deaktivieren / festlegen |
| --- | --- | --- |
| Geist-Schriften (`next/font/local`) | **Build-Zeit.** Eingecheckte variable Schriften in `src/app/fonts/` (gemergt in #200). `next build` lädt keine Google Fonts. | Nichts zu deaktivieren. `npm ci` benötigt weiterhin eine Registry (oder einen Offline-Cache). |
| Next.js-Telemetrie | Im Produktions-Image deaktiviert (`NEXT_TELEMETRY_DISABLED=1`). | Lassen Sie diese Umgebungsvariable gesetzt. |
| Offizielle MCP-Registry (`registry.modelcontextprotocol.io`) | Nur `GET /api/mcp-registry/search`, wenn jemand die Suche im Dashboard verwendet. | `NO_EGRESS=true`, oder `MCP_REGISTRY_URL=` zum Deaktivieren, oder `MCP_REGISTRY_URL=http://…` für einen internen Spiegel. |
| `use_secret` / Secrets-Proxy | Immer dann, wenn ein Agent oder API-Client eine URL angibt. Das ist die Funktion. | Legen Sie jedes Secret mit `allowed_hosts` fest; setzen Sie `SECRETS_REQUIRE_ALLOWED_HOSTS=true`, damit nicht festgelegte Secrets das Netzwerk nicht verlassen können. |
| OAuth-Token-Austausch (Google, Microsoft, LinkedIn, X) | Nur, wenn Sie diese Anbieter konfigurieren und einen Zustimmungsablauf abschließen. | Lassen Sie die Anbieter deaktiviert (die Voreinstellung beim Self-Hosting). |
| Entra ID / anderes SSO | Die Anmeldung leitet zum IdP weiter. | Aktivieren Sie auf einer Air-Gapped-Instanz keine externen IdPs; verwenden Sie die E-Mail-Anmeldung gegen ein lokales GoTrue oder einen internen IdP. |
| Seed-/Import-Skripte | Manuelle Werkzeuge (`scripts/seed-data.ts` spricht mit GitHub). | Führen Sie sie nicht auf dem Air-Gapped-Host aus. |
| URLs des gehosteten Produkts in generiertem Text (`agentplaybooks.ai` in OAuth-Metadaten, Plugin-Export, Doku-Links) | Zusammensetzung von Zeichenketten, kein Netzwerkaufruf. | Setzen Sie `NEXT_PUBLIC_APP_URL` zur **Build**-Zeit auf diese Instanz. |

Der Air-Gap-CI-Job baut und zieht die Images weiterhin, **bevor** das Netzwerk
isoliert wird (`npm ci` und das Ziehen der Basis-Images benötigen es). Die
Schriften benötigen es nicht mehr. Gemessen wird vom Beobachter die Laufzeit
dieses Images mit `NO_EGRESS=true`.

### Ein Secret auf bestimmte Ziele festlegen

`use_secret` und `POST /api/playbooks/:guid/secrets/proxy` fügen entschlüsselte
Anmeldedaten in eine Anfrage ein, deren URL der Aufrufer angibt. Der Agent sieht
nie den Klartext, wählt aber das Ziel — daher kann ein Aufrufer mit einem
`secrets:read`-Key, einschließlich eines Agents, der Anweisungen befolgt, die in
seinen Kontext eingeschleust wurden, jeden beliebigen Host angeben.

Ein Secret kann sich deshalb selbst festlegen:

```bash
curl -X PUT 'https://your-domain.com/api/playbooks/GUID/secrets/GITHUB_TOKEN' \
  -H "Authorization: Bearer apb_your_key" \
  -H "Content-Type: application/json" \
  -d '{"allowed_hosts": ["api.github.com", "*.githubusercontent.com"]}'
```

Einträge sind Hostnamen ohne Beachtung der Groß-/Kleinschreibung. Ein führendes
`*.` passt auf Subdomains, aber nicht auf die Domain selbst; führen Sie also
beide auf, wenn Sie beide benötigen. Eine nicht gesetzte oder leere Liste
bedeutet jedes Ziel, sodass bestehende Secrets unverändert weiter funktionieren;
setzen Sie `SECRETS_REQUIRE_ALLOWED_HOSTS=true`, um die Festlegung auf Ihrer
Instanz verpflichtend zu machen (die mitgelieferte `docker-compose.yml` tut dies).

Ein API-Key kann die Liste eines Secrets einschränken, aber nicht erweitern oder
leeren, und kann die Offenlegung per API-Key nicht einschalten: Das sind
Entscheidungen des Eigentümers. Ebenso erfordert es den Eigentümer oder einen
Key mit `secrets:read`, eine MCP-Server-Konfiguration auf Vault-Secrets zeigen
zu lassen, weil die Konfiguration bestimmt, wohin sie gesendet werden.

Ziele werden abgelehnt, wenn sie intern sind: Loopback-, private, Link-Local-
und Carrier-Grade-NAT-Adressen in jeder IPv4- oder IPv6-Schreibweise,
einteilige Namen wie ein Docker-Dienst sowie `*.local`- / `*.internal`-Namen.
Der Name wird außerdem aufgelöst und abgelehnt, wenn eine der Adressen, zu
denen er aufgelöst wird, intern ist. Ein Name, dessen DNS-Antwort sich zwischen
dieser Prüfung und dem Verbindungsaufbau ändert, ist nicht abgedeckt; betreiben
Sie den Anwendungscontainer ohne Route zu internen Netzwerken, die er nicht
benötigt, damit auch die Egress-Richtlinie ihn abdeckt.

### Offboarding eines Benutzers

Wenn jemand ausscheidet, deaktivieren Sie das Konto und widerrufen in einem
Schritt alles, wofür es steht:

```bash
SUPABASE_URL=https://supabase.example.org SUPABASE_SERVICE_ROLE_KEY=...   python3 scripts/self-host/offboard-user.py person@example.org
```

Das Skript sperrt das Konto in Supabase Auth und deaktiviert die Benutzer-API-Keys
des Kontos sowie die API-Keys und Zertifikat-Clients der Playbooks, die ihm
gehören. Die API verweigert außerdem ab der nächsten Anfrage die verbleibenden
Anmeldedaten und noch nicht abgelaufenen Sitzungstoken eines gesperrten oder
gelöschten Kontos, sodass bereits das Sperren im Auth-Dashboard allein sie
stoppt; das Skript macht den Widerruf dauerhaft und im Audit-Protokoll sichtbar
(`api_key.revoke`). Playbooks und das Audit-Protokoll bleiben erhalten; weisen
Sie die Playbooks separat neu zu oder löschen Sie sie. Bei einem externen IdP
(Entra ID) entfernen Sie die Person auch dort.

Ein Benutzer, der ein Gerät verloren hat, kann seine eigenen Anmeldedaten mit
`POST /api/user/credentials/revoke-all` aus einer angemeldeten Sitzung widerrufen.

## Eigene Domain

### Cloudflare Pages

1. Gehen Sie zu Ihrem Pages-Projekt > Custom domains
2. Fügen Sie Ihre Domain hinzu
3. Konfigurieren Sie DNS (Cloudflare oder extern)

### SSL

Cloudflare Pages stellt SSL-Zertifikate automatisch bereit.

## Aktualisieren

### Cloudflare Pages

Pushen Sie auf Ihren Main-Branch. Cloudflare baut und deployt automatisch neu.

### Docker

```bash
git pull
docker-compose build
docker-compose up -d
```

## Überwachung

### Cloudflare Analytics

Integrierte Analysen sind im Cloudflare Dashboard verfügbar.

### Supabase Dashboard

Überwachen Sie Datenbanknutzung, Auth-Ereignisse und API-Aufrufe.

## Backup

Das On-Premises-Backup der Datenbank (einschließlich der Vault-Tabellen), des
Objektspeichers und der Konfiguration — mit separat aufbewahrtem
Verschlüsselungs-Hauptschlüssel — ist unter
[On-Premises-Backup und -Wiederherstellung](./backup-restore.md) dokumentiert.
Dieses Runbook behandelt Zeitplanung, Archivverschlüsselung, Aufbewahrung,
externe Kopie, RPO/RTO, das Wiederherstellungsverfahren auf einer leeren
Maschine und die automatisierte Wiederherstellungsübung
(`scripts/self-host/backup.sh`, `restore.sh`, `restore-drill.sh`).

Gehostete Supabase-Projekte können ergänzend weiterhin das Dashboard oder die CLI verwenden:

```bash
# Using Supabase CLI (hosted project)
supabase db dump > backup.sql

# Or use Supabase Dashboard > Database > Backups
```

Ein SQL-Dump per `supabase db dump` ist kein Ersatz für das verschlüsselte,
externe Archiv aus dem Runbook, und er enthält `SECRETS_ENCRYPTION_KEY` nicht.

## Fehlerbehebung

### Build schlägt fehl

1. Prüfen Sie die Node.js-Version (20+ erforderlich)
2. Löschen Sie node_modules und installieren Sie neu
3. Prüfen Sie, ob die Umgebungsvariablen gesetzt sind

### Anmeldung funktioniert nicht

1. Überprüfen Sie Supabase-URL und Keys
2. Prüfen Sie die Redirect-URLs in den Supabase-Auth-Einstellungen
3. Stellen Sie sicher, dass die RLS-Richtlinien angewendet sind
4. Eine Anbieter-Schaltfläche fehlt: Die Anmeldeseite zeigt nur Anbieter, die `/auth/v1/settings` als aktiviert meldet. Ist dieser Endpunkt nicht erreichbar, wird nur das E-Mail-Formular angezeigt.

### API liefert 500

1. Prüfen Sie den Supabase-Service-Role-Key
2. Überprüfen Sie, ob die Datenbankmigrationen erfolgreich gelaufen sind
3. Prüfen Sie die Cloudflare-Worker-Logs

## Sicherheits-Checkliste

- [ ] Umgebungsvariablen sind als Secrets gesetzt (nicht im Code)
- [ ] SUPABASE_SERVICE_ROLE_KEY wird nie dem Client offengelegt
- [ ] RLS ist für alle Tabellen aktiviert
- [ ] Anmeldeanbieter sind mit korrekten Redirect-URLs konfiguriert
- [ ] Die eigene Domain verwendet HTTPS
- [ ] Verschlüsselte Backups von Datenbank und Speicher laufen nach Zeitplan, mit einer externen Kopie
- [ ] `SECRETS_ENCRYPTION_KEY` wird getrennt vom Backup-Archiv aufbewahrt
- [ ] Die Wiederherstellungsübung auf einer leeren Maschine wurde durchgeführt und die RTO festgehalten
- [ ] Schwachstellenmeldungen folgen [SECURITY.md](https://github.com/matebenyovszky/agentplaybooks/blob/main/SECURITY.md); Vorfallsmeldungen verwenden das [Incident-Runbook](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/incident-runbook.md) (der Betreiber ist die meldepflichtige Einrichtung)
- [ ] Release-SBOMs werden vor dem Produktiv-Deployment mit [`cosign verify-blob`](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/supply-chain.md) verifiziert

Das Paket zur Lieferantenbewertung (Architektur, kryptografische Aussagen, Asset-Inventar, Risikovorlage nach 7/2024 MK r. / NIST, bekannte Lücken) liegt in [`docs/security/`](../../docs/security/README.md). Ungarisch ist die maßgebliche Sprache (`*.hu.md`). Aktualisieren Sie nach einer Compose-Änderung das Live-Inventar mit `npm run inventory:self-host`. Kurze Zusammenfassung auf der Website: [Sicherheitsdokumentationspaket](./security.md).
