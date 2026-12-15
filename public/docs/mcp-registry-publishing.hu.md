# Az AgentPlaybooks közzététele a hivatalos MCP Registryben

Az AgentPlaybooks távoli, Streamable HTTP MCP-szervert biztosít ezen a címen:

```text
https://agentplaybooks.ai/api/mcp/manage
```

A registry metaadatai a repó gyökerében, a `server.json` fájlban vannak. A
bejegyzés az `ai.agentplaybooks/agentplaybooks` egyéni domaines névteret használja, és
az `agentplaybooks.ai` domainről kiszolgált nyilvános igazolófájllal hitelesít.

## Közzététel előtt

Telepítsd az aktuális `main` ágat, és ellenőrizd a nyilvános végpontot:

```powershell
$body = @{
  jsonrpc = "2.0"
  id = 1
  method = "initialize"
  params = @{
    protocolVersion = "2025-11-25"
    capabilities = @{}
    clientInfo = @{ name = "registry-check"; version = "1.0.0" }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
  -Uri "https://agentplaybooks.ai/api/mcp/manage" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

Az eszközök futtatásához AgentPlaybooks felhasználói API-kulcs kell az
`Authorization: Bearer apb_live_...` fejlécben. A felderítéshez és az inicializáláshoz
nem kell kulcs.

## Automatikus közzététel

A **Publish MCP Registry** GitHub Actions workflow egy kiadott CLI-tagből pontosan
annak `server.json` fájlját teszi közzé, miután a **Publish CLI** workflow
sikeresen lefutott. A védett `main` ágról fut; a kiadási tagből soha nem futtat kódot.
A tagnek a `main` ágban szereplő commitra kell mutatnia, a CLI és a
registry verziójának egyeznie kell, és az npm-verziónak már nyilvánosnak kell lennie.

Az Ed25519 seed `MCP_REGISTRY_PRIVATE_KEY` néven van tárolva az
`mcp-registry-publish` GitHub environmentben. Ez az environment csak védett
ágakat enged. A privát kulcsot soha ne commitold, ne írasd ki, és ne csatold build-artefaktumokhoz.
Csak a nyilvános igazolása kerülhet a `/.well-known/mcp-registry-auth` útvonalra.

Meglévő kiadásnál indítsd a `main` ágról:

```sh
gh workflow run publish-mcp-registry.yml --ref main -f release_tag=cli-v0.8.0
```

A workflow futtatása előtt telepítsd a hozzá tartozó nyilvános igazolást. A közzétevői
kulcs cseréjekor az environment titkát és a nyilvános igazolást együtt frissítsd;
az előző kulcs az új igazolás telepítése után már nem hitelesít.

A workflow rögzített ellenőrzőösszeggel veti össze a hivatalos publisher archívumot,
a domainigazolással hitelesít, közzétesz, és ellenőrzi, hogy pontosan az adott verzió
aktív. Egy már aktív verzió újrafuttatása nem csinál semmit. Ez nem
tesz közzé a Cursor, az OpenAI vagy más, kézzel ellenőrzött plugin-katalógusokban.

Ellenőrizd az eredményt:

```powershell
Invoke-RestMethod "https://registry.modelcontextprotocol.io/v0.1/servers?search=ai.agentplaybooks/agentplaybooks&version=latest"
```

Ne commitold a privát kulcsot. Az igazolófájl csak a hozzá tartozó
nyilvános kulcsot tartalmazza, így biztonságosan telepíthető.

## A véletlenül létrejött régi latest rekord javítása

A korai `1.0.0` rekord tévedésből jelent meg. Ha elavulttá (deprecated) teszed, attól még
a registry a legmagasabb verzió kiválasztásakor számításba veszi. Egy aktív helyettesítő
közzététele és ellenőrzése után a kézi **Repair MCP Registry latest**
workflow csak ezt a régi rekordot rejti el, és ellenőrzi az eredményt:

```sh
gh workflow run repair-mcp-registry-latest.yml --ref main -f expected_version=0.8.0
```

A workflow ellenőrzi, hogy a helyettesítő aktív, és hogy az `1.0.0` már
elavult vagy törölt. A védett publisher environmentet használja, nem futtat
kiadási ágból származó kódot, az `include_deleted=true` beállítással megtartja a régi rekordot,
és hibával leáll, ha a `latest` nem a várt aktív kiadásra oldódik fel. Nem
törli a névteret és egyetlen aktív verziót sem. A normál közzététel a
külön automatikus workflow-ban marad.
