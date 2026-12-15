# Auditnapló (export, megőrzés, hamisításjelzés)

## Bizonyítékcsomag letöltése

A tulajdonosok és az auditorok a **Details → Download audit ZIP** lehetőséget,
vagy hitelesített `GET /api/playbooks/:guid/audit/bundle` kérést használhatnak
(ugyanazokkal a hitelesítő adatokkal, mint az audit exportnál).
A válasz privát/no-store, és nem mentődik el nyilvános fájlként.

A ZIP tartalmaz JSONL-t és táblázatkezelőben biztonságosan megnyitható CSV-t,
pontosan ezeknek a soroknak az ellenőrzését, a megőrzési checkpointot, egy
manifestet a fájlok SHA-256 ellenőrzőösszegeivel és a gyűjtési időpontokkal,
valamint egy adatkategória-leltárt, amely lefedi a fiók/hitelesítés, a
profilok/megosztás, a tartalom, a hitelesítő adatok, az auditrekordok, a
böngésző- és a szolgáltatói adatok körét. Auditmetaadatokat tartalmaz, nem
vaultértékeket és nem teljes fiókadat-exportot. Kezeld potenciálisan személyes
vagy bizalmas adatként.

A csomag nem fogad szűrőket, és legfeljebb 500 megőrzött sort tartalmaz. E
korlát fölött 413-at ad vissza, soha nem csendben csonkolt ZIP-et; ilyenkor
kérj üzemeltetői adatbázisexportot és hash-lánc-ellenőrzést. Törött vagy
közben változó lánc esetén 409 a válasz; próbáld újra, vagy vizsgáld ki. Ez nem
atomi adatbázis-pillanatkép. A megőrzési törlések és a playbook/fiók törlésének
hatását érteni kell: az auditsorok és a checkpointok túlélik a törlést; a
megőrzési törlés a lánc elejét távolítja el, és checkpointot hagy hátra. A
mentéseknek és a SIEM-másolatoknak külön megőrzésük van.

A doctor csak helyben fut, ez a letöltés nem futtatja. Szükség esetén őrizz meg
külön `apb doctor --json` jelentést a vizsgált projektverzióval együtt.
Az ellenőrzőösszegek és a hash-kapcsolatok nem aláírások és nem hiteles
időbélyegek, nem bizonyítják, hogy minden eseményt naplóztak, és nem védenek egy
jogosult üzemeltető általi teljes átírás ellen. Az ISO 27001/42001 felkészülés
és a vonatkozó AI Act/GDPR felülvizsgálatok támogató bizonyítékként
használhatják ezeket a rekordokat; ez nem tanúsítás és nem a jogi megfelelés
garanciája. Az alkalmazhatóságot és a szervezeti kötelezettségeket az
üzemeltető határozza meg.

Az `audit_logs` tábla a playbook auditnyoma: a federált MCP-hívások, a
vaultműveletek (`secret.*`), a konfigurációs változások és a memória-/canvas-írások
egy helyen, olvasható a
`GET /api/playbooks/:guid/audit` végponton. Egy sor soha nem tartalmaz titkos
értéket, teljes kimenő URL-t vagy API-kulcsot.

Ez az oldal az EU-s és saját hosztolású telepítések megfelelőségi vezérlőit
írja le: export, opcionális SIEM-továbbítás, megőrzés, playbookonkénti
hash-lánc és a csak olvasható **auditor** szerep.

## Ki olvashatja a nyomot

| Hívó | Audit olvasás / export / ellenőrzés | Titkos értékek | Írás |
| --- | --- | --- | --- |
| Tulajdonos (munkamenet vagy user API-kulcs `playbooks:read` vagy `audit:read` jogosultsággal) | Igen | Igen (a vault meglévő szabályai szerint) | Igen |
| Auditor közreműködő | Igen | Nem | Nem |
| Playbook API-kulcs `auditor` szereppel | Igen | Nem | Nem |
| Szerkesztő közreműködő (munkamenet) | Nem | Igen | Tartalom és titkok; kulcsoknál csak metaadat |
| Viewer/coworker/admin playbook kulcsok | Nem | A meglévő jogosultságok és felfedési szabály szerint | A meglévő jogosultságok szerint |

A vaultműveleteket végző playbook API-kulcs továbbra sem olvashatja azok
nyomát. Hívj meg auditort a **Sharing** lapról, vagy hozz létre
Auditor szerepű playbook kulcsot (csak `audit:read` + `playbooks:read`).

## Export

```http
GET /api/playbooks/:guid/audit?format=jsonl&since=2026-01-01T00:00:00.000Z&until=2026-12-31T23:59:59.000Z&actor=apb_live_abcd&action=secret.
GET /api/playbooks/:guid/audit/export?format=csv
Authorization: Bearer <jwt_or_user_api_key_or_auditor_playbook_key>
```

A `format` értéke `json` (az `/audit` alapértelmezése), `jsonl` (az `/export`
alapértelmezése) vagy `csv`. Szűrők: `action` (az `operation` aliasa), `actor`
(`actor_id`), `actor_type`, `since`, `until`, `secret`, `limit`.

CLI (user API-kulcs az `apb login`-ból vagy az `AGENTPLAYBOOKS_API_KEY`-ből):

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv   # every playbook this key may audit
apb audit verify <guid>
```

## Hash-lánc

Minden sor tárol egy `prev_hash` és egy `hash = sha256(canonical JSON of the row
including prev_hash)` értéket. Egy playbook első sora 64 nulla hexjegytől
indul. A `GET /api/playbooks/:guid/audit/verify` és az `apb audit verify`
sorrendben újraszámolja a láncot, és jelenti az első törött láncszemet
(`prev_hash` vagy `hash`).

Az online ellenőrzés legfeljebb 500 sort vizsgál. Nagyobb naplónál HTTP 413 a
válasz, még a tartalom betöltése előtt; részleges naplót soha nem jelez
ellenőrzöttnek. Az üzemeltetők a teljes naplót az `npm run audit:chain`
paranccsal ellenőrizhetik, a `DATABASE_URL` vagy a dokumentált Docker Compose
környezet használatával. Így a nagy hash-lánc-számítások a HTTP Worker
CPU-keretén kívül maradnak.

Éles adatbázison a `20261024120000_audit_logs_compliance.sql` migráció
szükséges az oszlopok hozzáadásához és a meglévő sorok utólagos feltöltéséhez.
Jóváhagyás és mentés nélkül ne futtasd. Az üzemeltetői lépések (preflight,
`pg_dump`, adatbázison belüli másolat, utólagos hash-lánc-ellenőrzés, rollback)
itt találhatók:
[`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/cursor/audit-logs-compliance-adfd/scripts/ops/audit-migration/RUNBOOK.md).
A migrációt az alkalmazásváltozás merge-e **előtt** futtasd; a korábban
telepített alkalmazás elviseli a bővítő sémát.

## Megőrzés

Ha az `AUDIT_RETENTION_DAYS` nincs beállítva (vagy `0` / `forever`), a jelenlegi
viselkedés marad: a naplóknak nincs automatikus lejáratuk. Túlélik a playbook
vagy a fiók törlését, és csak megőrzési törlés távolítja el őket; a
checkpointok megmaradnak.

Pozitív egész szám beállításával bekapcsolod az ütemezett törlést. A törlés a
határidőnél régebbi sorokat törli, `audit_chain_checkpoints` sort ír az utolsó
törölt hash-sel, hogy a megmaradó lánc továbbra is ellenőrizhető legyen, majd
új láncbejegyzésként beszúr egy `audit.retention_purge` sort.

```bash
# systemd / cron on a self-hosted instance
curl -X POST -H "Authorization: Bearer $AUDIT_CRON_SECRET" \
  https://your-instance/api/cron/audit-purge
```

A tulajdonos egyetlen playbookot explicit módon is törölhet:

```bash
apb audit purge <guid> --days=365 --yes
```

## Opcionális továbbítás (alapból ki)

Sikeres beszúrás után az API a hívót nem blokkolva továbbíthatja az eseményt. A
hibák backoffal újrapróbálkoznak, és naplózódnak; egy elérhetetlen SIEM nem
teszi sikertelenné a vault- vagy a federált hívást.

| Változó | Alapértelmezés | Cél |
| --- | --- | --- |
| `AUDIT_SYSLOG_URL` | nincs (ki) | `udp://host:514`, `tcp://host:514` vagy `tls://host:6514` (RFC 5424) |
| `AUDIT_SYSLOG_HOSTNAME` | `agentplaybooks` | RFC 5424 HOSTNAME |
| `AUDIT_SIEM_WEBHOOK_URL` | nincs (ki) | az export JSON objektum HTTPS POST-ja |
| `AUDIT_SIEM_WEBHOOK_SECRET` | nincs | a törzs HMAC-SHA256 kulcsa. Nagy entrópiájú véletlen érték, **legalább 32 bájt** (`openssl rand -base64 32`), nem emberi jelszó. A webhook URL beállításakor kötelező; rövidebb érték esetén zártan hibázik (fail closed). |
| `AUDIT_SIEM_HMAC_HEADER` | `X-Audit-Signature` | a `sha256=<hex>` értéket hordozó fejléc |
| `AUDIT_RETENTION_DAYS` | nincs (örök megőrzés) | pozitív egész az ütemezett törléshez |
| `AUDIT_CRON_SECRET` | nincs (a végpont rejtett) | Bearer token a `POST /api/cron/audit-purge` végponthoz (a `CRON_SECRET` is elfogadott) |

A syslog Node socketeket használ (saját hosztolású Node). A HTTPS webhook
Cloudflare Workerseken is működik. A továbbítás best-effort; ha garantált
másolatra van szükséged, használd a lehúzható exportot.

Maga a sor írása is best-effort — egy auditkiesés nem viheti magával a
vaultot —, egyetlen kivétellel: a sikeres `secret.reveal`. A titokfelfedő
végpont és a futásidejű betöltő (`/secrets/resolve`) csak az auditsor megírása
után adja ki a nyílt szöveget, különben `503`-mal válaszol.
