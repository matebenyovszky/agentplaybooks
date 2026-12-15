# Memória

A memória tartós, hierarchikus tárolórendszer, amelyet az AI-agentek olvashatnak és írhatnak. Lehetővé teszi, hogy az agentek munkameneteken át megőrizzék a kontextust, összetett feladattervet kezeljenek, és információt osszanak meg AI-platformok között.

## Natív Hermes memóriaszolgáltató

A közvetlen telepítéshez, a beállításhoz, az első munkamenet ellenőrzéséhez és a
plugin-store aktuális állapotához kövesd a [Hermes memória beállítási útmutatóját](./hermes-memory.md).

Az AgentPlaybooks natív Hermes providert tartalmaz a
[`packages/hermes-memory`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory)
csomagban. Beépül a `hermes memory setup` parancsba és a Hermes Desktop memóriabeállításaiba,
tükrözi a beépített memória explicit írásait, és memóriaolvasó, -író, -kereső,
archiváló, törlő és előzménykezelő eszközöket ad. Profilonként használj külön **privát playbookot**.
A megosztott playbookok kifejezetten beállított, csak olvasható források.

A provider jelenleg ennek az API-nak a szó szerinti keresését használja. Nem végez szemantikus
visszakeresést, nem tölt fel teljes beszélgetéseket, és nem valósít meg gyorsítótárazást vagy újrapróbálkozást. A Hermes
helyi MEMORY.md/USER.md fájljai továbbra is aktívak: egy tükrözött tény távoli javítása
nem írja át a helyi példányt. Szükség esetén mindkét példányt javítsd vagy töröld.

A providert tartalmazó CLI-kiadásból:

```bash
apb memory setup <private-playbook-guid> --target=hermes
apb memory setup <private-playbook-guid> --target=hermes --apply
hermes memory setup
```

A playbookhoz kötött `AGENTPLAYBOOKS_MEMORY_API_KEY` kulcsot a Hermes titokbeállításán
keresztül add meg. A provider szerepel a Hermes plugin-katalógusában; a forráskódból és a
katalógusból történő telepítést a fent hivatkozott útmutató írja le.

## Memóriaszintek

A memória az emberi memória által ihletett háromszintű hierarchiát használ:

| Szint | Cél | Alapértelmezett prioritás |
|------|---------|-----------------|
| **working** | Aktív jegyzetfelület az aktuális feladatokhoz | Legmagasabb |
| **contextual** | Háttérkontextus és friss információk (alapértelmezett) | Közepes |
| **longterm** | Tartós tudás és befejezett munka | Legalacsonyabb |

A szint és az archivált állapot független egymástól. Egy aktív hosszú távú emlék továbbra is kereshető; egy archivált emlék rejtve marad a normál keresés és a kontextus elől.

## Memóriatípusok

- **flat** (alapértelmezett) — Egyszerű kulcs-érték párok tényekhez, preferenciákhoz és állapothoz
- **hierarchical** — Feladatgráfok szülő-gyermek kapcsolatokkal és állapotkövetéssel

## Felhasználási esetek

### Egyszerű memória (flat)

Tények, preferenciák és kontextus tárolása:

```json
PUT /api/playbooks/:guid/memory/user_profile
{
  "value": {
    "name": "John Smith",
    "role": "Senior Developer",
    "preferences": { "language": "TypeScript" }
  },
  "tier": "contextual",
  "tags": ["profile", "preferences"]
}
```

### Feladatgráfok (hierarchical)

Hozz létre többlépéses feladatterveket, amelyeken agentrajok párhuzamosan dolgozhatnak:

```json
// Via MCP tool: create_task_graph
{
  "plan_key": "refactor-auth",
  "plan_summary": "Refactor authentication to use JWT",
  "tasks": [
    { "key": "research", "description": "Research JWT best practices" },
    { "key": "implement", "description": "Implement JWT middleware", "depends_on": ["research"] },
    { "key": "test", "description": "Write integration tests", "depends_on": ["implement"] }
  ]
}
```

Minden feladat saját memóriacsomópontot kap állapotkövetéssel (`pending` → `running` → `completed`). Amikor minden gyermek befejeződik, a szülő automatikusan befejezettre vált.

## Memória olvasása

### API-n keresztül (keresés és listázás)

```bash
GET /api/playbooks/:guid/memory
GET /api/playbooks/:guid/memory?tier=working
GET /api/playbooks/:guid/memory?memory_type=hierarchical
GET /api/playbooks/:guid/memory?search=coffee&limit=50&offset=0
GET /api/playbooks/:guid/memory?after=2026-09-01T00:00:00Z&before=2026-09-30T23:59:59Z
```

A keresés a kulcsokra, a teljes JSON-értékekre, a leírásokra és az összefoglalókra terjed ki. Nem különbözteti meg a kis- és nagybetűket, és a keresőszöveget szó szerint kezeli, a `%` és `_` karaktereket is beleértve. A címkeszűrők bármelyik kért címkére illeszkednek. Alapértelmezetten a legutóbbi 100 **aktuális, nem archivált** bejegyzést adja vissza, `memory_at` szerint csökkenő sorrendben; a `limit` 1–200 közötti értéket fogad, az `offset` lapozást tesz lehetővé. Az `after` és a `before` a `memory_at` zárt határai, és időzónát tartalmazó ISO időbélyeget igényelnek. A REST alapértelmezetten a gyermekeket is visszaadja; az MCP `search_memory` alapértelmezetten a gyökérbejegyzéseket adja (az `include_children: true` a gyermekeket is hozzáveszi).

A migráció mindkét tárolómotoron playbook-/időindexeket hoz létre. A szabványos Postgres heap táblák trigram keresőindexeket is kapnak; az OrioleDB ugyanazt a szó szerinti keresési szemantikát használja a támogatott B-tree szűrőkkel, a meglévő tárolómotor módosítása nélkül.

### API-n keresztül (adott kulcs)

```bash
GET /api/playbooks/:guid/memory?key=user_profile
```

A közvetlen kulcsolvasás akkor is visszaadja az aktuális bejegyzést, ha archivált. A többi keresés tömböt ad vissza.

## Memóriaidő

A `memory_at` az egyetlen írható memória-időbélyeg. Add meg, ha az emlék egy konkrét időpontra vonatkozik; hagyd el értékíráskor, ha a mentés idejét akarod használni. Az olvasások visszaadják, a szerkesztő pedig helyi időben jeleníti meg. A csak archiválást érintő és az adminisztratív módosítások megőrzik. Az olyan kontextus, mint a megbízhatóság, a forrás vagy további dátumok, a JSON-értékbe tartozik, ha az agentnek szüksége van rá.

```json
{
  "value": { "location": "hallway drawer" },
  "memory_at": "2026-09-11T10:21:00+02:00"
}
```

A meglévő bejegyzések a migráció során a korábbi `updated_at` értéküket kapják `memory_at`-ként. Az előzmények a migráció alkalmazásától indulnak; a korábban felülírt értékek nem állíthatók vissza.

## Archiválás és előzmények

A tartalmi szerkesztések ugyanabban az adatbázis-tranzakcióban automatikusan mentik az előző változatot. Egy emlék olvasása vagy csak a szintjének, prioritásának vagy archivált állapotának módosítása nem hoz létre revíziót. A `memory_at` explicit módosítása igen. A bejegyzés megtartja az identitását, és az előzmények hozzá kapcsolódnak.

```text
GET /api/playbooks/:guid/memory?scope=archived&search=drawer
GET /api/playbooks/:guid/memory?scope=all&search=drawer
GET /api/playbooks/:guid/memory?history_key=user_profile
```

- `scope=active` (alapértelmezett): aktuális, nem archivált bejegyzések.
- `scope=archived`: kézzel archivált bejegyzések **és** korábbi változatok.
- `scope=all`: mindkét csoport.
- `history_key`: egy bejegyzés korábbi változatai, az aktuális kulcsa alapján azonosítva. Ne kombináld a `key` vagy az `id` paraméterrel.

A keresési találatok tartalmazzák a `memory_id` (az eredeti bejegyzés) és a `history_id` (aktuális bejegyzésnél null, korábbi változatnál revízióazonosító) mezőt. A scope szerinti keresések memóriaidő szerint rendezettek; a bejegyzésenkénti előzmények a mentett változatok frissítési ideje szerint. Az előzményekre ugyanazok a playbook-olvasási jogosultságok vonatkoznak, mint az aktuális memóriára. Az archiválás nem adatvédelmi határ.

A bejegyzések karbantartásához használd a szerkesztő **Archive**, **Memory history** és **Restore this version** műveleteit. Az MCP-kliensek az `archive_memories` eszközzel archiválhatnak kiválasztott kulcsokat, a `get_memory_history` eszközzel nézhetik meg a változatokat, és egy változatot úgy állíthatnak vissza, hogy annak tartalmát és eredeti `memory_at` értékét `is_archived: false` mellett az aktuális kulcsra írják. Ez a lecserélt tartalmat is elmenti az előzményekbe. A `promote_memory` a tartalom cseréje nélkül állítja vissza a láthatóságot.

A kezelő API az érték újraküldése nélkül is elfogad csak archiválást érintő módosítást:

```text
PUT /api/manage/playbooks/:id/memory/:key
{ "is_archived": true }
```

A nyilvános kulcsíró végpont és az MCP `write_memory` megköveteli a `value` mezőt; az `is_archived` mezőt is elfogadják. A végleges törlés eltávolítja a bejegyzést **és az előzményeit**. Ha mindkettőt meg akarod tartani, archiválj.

## Memória írása

Az íráshoz `memory:write` jogosultságú API-kulcs kell.

### Érték beállítása/frissítése

```bash
PUT /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "value": { "name": "Updated Name" },
  "tier": "working",
  "priority": 80,
  "tags": ["important"],
  "summary": "Updated user profile",
  "memory_type": "flat",
  "status": null,
  "parent_key": null,
  "metadata": {}
}
```

### Érték törlése

```bash
DELETE /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
```

## MCP memóriaeszközök

Ha az AgentPlaybookst MCP-n keresztül használod, a következő eszközök érhetők el:

| Eszköz | Leírás |
|------|-------------|
| `read_memory` | Adott emlék olvasása kulcs alapján |
| `search_memory` | Keresés szöveg, címkék, szint, típus, állapot, memóriaidő és archiválási scope szerint |
| `get_memory_history` | Egy aktuális kulcs korábbi változatainak olvasása |
| `write_memory` | Érték írása opcionális memóriaidővel és archivált állapottal; az előző tartalom megőrzése |
| `delete_memory` | Memóriabejegyzés és előzményeinek végleges törlése |
| `create_task_graph` | Teljes feladatterv létrehozása részfeladatokkal |
| `update_task_status` | Feladat állapotának frissítése (a szülőt automatikusan befejezi) |
| `consolidate_memories` | Kapcsolódó emlékek összevonása egy szülőbe |
| `promote_memory` | Magasabb szintre helyezés vagy prioritás növelése |
| `get_memory_context` | Kontextusra optimalizált nézet a szinteken át |
| `archive_memories` | Emlékek elrejtése a normál keresés/kontextus elől és áthelyezés a longterm szintre |
| `get_memory_tree` | A hierarchikus szerkezet megjelenítése |

## Memóriamezők

| Mező | Típus | Alapértelmezés | Leírás |
|-------|------|---------|-------------|
| `key` | string | kötelező | Egyedi azonosító |
| `value` | JSON | kötelező | Tárolt adat |
| `memory_at` | ISO időbélyeg időzónával | mentés ideje | Az emlék által képviselt időpont; visszaadják és kereshető |
| `is_archived` | boolean | false | Rejtett az alapértelmezett keresések és a kontextus elől; explicit olvasáshoz megmarad |
| `tags` | string[] | `[]` | Kategorizáló címkék |
| `description` | string | null | Ember által olvasható leírás |
| `tier` | working/contextual/longterm | contextual | Memóriahierarchia-szint |
| `priority` | 1-100 | 50 | Fontossági rangsor |
| `parent_key` | string | null | Szülő emlék a hierarchiához |
| `summary` | string | null | Tömör szöveges összefoglaló |
| `memory_type` | flat/hierarchical | flat | Memóriaszerkezet típusa |
| `status` | pending/running/completed/failed/blocked | null | Feladat állapota |
| `metadata` | JSON | `{}` | Szabad formájú. Két kulcsnak meghatározott alakja van — lásd lent |

### Epizodikus emlékek

A `metadata` szabad formájú, két olyan konvencióval, amelyet az eszközök értelmeznek:

- **`metadata.episode`** — `{ location, task, outcome }`: hol történt egy epizód, és mi lett az eredménye. Az *időpont* az emlék `memory_at` értéke. A `get_memory_context` a `location` és a `task` mezőre, valamint a `memory_at` szerinti `after` és `before` értékre szűr; így idézi fel egy agent, mit csinált valahol.
- **`metadata.recording`** — az epizód felvétele, ugyanabban az alakban, amelyet egy skill `demonstrations` mezője használ. Feloldott linkekkel kapod vissza.

```json
{
  "key": "2026-08-20-fire-door-B2",
  "summary": "Opened the B2 fire door on the second attempt.",
  "memory_at": "2026-08-20T14:32:00Z",
  "metadata": {
    "episode": {
      "location": "building-B/floor-2",
      "task": "open-fire-door",
      "outcome": "completed"
    },
    "recording": [{ "provider": "youtube", "ref": "dQw4w9WgXcQ", "role": "reference" }]
  }
}
```

Az írott összefoglalót mindenképp tartsd meg. Ebben keres a teljes szöveges index, és ezt olvassa a csak szöveggel dolgozó agent; a felvétel csak egy mellette álló mutató, soha nem helyettesíti. Lásd: [Bemutatók](./demonstrations.md).

## Bevált gyakorlatok

1. **Tudatosan használd a szinteket** — `working` az aktív feladatokhoz, `longterm` a tartós tudáshoz; a láthatóságot az archivált állapot szabályozza
2. **Legyenek beszédesek a kulcsok** — `user_profile` a `data1` helyett
3. **Használj címkéket a több területet átfogó kereséshez** — `["auth", "security"]`
4. **Vond össze az emlékeket, ha nő a kontextus** — Az összevonáshoz használd a `consolidate_memories` eszközt
5. **Adj meg összefoglalókat** — Ez teszi hatékonnyá a `get_memory_context` nézeteit
6. **Összetett munkához használj feladatgráfokat** — A `create_task_graph` kezeli a szerkezetet
7. **Legyenek a bejegyzések tömörek és hasznosíthatók** — Tartós tényeket, döntéseket és hasznos következő lépéseket ments, rövid összefoglalóval. Részletes forrásokra hivatkozz, ne másolj be átiratokat, és ne ismételd a már tárolt információt.
8. **Munka közben frissítsd az elavult tényeket** — Ha friss bizonyíték kijavít egy emléket, amellyel találkozol, frissítsd a meglévő kulcsát a `write_memory` eszközzel, és frissítsd az összefoglalóját is. Ne hozz létre ellentmondó másodpéldányt; az előző tartalom megmarad az előzményekben.
9. **Archiváld az elavult bejegyzéseket** — Ha egy bejegyzésről kiderül, hogy elavult vagy felváltották, archiváld a konkrét kulcsát az `archive_memories` eszközzel, így kimarad a normál kontextusból, de az előzményei megmaradnak. Rutinszerű takarításnál ezt válaszd a végleges törlés helyett. Az életkor önmagában nem teszi elavulttá az emléket: a még érvényes tudást tartsd meg, és jelöld a bizonytalanságot, ha egy tényt nem tudsz ellenőrizni. Ezt a karbantartást az aktuális munkához kapcsolódó emlékekre korlátozd.

## Biztonság

- Nyilvános playbookoknál a memória alapértelmezetten **nyilvánosan olvasható**
- Nem nyilvános playbookoknál a memória **privát**
- **Az írási műveletekhez mindig API-kulcs kell**
- Az API-kulcsokat tárolás előtt hasheljük
- A kulcsokhoz finoman szabályozott jogosultságok rendelhetők
