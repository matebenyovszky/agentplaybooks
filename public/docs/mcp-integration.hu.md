# MCP-integráció

Ez az útmutató bemutatja, hogyan használhatod az AgentPlaybookst a Model Context Protocollal (MCP).

## Mi az MCP?

A [Model Context Protocol](https://modelcontextprotocol.io/) (MCP) az Anthropic által kifejlesztett nyílt szabvány, amely lehetővé teszi, hogy az AI-asszisztensek biztonságosan kapcsolódjanak külső adatforrásokhoz és eszközökhöz.

Az AgentPlaybooks minden playbookhoz közvetlen MCP-végpontot biztosít, valamint egy felhasználói szintű
vezérlősíkot, amely playbookot tud létrehozni és azonnal alkalmazni.

| Hatókör | MCP-végpont | Playbook azonosítása |
|-------|--------------|-------------------|
| Felhasználói vezérlősík | `https://agentplaybooks.ai/api/mcp/manage` | Kötelező `playbook_id` eszközargumentum |
| Közvetlen playbook | `https://agentplaybooks.ai/api/mcp/YOUR_GUID` | Az URL-hez kötve |
| Szkriptek, MCP nélkül | `https://agentplaybooks.ai/api/mcp/YOUR_GUID/llms.txt` | Az URL-hez kötve |

A harmadik sor azoknak az agenteknek szól, amelyek kódot írnak ahelyett, hogy egyenként
hívnák az eszközöket — némelyikük a szkriptjeiből egyáltalán nem tud MCP-eszközt hívni.
Az `llms.txt` egyetlen lekéréssel elmagyarázza a hitelesítést és az egy POST-kéréses hívási
konvenciót (`POST /api/playbooks/YOUR_GUID/operations/TOOL_NAME` JSON-argumentumokkal),
eszközönként egy egylépéses példával. A dashboard Integrations lapja mindhármat mutatja.

Interaktív kliensekhez az OAuth 2.1 PKCE-vel az alapértelmezés. A végpont
közzéteszi a védett erőforrás metaadatait, felderíti az AgentPlaybooks
hitelesítési szerverét, és a fiókhoz való hozzáférés megadása előtt hozzájárulási
képernyőt mutat. A felhasználói és a playbook API-kulcsok továbbra is támogatottak a
felület nélküli automatizáláshoz és az OAuth-ot nem ismerő kliensekhez.

Mindkét hatókör ugyanazokat a kanonikus playbook-műveleteket vetíti ki. A felhasználói
vezérlősík az a végpont, amelyet a Glamához hasonló registrykben közzéteszünk, mert egyetlen
kapcsolatban támogatja a teljes, fióktól playbookig tartó életciklust.

## Gyors kezdés

### 1. Szerezd meg az MCP-végpontodat

Egy playbook létrehozása és közzététele után az MCP-végpontod:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### 2. Állítsd be az MCP-kliensedet

#### Telepítés egy kattintással (Cursor, VS Code)

Mindkét szerkesztő elfogad olyan telepítési linket, amely a saját párbeszédablakát
nyitja meg, már kitöltött szerveradatokkal. A végpont az AgentPlaybooks-fiókoddal
léptet be (OAuth), így a link csak az URL-t viszi — a szerkesztő konfigurációjába
nem kerül kulcs.

**A teljes fiókod** — minden playbook, amely a tiéd, vagy amelyet megosztottak veled:

- [AgentPlaybooks hozzáadása a Cursorhoz](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D)
- [AgentPlaybooks hozzáadása a VS Code-hoz](vscode:mcp/install?%7B%22name%22%3A%22agentplaybooks%22%2C%22type%22%3A%22http%22%2C%22url%22%3A%22https%3A%2F%2Fagentplaybooks.ai%2Fapi%2Fmcp%2Fmanage%22%7D)

**Egy playbook** — nyisd meg a playbook **Integrations** lapját, és használd az ott lévő **Add to
Cursor** vagy **Add to VS Code** gombot; ezek a linkek az adott playbook saját URL-jét viszik.

Ha magad állítanál össze linket, a formátumok:

```text
cursor://anysphere.cursor-deeplink/mcp/install?name=<entry>&config=<base64 of {"type":"http","url":"<endpoint>"}>
vscode:mcp/install?<URL-encoded {"name":"<entry>","type":"http","url":"<endpoint>"}>
```

A `src/lib/mcp-install-links.ts` mindkettőt előállítja, tesztekkel. Ha a szerkesztő
bejelentkezése nem nyílik meg, használd helyette az alábbi kézi beállítást API-kulccsal.

#### Cursor IDE

Add hozzá a projekted `.cursor/mcp.json` vagy a globális `~/.cursor/mcp.json` fájljához:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

**Privát playbookoknál** add meg az API-kulcsodat a fejlécekben:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer YOUR_API_KEY"
      }
    }
  }
}
```

Mentés után indítsd újra a Cursort, vagy töltsd újra az ablakot. A playbookod eszközei és erőforrásai megjelennek az MCP-eszközök paneljén.

> **Tipp:** A másolásra kész konfigurációt a playbookod dashboardjának **Integrations** lapján találod. A szervernév a rövid `apb-` előtagot használja, hogy beleférjen a Cursor 60 karakteres együttes névkorlátjába.

#### Claude (web, Desktop, Cowork, mobil)

Vedd fel a végpontot egyéni connectorként — nem kell API-kulcs, mert a végpont
OAuth-on keresztül az AgentPlaybooks-fiókoddal léptet be:

1. Nyisd meg a [Customize → Connectors](https://claude.ai/customize/connectors) oldalt, és
   válaszd az **Add custom connector** lehetőséget.
2. Illeszd be a `https://agentplaybooks.ai/api/mcp/YOUR_GUID` címet, vagy a fiókod összes
   playbookjához a `https://agentplaybooks.ai/api/mcp/manage` címet.
3. Válaszd az **Add**, majd a **Connect** lehetőséget, és jelentkezz be.

Vagy telepítsd az **AgentPlaybooks plugint**, amely felveszi a fiók-connectort és egy
skillt a használatához. Az [AgentPlaybooks a Claude-ban](/docs/claude) oldal mindkét utat,
a Team és Enterprise előfizetéseket és a saját üzemeltetésű szervereket is tárgyalja.

> **Nem a `claude_desktop_config.json`.** Ez a fájl csak helyi stdio szervereket ír le
> — egy `command` értéket és annak argumentumait. Az ott megadott `url` és `headers`
> figyelmen kívül marad, és semmi nem jelez hibát: a szerver egyszerűen nem jelenik meg. Ennek
> az oldalnak a korábbi változatai ezt ajánlották; nem működhetett.

#### Claude Code (CLI)

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

Ezután futtasd a `/mcp` parancsot, és a bejelentkezéshez válaszd az **Authenticate** lehetőséget.

Ellenőrizd a kapcsolatot:

```bash
claude mcp list
```

#### Egyéni MCP-kliens

```typescript
import { Client } from "@modelcontextprotocol/sdk/client";

const client = new Client({
  name: "my-app",
  version: "1.0.0"
});

// Connect to playbook
await client.connect({
  transport: "http",
  url: "https://apbks.com/api/mcp/YOUR_GUID"
});

// List available tools
const tools = await client.listTools();

// Read resources
const memory = await client.readResource({
  uri: "playbook://YOUR_GUID/memory"
});
```

## Ajánlott használati minta agenteknek

Az AgentPlaybooks céljaihoz (hordozható, naprakész, önfejlesztő agentek) igazodva az MCP-t ebben a ciklusban futtasd:

1. **Inicializálj és tájékozódj egyszer**
   - `initialize`
   - `tools/list`
   - `resources/list`
2. **Először az útmutatót olvasd el**
   - `resources/read` a `playbook://YOUR_GUID/guide` erőforrásra
3. **Csak azt kérd le, amire szükséged van**
   - `read_memory` ismert kulcsokhoz
   - `search_memory` felderítéshez
   - `read_canvas` / `get_canvas_toc` hosszabb dokumentumokhoz és tervekhez
4. **Végezd el a munkát eszközökkel**
   - Használd a beépített playbook-eszközöket és a skilleszközöket
5. **Írd vissza az eredményeket**
   - `write_memory` tömör tényekhez/állapothoz
   - `write_canvas` / `patch_canvas_section` részletes runbookokhoz, postmortemekhez vagy hosszú tervekhez

Így a kontextus friss marad, nem pazarolsz tokent, és nem ismétlődnek ugyanazok a hibák a munkamenetek között.

## Az MCP-szerver manifestje

Az MCP-végpont elérésekor a szerver egy manifestet ad vissza:

```json
{
  "protocolVersion": "2024-11-05",
  "serverInfo": {
    "name": "My AI Assistant",
    "version": "1.0.0",
    "description": "A helpful coding assistant"
  },
  "capabilities": {
    "tools": {},
    "resources": {}
  },
  "tools": [
    {
      "name": "code_review",
      "description": "Review code for bugs and improvements",
      "inputSchema": {
        "type": "object",
        "properties": {
          "code": { "type": "string" },
          "language": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "playbook://abc123/personas",
      "name": "Personas",
      "description": "AI personalities and system prompts",
      "mimeType": "application/json"
    },
    {
      "uri": "playbook://abc123/memory",
      "name": "Memory",
      "description": "Persistent key-value memory storage",
      "mimeType": "application/json"
    }
  ],
  "_playbook": {
    "guid": "abc123",
    "personas": [
      {
        "name": "Coder",
        "systemPrompt": "You are a helpful coding assistant..."
      }
    ]
  }
}
```

## Elérhető eszközök

Az MCP-szerver beépített eszközöket biztosít a playbookkal való munkához. A skillek **nem** külön eszközökként jelennek meg — ezek utasítások és tudás, amelyeket az agentek a `list_skills`, `get_skill` eszközökkel vagy a Skills erőforráson keresztül olvasnak.

### Beépített eszközkategóriák

| Kategória | Eszközök |
|----------|-------|
| **Skillek** | `list_skills` (metaadatok), `get_skill` (fődokumentum és fájllista), `get_skill_reference` (egy fájl/szakasz), `create_skill`, `update_skill`, `delete_skill`, `list_skill_versions`, `rollback_skill` |
| **Memória** | `read_memory`, `write_memory`, `search_memory`, `delete_memory`, `consolidate_memories`, `promote_memory`, `get_memory_context`, `archive_memories`, `get_memory_tree`, `create_task_graph`, `update_task_status` |
| **Canvas** | `list_canvas`, `read_canvas`, `write_canvas`, `patch_canvas_section`, `get_canvas_toc`, `lock_canvas_section`, `unlock_canvas_section` |
| **Workflow-futások** | `list_runs`, `create_run`, `update_run`, `delete_run` |
| **Csatlakoztatott MCP/OpenAPI** | `list_mcp_servers`, `create_mcp_server`, `update_mcp_server`, `delete_mcp_server`, `call_connected_tool` |
| **Titkok** | `list_secrets`, `use_secret`, `use_secret_write`, `reveal_secret`, `store_secret`, `rotate_secret`, `delete_secret` |
| **Playbook** | `update_playbook` |
| **Felderítés** | `find_tools` |

A canvas-dokumentumokat workflow-futásonként elkülönítjük. A dokumentumszintű canvas-eszközöknek
add át a `run_id` értéket; előbb hozz létre egyet a `create_run` eszközzel. A vezérlősík ezen felül
a `playbook_id` értéket is megköveteli, a közvetlen végpont viszont az URL-jéből kapja a playbookot.

### Eszközkészletek: kevesebbet hirdess, de minden hívható maradjon

Egy csatlakoztatott kliens minden hívásnál tokenekkel fizet minden meghirdetett eszközért. A
`toolset` lekérdezési paraméter szűkíti, mit ad vissza a `tools/list`:

```text
https://agentplaybooks.ai/api/mcp/YOUR_GUID?toolset=runtime
```

| Eszközkészlet | Mit hirdet | Rajta kívüli hívások |
|---------|-----------|------------------|
| *(nincs)* / `full` | mindent, plusz a `find_tools` eszközt | engedélyezettek — az alapnézet kényelmi kérdés, nem szabályzat |
| `runtime` | mindent a 12 playbook-adminisztrációs eszköz kivételével (skill/szerver/titok/playbook létrehozás-módosítás-törlés), plusz a `find_tools` eszközt | **elutasítva** |
| `memory` | csak a 9 memóriaeszközt | **elutasítva** |
| `admin` | csak a 12 adminisztrációs eszközt | **elutasítva** |

Egy kapcsolat elég. Rögzítetlen kapcsolaton az agent a `find_tools(query)` eszközzel
deríti fel, mire van szüksége — ez kulcsszavas keresés a teljes katalógusban, beépített
és föderált eszközökben egyaránt, és nevet, leírást és bemeneti sémát ad vissza —, majd
meghívja a találatot, ha a host elérhetővé teszi. A szerver a támogatott neveket akkor is
elfogadja, ha kimaradnak a meghirdetett nézetéből, de a `find_tools` által visszaadott sémák
nem regisztrálnak új függvényeket a hostban. Azok a kliensek, amelyek csak meghirdetett
eszközöket hívnak, a hitelesített REST-műveleti útvonalat használhatják, ha van HTTP-végrehajtójuk.
A teljes katalógus továbbra is külön bekapcsolható kompatibilitási tartalék. Ugyanazt a
playbookot csak akkor vedd fel kétszer, ha *kifejezetten* eltérő hatókörű kapcsolatokat akarsz: a rögzített
eszközkészlet szándékos határ, és a rögzített kapcsolaton a `find_tools` csak azon belül
keres. Ismeretlen eszközkészletnévre 400-as válasz jön, soha nem csendes
visszaesés a `full` nézetre.

### Az API-szerződés verziózása

A pluginkiadások, az AgentPlaybooks API-szerződései és az MCP wire-protokoll verziói
függetlenek egymástól. A meglévő műveleti szerződés az `1.0.0` alapverzió;
a kiegészítő felderítési és titokdiagnosztikai funkciók az `1.1.0` API-verzióhoz tartoznak.

| Felület | Verzióválasztás | Kompatibilitás |
|---------|-------------------|---------------|
| Kiadott `0.9.1` plugin | Meglévő URL, API-fejléc nélkül | `1.x` API; a rögzített régi szerződéstesztek továbbra is kötelezők |
| Plugin kompatibilitási manifest | Minimum `1.0.0`, kizárólagos maximum `2.0.0` | Az új opcionális funkciók saját `since` verziót deklarálnak |
| REST-műveletek | `/api/v1/control/{operation}` vagy `/api/v1/playbooks/{guid}/operations/{operation}` | Kifejezetten az `1` főverzióra rögzítve; ugyanazok a kezelők és jogosultság-ellenőrzések |
| MCP | Meglévő kanonikus végpont plusz opcionális `X-AgentPlaybooks-API-Version: 1` | Az OAuth erőforrás-URL nem változik; fejléc nélkül is v1-re rögzített marad |

A `GET /api/versions` egy kis nyilvános kompatibilitási dokumentum. Megadja az
aktuális API-revíziót, a támogatott főverziókat, a tartós, verzió nélküli v1 aliast,
a funkciók bevezetési verzióit és a verziózási szabályzatot. Nem tartalmaz eszközsémákat,
fiókadatokat vagy vault-adatokat. A `get_connection_info` igény szerint szintén
visszaadja ezeket az információkat. Egyik végpont sem tudja megállapítani, melyik pluginverziót
telepítette ténylegesen a host.

Az `X-AgentPlaybooks-API-Version: 1` fejléccel a **főverziót** választod ki, nem a
teljes revíziót. A válaszok ebben a fejlécben adják vissza a főverziót, a teljes revíziót
pedig az `X-AgentPlaybooks-API-Revision: 1.1.0` fejlécben. A tőle független
`MCP-Protocol-Version` az MCP szállítási protokollt választja ki; nem választja ki
az AgentPlaybooks műveleti szerződését. A nem támogatott API-főverziók végrehajtás
előtt hibával állnak le `reason=unsupported_api_version` okkal, a támogatott főverziók
listájával és egy következő lépéssel. Az ütköző fejléccel érkező v1-útvonal
`api_version_conflict` hibát ad. Nincs csendes visszaléptetés, és nincs hitelesítő adatot
továbbító átirányítás.

Minden csomagolt plugin tartalmazza a
`skills/agentplaybooks/references/api-compatibility.json` fájlt a saját
pluginkiadási verziója mellett. Ez deklarálja az API-határait és opcionális képességeit
anélkül, hogy a host által kezelt MCP-manifestekben nem támogatott mezőket használna. A kiadási
ellenőrzések elutasítják a plugin és a szerver API-tartományának eltérését, illetve a funkcióverziók
közötti ellentmondást. Az API-metaadatok nélküli szervert verzió nélküliként/ismeretlenként
jelezzük, és nem feltételezzük, hogy minden új funkciót támogat.

A visszafelé nem kompatibilis változásokhoz új főverzió **és külön kezelők**, valamint
szerződéstesztek kellenek; egy szám felvétele a támogatott listára nem migráció. A meglévő v1
URL-ek, jogosultságok, kötelező argumentumok, válaszborítékok és alapértékek
stabilak maradnak. A kiegészítő képességek alverziós kiadásokban jelennek meg; a kompatibilis
hibajavítások patch-kiadásokban. A pluginkiadások egymástól függetlenül változhatnak, miközben
a deklarált API-tartományuk ugyanaz marad. A csatlakoztatott upstream szolgáltatások megtartják
saját API-szerződéseiket; változó sémáikra vagy jogosultságaikra nem vonatkozik az APB
verziószáma. Az elavulttá nyilvánításhoz előzetes dokumentáció és
explicit migráció kell; a verzió nélküli aliasok soha nem követhetik csendben a v2-t.

### Kompatibilitás a meglévő pluginokkal

A meglévő MCP-végpontok, OAuth-erőforrások, eszköznevek, kötelező argumentumok és
válaszborítékok továbbra is támogatottak. A tömör nézet megtartja a korábban
meghirdetett eszközöket és azok bemeneti/kimeneti sémáit. Az új diagnosztika kiegészítő jellegű.
A régi, `include_schemas` nélküli `find_tools` hívások továbbra is teljes sémákat adnak vissza;
rövid találatokat kifejezetten az `include_schemas=false` beállítással kérhetsz. A meglévő
REST-műveleti állapotkódok és a szöveges eredmény elsőbbsége megmarad, a hibaüzenetek
törzsében további diagnosztikai mezőkkel. Az új titokműveletek felderítéséhez katalógusfrissítés
vagy frissített skill kell, nem a hitelesítő adatok migrációja.

### Fiókkapcsolat diagnosztikája

Az alapértelmezett fiókszintű `core` katalógus közvetlenül meghirdeti a `get_secret_status`, `use_secret`
és `use_secret_write` eszközt, kötelező `playbook_id` paraméterrel. Az állapotellenőrzések
nem tartalmaznak értéket; a proxyhívások a szerveren injektálják a hitelesítő adatokat. A meglévő fiók- és
playbook-jogosultságkezelés, valamint az olvasási/írási hatásannotációk továbbra is érvényesek.
A `reveal_secret` és a vault adminisztrációja továbbra is kimarad a tömör katalógusból.

Katalógusjavítás telepítésekor ellenőrizd, hogy ezek a nevek megjelennek-e a
`get_connection_info.advertised_tools` mezőben és az MCP `tools/list` válaszában is a meglévő OAuth-kapcsolaton.
Ezután frissítsd a kliens eszközkatalógusát, és ellenőrizd, hogy a host
regisztrálja-e a függvényeket; szükség esetén nyiss új chatet. Egy új chat önmagában nem
javítja a változatlan szerverkatalógust, és a `find_tools` nem tud host-függvényeket regisztrálni.
Ehhez a katalógusmódosításhoz nem kell új API-kulcs vagy OAuth hitelesítő adat.

A `/api/mcp/manage` fiókvégpont alapértelmezetten 20 gyakori műveletet kínál
rövid leírásokkal. A meglévő bemeneti/kimeneti sémák és biztonsági annotációk a kompatibilitás
miatt megmaradnak; a teljes leírások igény szerint töltődnek be; a teljes nézet jelenleg 56 műveletet tartalmaz. A biztonsági annotációk
mindkét nézetben jelen vannak. A rögzített területi nézet továbbra is korlátozza a hívásokat; a
nyilvános `directory` profil kizárja a titokkezelést és a katalógusdiagnosztikát.

A `find_tools({query, include_schemas:false})` rövid összefoglalókat és hatásannotációkat
ad vissza. Az `include_schemas=true` beállítást csak a kiválasztott műveletnél kérd.
A visszafelé kompatibilitás miatt az opció elhagyásakor a korábbiakhoz hasonlóan teljes sémák jönnek. A pontos műveletnevek
kerülnek előre, utána a keresőkifejezések lefedettsége számít; a részleges egyezések
`match=partial` és `missing_terms` jelzést adnak ahelyett, hogy teljes támogatást sugallnának.

A nyilvános dokumentáció fiók nélkül is elérhető:

- `/api/tools?query=secret&limit=5` — rövid beépített összefoglalók, offset szerinti lapozással.
- `/api/tools/get_secret_status` — egy művelet teljes sémája.
- Webes olvasásra alkalmas magyarázathoz add hozzá a `?format=markdown` paramétert, vagy a `?format=openapi`
  paramétert, ha csak az adott művelet OpenAPI-dokumentumára van szükséged.

Ezek a nyilvános végpontok soha nem vizsgálnak fiókokat, csatlakoztatott privát szervereket,
playbookokat vagy titkokat. A rövid katalógus mélyebb dokumentációra hivatkozik ahelyett,
hogy minden MCP-kapcsolatba betöltené.

Ha egy host nem tud regisztrálni egy felderített MCP-függvényt, egy hitelesítő adattal rendelkező HTTP-végrehajtó
ugyanazokkal az argumentumokkal hívhatja a `POST /api/control/{operation}` útvonalat,
a hatókörhöz kötött műveleteknél a `playbook_id` értékkel együtt. Közvetlen playbook-hitelesítő adattal
a `POST /api/playbooks/{guid}/operations/{operation}` útvonal `playbook_id` nélkül is használható.
Ezek az útvonalak ugyanazokat a jogosultság-ellenőrzéseket használják, mint az MCP, és ugyanazokat a strukturált
hibaokokat adják vissza. Ne másold a host által kezelt OAuth-tokeneket, és ne válts szállítási módot egy
elutasítás megkerüléséhez. Jogosult HTTP-végrehajtó nélkül a teljes katalógus és a host frissítése
kompatibilitási lehetőség marad, nem alapértelmezés.

Hiba után a `get_connection_info` megadja a `catalog_revision`, `toolset`,
`credential_kind`, `account_permissions`, `advertised_tools` és `callable_tools` értékét.
A szerver a host-oldali regisztrációt ismeretlenként jelzi: egy helyi `TypeError: ... is not
a function` hiba azt jelenti, hogy a host nem küldött kérést. Ez nem bizonyít szerver-,
jogosultsági vagy reveal-szabályzati hibát.

Az `apb connection check --json` ellenőrzi a HTTP/MCP útvonalat, és megadja a szerver
azonosítóját/verzióját, a meghirdetett titokképességeket és az RPC-hibakódokat, a hibaüzenetek
törzsének másolása nélkül. Nem vizsgálja az asztali alkalmazás OAuth-tokentárát, és nem
bizonyítja, hogy a host regisztrált egy adott függvényt. Az, hogy a titokeszközök hiányoznak
a tömör indulási katalógusból, várható; a kiválasztott dokumentációt csak akkor töltsd be,
amikor a műveletre szükség van.

Az eszközfuttatási hibák tartalmazzák az `error.data.catalog_revision`, `phase`,
`reason` és `next_steps` mezőt. A titokdiagnosztika megkülönbözteti a `secrets_read_required`,
`proxy_only`, `expired`, `secret_not_found`, `secret_metadata_query_failed`,
`secret_query_failed`, `secret_decryption_failed` és `audit_unavailable` okot.
A konkrét besorolás nélküli régi hibák a `tool_execution_failed` okot használják.

## Elérhető erőforrások

Minden playbook a következő erőforrásokat biztosítja:

| Erőforrás URI-ja | Leírás |
|--------------|-------------|
| `playbook://GUID/personas` | Az összes persona a rendszerpromptokkal |
| `playbook://GUID/memory` | Az összes tárolt emlék |
| `playbook://GUID/skills` | Az összes skill a definíciókkal |

## JSON-RPC metódusok

Az MCP-végpont a szabványos JSON-RPC 2.0-t támogatja:

### Protokollverziók

Mindkét végpont – egy playbooké (`/api/mcp/<guid>`) és a fióké
(`/api/mcp/manage`) – a `2024-11-05`-től a `2026-07-28`-ig minden MCP-változatot
kiszolgál, ugyanazon az URL-en. A protokollt abból választják ki, ahogyan a
kliens a kapcsolatot megnyitja:

- **`2026-07-28` (állapotmentes).** Nincs kézfogás és nincs session. Minden kérés
  maga hozza a `_meta["io.modelcontextprotocol/protocolVersion"]` és a
  `_meta["io.modelcontextprotocol/clientCapabilities"]` mezőt, és ezeket az
  `MCP-Protocol-Version`, az `Mcp-Method` és (a `tools/call`, illetve
  `resources/read` hívásnál) az `Mcp-Name` fejléc megismétli. Kezdd a
  `server/discover` hívással: ez megadja a támogatott verziókat, a képességeket
  és az utasításokat. Minden eredményben ott a `resultType`, a listázó és olvasó
  eredményekben pedig a `ttlMs` és a `cacheScope`.
- **`2025-11-25` és korábbi.** A kapcsolat az `initialize` hívással nyílik, lásd
  alább.

Egy másik webhely böngészőoldaláról érkező kérést a szerver `403`-mal
elutasít. A szerveren futó kliensek – connectorok, CLI-k, átjárók – nem
küldenek `Origin` fejlécet, rájuk ez nem vonatkozik. Egy saját telepítésű
példány a saját webes originjeit az `ALLOWED_ORIGINS` változóban sorolja fel.

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "server/discover",
  "params": {
    "_meta": {
      "io.modelcontextprotocol/protocolVersion": "2026-07-28",
      "io.modelcontextprotocol/clientCapabilities": {},
      "io.modelcontextprotocol/clientInfo": { "name": "my-client", "version": "1.0.0" }
    }
  }
}
```

### Inicializálás

```json
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "clientInfo": {
      "name": "my-client",
      "version": "1.0.0"
    }
  }
}
```

### Eszközök listázása

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/list"
}
```

### Erőforrások listázása

```json
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "resources/list"
}
```

### Erőforrás olvasása

```json
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "resources/read",
  "params": {
    "uri": "playbook://abc123/memory"
  }
}
```

## MCP-szerverek hozzáadása a playbookhoz

A playbookodon belül egyéni MCP-szerverkonfigurációkat is megadhatsz:

1. Nyisd meg a Playbook Editor **MCP Servers** lapját
2. Kattints az **"Add MCP Server"** gombra
3. Add meg az eszközöket és az erőforrásokat

Ezek beolvadnak a playbookod MCP-manifestjébe.

### Példa MCP-szerverdefinícióra

```json
{
  "name": "file_tools",
  "tools": [
    {
      "name": "read_file",
      "description": "Read contents of a file",
      "inputSchema": {
        "type": "object",
        "properties": {
          "path": { "type": "string" }
        },
        "required": ["path"]
      }
    }
  ],
  "resources": [
    {
      "uri": "file:///workspace",
      "name": "Workspace",
      "mimeType": "text/plain"
    }
  ]
}
```

## Titoktár (vault)

Az AgentPlaybooks beépített titoktárat tartalmaz a hitelesítő adatok titkosított tárolásához. A titkokat AES-256-GCM titkosítás védi, felhasználónként származtatott kulcsokkal.

### Biztonsági felépítés

Alapértelmezetten az agentek a `use_secret` eszközt szerveroldali proxyként használják ahelyett, hogy közvetlenül olvasnák a titkok értékét. A tulajdonosok külön engedélyezhetik egy titoknál az API-kulcsos felfedést.

Fokozatosan érkező modellkimenethez a böngészők és a HTTP-kliensek megkerülhetik az MCP-t a [`POST /api/playbooks/:guid/secrets/proxy` végponttal, `response_mode: "stream"` beállítással](./api-reference.md#streaming-rest-openapi-without-mcp). A szolgáltatói kulcsot ilyenkor is a szerver injektálja. Az MCP támogatja az SSE szállítást, de az APB jelenlegi titokeszközei az upstream választ egy végső eszközeredménybe pufferelik; a közvetlen HTTP-streaming elkerüli ezt a pufferelést.

1. Az agent meghívja a `use_secret` eszközt egy titoknévvel és egy cél-URL-lel
2. A szerver belül visszafejti a titkot
3. A szerver elküldi a HTTP-kérést, a titkot fejlécként injektálva
4. Az agent csak a HTTP-választ kapja vissza

A proxyhasználat kívül tartja a hitelesítő adatot az eszközeredményből. Az opcionális felfedés kifejezetten
nyers értéket ad vissza, ezért a nyers hozzáférésről külön döntés kell.

### Opcionális nyers hozzáférés

A `get_secret_status({secret_name})` egy ismert nevet ellenőriz annak visszafejtése
nélkül. Jogosultság-ellenőrzés után a hiányzó név `exists=false` és
`reason=secret_not_found` választ ad. Ha a lekérdezést elutasítják vagy sikertelen, a létezés
ismeretlen; ezt nem szabad hiányként jelenteni. Létező titoknál a
`capabilities.reveal.reason=proxy_only` jelzi a letiltott felfedést, és tartalmaz egy
következő lépést, amelyet az agent megbeszélhet a felhasználóval.

A `list_secrets` soha nem fejt vissza értéket. A `capabilities.reveal` mezője megadja a
`supported`, `allowed`, `reason` és `next_steps` értéket; a proxyhasználat lehetőségét
külön jelzi, és a kért célnak továbbra is át kell mennie az `allowed_hosts`
és a hálózati ellenőrzéseken. Az `allow_api_key_reveal=false` `proxy_only` eredményt ad, még
a tulajdonos MCP-n keresztüli OAuth-hozzáférésénél is. A proxykérésekhez nem kell felfedés.

A `reveal_secret({secret_name})` eszközt csak akkor használd, ha a felhasználónak nyers hozzáférésre van szüksége. A tulajdonosnak
vagy egy szerkesztőnek előbb be kell kapcsolnia az **Allow API keys to reveal the raw value** beállítást a
vault felületén. Az MCP a lejárt titkokat is elutasítja, és visszatartja a nyílt szöveget, ha az auditnapló
írása sikertelen. A dashboard megtartja a tulajdonosi/szerkesztői helyreállítási működést a
lejárt vagy csak proxyval használható titkokra; ez a kivétel nem vonatkozik az MCP-re.
A felfedett értékeket ne írd vissza és ne tárold. A fejlécinjektálás független a webes
űrlapos bejelentkezéstől, amelyhez ezen felül megfelelő kliensoldali munkafolyamat kell.

### Elérhető MCP-eszközök

| Eszköz | Leírás |
|------|-------------|
| `get_secret_status` | Egy név ellenőrzése visszafejtés nélkül: jogosult hiány, meglévő szabályzat, vagy jogosultsági/szerverhiba esetén ismeretlen létezés |
| `list_secrets` | Nevek, metaadatok, `allow_api_key_reveal`, `allowed_hosts` és érték nélküli proxy-/felfedési képességek |
| `reveal_secret` | Nyers érték visszaadása csak titkonkénti engedélyezéssel, secrets:read hozzáféréssel, érvényes lejárattal és sikeres auditnapló-írással |
| `use_secret_write` | POST/PUT/PATCH/DELETE szerveroldali hitelesítőadat-injektálással |
| `use_secret` | HTTP-kérés küldése szerveroldalon injektált titokkal |
| `store_secret` | Új titkosított titok tárolása |
| `rotate_secret` | Egy titok értékének cseréje |
| `delete_secret` | Egy titok végleges eltávolítása |

### Példa: titok használata

```json
{
  "method": "tools/call",
  "params": {
    "name": "use_secret",
    "arguments": {
      "secret_name": "OPENAI_API_KEY",
      "url": "https://api.openai.com/v1/models",
      "method": "GET",
      "header_name": "Authorization",
      "header_prefix": "Bearer "
    }
  }
}
```

Az agent csak az API válaszát kapja meg — a titok értéke a szerveren marad.

### Titok hozzáadása úgy, hogy az agent ne lássa

Ne kérd a felhasználót, hogy chatben küldje el az értéket, és ne tedd azt `store_secret` /
`rotate_secret` eszközargumentumba: az eszközbemenetek az agent átiratában maradhatnak.
Készíts egy kis programot, amely rejtett bevitelt kér, és közvetlenül a felhasználó saját
termináljából tölti fel az értéket, vagy használd újra az ellenőrzött segédprogramot a
[biztonságos beviteli útmutatóból](./secure-secret-input.md). Ez elutasítja a visszhangzott bevitelt és az
átirányításokat, ellenőrzi a HTTPS-t, kerüli a nyílt szöveges fájlokat, és megtisztítja a kimenetet/hibákat.
A célt és a létrehozás/csere választását csak metaadatok alapján erősítsd meg. A helyi terminál
nélküli felhasználók közvetlenül a **Secrets** webes felületen adhatják meg az értéket.
A sikert metaadatok alapján ellenőrizd, ne a titok felfedésével.

## Hitelesítés

A **nyilvános playbookok** olvasásához nem kell hitelesítés. Bárki csatlakozhat az MCP-végponthoz, és használhatja a playbook eszközeit és erőforrásait.

A **privát playbookokhoz** Playbook API Key kulcs kell. Ilyet a playbookod dashboardjának **Integrations** lapján hozhatsz létre.

A kulcsot az `Authorization` fejlécben add meg:

```
Authorization: Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

A **visszaíró műveletekhez** (memória, canvas stb. írása) mindig API-kulcs kell, nyilvános playbookoknál is. A kulcsnak rendelkeznie kell a megfelelő jogosultságokkal (például `memory:write`).

A névtelen nyilvános kapcsolatok a JSON-manifestben, a `tools/list` és a `find_tools` válaszában csak a hívható,
csak olvasó eszközöket hirdetik meg. A hitelesítő adatra épülő eszközök, például a
`list_secrets` és a `use_secret`, a kapcsolatkonfiguráció (`list_mcp_servers`),
az író eszközök és a `read_memory` (amely frissíti a
hozzáférési számlálókat) hitelesítést igényelnek, és kimaradnak ebből a nyilvános katalógusból.
A nyilvános memóriát a hozzáférési számlálók frissítése nélkül a `search_memory` eszközzel olvashatod.
Ugyanez a korlátozás vonatkozik a név szerinti közvetlen hívásokra is, a föderált REST-hívásokat
is beleértve. A csatlakoztatott eszközök csak akkor nyilvánosak, ha a tulajdonos kifejezetten `public` értékre állítja
a kapcsolat `access` beállítását, és az upstream csak olvasó eszközt deklarál.
Az ismeretlen vagy romboló eszközök hitelesítést igényelnek; az OpenAPI-hívásokat a
tényleges HTTP-metódusuk (GET vagy HEAD) alapján ellenőrizzük. A playbookhoz érvényes hitelesítő adat
visszaállítja a hitelesített katalógust; a meglévő műveletenkénti jogosultságok
továbbra is érvényesek.

Privát playbooknál a playbook bármely aktív kulcsa eléri az MCP-végpontot. Ezután minden művelet a saját jogosultságát ellenőrzi:

- A memória olvasásához `memory:read`, a skillek olvasásához `skills:read`, a canvas és a futások olvasásához `canvas:read`, a csatlakoztatott szerverek listájához `playbooks:read` kell.
- A `memory:read` jogosultságú kulcs mindent olvashat, ahogy eddig is.
- Az írási jogosultság magában foglalja ugyanazon terület olvasását: a `memory:write` a memóriát is olvassa, a `skills:write` a skilleket is (ugyanígy a `personas`, `canvas` és `playbooks`). Mást nem olvas.
- A titkok kivételek: a `secrets:write` tárolja, cseréli és törli a hitelesítő adatokat, de nem használja őket; egy titok proxyn keresztüli használatához `secrets:read` kell.
- Az a kulcs, amelynek egy területre nincs olvasási vagy írási joga — például amelyik csak titkokat használ —, eléri a végpontot, de semmit nem olvas.

A csak olvasható manifesthez (`GET /api/mcp/:guid`) és az `llms.txt` fájlhoz továbbra is `memory:read` jogosultságú kulcs kell.

| Hozzáférési szint | Nyilvános playbook | Privát playbook |
|---|---|---|
| Eszközök/erőforrások olvasása | Nem kell hitelesítés | API-kulcs kell |
| Memória/canvas írása | API-kulcs kell | API-kulcs kell |
| Playbook kezelése | Felhasználói API-kulcs | Felhasználói API-kulcs |

Az API-kulcsok négy szerepkörrel érhetők el:
- **Viewer** — Csak olvasási hozzáférés
- **Proposer** — Olvasási hozzáférés; a memória- és skillmódosítások felülvizsgálatra várnak
- **Coworker** — Olvasási és írási hozzáférés
- **Admin** — Teljes hozzáférés a playbook szerkezetének módosításához

### Javaslatok

A `memory:propose` vagy `skills:propose` jogosultságú kulcs (a Proposer szerepkör) olyan módosításokat is javasolhat, amelyeket maga nem végezhet el. Ilyenkor a `write_memory`, a `create_skill` és az `update_skill` (valamint a `PUT /api/playbooks/:guid/memory/:key`, amely `202`-vel válaszol) javaslatként menti a módosítást ahelyett, hogy alkalmazná:

```json
{ "status": "pending_review", "kind": "memory", "proposal_id": "…", "target": "lesson/check-the-register" }
```

A javaslat semmit nem változtat meg, amíg jóvá nem hagyják. Nem jelenik meg a memóriaolvasásokban, a keresésben, a kontextusban vagy az előzményekben, és skillverzióként sem szerepel. A tulajdonos és a szerkesztők a függő javaslatokat a Memory és a Skills lap tetején látják, és ott hagyják jóvá vagy utasítják el őket. A jóváhagyás szokásos írásként alkalmazza a javaslatot, így az előző tartalom megmarad az előzményekben. Kulcsok is végezhetnek felülvizsgálatot: a `memory:write` jogosultságú kulcs a memóriajavaslatokat, a `skills:write` jogosultságú a skilljavaslatokat bírálhatja el:

```bash
GET  /api/playbooks/:guid/proposals?kind=memory|skill
POST /api/playbooks/:guid/proposals/:id   {"kind": "memory", "decision": "approve" | "reject"}
```

A javaslattételi jogosultság soha nem ad olvasási jogot. Ha a javaslattevőnek látnia kell, mi van már ott, adj neki `memory:read` / `skills:read` jogosultságot is; a Proposer szerepkör ezt tartalmazza.

## Bevált gyakorlatok

1. **Legyenek fókuszáltak az eszközök** - Minden eszköz egy dolgot csináljon jól
2. **Írj világos leírásokat** - Az MCP-kliensek ezekből értik meg a képességeket
3. **Gondosan definiáld a sémákat** - A jól definiált bemeneti sémák segítenek az AI-nak helyesen használni az eszközöket
4. **Adatokhoz használj erőforrásokat** - Csak olvasási célú adateléréshez az erőforrások jobbak az eszközöknél
5. **Kezdd az útmutató erőforrással** - Összetett feladatok előtt olvasd el a `playbook://GUID/guide` erőforrást
6. **Minimális lekérés** - Először célzott erőforrásokat/kulcsokat olvass, ne alapból teljes adatkiírásokat
7. **Zárd le a kört** - A felfedezett korlátokat/megkerülő megoldásokat mentsd memóriába vagy canvasra
8. **Tesztelj Claude Desktoppal vagy Cursorral** - Élesítés előtt ellenőrizd, hogy működik az MCP-konfigurációd

## Hibaelhárítás

### Kapcsolódási problémák

**"Playbook not found" (404)**
- Győződj meg róla, hogy a playbook **Public** beállítású, vagy privát playbooknál adj meg érvényes API-kulcsot
- Ellenőrizd, hogy helyes-e a GUID az URL-ben (nézd meg az Integrations lapon)

**Hitelesítési hibák (401/403)**
- Ellenőrizd, hogy az API-kulcsod `apb_live_` előtaggal kezdődik-e
- Győződj meg róla, hogy a kulcsot nem vonták vissza
- Ellenőrizd az `Authorization: Bearer` fejléc formátumát

### Cursor-specifikus problémák

**Nem jelenik meg az MCP-szerver**
- Győződj meg róla, hogy a `.cursor/mcp.json` JSON-tartalma érvényes (nincsenek záró vesszők)
- A konfigurációs módosítások mentése után indítsd újra a Cursort
- Nézd meg a Cursor MCP-naplóiban a kapcsolódási hibákat

**"Naming issues" figyelmeztetés — a szerver- és eszköznév együttes hossza meghaladja a 60 karaktert**
- A Cursor a `server_name + tool_name` együttes hosszát 60 karakterre korlátozza
- Használd a rövid `apb-` előtagot a szervernévhez (például `apb-my-playbook` az `agentplaybooks-my-playbook` helyett)
- Az Integrations lap másolásra kész konfigurációi már a rövid előtagot használják

**Nem töltődnek be az eszközök**
- Ellenőrizd, hogy a playbookban vannak-e adatok (skillek, memória stb.) — ezt a `list_skills` vagy a `get_memory_context` eszközzel erősítheted meg
- Teszteld közvetlenül a végpontot: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

### Claude-problémák

**Semmi nem jelenik meg a `claude_desktop_config.json` szerkesztése után**
- Ez a fájl nem tartalmazhat távoli szervert. Vedd fel helyette a végpontot egyéni connectorként,
  vagy telepítsd a plugint — lásd [AgentPlaybooks a Claude-ban](/docs/claude).

**A connector Connect vagy Reconnect feliratot mutat, nem Connected-et**
- A bejelentkezés nem fejeződött be. Válaszd ki újra, és fejezd be az AgentPlaybooks-bejelentkezést
  a megnyíló ablakban.

**Egy eszközhívást elutasít**
- Az elutasítás megnevezi a hiányzó jogosultságot vagy az okot. Egy veled viewerként megosztott
  playbookba például nem lehet írni.

---

## Clawdbot-integráció

A [Clawdbot](https://github.com/steipete/clawdbot) népszerű, nyílt forráskódú, saját üzemeltetésű AI-asszisztens, amely üzenetküldő platformokat (WhatsApp, Telegram, Discord) kapcsol össze LLM API-kkal. Teljes MCP-támogatással rendelkezik.

### Az AgentPlaybooks csatlakoztatása a Clawdbothoz

Add hozzá a Clawdbot `config.yaml` fájljához:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook with skills and memory

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Hitelesítéssel (memória-visszaíráshoz)

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx
    write_enabled: true
```

### A Clawdbot + AgentPlaybooks előnyei

| Funkció | Leírás |
|---------|-------------|
| **Több platform** | Ugyanaz a playbook WhatsAppon, Telegramon és Discordon |
| **Közös memória** | A frissítések azonnal szinkronizálódnak minden platformon |
| **Saját üzemeltetésű adatvédelem** | A saját hardvereden fut |
| **Rugalmas háttérrendszer** | Válts a Claude, a ChatGPT és a Gemini között |

A Claude Coworkerhez és más integrációkhoz lásd a [Platformintegrációk](./platform-integrations.md) oldalt.
