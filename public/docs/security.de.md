# Sicherheitsdokumentationspaket

Paket zur Lieferantenbewertung und EIR-Einstufung für selbst gehostetes AgentPlaybooks (NIS2 Artikel 21 Absatz 2 Buchstaben a, d und g; 7/2024. (VI. 24.) MK rendelet, abgebildet auf die Kontrollfamilien von NIST SP 800-53 rev. 5).

**Ungarisch ist die maßgebliche Sprache.** Der vollständige Text liegt im Repository (nicht nur auf dieser Seite):

- [docs/security/README.hu.md](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/README.hu.md) — Index
- [Whitepaper (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/whitepaper.hu.md) · [EN](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/whitepaper.md)
- [Asset-Inventar (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/asset-inventory.hu.md) · [EN](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/asset-inventory.md)
- [Vorlage zur Risikobewertung (HU)](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/risk-assessment.hu.md) · [CSV](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/risk-assessment.csv)

In einem Klon dieses Baums liegen dieselben Dateien unter `docs/security/`.

> **jogi ellenőrzés szükséges.** Diese Seite ist keine Rechtsberatung, keine Zertifizierung und keine EIR-Einstufung. Der IBF und die Rechtsberatung des Kunden müssen jede rechtliche Auslegung vor dem Produktiveinsatz freigeben.

## Was der Code tatsächlich tut (Zusammenfassung)

Im Quellcode überprüft; Details und Dateilinks stehen im Whitepaper.

| Bereich | Vorhanden | Nicht vorhanden |
|------|---------|-------------|
| Kryptografie | AES-256-GCM, HKDF-SHA-256-Schlüssel pro Benutzer, AAD-gebundener v2-Chiffretext | KMS/HSM, Rotation mit Neuverschlüsselung |
| TLS / mTLS | Plattform-TLS auf gehostetem Cloudflare; gehostetes mTLS über `cf.tlsClientAuth`; beim Self-Hosting `MTLS_MODE=proxy` hinter einem vertrauenswürdigen Terminator. **Erledigt auf `main`:** [#201](https://github.com/matebenyovszky/agentplaybooks/pull/201) | Node terminiert kein TLS; ohne Terminator bleibt die Zertifikatsauthentifizierung fail-closed |
| AuthN / AuthZ | Supabase Auth; optional Entra/Google/GitHub/LinkedIn OIDC; Rollen Eigentümer, Bearbeiter und schreibgeschützter Auditor; bereichsbeschränkte API-Keys einschließlich Proposer und Auditor; optional erzwungener Modus für private Instanzen | MFA auf Anwendungsebene; SAML |
| Audit | Vault- und Föderationsereignisse; Konfigurationsänderungen sowie Schreibvorgänge in Memory/Canvas; geschützte SHA-256-Hash-Ketten; Lesen, Verifizieren und JSONL/CSV-Export durch Eigentümer/Auditor; optionaler signierter SIEM-Webhook oder Node-Syslog; geplante Aufbewahrung mit Checkpoints. Siehe [Audit-Logs](./audit-logs.md) | Anmelde- und Audit-Leseereignisse; Weiterleitung von durch Trigger geschriebenen Ereignissen; dauerhafte SIEM-Outbox; digitale Signaturen auf der Kette |
| Ablauf | Erzwungener Ablauf von Secrets; Ablauf von API-Keys; Widerruf von mTLS-Clients; konfigurierbare Audit-Aufbewahrung über einen vom Betreiber geplanten Purge-Endpunkt | Automatisches Löschen abgelaufener Secrets |
| Self-Hosting | Docker-`app` auf Port 3000; separater Supabase-Stack erforderlich; lokale Geist-woff2 (`next/font/local`); isolierte No-Egress-CI für den Secrets-Ablauf (`deploy/airgap/`). **Erledigt auf `main`:** Schriften [#200](https://github.com/matebenyovszky/agentplaybooks/pull/200); CI [#204](https://github.com/matebenyovszky/agentplaybooks/pull/204) | Produktions-Compose enthält weiterhin nur die App; `npm ci` / Basis-Images werden vor der Isolation gezogen; ausgehender Verkehr über `use_secret`, sofern die Ziele nicht festgelegt sind |
| SDLC | Dependabot, `npm audit:production` in der CI, npm-Provenance der CLI, CodeQL, CycloneDX-SBOM, cosign für SBOM-Blobs, `SECURITY.md`, Incident-Runbook, private Schwachstellenmeldung über GitHub (keine Sicherheits-E-Mail-Adresse), verschlüsseltes On-Premises-Backup/-Restore + Übung auf leerer Maschine. **Erledigt auf `main`:** [#205](https://github.com/matebenyovszky/agentplaybooks/pull/205), [#207](https://github.com/matebenyovszky/agentplaybooks/pull/207), [#203](https://github.com/matebenyovszky/agentplaybooks/pull/203) | Signierte Veröffentlichung in einer Container-Registry |

Betriebs-Checkliste: [Self-Hosting](./self-hosting.md). Architektur: [Architektur](./architecture.md).

Halten Sie das Live-Inventar aktuell:

```bash
npm run inventory:self-host
npm run docs:check
```
