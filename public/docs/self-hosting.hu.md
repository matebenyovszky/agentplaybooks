# Önhosztolási útmutató

Telepítsd az AgentPlaybookst a saját infrastruktúrádra.

> ## Jelenlegi korlátozások — ezt olvasd el először
>
> *Utoljára ellenőrizve: 2026-10-01.*
>
> **1. Új projektet a `supabase/schema.sql` fájlból indíts, ne a
> `supabase/migrations/` mappából.** A migrations mappa csak inkrementális —
> nincs benne `CREATE TABLE` az alaptáblákhoz, és soha nem is volt, ezért üres
> adatbázison az első utasításnál elbukik. A `supabase/schema.sql` a teljes
> jelenlegi séma pillanatképe, és egy új projektnek csak erre van szüksége; a
> migrációk az ettől a pillanatképtől kezdődő előremenő történetet írják le.
>
> A 2026 októbere előtti `schema.sql` fájlból inicializált adatbázisokból
> hiányoznak a memóriatörténet objektumai (`memory_entries`, `memory_history`,
> `memory_at`, `is_archived`), és rajtuk a memóriakeresés hibára fut. Ha a
> `select to_regclass('public.memory_entries')` null értéket ad vissza,
> alkalmazd a `20260911042912_memory_time_and_history.sql`, majd a
> `20260913173449_harden_public_functions.sql` migrációt.
>
> **2. Az „önhosztolt” azt jelenti, hogy saját Supabase-t futtatsz, nem csak
> saját Postgrest.** Minden API-útvonal a Supabase Data API-t kérdezi le, a
> hitelesítés pedig Supabase Auth, ezért egy puszta PostgreSQL-szerver nem elég.
> Helyszíni telepítéshez futtasd az
> [önhosztolt Supabase stacket](https://supabase.com/docs/guides/self-hosting/docker),
> és állítsd rá a `NEXT_PUBLIC_SUPABASE_URL` értékét. Az alkalmazáson nem kell
> változtatni.
>
> **3. Egy puszta PostgreSQL-konténer nem megfelelő.** A `docker-compose.yml`
> korábban tartalmazott egyet; azért került ki, mert az alkalmazás soha nem
> kérdezte le, az inicializáló lépése pedig `auth.uid()` hívást tartalmazó
> Supabase-migrációkat futtatott egy sima `postgres:16-alpine` képen, ami
> hibával leáll. Helyette a teljes Supabase stacket futtasd.

## Előfeltételek

- Node.js 20+
- Egy Supabase-projekt (az ingyenes csomag is elég)
- Cloudflare-fiók (az ingyenes csomag is elég)
- Git

## 1. lehetőség: Cloudflare Pages (ajánlott)

Az AgentPlaybooks önhosztolásának legegyszerűbb módja.

### 1. lépés: A repository forkolása

Forkold a [github.com/matebenyovszky/agentplaybooks](https://github.com/matebenyovszky/agentplaybooks) repositoryt a saját fiókodba.

### 2. lépés: Supabase-projekt létrehozása

1. Nyisd meg a [supabase.com](https://supabase.com) oldalt, és hozz létre egy új projektet
2. Jegyezd fel a projekt URL-jét és az anon kulcsot a Settings > API oldalról
3. Új adatbázist a `supabase/schema.sql` fájlból inicializálj. Meglévő
   telepítésen csak a jelenlegi sémájánál újabb migrációkat alkalmazd. A
   hordozható mentési API-nak szüksége van a
   `20260922213700_portable_playbook_snapshots.sql` migrációra, mielőtt az új
   CLI-t közzéteszed vagy `push` műveletre használod:

```bash
# Fresh Supabase project: run supabase/schema.sql in the SQL editor.
# Existing project: apply the pending forward migration(s), then deploy the API.
```

### 3. lépés: Csatlakozás a Cloudflare Pageshez

1. Nyisd meg a [Cloudflare Dashboard](https://dash.cloudflare.com) felületét
2. Lépj a **Workers & Pages** részre
3. Kattints a **Create application** > **Pages** > **Connect to Git** lehetőségre
4. Válaszd ki a forkolt repositoryt
5. Add meg a build beállításait:

| Beállítás | Érték |
|---------|-------|
| Framework preset | Next.js |
| Build command | `npm run build:worker` |
| Build output directory | `.open-next` |

6. Add hozzá a környezeti változókat:

| Változó | Érték |
|----------|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | A Supabase URL-ed |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | A Supabase anon kulcsod |
| `SUPABASE_SERVICE_ROLE_KEY` | A Supabase service role kulcsod |

7. Telepíts!

### 4. lépés: Hitelesítési szolgáltatók beállítása

A Supabase Dashboard > Authentication > Providers oldalon:

1. Kapcsold be az Email/Password lehetőséget
2. (Opcionális) Állítsd be a Google, GitHub, LinkedIn (OIDC) vagy Microsoft (Azure) OAuth-ot

Az átirányítási URL-eket állítsd `https://your-domain.pages.dev/*` értékre.

A bejelentkezési oldal megkérdezi a Supabase Authot, hogy mely szolgáltatók vannak bekapcsolva (`/auth/v1/settings`), és csak azokat mutatja. Egy csak e-mailes bejelentkezéssel rendelkező példány csak az e-mail-űrlapot mutatja; egy csak Microsofttal rendelkező példány csak a Microsoft gombot. Az e-mailes bejelentkezés kikapcsolása elrejti az e-mail-űrlapot, a regisztráció kikapcsolása pedig a regisztrációs hivatkozást.

#### Microsoft Entra ID (önhosztolt Supabase)

Regisztrálj egy webalkalmazást a Microsoft Entra ID-ben a `https://<your-supabase-auth-host>/auth/v1/callback` átirányítási URI-val, hozz létre egy client secretet, majd állítsd be ezeket a Supabase Auth (GoTrue) konténeren, és indítsd újra:

```bash
GOTRUE_EXTERNAL_AZURE_ENABLED=true
GOTRUE_EXTERNAL_AZURE_CLIENT_ID=<application (client) id>
GOTRUE_EXTERNAL_AZURE_SECRET=<client secret value>
GOTRUE_EXTERNAL_AZURE_URL=https://login.microsoftonline.com/<tenant id>
GOTRUE_EXTERNAL_AZURE_REDIRECT_URI=https://<your-supabase-auth-host>/auth/v1/callback
```

Ha a tenantot a `GOTRUE_EXTERNAL_AZURE_URL` értékben adod meg, a bejelentkezés a saját szervezetedre korlátozódik. Az Entra ID a localhost kivételével mindenhol HTTPS átirányítási URI-t követel meg, ezért a Supabase Auth végpontnak tanúsítvány kell. Add hozzá az alkalmazásod URL-jét a `GOTRUE_URI_ALLOW_LIST` listához, hogy a bejelentkezés vissza tudjon térni oda.

#### Asztali agentek egyszeri bejelentkezéssel (Hermes, CLI)

Ugyanaz az Entra ID-bejelentkezés asztali agenteket is kiszolgálhat, így a csapatban senkinek sem kell `apb_` kulccsal bajlódnia. Az agent egyszer bejelentkezik az Entra ID-be a böngészőben (Entra-hoz csatlakoztatott Windows-gépen az Edge ezt a Windows-bejelentkezésből, kérdés nélkül elvégzi), utána csendben megújítja a munkamenetet. Minden megújítás friss Entra ID-tokent kér, és a `POST /api/auth/entra` végponton beváltja egy rövid életű munkamenetre, amely ugyanahhoz a felhasználóhoz tartozik, mint a webes bejelentkezésé. Az agent pontosan azokat a playbookokat, memóriát és futásidejű titkokat látja, amelyeket ez a felhasználó elér, az audit-nyomvonal pedig a felhasználót nevezi meg.

1. A webes bejelentkezéssel **azonos** alkalmazásregisztrációban add hozzá a **Mobile and desktop applications** platformot a `http://localhost` átirányítási URI-val, és állítsd az **Allow public client flows** beállítást *Yes* értékre. Egyetlen regisztrációt használj: az Entra `sub` claimje alkalmazásonként eltér, így egy második regisztráció második fiókot hozna létre ugyanannak a személynek.
2. Add hozzá az `email` és `xms_edov` opcionális ID-token claimeket, és adj rendszergazdai hozzájárulást az `openid`, `profile`, `email`, `offline_access` és `User.Read` engedélyekhez.
3. Az alkalmazáson állítsd be:

   ```bash
   ENTRA_TENANT_ID=<tenant id>
   ENTRA_CLIENT_ID=<application (client) id>
   ```

   Ezek nem titkok: a `GET /api/auth/entra` közzéteszi őket, így a CLI-nek csak a példány URL-jére van szüksége.
4. Minden gépen:

   ```bash
   agentplaybooks login --entra --url=https://<your-server>
   ```

   Ezután a klienseket kulcs helyett a munkamenetre irányítsd:
   - MCP stdio-n keresztül: `agentplaybooks mcp stdio --entra --url=https://<your-server>/api/mcp/<guid>`
   - Hermes memóriaszolgáltató: az `agentplaybooks/config.json` fájlban (vagy az `AGENTPLAYBOOKS_TOKEN_COMMAND` változóban) állítsd a `token_command` értékét egy JSON-tömbre, például `["node", "<cli>/bin/agentplaybooks.js", "token", "--entra", "--json", "--url=https://<your-server>"]`. A csapat- és megosztott memória-playbookok ezután ugyanazt a bejelentkezést használják; egy beállított kulcs a saját playbookjánál továbbra is elsőbbséget élvez.
   - A futásidejű titkok (`/api/playbooks/<guid>/secrets/resolve`) a playbook tulajdonosának vagy egy szerkesztőjének munkamenetét fogadják el. Minden titoknak továbbra is engedélyeznie kell a futásidejű felfedést.

Az Entra refresh token és az aktuális access token a `~/.agentplaybooks/entra.json` fájlban tárolódik, Windowson Windows DPAPI-val titkosítva (máshol 0600 fájlmóddal). A Supabase refresh tokent nem adja ki. Minden megújítás az Entra ID-n keresztül megy, így az ott letiltott felhasználó akkor veszíti el a hozzáférést, amikor az aktuális access token lejár (alapértelmezés szerint egy óra, `GOTRUE_JWT_EXP`). Az `agentplaybooks whoami --entra` megmutatja, ki van bejelentkezve, az `agentplaybooks logout --entra` pedig eltávolítja a bejelentkezést.

**Megosztás Entra ID-csoportokkal.** Egy playbook megosztható egy Entra ID biztonsági csoporttal (Dashboard → Groups → *Register an Entra ID group*, az objektumazonosítója alapján, majd a playbook Sharing lapján). A tagokat minden asztali bejelentkezéskor és megújításkor az ID token `groups` claimjéből veszi át, így a hozzáférés külön Microsoft Graph-engedély nélkül követi a címtárat:

- Az alkalmazásregisztráció **Token configuration** részén add hozzá a *groups* claimet az ID tokenhez, és válaszd a **Groups assigned to the application** lehetőséget; ezután az Enterprise application **Users and groups** részén rendeld hozzá azokat a csoportokat, amelyekkel megosztani fogsz. Különben egy körülbelül 200-nál több csoportban lévő felhasználó nem kap listát a tokenben (ez az „overage”), és az Entra-eredetű tagságait az a bejelentkezés eltávolítja, amíg a tenant csoportszűrést, alkalmazásszerepköröket vagy csak az alkalmazáshoz rendelt csoportokat nem használ.
- Az `ENTRA_GROUP_MAX_AGE_HOURS` (alapértelmezés `168`) azt adja meg, mennyi ideig számít egy tagság az azt megerősítő bejelentkezés után. Akit az Entrában eltávolítanak a csoportból, legfeljebb ennyi ideig őrzi meg a hozzáférést rajta keresztül, akkor is, ha nem jelentkezik be újra. Az asztali agentek csendben megújítanak, így náluk naponta sokszor megerősítést kap.
- Csak a példányon regisztrált csoportokat rögzíti; a token többi csoportját figyelmen kívül hagyja.

Minden megújítás új Supabase Auth munkamenetet nyit. Állítsd be a `GOTRUE_SESSIONS_INACTIVITY_TIMEOUT` értékét (például `8h`), hogy a használatlanok törlődjenek. Ha a Supabase Auth a nonce miatt elutasítja az ID tokent, állítsd be a `GOTRUE_EXTERNAL_AZURE_SKIP_NONCE_CHECK=true` értéket. A Supabase Auth konténernek kimenő HTTPS-kapcsolat kell a `login.microsoftonline.com` felé a token-aláíró kulcsok miatt.

## 2. lehetőség: Docker

Saját szervereken való futtatáshoz.

### Microsoft SQL Server

Az SQL Server **nem támogatott**. Korábban itt élt egy kísérleti Drizzle/SQL
Server réteg. Azért került ki, mert mindössze két függvény kérdezett le rajta
keresztül, így a `DB_DIALECT=mssql` megosztott agyú telepítést eredményezett — a
playbooklista az SQL Serverből olvasott, minden más, köztük az összes
jogosultság-ellenőrzés, továbbra is a Supabase-ből —, és mindez hiba nélkül
elindult.

A sémák, a migráció és a Compose stack a git-történetben megmaradt; az eltávolítás
előtti utolsó commit a `08cb203`, így a `git checkout 08cb203 -- src/lib/db drizzle`
visszahozza őket.

Az SQL Server megfelelő támogatása azt jelentené, hogy minden megmaradt Supabase
Data API-hívást migrálni kellene, és a Supabase Authot le kellene cserélni, mivel
a GoTrue-nak nincs SQL Serveres megfelelője. Ha ma helyszíni adatbázisra van
szükséged, helyette az
[önhosztolt Supabase stacket](https://supabase.com/docs/guides/self-hosting/docker)
futtasd — az alkalmazás változtatás nélkül működik vele.

### docker-compose.yml és Dockerfile

Mindkettő a repository gyökerében található; ez az útmutató nem másolja le őket,
így itt nem tudnak elavulni.

A `docker-compose.yml` csak az alkalmazást futtatja. Szándékosan **nem**
tartalmaz PostgreSQL-szolgáltatást: az alkalmazás a Supabase Data API-val és
Authtal kommunikál, nem közvetlenül adatbázissal, így egy puszta
Postgres-konténer nem szolgálná ki. A `NEXT_PUBLIC_SUPABASE_URL` értékét egy
hosztolt projektre vagy a saját önhosztolt Supabase stackedre irányítsd.

Vedd figyelembe, hogy a `NEXT_PUBLIC_SUPABASE_URL` és a
`NEXT_PUBLIC_SUPABASE_ANON_KEY` nemcsak futásidejű változók, hanem build
argumentumok is — a Next.js beégeti őket a kliensoldali csomagba. Olyan
értékeknek kell lenniük, amelyeket a *böngésző* elér, és megváltoztatásuk
újraindítás helyett újraépítést igényel.

Ugyanezért a build előtt állítsd a `NEXT_PUBLIC_APP_URL` értékét a példány saját
originjére (például `https://agents.example.org`). Enélkül a kép a
`https://agentplaybooks.ai` címet hirdeti MCP OAuth erőforrásként a
`/.well-known/oauth-protected-resource` végponton és a generált hivatkozásokban.

### Intranetes példány TLS nélkül

A Hermes memóriaszolgáltató és az `apb memory setup` a localhost kivételével
elutasítja a sima HTTP-t, mert a playbook kulcsa minden kéréssel együtt utazik.
Olyan belső tesztpéldánynál, amelynek még nincs tanúsítványa, Hermes-profilonként
kifejezetten engedélyezd:

```bash
apb memory setup <guid> --target=hermes --url=http://agents.intranet:8007 --allow-insecure-http --apply
```

Ez a profil `agentplaybooks/config.json` fájljában rögzíti az
`"allow_insecure_http": true` beállítást. Éles használat előtt tedd a példányt
HTTPS mögé.

### Titkok betöltése klienstanúsítvánnyal (mTLS)

Az API-kulcsok a Node/Docker originnel változatlanul működnek. A tanúsítványos
kliensek nem: az origin alapértelmezés szerint csak a Cloudflare TLS-kontextusában
bízik, ezért az mTLS zárva marad, amíg egy lezáró nem ellenőrzi a
klienstanúsítványokat, és be nem állítod a `MTLS_MODE=proxy` értéket.

Az [önhosztolt mTLS útmutató](./self-hosted-mtls.md) az nginx-et, a Caddyt és a
Traefiket, egy `deploy/self-host/docker-compose.mtls.yml` példát, valamint egy
teszt-CA-hoz szükséges openssl parancsokat ismerteti. Magyarul: [Önhosztolt mTLS](./self-hosted-mtls.hu.md).

### Skill-csomagok

Egy robot-skill több száz fájlból és nagy bináris modellekből is állhat. A saját telepítésű példány az ilyen skill teljes könyvtárát egyetlen `.zip` vagy `.tar.gz` fájlként, a saját lemezén tárolja, a méret, a fájlszám és a könyvtármélység korlátozása nélkül. A hosztolt szolgáltatásnak nincs lemeze, ott csak [hivatkozás](./skills.md#nagy-kódcsomagok) használható.

A feltöltéshez `skills:write` jogú kulcs kell. A `-h` a testvér-skillekre mutató linkek helyére magukat a fájlokat teszi:

```bash
tar -czhf r1d-chess.tar.gz r1d-chess
curl -f -T r1d-chess.tar.gz -X POST \
  -H "Authorization: Bearer $AGENTPLAYBOOKS_API_KEY" \
  https://agents.example.org/api/playbooks/<guid>/bundles
```

A válasz tartalmazza a skill frontmatterjébe való `bundle:` blokkot. A `path` az archívumon belüli könyvtár:

```yaml
bundle:
  archive: <sha256>.tar.gz
  path: r1d-chess
```

A `get_skill` ezután a letöltő és kicsomagoló parancsokat is visszaadja. Ezek a kulcsot az `$AGENTPLAYBOOKS_API_KEY` változóból veszik, a példány címét pedig az `$AGENTPLAYBOOKS_URL` változóból, ha a `NEXT_PUBLIC_APP_URL` buildkor nem volt megadva. Az archívumot az töltheti le, aki a playbook skilljeit olvashatja.

- A feltöltésnek öt percen belül be kell fejeződnie, mert a Node ennyit enged egy kérésre. Az elé tett reverse proxy is korlátozhatja a méretet; nginxben állítsd be: `client_max_body_size 0`.
- Nincs kvóta: aki skillt szerkeszthet, megtöltheti a lemezt.
- A `scripts/self-host/backup.sh` ezt a kötetet nem menti. Mentsd külön:

```bash
docker compose exec -T app tar -C /data/skill-bundles -cf - . > skill-bundles.tar
```

- Az archívum egy playbookhoz tartozik. A playbook másolása nem másolja át, a törlése után pedig a playbook azonosítójáról elnevezett könyvtár a köteten marad.

### Futtatás

```bash
docker compose up -d --build
```

## 3. lehetőség: Vercel

Bár Cloudflare-re van optimalizálva, az alkalmazás Vercelen is működik.

1. Importáld a forkolt repositoryt a Vercelbe
2. Állítsd be a környezeti változókat
3. Telepíts

**Megjegyzés:** Néhány Cloudflare-specifikus funkció nem működik Vercelen.

## Adatbázis-migrációk

### Kezdeti beállítás

Futtasd le a `supabase/schema.sql` fájlt egyszer az üres adatbázison, a Supabase
SQL-szerkesztőjében vagy `psql` segítségével:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 --single-transaction -f supabase/schema.sql
```

### Frissítések

Fájlnév szerinti sorrendben alkalmazd a `supabase/migrations/` minden olyan
fájlját, amely újabb annál a sémánál, amelyből az adatbázis készült. Üres
adatbázison ne futtasd a `supabase db push` parancsot: az inkrementális történet
nem tudja létrehozni az alaptáblákat.

## Környezeti változók

| Változó | Kötelező | Leírás |
|----------|----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` | Igen | A Supabase-projekt URL-je |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Igen | A Supabase anon (nyilvános) kulcsa |
| `SUPABASE_SERVICE_ROLE_KEY` | Igen | A Supabase service role kulcsa (titkos) |
| `NEXT_PUBLIC_APP_URL` | Önhosztolásnál igen | A példány saját originje. Build időben beégetődik; ha nincs beállítva, az OAuth-metaadatok és a generált hivatkozások a `https://agentplaybooks.ai` címre mutatnak. |
| `SECRETS_ENCRYPTION_KEY` | A titoktárhoz igen | 64 hexadecimális karakter. A cseréje a meglévő titkokat visszafejthetetlenné teszi — újratitkosító eszköz még nincs. |
| `ALLOWED_ORIGINS` | Nem | Vesszővel elválasztott originek, amelyek hitelesített cross-origin API-hívásokat indíthatnak. A beállítása **lecseréli** az alapértelmezett listát, és egy önhosztolt példány pontosan ezt akarja — különben a projekt saját domainjei megbízhatók maradnak. Ha nincs beállítva, a korábbi viselkedés marad. |
| `SECRETS_REQUIRE_ALLOWED_HOSTS` | Nem | `true` esetén elutasítja minden olyan titok kimenő használatát, amely nem deklarált `allowed_hosts` listát. A mellékelt `docker-compose.yml` alapértelmezésként `true` értékre állítja; a hosztolt szolgáltatás kikapcsolva hagyja. |
| `OUTBOUND_DNS_CHECK` | Nem | Node-folyamatban alapértelmezés szerint be van kapcsolva: mielőtt egy hitelesítő adat elküldésre kerül, a célhely nevét feloldja, és elutasítja, ha bármelyik címe belső. Csak akkor állítsd `false` értékre, ha a kimenő forgalmat helyette hálózati rétegben kényszeríted ki. |
| `AUDIT_RETENTION_DAYS` | Nem | Pozitív egész szám: hány napig kell megőrizni az `audit_logs` sorait. Ha nincs beállítva, vagy `0` vagy `forever`, minden sor megmarad. Egy playbook, szerver vagy fiók törlése nem távolítja el a nyomvonalát. Olyan ütemezőt igényel, amely meghívja a `POST /api/cron/audit-purge` végpontot. |
| `AUDIT_CRON_SECRET` | Nem | Bearer token a példányszintű törlési végponthoz. Ha nincs beállítva, a végpont rejtve marad. A `CRON_SECRET` is elfogadott. |
| `AUDIT_SYSLOG_URL` | Nem | Opcionális RFC 5424 továbbító: `udp://host:514`, `tcp://host:514` vagy `tls://host:6514`. Alapértelmezés szerint ki van kapcsolva. |
| `AUDIT_SIEM_WEBHOOK_URL` | Nem | Minden auditesemény opcionális HTTPS POST-ja. Alapértelmezés szerint ki van kapcsolva. Szükség van hozzá az `AUDIT_SIEM_WEBHOOK_SECRET` értékre (≥32 véletlen bájt, nem jelszó) egy HMAC `X-Audit-Signature` fejléchez. |
| `NO_EGRESS` | Nem | Air-gapped példányon állítsd `true` értékre az opcionális kimenő hívások letiltásához (jelenleg: MCP registry keresés), hacsak a `MCP_REGISTRY_URL` nem egy belső tükörre mutat. Ha nincs beállítva, a hosztolt alapértelmezés marad. |
| `SKILL_BUNDLE_DIR` | Nem | A feltöltött skill-csomagok könyvtára. A mellékelt `docker-compose.yml` egy kötetre állítja. Ha nincs beállítva vagy üres, a feltöltés nem engedélyezett. Lásd: [Skill-csomagok](#skill-csomagok). |
| `MCP_REGISTRY_URL` | Nem | Felülbírálás a `GET /api/mcp-registry/search` végponthoz. Ha nincs beállítva, a hivatalos registryt használja. Üres érték letiltja. Belső URL-t akkor is használ, ha `NO_EGRESS=true`. |
| `ENTRA_TENANT_ID`, `ENTRA_CLIENT_ID` | Nem | Microsoft Entra ID egyszeri bejelentkezés asztali agentekhez (`POST /api/auth/entra`). Mindkettőnek GUID-nak kell lennie, és a client id-nek annak kell lennie, amelyet a Supabase Auth `azure` szolgáltatója használ. Ha nincs beállítva, a végpont le van tiltva. Lásd: [Asztali agentek egyszeri bejelentkezéssel](#asztali-agentek-egyszeri-bejelentkez-ssel-hermes-cli). |
| `MTLS_MODE` | Nem | Tanúsítványos hitelesítés titokkliensekhez. Alapértelmezés `cloudflare` (hosztolt éles környezet). Klienstanúsítványokat ellenőrző TLS-lezáró mögött állítsd `proxy` értékre; az `off` letiltja a tanúsítványos hitelesítést. Ismeretlen érték zárva marad. Lásd: [Önhosztolt mTLS](./self-hosted-mtls.md). |
| `MTLS_PROXY_FINGERPRINT_HEADER` | Nem | Kötelező, ha `MTLS_MODE=proxy`. A fejléc, amelyet a lezáró a klienstanúsítvány ellenőrzése után beállít (hex SHA-256 vagy PEM). |
| `MTLS_PROXY_VERIFY_HEADER` | Nem | Proxy módban kötelező. Ennek a fejlécnek `SUCCESS` értékűnek kell lennie, különben az mTLS elutasításra kerül. |
| `MTLS_TRUSTED_PROXIES` | Nem | Kötelező, ha `MTLS_MODE=proxy`. A lezáró IP-címei/CIDR-tartományai vesszővel elválasztva. A hitelesített X-APB-Proxy-Address értéknek egyeznie kell; ehhez MTLS_PROXY_SHARED_SECRET is szükséges. |

A meglévő adatbázisoknak szükségük van a `20261024120000_audit_logs_compliance.sql` migrációra (hash-lánc visszatöltése, auditor szerepkör, megőrzési ellenőrzőpontok). Ez a migráció minden `audit_logs` sort újraír, és **éles környezetben jóváhagyás és mentés nélkül nem szabad alkalmazni**. Kövesd a [`scripts/ops/audit-migration/RUNBOOK.md`](https://github.com/matebenyovszky/agentplaybooks/blob/main/scripts/ops/audit-migration/RUNBOOK.md) leírását. Az alkalmazásváltozás merge-ölése/telepítése **előtt** alkalmazd; a korábban telepített alkalmazás elviseli az additív sémát. Lásd: [Auditnaplók](./audit-logs.md).

Három későbbi migráció nem ír újra sorokat, és a szokásos módon alkalmazható:

- `20261025124500_audit_logs_tamper_resistance.sql` — a nyomvonalnak már nincsenek idegen kulcsai, így egy playbook, MCP-szerver vagy fiók törlésekor a sorai és a hash-lánca megmaradnak; a DELETE és a TRUNCATE a megőrzési függvény kivételével elutasításra kerül; az ellenőrzőpontok megváltoztathatatlanok.
- `20261025130000_audit_config_changes.sql` — a playbookok (a láthatóságot is beleértve), skillek, MCP-szerverek, API-kulcsok és közreműködők változásait triggerek rögzítik, bármelyik API-útvonalon történtek, az alkalmazás által hitelesített végrehajtóval együtt.
- `20261025140000_private_instance.sql` — az alább leírt privát példány kapcsoló.

### Privát példány

Egy szervezet számára üzemeltetett példánynak általában nincs mit közzétennie.
Kapcsold be a privát példány kapcsolót, és ekkor egyetlen playbook sem lehet
nyilvános vagy nem listázott, így a nyilvános listáknak, egy nyilvános playbook
MCP-végpontjának és egy nem listázott playbook GUID alapján történő olvasásának
bejelentkezés nélkül nincs mit kiszolgálnia. Adatbázis-paraméter beállításához
superuser kell; a hivatalos önhosztolt Supabase képen ez a `supabase_admin`, nem
a `postgres`:

```bash
docker exec -i supabase-db psql -U supabase_admin -d postgres <<'SQL'
ALTER DATABASE postgres SET agentplaybooks.private_instance = 'on';
UPDATE public.playbooks SET visibility = 'private' WHERE visibility <> 'private';
SQL
docker restart supabase-rest
```

Az újraindítás révén a Data API poolban lévő kapcsolatai átveszik a beállítást;
addig a beállítás előtt megnyitott kapcsolatok nem kényszerítik ki. A kapcsolótól
függetlenül egy playbookhoz kötött API-kulcs — egy agent hitelesítő adata — nem
teheti a playbookot nyilvánossá vagy nem listázottá.

### Air-gapped / kimenő forgalom nélkül

Egy helyi vagy kormányzati telepítés nem nyithat utat az üzemeltető hálózatából
kifelé. Az éles Dockerfile már beállítja a `NEXT_TELEMETRY_DISABLED=1` értéket.
Állítsd be a `NO_EGRESS=true` értéket (és a `SECRETS_REQUIRE_ALLOWED_HOSTS=true`
értéket, ha az agentek nem választhatnak tetszőleges `use_secret` célhelyet). A
**No egress** GitHub Actions workflow (`deploy/airgap/`) az automatizált
bizonyíték: a stack egy `internal: true` beállítású Docker-hálózaton fut, egy
DNS-nyelő csak a compose szolgáltatásneveit engedi, és a job elbukik, ha
bármilyen külső névfeloldást vagy kimenő csomagot kísérelnek meg.

| Hívás | Mikor | Letiltás / rögzítés |
| --- | --- | --- |
| Geist betűtípusok (`next/font/local`) | **Build időben.** Commitolt változó betűtípusok a `src/app/fonts/` mappában (a #200-ban merge-ölve). A `next build` nem tölt le Google Fontst. | Nincs mit letiltani. Az `npm ci` továbbra is igényel registryt (vagy offline gyorsítótárat). |
| Next.js telemetria | Az éles képben letiltva (`NEXT_TELEMETRY_DISABLED=1`). | Hagyd beállítva ezt a változót. |
| Hivatalos MCP registry (`registry.modelcontextprotocol.io`) | Csak a `GET /api/mcp-registry/search`, amikor valaki a dashboard keresőjét használja. | `NO_EGRESS=true`, vagy `MCP_REGISTRY_URL=` a letiltáshoz, vagy `MCP_REGISTRY_URL=http://…` egy belső tükörhöz. |
| `use_secret` / titokproxy | Amikor egy agent vagy API-kliens URL-t ad meg. Ez maga a funkció. | Rögzíts minden titkot `allowed_hosts` listával; állítsd be a `SECRETS_REQUIRE_ALLOWED_HOSTS=true` értéket, hogy a nem rögzített titkok ne juthassanak ki. |
| OAuth tokencsere (Google, Microsoft, LinkedIn, X) | Csak ha beállítod ezeket a szolgáltatókat, és végigmész egy hozzájárulási folyamaton. | Hagyd letiltva a szolgáltatókat (az önhosztolt alapértelmezés). |
| Entra ID / egyéb SSO | A bejelentkezés az IdP-re irányít át. | Air-gapped példányon ne kapcsolj be külső IdP-t; használj e-mailes hitelesítést a helyi GoTrue-val, vagy belső IdP-t. |
| Seed / import szkriptek | Kézi eszközök (a `scripts/seed-data.ts` a GitHubbal kommunikál). | Ne futtasd őket az air-gapped gépen. |
| Hosztolt termék-URL-ek a generált szövegben (`agentplaybooks.ai` az OAuth-metaadatokban, a plugin-exportban, a dokumentációs hivatkozásokban) | Karakterlánc-összeállítás, nem hálózati hívás. | Állítsd a `NEXT_PUBLIC_APP_URL` értékét erre a példányra **build** időben. |

Az air-gap CI-job továbbra is a hálózat elszigetelése **előtt** építi és tölti le
a képeket (az `npm ci`-nek és az alapképek letöltésének szüksége van rá). A
betűtípusoknak már nincs. A megfigyelő az adott kép futását méri
`NO_EGRESS=true` mellett.

### Titok rögzítése adott célhelyekhez

A `use_secret` és a `POST /api/playbooks/:guid/secrets/proxy` egy visszafejtett
hitelesítő adatot illeszt be egy olyan kérésbe, amelynek URL-jét a hívó adja meg.
Az agent soha nem látja a nyílt szöveget, de a célhelyet ő választja — így egy
`secrets:read` kulccsal rendelkező hívó, akár egy kontextusába injektált
utasításokat követő agent is, bármilyen hosztot megadhat.

Ezért egy titok rögzítheti önmagát:

```bash
curl -X PUT 'https://your-domain.com/api/playbooks/GUID/secrets/GITHUB_TOKEN' \
  -H "Authorization: Bearer apb_your_key" \
  -H "Content-Type: application/json" \
  -d '{"allowed_hosts": ["api.github.com", "*.githubusercontent.com"]}'
```

A bejegyzések kis- és nagybetűre nem érzékeny hosztnevek. A bevezető `*.` az
aldomainekre illeszkedik, de a puszta domainre nem, ezért ha mindkettő kell, add
meg mindkettőt. A be nem állított vagy üres lista bármely célhelyet jelenti, így
a meglévő titkok változatlanul működnek; állítsd be a
`SECRETS_REQUIRE_ALLOWED_HOSTS=true` értéket, ha a példányodon kötelezővé akarod
tenni a rögzítést (a mellékelt `docker-compose.yml` ezt teszi).

Egy API-kulcs szűkítheti egy titok listáját, de nem bővítheti és nem törölheti,
és nem kapcsolhatja be az API-kulcsos felfedést: ezek a tulajdonos döntései.
Ugyanígy egy MCP-szerver konfigurációjának vault-titkokra irányításához a
tulajdonos vagy egy `secrets:read` jogú kulcs kell, mert a konfiguráció dönti el,
hová kerülnek elküldésre.

A belső célhelyeket elutasítja: a loopback, privát, link-local és carrier-grade
NAT címeket bármilyen IPv4 vagy IPv6 írásmódban, az egycímkés neveket (például
egy Docker-szolgáltatást), valamint a `*.local` / `*.internal` neveket. A nevet
fel is oldja, és elutasítja, ha bármely cím, amelyre feloldódik, belső. Az olyan
nevet, amelynek DNS-válasza az ellenőrzés és a kapcsolódás között megváltozik,
ez nem fedi le; az alkalmazáskonténert olyan belső hálózatok felé vezető útvonal
nélkül futtasd, amelyekre nincs szüksége, hogy a kimenő forgalmi szabályzat is
lefedje.

### Felhasználó kiléptetése

Amikor valaki távozik, egy lépésben tiltsd le a fiókot, és vond vissza mindazt,
ami mögötte áll:

```bash
SUPABASE_URL=https://supabase.example.org SUPABASE_SERVICE_ROLE_KEY=...   python3 scripts/self-host/offboard-user.py person@example.org
```

A szkript kitiltja a fiókot a Supabase Authban, és deaktiválja a fiók
felhasználói API-kulcsait, valamint az általa birtokolt playbookok API-kulcsait
és tanúsítványos klienseit. Az API emellett egy kitiltott vagy törölt fiók
megmaradt hitelesítő adatait és le nem járt munkamenet-tokenjeit a következő
kérésüktől kezdve elutasítja, így már az Auth dashboardon végzett kitiltás
önmagában is megállítja őket; a szkript a visszavonást tartóssá és az
audit-nyomvonalban láthatóvá teszi (`api_key.revoke`). A playbookok és az
audit-nyomvonal megmaradnak; a playbookokat külön rendeld máshoz vagy töröld.
Külső IdP (Entra ID) esetén a személyt ott is távolítsd el.

Az a felhasználó, aki elvesztett egy eszközt, bejelentkezett munkamenetből a
`POST /api/user/credentials/revoke-all` hívással visszavonhatja a saját
hitelesítő adatait.

## Egyéni domain

### Cloudflare Pages

1. Nyisd meg a Pages-projektedet > Custom domains
2. Add hozzá a domainedet
3. Állítsd be a DNS-t (Cloudflare-en vagy külső szolgáltatónál)

### SSL

A Cloudflare Pages automatikusan biztosít SSL-tanúsítványokat.

## Frissítés

### Cloudflare Pages

Pusholj a main branchedre. A Cloudflare automatikusan újraépít és telepít.

### Docker

```bash
git pull
docker-compose build
docker-compose up -d
```

## Monitorozás

### Cloudflare Analytics

Beépített analitika érhető el a Cloudflare Dashboardon.

### Supabase Dashboard

Figyeld az adatbázis-használatot, a hitelesítési eseményeket és az API-hívásokat.

## Mentés

Az adatbázis (a vault-táblákat is beleértve), az objektumtár és a konfiguráció
helyszíni mentése — a titkosítási mesterkulcs külön tárolásával — a
[Helyszíni mentés és visszaállítás](./backup-restore.md) oldalon van leírva. Ez a
runbook lefedi az ütemezést, az archívum titkosítását, a megőrzést, az offsite
másolatot, az RPO/RTO-t, az üres gépre történő visszaállítás menetét és az
automatizált restore drillt (`scripts/self-host/backup.sh`,
`restore.sh`, `restore-drill.sh`).

A hosztolt Supabase-projektek kiegészítésként továbbra is használhatják a
dashboardot vagy a CLI-t:

```bash
# Using Supabase CLI (hosted project)
supabase db dump > backup.sql

# Or use Supabase Dashboard > Database > Backups
```

Egy SQL-alapú `supabase db dump` nem helyettesíti a runbookban leírt titkosított,
offsite archívumot, és nem tartalmazza a `SECRETS_ENCRYPTION_KEY` értékét.

## Hibaelhárítás

### A build sikertelen

1. Ellenőrizd a Node.js verzióját (20+ szükséges)
2. Töröld a node_modules mappát, és telepítsd újra a függőségeket
3. Ellenőrizd, hogy a környezeti változók be vannak-e állítva

### A hitelesítés nem működik

1. Ellenőrizd a Supabase URL-t és a kulcsokat
2. Ellenőrizd az átirányítási URL-eket a Supabase Auth beállításaiban
3. Győződj meg róla, hogy az RLS-szabályzatok alkalmazva vannak
4. Hiányzik egy szolgáltató gombja: a bejelentkezési oldal csak azokat a szolgáltatókat mutatja, amelyeket a `/auth/v1/settings` bekapcsoltként jelent. Ha ez a végpont nem érhető el, csak az e-mail-űrlap jelenik meg.

### Az API 500-at ad vissza

1. Ellenőrizd a Supabase service role kulcsot
2. Ellenőrizd, hogy az adatbázis-migrációk sikeresen lefutottak-e
3. Nézd meg a Cloudflare Worker naplóit

## Biztonsági ellenőrzőlista

- [ ] A környezeti változók titokként vannak beállítva (nem a kódban)
- [ ] A SUPABASE_SERVICE_ROLE_KEY soha nem kerül ki a kliensre
- [ ] Az RLS minden táblán be van kapcsolva
- [ ] A hitelesítési szolgáltatók helyes átirányítási URL-ekkel vannak beállítva
- [ ] Az egyéni domain HTTPS-t használ
- [ ] A titkosított adatbázis- és tárolómentések ütemezetten futnak, offsite másolattal
- [ ] A `SECRETS_ENCRYPTION_KEY` a mentési archívumtól külön van tárolva
- [ ] Az üres gépre történő restore drill lefutott, és az RTO rögzítve van
- [ ] A sérülékenységi bejelentések a [SECURITY.md](https://github.com/matebenyovszky/agentplaybooks/blob/main/SECURITY.md) szerint történnek; az incidensbejelentés az [incidens-runbook](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/incident-runbook.md) szerint zajlik (a bejelentő szervezet az üzemeltető)
- [ ] A kiadási SBOM-okat éles telepítés előtt a [`cosign verify-blob`](https://github.com/matebenyovszky/agentplaybooks/blob/main/docs/security/supply-chain.md) paranccsal ellenőrzik

A beszállítói értékelési csomag (architektúra, kriptográfiai állítások, eszközleltár, 7/2024 MK r. / NIST kockázati sablon, ismert hiányosságok) a [`docs/security/`](../../docs/security/README.md) mappában található. A hiteles nyelv a magyar (`*.hu.md`). Compose-változás után frissítsd az élő leltárt az `npm run inventory:self-host` paranccsal. Rövid összefoglaló a weboldalon: [Biztonsági dokumentációs csomag](./security.md).
