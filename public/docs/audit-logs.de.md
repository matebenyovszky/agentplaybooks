# Auditlogs (Export, Aufbewahrung, Manipulationsnachweis)

## Ein Nachweispaket herunterladen

Eigentümer und Auditoren können **Details → Download audit ZIP** verwenden oder ein authentifiziertes
`GET /api/playbooks/:guid/audit/bundle` (mit denselben Zugangsdaten wie beim Audit-Export).
Die Antwort ist private/no-store und wird nicht als öffentliche Datei gespeichert.

Das ZIP enthält JSONL und tabellenkalkulationssicheres CSV, die Verifikation genau dieser
Zeilen, den Aufbewahrungs-Checkpoint, ein Manifest mit SHA-256-Prüfsummen der Dateien und
Erfassungszeitpunkten sowie ein Inventar der Datenkategorien, das Konto/Authentifizierung,
Profile/Teilen, Inhalte, Zugangsdaten, Audit-Datensätze, Browser- und Anbieterdaten abdeckt.
Es enthält Audit-Metadaten, keine Vault-Werte und keinen vollständigen Export der Kontodaten.
Schützen Sie es als potenziell personenbezogene/vertrauliche Daten.

Das Paket akzeptiert keine Filter und enthält bis zu 500 aufbewahrte Zeilen. Oberhalb
dieser Grenze gibt es 413 zurück, niemals ein stillschweigend gekürztes ZIP; fordern Sie stattdessen einen Datenbankexport
durch den Betreiber und eine Verifikation der Hash-Kette an. Eine gebrochene oder sich gleichzeitig
ändernde Kette liefert 409; versuchen Sie es erneut oder untersuchen Sie die Ursache. Es ist kein atomarer
Datenbank-Snapshot. Aufbewahrungsbereinigungen und das Löschen von Playbooks/Konten müssen verstanden werden:
Audit-Zeilen/Checkpoints überdauern das Löschen; eine Bereinigung entfernt ein Präfix der Kette und
behält einen Checkpoint. Backups und SIEM-Kopien haben eine eigene Aufbewahrung.

Doctor arbeitet nur lokal und wird durch diesen Download nicht ausgeführt. Bewahren Sie bei Bedarf einen separaten
`apb doctor --json`-Bericht zusammen mit der geprüften Projektrevision auf.
Prüfsummen und Hash-Verkettungen sind keine Signatur, kein vertrauenswürdiger Zeitstempel, kein Beweis, dass alle
Ereignisse protokolliert wurden, und kein Schutz gegen ein vollständiges Umschreiben durch einen privilegierten
Betreiber. Die Vorbereitung auf ISO 27001/42001 und anwendbare Prüfungen nach AI Act/DSGVO können
diese Datensätze als unterstützende Nachweise verwenden; dies ist weder eine Zertifizierung noch eine Garantie
für die Einhaltung gesetzlicher Vorschriften. Der Betreiber bestimmt die Anwendbarkeit und die organisatorischen
Pflichten.

Die Tabelle `audit_logs` ist der Audit-Trail des Playbooks: föderierte MCP-Aufrufe,
Vault-Operationen (`secret.*`), Konfigurationsänderungen sowie Schreibvorgänge in Memory/Canvas
an einem Ort, abrufbar unter
`GET /api/playbooks/:guid/audit`. Eine Zeile enthält niemals einen Secret-Wert, eine vollständige
ausgehende URL oder einen API-Key.

Diese Seite behandelt die Compliance-Kontrollen für EU- und selbst gehostete Deployments:
Export, optionale SIEM-Weiterleitung, Aufbewahrung, die Hash-Kette pro Playbook und
die schreibgeschützte **Auditor**-Rolle.

## Wer den Trail lesen darf

| Aufrufer | Audit lesen / exportieren / verifizieren | Secret-Werte | Schreibzugriff |
| --- | --- | --- | --- |
| Eigentümer (Sitzung oder User API Key mit `playbooks:read` oder `audit:read`) | Ja | Ja (bestehende Vault-Regeln) | Ja |
| Mitwirkende Person mit Auditor-Rolle | Ja | Nein | Nein |
| Playbook-API-Key mit der Rolle `auditor` | Ja | Nein | Nein |
| Mitwirkende Person mit Editor-Rolle (Sitzung) | Nein | Ja | Inhalte und Secrets; nur Key-Metadaten |
| Viewer-/Coworker-/Admin-Playbook-Keys | Nein | Gemäß bestehenden Berechtigungen und Reveal-Richtlinie | Gemäß bestehenden Berechtigungen |

Ein Playbook-API-Key, der Vault-Operationen ausführt, kann den Datensatz
dieser Operationen trotzdem nicht lesen. Laden Sie einen Auditor über **Sharing** ein, oder erzeugen Sie einen Playbook-Key mit der
Auditor-Rolle (nur `audit:read` + `playbooks:read`).

## Export

```http
GET /api/playbooks/:guid/audit?format=jsonl&since=2026-01-01T00:00:00.000Z&until=2026-12-31T23:59:59.000Z&actor=apb_live_abcd&action=secret.
GET /api/playbooks/:guid/audit/export?format=csv
Authorization: Bearer <jwt_or_user_api_key_or_auditor_playbook_key>
```

`format` ist `json` (Standard bei `/audit`), `jsonl` (Standard bei `/export`) oder
`csv`. Filter: `action` (Alias von `operation`), `actor` (`actor_id`),
`actor_type`, `since`, `until`, `secret`, `limit`.

CLI (User API Key aus `apb login` oder `AGENTPLAYBOOKS_API_KEY`):

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv   # every playbook this key may audit
apb audit verify <guid>
```

## Hash-Kette

Jede Zeile speichert `prev_hash` und `hash = sha256(canonical JSON of the row
including prev_hash)`. Die erste Zeile eines Playbooks wird an 64 hexadezimale Nullen
angekettet. `GET /api/playbooks/:guid/audit/verify` und `apb audit verify` berechnen
die Kette der Reihe nach neu und melden die erste gebrochene Verknüpfung (`prev_hash` oder `hash`).

Die Online-Verifikation prüft höchstens 500 Zeilen. Größere Trails liefern HTTP 413,
bevor ihr Inhalt geladen wird; ein unvollständiger Trail wird niemals als verifiziert gemeldet.
Betreiber können den gesamten Trail mit `npm run audit:chain` verifizieren, unter Verwendung von
`DATABASE_URL` oder der dokumentierten Docker-Compose-Umgebung. So bleiben umfangreiche
Hash-Ketten-Berechnungen außerhalb des CPU-Budgets des HTTP-Workers.

Eine Produktionsdatenbank benötigt die Migration `20261024120000_audit_logs_compliance.sql`,
um die Spalten hinzuzufügen und bestehende Zeilen nachträglich zu befüllen. Wenden Sie sie nicht ohne Freigabe
und Backup an. Die Schritte für Betreiber (Preflight, `pg_dump`, Kopie innerhalb der DB, Postflight-Prüfung
der Hash-Kette, Rollback) stehen in
[`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/cursor/audit-logs-compliance-adfd/scripts/ops/audit-migration/RUNBOOK.md).
Wenden Sie diese Migration **vor** dem Mergen der App-Änderung an; die zuvor deployte
App toleriert das additive Schema.

## Aufbewahrung

Ein nicht gesetztes `AUDIT_RETENTION_DAYS` (oder `0` / `forever`) behält das aktuelle Verhalten bei:
Logs laufen nicht automatisch ab. Sie überdauern das Löschen von Playbooks/Konten und werden
nur durch eine Aufbewahrungsbereinigung entfernt; Checkpoints bleiben erhalten.

Setzen Sie eine positive ganze Zahl, um die geplante Bereinigung zu aktivieren. Die Bereinigung löscht Zeilen, die älter
als der Stichtag sind, schreibt eine `audit_chain_checkpoints`-Zeile mit dem letzten bereinigten
Hash, damit die verbleibende Kette weiterhin verifiziert werden kann, und fügt dann
`audit.retention_purge` als neuen Eintrag in die Kette ein.

```bash
# systemd / cron on a self-hosted instance
curl -X POST -H "Authorization: Bearer $AUDIT_CRON_SECRET" \
  https://your-instance/api/cron/audit-purge
```

Eigentümer können ein einzelnes Playbook auch explizit bereinigen:

```bash
apb audit purge <guid> --days=365 --yes
```

## Optionale Weiterleitung (standardmäßig aus)

Nach einem erfolgreichen Einfügen kann die API das Ereignis weiterleiten, ohne den
Aufrufer zu blockieren. Fehlschläge werden mit Backoff wiederholt und protokolliert; ein nicht erreichbares SIEM lässt
den Vault- oder föderierten Aufruf nicht fehlschlagen.

| Variable | Standard | Zweck |
| --- | --- | --- |
| `AUDIT_SYSLOG_URL` | nicht gesetzt (aus) | `udp://host:514`, `tcp://host:514` oder `tls://host:6514` (RFC 5424) |
| `AUDIT_SYSLOG_HOSTNAME` | `agentplaybooks` | RFC 5424 HOSTNAME |
| `AUDIT_SIEM_WEBHOOK_URL` | nicht gesetzt (aus) | HTTPS-POST des Export-JSON-Objekts |
| `AUDIT_SIEM_WEBHOOK_SECRET` | nicht gesetzt | HMAC-SHA256-Schlüssel für den Body. Zufallswert mit hoher Entropie, **≥32 Bytes** (`openssl rand -base64 32`), kein menschliches Passwort. Erforderlich, wenn die Webhook-URL gesetzt ist; ein kürzerer Wert führt zu einem Fail-closed. |
| `AUDIT_SIEM_HMAC_HEADER` | `X-Audit-Signature` | Header, der `sha256=<hex>` trägt |
| `AUDIT_RETENTION_DAYS` | nicht gesetzt (unbegrenzt aufbewahren) | Positive ganze Zahl für die geplante Bereinigung |
| `AUDIT_CRON_SECRET` | nicht gesetzt (Endpunkt verborgen) | Bearer-Token für `POST /api/cron/audit-purge` (`CRON_SECRET` wird ebenfalls akzeptiert) |

Syslog verwendet Node-Sockets (selbst gehostetes Node). Der HTTPS-Webhook funktioniert auch auf
Cloudflare Workers. Die Weiterleitung erfolgt nach bestem Bemühen; nutzen Sie den Pull-Export, wenn Sie
eine garantierte Kopie benötigen.

Auch das Schreiben der Zeile selbst erfolgt nach bestem Bemühen — ein Audit-Ausfall darf den
Vault nicht lahmlegen —, mit einer Ausnahme: ein erfolgreiches `secret.reveal`. Der Reveal-Endpunkt
für Secrets und der Runtime-Loader (`/secrets/resolve`) geben Klartext
erst frei, nachdem dessen Audit-Zeile geschrieben wurde, und antworten andernfalls mit `503`.
