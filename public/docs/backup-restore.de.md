# On-Premises-Backup und -Wiederherstellung

Backup, Business Continuity und Notfallwiederherstellung für eine selbst gehostete AgentPlaybooks-Instanz. Dieses Runbook unterstützt **NIS2 Artikel 21 Absatz 2 Buchstabe c** (Backup-Management und Wiederherstellung nach einem Notfall) für Betreiber, die das Produkt auf ihrer eigenen Infrastruktur betreiben.

Dies ist ein Betriebsleitfaden, **keine Rechtsberatung**. Klären Sie Aufbewahrungs-, Einstufungs- und Meldepflichten vor dem Produktiveinsatz mit Ihrem IBF (Informationssicherheitsbeauftragten) und Ihrer Rechtsberatung.

Die vom Testplan geforderte Wiederherstellungsübung — Wiederherstellung aus dem Backup auf einer leeren Maschine, Bestätigung, dass Secrets lesbar sind, Bestätigung des Audit-Protokolls, Festhalten der RTO — ist als `scripts/self-host/restore-drill.sh` und `.github/workflows/self-host-restore-drill.yml` automatisiert.

Siehe auch: [Self-Hosting](./self-hosting.md) (Deployment), [Plattformübergreifende Agent-Backups](./portable-agent-backups.md) (`apb push` / `apb pull` von Playbook-Dateien — **kein** Vault- oder Datenbank-Backup).

## Was gesichert werden muss

Eine selbst gehostete Instanz besteht aus einem zustandslosen Anwendungscontainer (`docker-compose.yml` im Stammverzeichnis des Repositorys) und einer zustandsbehafteten Datenebene (selbst gehostetes Supabase oder `scripts/self-host/compose.yml` für die von diesem Runbook verwendete Hälfte aus Postgres und Objektspeicher).

| Komponente | Warum | Wie dieses Repository sie sichert |
| --- | --- | --- |
| **Postgres-/Supabase-Datenbank** | Playbooks, Vault-Chiffretext (`public.secrets`), `public.audit_logs`, Auth-Benutzer, Memory, Snapshots | `pg_dump` im Custom-Format der gesamten Datenbank (alle Nicht-Katalog-Schemas) |
| **Vault-Tabellen** | AES-256-GCM-Chiffretext, IV, Auth-Tag. Ohne den Hauptschlüssel nutzlos | Im Datenbank-Dump enthalten |
| **Objektspeicher** | Supabase-Storage-Buckets / hochgeladene Dateien | tar des Storage-Volumes |
| **Skill-Pakete** | Hochgeladene Skill-Archive (`SKILL_BUNDLE_DIR`, Volume des App-Containers) | **Nicht enthalten.** Das Volume `skill-bundles` getrennt sichern, siehe [Skill-Pakete](./self-hosting.md#skill-pakete) |
| **Konfiguration** | Compose-Dateien, `supabase/config.toml` | Nur die Repository-Revision; die Dateien des laufenden Deployments müssen separat aufbewahrt werden |
| **Umgebung / Secrets** | Verbindungs-URLs, JWT, Service-Role-Key | Nur eine **geschwärzte** Kopie (Werte durch `<redacted>` ersetzt) |
| **Verschlüsselungs-Hauptschlüssel** (`SECRETS_ENCRYPTION_KEY`) | HKDF-Eingabe für jedes Vault-Secret | **Niemals im Archiv.** Separat aufbewahren (HSM, versiegelter Umschlag, Passwortmanager) mit eigener externer Kopie |

Das Anwendungs-Image wird aus diesem Repository neu gebaut. Betrachten Sie Container-Layer nicht als maßgebliches Backup.

Portable Snapshots per `apb push` speichern Skills und MCP-**Referenzen**, keine Vault-Werte. Sie ersetzen dieses Runbook nicht.

## Warnung vor Schlüsselverlust

**Geht `SECRETS_ENCRYPTION_KEY` verloren, sind alle gespeicherten Secrets verloren.**

Der Vault leitet mit HKDF einen AES-256-GCM-Schlüssel pro Benutzer ab, und zwar aus diesem 64-stelligen hexadezimalen Hauptschlüssel, der Benutzer-ID des Eigentümers und (bei v2-Chiffretext) der Playbook-ID und dem Namen des Secrets. Die Datenbank enthält nur Chiffretext. Es gibt im Produkt kein Werkzeug zur Neuverschlüsselung und keinen Weg zur Schlüsselhinterlegung (Key Escrow).

- Erzeugen Sie den Schlüssel einmalig: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Bewahren Sie ihn **außerhalb** des Backup-Archivs auf, unter einer anderen Zugriffskontrollliste als `BACKUP_ENCRYPTION_PASSPHRASE`
- Eine Rotation ohne Neuverschlüsselungsverfahren macht bestehende Zeilen unentschlüsselbar
- Eine erfolgreiche Datenbankwiederherstellung mit dem falschen Schlüssel sieht trotzdem gesund aus: Playbooks und Audit-Zeilen sind wieder da, und `secret.encrypted_value` ist vorhanden — die Entschlüsselung schlägt erst fehl, wenn ein Aufrufer ein Secret liest

Behandeln Sie einen fehlenden Hauptschlüssel als meldepflichtigen Sicherheitsvorfall nach dem Verfahren Ihrer Organisation, nicht als Anlass für einen erneuten Wiederherstellungsversuch.

## Zeitplanung

| Auslöser | Empfehlung |
| --- | --- |
| Regelbetrieb | Mindestens täglich ein vollständiger Dump; stündlich, wenn die Sicherheitsklasse oder der RPO dies erfordert |
| Nach Schemamigrationen | Erstellen Sie vor und nach dem Anwenden von `supabase/migrations/` ein zusätzliches vollständiges Backup |
| Nach Änderungen an der Schlüsselzeremonie | Backup **nur von Konfiguration und Datenbank** — bewahren Sie den neuen Hauptschlüssel weiterhin separat auf |
| Nach einer Wiederherstellungsübung | Bewahren Sie das Archiv der Übung bis zur nächsten erfolgreichen Übung auf |

Cron-Beispiel (Host, der das Compose-Projekt sehen kann):

```bash
# /etc/cron.d/agentplaybooks-backup
SHELL=/bin/bash
# 02:15 local, every day
15 2 * * *  root  set -a; . /etc/agentplaybooks/backup.env; set +a; /opt/agentplaybooks/scripts/self-host/backup.sh >>/var/log/apb-backup.log 2>&1
```

Übernehmen Sie `scripts/self-host/backup.env.example` nach `/etc/agentplaybooks/backup.env` (Modus `0600`).

## Verschlüsselung der Backups

Archive werden im Ruhezustand mit **AES-256-CBC, PBKDF2, 310 000 Iterationen** über OpenSSL unter Verwendung von `BACKUP_ENCRYPTION_PASSPHRASE` verschlüsselt und mit einem an die Datei angehängten HMAC-SHA256-Tag **authentifiziert** (Encrypt-then-MAC; der MAC-Schlüssel wird separat aus derselben Passphrase abgeleitet). `restore.sh` prüft das Tag in konstanter Zeit, bevor irgendetwas entschlüsselt wird, und verweigert ein verändertes Archiv oder eine falsche Passphrase. Ein Archiv, das vor der Einführung der Tags erstellt wurde, lässt sich nur mit `BACKUP_ALLOW_UNSEALED=1` wiederherstellen, mit einer Warnung, dass seine Integrität nicht überprüft ist.

- Diese Passphrase **darf nicht** `SECRETS_ENCRYPTION_KEY` sein
- Backup-Dateien werden mit Modus `0600` in `BACKUP_DIR` geschrieben (Standard `./backups`, Modus `0700`)
- `--no-encrypt` existiert nur für das Debugging in isolierten Laboren; verwenden Sie es nicht in der Produktion
- Kopieren Sie die `.tar.gz.enc`-Datei optional an einen externen Ort unter Ihrer Kontrolle (`BACKUP_OFFSITE_RSYNC`)

Der Chiffretext der Vault-Secrets wird im Archiv *erneut* verschlüsselt. Das ist gestaffelte Verteidigung (Defence in Depth), kein Ersatz für den Hauptschlüssel.

## Aufbewahrung

`backup.sh` löscht Archive, die älter als `BACKUP_RETENTION_DAYS` (Standard 90) sind, und behält danach nur die neuesten `BACKUP_KEEP_COUNT` (Standard 14).

Wählen Sie Werte, die zu Ihrer Einstufung nach der 7/2024 (VI. 24.) MK rendelet bzw. der Richtlinie Ihrer Organisation passen. Ein Ausgangspunkt, den viele Betreiber verwenden:

- 14 tägliche Kopien vor Ort
- 4 wöchentliche Kopien extern
- 6 monatliche Kopien extern

Das Skript implementiert eine einfache Begrenzung nach Tagen/Anzahl, sodass ein vollständiger GFS-Kalender in Ihrem Backup-Produkt (Veeam, Borg, restic) leben kann, das diese Archive einbindet. Senken Sie die Aufbewahrung nicht, um eine Prüfung der Speicherplatznutzung zu bestehen.

## Externe Kopie

Setzen Sie `BACKUP_OFFSITE_RSYNC` auf eine zweite Maschine oder einen zweiten Cluster (Beispiel: `backup@dr.example.org:/var/backups/agentplaybooks/`). `backup.sh` führt nach erfolgreicher Verschlüsselung `rsync -a` aus.

Folgen Sie dem 3-2-1-Muster: drei Kopien, zwei Medien, eine extern. Die Compose-Volumes auf dem primären Host sind **keine** externe Kopie.

## Hinweise zu RPO / RTO

Dies sind Ausgangsziele für eine On-Premises-Instanz. Verschärfen Sie sie, wenn Ihre Sicherheitsklasse, Ihr IBF oder Ihr Vertrag dies verlangt.

| Kennzahl | Bedeutung | Wie dieses Repository hilft |
| --- | --- | --- |
| **RPO** (Recovery Point Objective) | Maximal tolerierbarer Datenverlust | Entspricht dem Backup-Intervall. Tägliche Backups ⇒ RPO ≤ 24 h. Stündlich ⇒ RPO ≤ 1 h |
| **RTO** (Recovery Time Objective) | Maximal tolerierbare Ausfallzeit | Tatsächliche Laufzeit von `restore.sh` auf einer leeren Maschine, ausgegeben als `RTO_SECONDS` |

Halten Sie die `RTO_SECONDS` jeder Wiederherstellungsübung fest (CI-Logs und Ihr BCP-Ordner). Überschreitet die gemessene RTO das Ziel, ist die Abhilfe betrieblicher Art (schnellere Datenträger, Warm-Standby, kleinere Datenbank) — keine Änderung, die Audit oder Tests schwächt.

Ein vernünftiges erstes Ziel für eine On-Premises-Instanz der Klasse „erheblich“: **RPO ≤ 24 h, RTO ≤ 4 h**. Die Klasse „hoch“ benötigt typischerweise ein engeres Wertepaar und ein dokumentiertes Warm-Standby.

## Wiederherstellungsverfahren (leere Maschine)

1. Installieren Sie Docker und klonen Sie dieses Repository (oder kopieren Sie die Compose-Dateien und Skripte).
2. Stellen Sie **`SECRETS_ENCRYPTION_KEY`** aus dem separaten Secret-Speicher in der Anwendungsumgebung wieder her. Überspringen Sie diesen Schritt nicht.
3. Stellen Sie **`BACKUP_ENCRYPTION_PASSPHRASE`** wieder her, damit das Archiv entschlüsselt werden kann.
4. Kopieren Sie die neueste `.tar.gz.enc` vom externen Ort auf die Maschine.
5. Starten Sie eine leere Datenebene:

   ```bash
   docker compose -f scripts/self-host/compose.yml down -v
   docker compose -f scripts/self-host/compose.yml up -d
   ```

   Starten Sie bei offiziellem selbst gehostetem Supabase stattdessen diesen Stack mit **frischen Volumes** und lassen Sie `COMPOSE_FILE` / `DB_SERVICE` / `STORAGE_SERVICE` darauf zeigen.

6. Wiederherstellen:

   ```bash
   export BACKUP_ENCRYPTION_PASSPHRASE=…
   export SECRETS_ENCRYPTION_KEY=…
   ./scripts/self-host/restore.sh --archive backups/agentplaybooks-backup-YYYYMMDDTHHMMSSZ.tar.gz.enc
   ```

7. Starten (oder bauen) Sie die Anwendung aus der `docker-compose.yml` im Stammverzeichnis, mit denselben `NEXT_PUBLIC_SUPABASE_*`-Werten, die der Browser erreichen kann, und mit gesetztem `SECRETS_ENCRYPTION_KEY`.
8. Überprüfen Sie:
   - Ein Playbook, das vor dem Vorfall existierte, lädt weiterhin
   - Ein Vault-Secret wird entschlüsselt (Offenlegung oder `use_secret` mit einem bekannten Testwert)
   - Die Zeilenanzahl von `audit_logs` ist mindestens so hoch wie vor dem Vorfall
   - Wenn der Befehl zur Prüfung der Audit-Hash-Kette in dieser Revision existiert, führen Sie ihn aus
9. Tragen Sie die ausgegebenen `RTO_SECONDS` in das Übungsprotokoll ein.

`restore.sh` **löscht die Zieldatenbank und legt sie neu an**. Lassen Sie es nicht auf eine laufende Instanz zeigen, die Sie noch benötigen.

## Skripte

| Skript | Zweck |
| --- | --- |
| `scripts/self-host/backup.sh` | Dump von Postgres + Speicher + geschwärzter Konfiguration; verschlüsseln; aufbewahren; optionales externes rsync |
| `scripts/self-host/restore.sh` | Entschlüsseln, Datenbank neu anlegen, Dump und Speicher wiederherstellen; RTO ausgeben |
| `scripts/self-host/restore-drill.sh` | Übung auf leerer Maschine, verwendet in der CI |
| `scripts/self-host/compose.yml` | Postgres 17 + Storage-Volume, verwendet, wenn Sie nicht den vollständigen Supabase-Docker-Stack betreiben |
| `scripts/self-host/backup.env.example` | Umgebungsvorlage (committen Sie niemals eine ausgefüllte Kopie) |

```bash
# Backup (from the repository root)
set -a; . /etc/agentplaybooks/backup.env; set +a
./scripts/self-host/backup.sh

# Restore onto empty volumes
./scripts/self-host/restore.sh --archive backups/agentplaybooks-backup-….tar.gz.enc

# Automated drill (also run by CI)
./scripts/self-host/restore-drill.sh
```

Lassen Sie dieselben Skripte auf ein offizielles Supabase-Compose-Projekt zeigen:

```bash
export COMPOSE_FILE=/opt/supabase/docker/docker-compose.yml
export COMPOSE_PROJECT_NAME=supabase
export DB_SERVICE=db
export STORAGE_SERVICE=storage
export STORAGE_PATH=/var/lib/storage
```

## Wiederherstellungsübung

Die Übung:

1. Startet `scripts/self-host/compose.yml`
2. Wendet `supabase/schema.sql` an
3. Legt ein Playbook, ein AES-256-GCM-Secret, drei `audit_logs`-Zeilen und ein Storage-Objekt an
4. Führt `backup.sh` aus
5. `docker compose down -v` (die Volumes müssen verschwinden)
6. Startet einen frischen Stack und führt `restore.sh` aus
7. Prüft: Das Secret wird zum selben Klartext entschlüsselt, Name/GUID des Playbooks stimmen überein, die Anzahl der `audit_logs` ist unverändert, das Storage-Objekt stimmt überein
8. Wenn ein Befehl zur Prüfung der Audit-Hash-Kette existiert (`npm run audit:chain`, `scripts/verify-audit-chain.sh` oder `scripts/verify-audit-hash-chain.ts`), führt sie ihn aus; andernfalls gibt sie einen Hinweis aus und fährt fort
9. Gibt `RTO_SECONDS` aus

CI: `.github/workflows/self-host-restore-drill.yml` (Pull Requests und `main`, wenn sich diese Dateien ändern, plus ein wöchentlicher Zeitplan).


## Geprüfte Schutzmaßnahmen bei der Wiederherstellung (2026-10-25)

Erfordert Python 3.12+ auf dem Backup-/Wiederherstellungs-Host. Vor jedem Ersetzen
der Datenbank validiert die Wiederherstellung das Manifest, die Prüfsummen der
Komponenten und die Pfade der Archivmitglieder. Prüfsummen erkennen Beschädigungen;
sie authentifizieren kein Archiv aus einer nicht vertrauenswürdigen Quelle.
Bewahren Sie verschlüsselte Archive in zugriffskontrolliertem Speicher auf.

Datenbank-Grants werden wiederhergestellt (kein `--no-acl`). Legen Sie zuerst alle
referenzierten PostgreSQL-Rollen im Zielcluster an; Rollendefinitionen des Clusters
sind nicht Teil von pg_dump. Die Übung überprüft nach der Wiederherstellung ein
privates Playbook als service_role.

Nicht verfügbarer Objektspeicher lässt Backup/Wiederherstellung fehlschlagen.
`backup.sh --skip-storage` ist ein ausdrückliches reines Datenbank-Backup und
vermerkt den Speicher als ausgeschlossen. Es kann keine Objekte wiederherstellen.
Pausieren Sie während eines vollständigen Backups die Schreibvorgänge von Anwendung
und Speicher, um einen konsistenten Snapshot von Datenbank und Objekten zu erhalten;
die beiden Komponenten werden nicht atomar erfasst.

Konfigurationsinventare enthalten nur die Namen von Umgebungsvariablen; jeder Wert,
jeder Kommentar und jede Fortsetzungszeile wird weggelassen. Laufende Compose-/TOML-
Dateien können eingebettete Anmeldedaten enthalten und werden nie kopiert. Bewahren
Sie die Deployment-Konfiguration, Cluster-Rollen, den Hauptschlüssel und andere
Anmeldedaten separat im geschützten Konfigurationsspeicher des Betreibers auf.
