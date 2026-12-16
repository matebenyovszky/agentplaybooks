# Hermes memóriaszolgáltató

![AgentPlaybooks Hermes Memory pluginkép](/plugin-catalog/hermes-memory.png)

Az AgentPlaybooks natív memóriaszolgáltatóként választható ki a Hermes Agentben.
A tartós tényeket privát playbookban tárolja, több munkameneten át elérhetővé
teszi, és az AgentPlaybooksban is szerkeszthető, archiválható vagy törölhető
bejegyzésekként kezeli.
A playbook-skillek, az MCP/OpenAPI-eszközök és a Hermes-hitelesítés beállításához
lásd az [AgentPlaybooks Tools plugint](./hermes-portable-agents.md).

## Telepítés és beállítás

Használj **Hermes 0.22.4 vagy újabb** verziót. A kompatibilitási teszt a
[workflow-ban rögzített upstream verzióval](https://github.com/matebenyovszky/agentplaybooks/blob/main/.github/workflows/hermes-memory.yml)
fut.

1. Hozz létre **ehhez a Hermes-profilhoz egy külön privát playbookot**.
2. A playbook **Integrations** lapján készíts playbookhoz kötött API-kulcsot
   `memory:read` és `memory:write` jogosultságokkal. A **Coworker** szerepkör
   mindkettőt tartalmazza. A fiókkezelési kulcs ezt nem helyettesíti.
3. Telepítsd a plugint a megfelelő Hermes-profilba:

```bash
hermes plugins install agentplaybooks-memory
hermes memory setup
hermes memory status
```

A beállítóban válaszd az **agentplaybooks-memory** providert, és add meg a privát
playbook GUID-ját, kulcsát és a szolgáltatás címét (alapértelmezetten
`https://agentplaybooks.ai`). A Hermes Desktopban is vannak natív beállítási
mezők. A konfiguráció a `$HERMES_HOME/agentplaybooks/config.json` fájlba kerül;
a kulcs helye a profil titoktárolója, `AGENTPLAYBOOKS_MEMORY_API_KEY` néven,
nem a JSON-fájl. Több profil esetén telepítés és beállítás előtt válaszd ki a
megfelelőt a `HERMES_HOME` segítségével. A katalógusbejegyzés a már ellenőrzött
forrásverziót rögzíti. Közvetlen repótelepítés is működik a
`hermes plugins install matebenyovszky/agentplaybooks/packages/hermes-memory/agentplaybooks`
paranccsal; ennél a `--ref <full-commit-sha>` kapcsolóval rögzíthetsz verziót.

**Plugin-store állapot, 2026. szeptember 23.:** a Hermes
[összeolvasztotta a katalógusbejegyzést](https://github.com/NousResearch/hermes-agent/pull/119450),
és az `agentplaybooks-memory` már szerepel az
[élő plugin-katalógusban](https://hermes-agent.nousresearch.com/docs/plugins/agentplaybooks-memory).
Régebbi Hermes
telepítésnél katalógusfrissítés vagy programfrissítés kellhet a megjelenéséhez.

### Telepítés az AgentPlaybooks CLI-vel

Telepítsd a CLI 0.11.1-et, majd nézd meg előre és alkalmazd a profilszintű beállítást:

```bash
npm install -g @agentplaybooks/cli@0.11.1
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work --apply
HERMES_HOME=~/.hermes/profiles/work hermes memory setup
HERMES_HOME=~/.hermes/profiles/work hermes memory status
```

A `--hermes-home` a telepítés gyökerét választja ki, a `--profile` pedig azon
belül a névvel megadott profilt. A meglévő, eltérő pluginfájlokat a Hermesen
keresztül kell frissíteni, vagy kifejezetten egyeztetni. A setup soha nem írja
felül őket, és nem migrálja a meglévő memóriát.
A 0.3.0-s memóriaplugin tükrözött cserénél és törlésnél a Hermes pontos
`previous_content` mezőjét használja. Többértelmű vagy hiányzó azonosításnál
zártan hibázik (fail closed), és egyeztetést igényel.

A 0.3.1-es memóriaplugin egyetlen hitelesített `private_check=1` API-kéréssel
ellenőrzi a privát láthatóságot és a memória-hozzáférést, a régebbi kliensek
várt névtelen 404-es válasza nélkül. A kéréseit
`AgentPlaybooks-Hermes-Memory/0.3.1` néven azonosítja. Minden írás továbbra is
újraellenőrzi a privát állapotot és a hitelesítő adatokat; régebbi szervereken
megmarad a korábbi ellenőrzés. A már telepített pluginokat és a rögzített
katalógus-/npm-csomagokat frissíteni kell ehhez a működéshez; a szerver
telepítése önmagában nem frissíti őket.

## Használat és kipróbálás

A 0.4.0-s memóriaplugin alapbeállítása `recall_mode: explicit`: csak a
memóriaeszközök hívásai indítanak keresést. Az inicializálás és a nem használt
prefetch callbackek nem indítanak hálózati kérést. Körönkénti automatikus
felidézéshez állítsd a `recall_mode` értékét `automatic`-ra a
memóriaszolgáltató beállításaiban. Ehhez a telepített providert frissíteni kell;
a szerver telepítése nem változtat a kliens működésén. A fiókkulcs vagy a
playbook cseréje után indítsd újra a kiválasztott Hermes-profilt, hogy a régi
kliensek és a felidézési állapot törlődjenek.

| Eszköz | Feladat |
|---|---|
| `apb_memory_search` | Szó szerinti keresés; keresőkifejezés nélkül az aktuális emlékek listázása |
| `apb_memory_read` | Ismert kulcs olvasása, archivált bejegyzésnél is |
| `apb_memory_write` | Kulcs létrehozása vagy frissítése JSON-értékkel, összefoglalóval és memóriaszinttel |
| `apb_memory_history` | Egy kulcs korábbi változatainak megtekintése |
| `apb_memory_archive` | Elrejtés a normál keresés elől a tartalom és az előzmények megtartásával |
| `apb_memory_delete` | Bejegyzés és távoli előzményei végleges törlése |

Első próbának kérd meg a Hermest, hogy az `apb_memory_write` eszközzel mentse
el a `project_language` kulcsot `{"language":"Hungarian"}` értékkel.
Indíts új munkamenetet, és kérd meg, hogy olvassa vissza ezt a kulcsot. Javítsd
az értéket az AgentPlaybooks szerkesztőjében, majd kérd meg a Hermest, hogy
olvassa újra, és nézze meg az előzményeit. Archiváld a próbabejegyzést,
ellenőrizd, hogy a normál keresés már nem adja vissza, végül töröld.

A provider a Hermes beépített memóriaeszközével végzett új, sikeres, explicit
írásokat is tükrözi. A hozzáadások, cserék és törlések támogatottak; cserénél
megmarad a távoli bejegyzés kulcsa és az előzménye. Az írások agent-,
munkamenet-, szerző-, platform- és forrásmetaadatokat hordoznak. Csak a fő
agent kontextusai írnak.

A Hermes helyi `MEMORY.md` és `USER.md` fájlja továbbra is aktív. **A távoli
javítás nem írja át a helyi példányt.** Ha egy tényt a helyi memóriából
tükröztél, ott is javítsd vagy töröld. A végleges elfelejtéshez mindkét
példányt el kell távolítani; az archiválás megtartja az információt.

## Profilhatárok és megosztott tudás

Profilonként egy privát memóriaplaybookot használj. Mindenki, aki használhatja
a profilt, osztozik a memóriáján, beleértve az üzenetküldő gateway résztvevőit
is. A szerző metaadata az eredetet rögzíti; nem hoz létre személyenkénti
hozzáférési korlátozást. Ha a felhasználóknak elkülönített memória kell,
használj külön profilokat és külön privát playbookokat.

A beállító opcionális `shared_playbooks` mezője vesszővel elválasztott
playbook-GUID-okat fogad. Ezek csak olvasható források, amelyeket az eszközök
`source` paraméterével választhatsz ki; az automatikus felidézés a személyes és
a beállított csapatplaybookokban keres, a csak olvasható forrásokat explicit
módon kell lekérdezni. A CLI megfelelő kapcsolója:
`--shared=<guid>,<guid>`.

Nyilvános megosztott forráshoz nem kell kulcs. Privát megosztott forráshoz adj
meg külön, csak olvasási jogosultságú kulcsot a profil titokkörnyezetében:
`AGENTPLAYBOOKS_SHARED_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY`. A provider
soha nem használja a személyes playbook kulcsát a megosztott forrásokhoz.

A személyes írások visszautasítják a nyilvános és a nem listázott
playbookokat. Tartsd a playbookot privátként: a láthatóság későbbi módosítása a
meglévő tartalmakat a szolgáltatás hozzáférési modellje szerint elérhetővé
teszi. A láthatóság ellenőrzése és az írás külön kérés, nem atomi
láthatósági zár.

### Csapatmemória

Egy ügyön dolgozó csapat **írható** memóriát is megoszthat: egy privát
playbookot a csapatnak. Vedd fel a `team_playbooks` mezőbe (CLI: `--team=<guid>`),
és minden tag profiljában add meg a kulcsát
`AGENTPLAYBOOKS_TEAM_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY` néven. Egy
`memory:read` és `memory:write` jogosultságú, playbookhoz kötött kulcs megfelel.

- Írni, archiválni és törölni benne úgy lehet, hogy a `source` értéke a csapat
  GUID-ja. `source` nélkül az írás továbbra is a személyes memóriába megy.
- Az automatikus felidézés a személyes memóriában és legfeljebb hét beállított
  csapatplaybookban keres. A csapat találatait a csapat GUID-ja jelöli.
- A csapatírást a provider visszautasítja, ha a playbook nyilvános vagy nem
  listázott, ugyanúgy, mint a személyesnél. A megosztottként felvett forrás csak
  olvasható marad. Ha egy GUID megosztottként és csapatként is szerepel,
  csapatforrásnak számít.
- A Hermes beépített memóriájának tükrözése mindig a személyes memóriába megy.

Az ügy lezárásakor archiváld vagy töröld a csapat-playbookot, és vedd ki a
`team_playbooks` listából.

## Keresés és jelenlegi korlátok

A külön bekapcsolható automatikus felidézés legfeljebb négy kulcsszót nyer ki,
párhuzamosan keres a személyes és a csapatforrásokban (legfeljebb nyolc forrás
és összesen nyolc keresési kérés, négy worker, négy másodperces időkeret), majd
rangsorolja és összevonja a találatokat. Legfeljebb nyolc rövid bejegyzést és
8000 karaktert illeszt be; a teljes tartalomhoz használd az `apb_memory_read`
eszközt. A lassú források nem nyomják el a már elkészült eredményeket. Az angol
és magyar töltelékszavakat szűri; ez lexikai egyeztetés, nem embedding és nem
morfológiai/szemantikus keresés. Az explicit `apb_memory_search` szó szerinti és
változatlan marad.

A plugin nem tölti fel a teljes beszélgetéseket, nem nyer ki automatikusan
tényeket, nem importálja tömegesen a meglévő helyi memóriát, és nem ad
eredménygyorsítótárat, offline várólistát vagy automatikus újrapróbálkozást. Az
ismétlődő automatikus lekérdezéseket 30 másodpercig elnyomja; 401/403 után 60
másodpercre szünetelteti a hitelesített kéréseket. A sikertelen explicit
API-műveleteket jelzi, nem teszi félre későbbre.

A szinteket, időbélyegeket, előzményeket és az archiválást lásd a
[memória-API útmutatójában](./memory.md), a megvalósítás részleteit pedig a
[provider forráskódjában és tesztjeiben](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory).
Az automatizált ellenőrzések a REST-szerződést, valamint a valódi Hermes
betöltőt, a Desktop-sémát, az eszközbeillesztést, a memóriaírási hookokat és a
profilváltást próbálják ki egy helyi HTTP-tesztszerverrel szemben; éles fiókot
nem használnak.

## Felesleges forgalom csökkentése (0.3.2)

Nincs időzített lekérdezés. A rövid angol és magyar visszajelzések (köztük a
`köszönöm`, a `rendben` és az `oké`) kihagyják az automatikus felidézést. Ugyanazt
a lekérdezést ugyanabban a munkamenetben és ugyanazzal a forráskészlettel 30
másodpercig elnyomja; csak egy korlátos, memóriában tartott lenyomatot őriz
meg, felidézett tartalmat nem gyorsítótáraz és nem játszik vissza. Egy sikeres
explicit memóriamódosítás feloldja ezt az elnyomást. Az explicit keresési és
olvasási eszközök mindig elérhetők maradnak.

Az automatikus felidézés forrásonként sorban dolgozza fel a kulcsszavakat,
miközben a különböző forrásokban párhuzamosan keres. A hibás forrást azonnal
leállítja, és 60 másodpercig kihagyja, így egy hiba nem sokszorozódik négy
kéréssé. A többi forrás folytatja. Az időköz lejárta utáni következő,
felhasználó által kiváltott felidézés újra próbálkozhat; háttérben ütemezett
újrapróbálkozás nincs. A privát láthatóságot minden írás előtt továbbra is
frissen ellenőrzi.
