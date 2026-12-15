# Federált MCP- és OpenAPI-eszközök

Az AgentPlaybooks egy külső MCP- vagy OpenAPI-kapcsolatot tárolhat egy playbookban, és a playbook élő MCP-végpontján keresztül teheti elérhetővé. Az agentnek csak ezt kell beállítania:

```text
https://agentplaybooks.ai/api/mcp/PLAYBOOK_GUID
```

A végpont felderíti az upstream eszközöket, `SERVER_NAME__TOOL` névtérbe helyezi őket (pl. `supabase__execute_sql`; két azonos nevű szerver mindegyike rövid azonosító-töredéket kap), és a hívásokat a megfelelő upstreamhez proxyzza. A régebbi `ext__SERVER_ID__TOOL` írásmódot híváskor továbbra is elfogadja. Az MCP-erőforrások visszafejthető `mcp-proxy://` URI-kat használnak.

## Támogatott kapcsolatok

- MCP Streamable HTTP JSON- vagy SSE-válaszokkal
- A playbookba ágyazott vagy `spec_url` címről betöltött OpenAPI 3.x specifikációk
- Bearer tokenes és API-kulcsos hitelesítés
- OAuth 2.0 client credentials tokengyorsítótárazással
- 100 ms és 60 másodperc között beállítható timeoutok
- Opcionális, playbook API-kulcsos hozzáférés-szabályozás
- AES-GCM-mel titkosított titoktárolás
- Csak metaadatokat tartalmazó auditnaplók (művelet, cél, státusz, késleltetés, hibakód, request ID)

A privát, loopback, link-local, `.local` és `.internal` célok tiltottak. HTTPS kötelező, kivéve, ha fejlesztéshez kifejezetten bekapcsolod az `allow_insecure_http` beállítást.

## Indulás sablonból

A `GET /api/connections` kapcsolatsablonok gondozott katalógusát adja vissza, így
egy ismert szolgáltatás hozzáadása egy név kiválasztása, nem a transport JSON
nulláról való megírása. Szűrj a `?category=` paraméterrel, vagy kérj le egyet az `?id=` paraméterrel.

A sablon nem hitelesítő adat. Minden bejegyzés **név szerint** hivatkozik a
titkaira, és ezeket a neveket a playbook Secrets fülén várja — ugyanazzal a
feloldással, amelyet egy federált hívás futásidőben használ. A végpont
nyilvános, mert nincs benne semmi védendő.

Minden bejegyzés tartalmazza:

| Mező | Jelentés |
|---|---|
| `transport_type`, `transport_config` | Beillesztésre kész, az auth blokkban a titkok *neveivel* |
| `secrets[]` | Minden név, amelyre a konfig hivatkozik, azzal együtt, honnan szerezhető be az érték |
| `placeholders[]` | Értékek, amelyeket előbb ki kell töltened, például egy project ref |
| `requiresConsent` | Igaz, ha a hitelesítő adathoz egyszeri OAuth-hozzájárulás kell |
| `source` | `live-config`, ha egy élesben már működő szerverről származik, egyébként `provider-docs` |

A katalógust a CI a valódi feloldóval szemben ellenőrzi: egy sablon nem
deklarálhat olyan titkot, amelyet a federáció soha nem keresne, és nem
hivatkozhat olyanra, amelyet elfelejtett dokumentálni. Ez akadályozza meg, hogy
az adatok csendben elavuljanak.

## MCP-konfiguráció

Válaszd az **MCP Servers → Connection → MCP Streamable HTTP** lehetőséget:

```json
{
  "url": "https://research.example.com/mcp",
  "timeout_ms": 15000,
  "access": "playbook_api_key",
  "auth": {
    "type": "oauth2_client_credentials",
    "token_url": "https://research.example.com/oauth/token",
    "client_id": "agentplaybooks",
    "client_secret": "client_secret",
    "scopes": ["tools:read", "tools:call"]
  }
}
```

Az érzékeny értéket a playbook **Secrets** fülén tárold azon a néven, amelyre a
konfig hivatkozik — itt `client_secret` —, és híváskor feloldódik. Az érték
soha nem jelenik meg a transport konfigban.

### Felhasználói hatókörű API-k: `oauth2_refresh_token`

A `client_credentials` a gépek közötti API-kat fedi le. Azoknak a
szolgáltatásoknak, amelyek *egy felhasználó nevében* működnek — Gmail, LinkedIn,
X, Facebook —, az adott felhasználó hozzájárulásával szerzett token kell, a
hozzájáruláshoz pedig böngészős átirányítás és egy callback URL, amelyet egy
playbook sehol sem tud hosztolni.

A megoldás az, hogy a hozzájárulás **egyszeri** lépés. Szerezz be egy refresh
tokent a rendszeren kívül, tárold a vaultban, és onnantól a megújítás egy
közönséges POST, amelyet a federáció elvégez helyetted:

```json
{
  "url": "https://gmail.example.com/mcp",
  "auth": {
    "type": "oauth2_refresh_token",
    "token_url": "https://oauth2.googleapis.com/token",
    "client_id": "your-app.apps.googleusercontent.com",
    "client_secret": "GOOGLE_CLIENT_SECRET",
    "refresh_token_secret": "GMAIL_REFRESH_TOKEN"
  }
}
```

A `refresh_token_secret` és a `client_secret` **titoknevek**, nem értékek;
mindkettőt a Secrets fülön tárold. Egy PKCE-t használó nyilvános kliensnek nincs
client secretje — hagyd el a `client_secret` mezőt, és csak a refresh token
szükséges.

A `client_id` ezzel szemben **literál érték**, és ide tartozik, nem a vaultba.
Nem titok: az authorize URL-ben utazik, amely a felhasználó böngészőjében nyílik
meg, és az OAuth-specifikáció nyilvánosnak tekinti. Ha titkosítanánk, egy URL
összeállításához is `reveal` kellene. Ez a mező az egyetlen hely, ahol él — a
federáció híváskor innen olvassa, és az `agentplaybooks auth` is ugyanezt a
mezőt olvassa, így nem kell minden futtatáskor megadni.

#### Az első refresh token megszerzése

A federáció a refresh tokent korlátlanul megújítja, de az elsőt nem tudja
megszerezni: ahhoz böngésző és átirányítási cél kell, egy Workernek pedig egyik
sincs. A CLI ezt egyszer elvégzi:

```bash
agentplaybooks auth gmail
```

A client id a fent beállított MCP-szerverből jön. A felülíráshoz add meg a
`--client-id=…` kapcsolót (vagy állítsd be az `AGENTPLAYBOOKS_OAUTH_CLIENT_ID`
változót) — akkor is, ha a szerverkonfig még a katalógus helyőrzőjét tartalmazza.

A sablont a `/api/connections` végpontról olvassa, és authorization-code + PKCE
folyamatot futtat egy `127.0.0.1` címen lévő loopback átirányítással. Amit
**nem** csinál, az a kód cseréje: a kódot és a verifiert a
`POST /api/playbooks/:guid/secrets/oauth-exchange` végpontra küldi, és a szerver
fejezi be a cserét.

Ez a szétválasztás szándékos. Egy cserén két hitelesítő adat halad át, és
mindkettő a vaultba tartozik: a **client secret** a kéréssel megy ki, a
**refresh token** pedig a válaszban jön vissza. Ha ez szerveroldalon történik,
egyik sem érinti a fejlesztő gépét — a CLI csak az authorization code-ot és a
verifiert tartja a kezében, amelyek egyszer használatosak és rövid életűek.

Előbb tárold a client secretet a vaultban:

```bash
agentplaybooks secrets push GOOGLE_CLIENT_SECRET
agentplaybooks auth gmail
```

Ha az `auth`-ot nélküle futtatod, jelzi ezt, és megnevezi a parancsot — még a
böngésző megnyitása előtt, így a szolgáltatóhoz tett kitérő nem vész kárba. Egy
nyilvános PKCE-kliensnek nincs titka, és nincs is szüksége rá.

A refresh token a sablon által deklarált néven tárolódik, a tokenvégpont
hosztjához rögzítve, és nem felfedhetőként megjelölve — azért létezik, hogy
szerveroldalon használják fel, így semminek nem kell visszaolvasnia. A végpont
válasza a titok nevét tartalmazza, és azt, hogy létrejött vagy rotálódott,
tokent nem.

A tokenvégpontot a katalógusból olvassa sablonazonosító alapján, és **soha**
nem a kérésből. Egy hívó által megadott token URL miatt ez a végpont bármilyen,
a hívó által megnevezett címnek kiadná a client secretet.

A hozzáférési tokenek röviddel a lejáratuk előttig gyorsítótárazódnak. Mivel
egyes szolgáltatók minden használatkor rotálják a refresh tokent, a
gyorsítótárkulcs a token lenyomatát tartalmazza, nem magát a tokent, így egy
megújított token nem olvashat elavult bejegyzést. Ha a megnevezett titok
hiányzik, a hibaüzenet megnevezi (`Missing secret:
GMAIL_REFRESH_TOKEN`), ahelyett hogy általános upstream hibaként bukna el.

Bearer hitelesítéshez használd a `{"type":"bearer","token_secret":"token"}` beállítást, és tárold a `{"token":"..."}` értéket. API-kulcshoz állítsd be a `type`, `header`, `prefix` és `api_key_secret` mezőt.

### Hogyan oldódnak fel a titoknevek

A `token_secret`, `api_key_secret` vagy `client_secret` mezőben megadott név **hivatkozás**, nem érték. Híváskor pontos névegyezéssel a playbook Secrets vaultjából oldódik fel — ugyanabból a tárolóból, amelyet a `use_secret` eszköz és a Secrets fül is használ. Nincs második hely, ahol keresne: egykor létezett szerverenkénti tároló, de megszüntettük, mert a leginkább ellopásra érdemes hitelesítő adatokat a vaultnál gyengébb titkosítás alatt tartotta, rotáció, lejárat és auditnyom nélkül.

Egy hitelesítő adatnak így elég egyszer léteznie. Tárold a `SEARCH_TOKEN`-t a Secrets fülön, állítsd be a `"auth": {"type": "bearer", "token_secret": "SEARCH_TOKEN"}` konfigurációt akárhány szerveren, és mindegyik a vaultból oldja fel — a szerverszerkesztő automatikusan kiegészíti a vaultbeli neveket, és megmutatja, honnan fog jönni minden hivatkozott név.

A vaultból való feloldás proxy-jellegű használat: a visszafejtett érték szerveroldalon kerül a kimenő kérésbe, és soha nem jut vissza a hívóhoz, így a titok reveal jelzőjétől függetlenül működik — pontosan úgy, mint a `use_secret`. Ha a vaultbeli titok `allowed_hosts` listát deklarál, az a szerver transport konfigjának minden célcímére érvényesül (`url`, `spec_url`, `base_url`); a máshová rögzített titok feloldatlan marad, és a hívás a nevét megnevező `MISSING_SECRET` hibával bukik el, ahelyett hogy a hitelesítő adat olyan helyre menne, amelyet a tulajdonosa kizárt.

## OpenAPI-konfiguráció

```json
{
  "spec_url": "https://api.example.com/openapi.json",
  "base_url": "https://api.example.com/v1/",
  "timeout_ms": 10000,
  "access": "playbook_api_key",
  "auth": {
    "type": "api_key",
    "header": "X-API-Key",
    "api_key_secret": "api_key"
  }
}
```

Minden OpenAPI `operationId` névtérbe helyezett MCP-eszközzé válik. A path-, query- és header-paraméterek az eszköz argumentumaiból képződnek le; a JSON kéréstörzsek a `body` argumentumot használják.

## Felderítés és hívások

A `tools/list` a beépített playbook-eszközöket és az élő federált eszközöket adja vissza. A skillek utasító erőforrások maradnak, és a `list_skills` és `get_skill` eszközzel olvashatók; nem jelennek meg hamis végrehajtható eszközökként.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "SERVER_NAME__search",
    "arguments": { "query": "federated MCP" }
  }
}
```

A generált OpenAPI export ugyanezt a műveletet a `POST /api/mcp/PLAYBOOK_GUID/tools/TOOL_NAME` útvonalon teszi elérhetővé.

## Titkok és telepítés

A hitelesítő adatot a playbook **Secrets** fülén tárold, majd név szerint hivatkozz rá a szerver transport konfigjából (`auth.token_secret`, `auth.api_key_secret`, `auth.client_secret`). Nincs külön MCP-titoktár és nincs külön titkosítási kulcs: a vault tárolja, AES-256-GCM-mel, tulajdonosonként származtatott kulccsal titkosítva, és a nyílt szöveget soha nem adja vissza. Ha egy titkon be van állítva az `allowed_hosts` lista, az minden olyan célcímre érvényesül, amelyet a szerverkonfig elérhet.

Az `access: "public"` lehetővé teszi, hogy bárki, aki hozzáfér a nyilvános playbookhoz, upstream hívásokat generáljon. Ha az access nincs megadva, vagy `playbook_api_key`, mindkét esetben `tools:call` vagy `full` jogosultságú playbookkulcs kell.

A tulajdonosok a csak metaadatokat tartalmazó hívástörténetet a `GET /api/playbooks/PLAYBOOK_GUID/audit?limit=100` végponton tekinthetik meg (a korábbi `GET /api/mcp/audit/PLAYBOOK_GUID` továbbra is ugyanezt válaszolja), a munkamenetükkel vagy egy `playbooks:read` jogosultságú user API-kulccsal.
