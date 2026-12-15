# CLI és szerkesztő-pluginok

Az AgentPlaybooks CLI (`@agentplaybooks/cli`, bináris: `agentplaybooks` vagy
`apb`) az agent-konfigurációt — utasításfájlokat, Agent Skilleket és
MCP-szerverdefiníciókat — egészségesen és az AI-kódoló eszközök között
konzisztensen tartja, és hosztolt playbookként megoszthatóvá teszi. Zéró
függőségű Node.js (>= 20) csomag, helye:
[`packages/cli`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/cli).

## Natív Hermes-memória beállítása

A forrásból épített CLI tartalmazza az `apb memory setup <private-playbook-guid> --target=hermes`
parancsot. Alapértelmezetten csak előnézetet mutat a telepítésről; az `--apply`
telepíti a providert a kiválasztott profilba. A kulcsát utána a
`hermes memory setup` paranccsal állítsd be. A profil kiválasztásához használd a
`HERMES_HOME` változót vagy a `--hermes-home=<directory>` kapcsolót.

A forrásból építés parancsait, az AgentPlaybooks CLI nélküli közvetlen
telepítést, a hitelesítő adatok hatókörét és a plugin-store állapotát lásd a
[Hermes memória útmutatóban](./hermes-memory.md). Egy régebbi, telepített
npm-kiadás még nem feltétlenül tartalmazza ezt a parancsot.

## Hermes szervezeteknek

Az `apb hermes sync <bundle-guid> --managed-dir=<dir> [--memory=<guid>] --apply`
egy szervezet bundle playbookját alkalmazza ennek a gépnek a Hermesére. A
bundle `config.hermes` mezőjéből a Hermes managed rétege lesz, a skilljeiből
egy rögzített skillkönyvtár, minden bot-playbookból pedig egy profil, amelyet a
Hermes telepít vagy frissít. A `--memory` mindegyik ilyen profilban beállítja a
személyes memóriát. Lásd: [Hermes szervezeteknek](./hermes-organizations.md).

## Doctor: az agent-konfiguráció auditja

```bash
apb doctor .            # human-readable health report
apb doctor . --json     # stable machine-readable output
apb doctor . --strict   # exit code 2 on high/critical findings (CI)
```

A doctor csak olvas, és csak helyben dolgozik. Felderíti az `AGENTS.md`,
`CLAUDE.md`, `.cursorrules`, `SKILL.md` fájlokat és az MCP-konfigokat a
platformmappákban, és jelenti:

- az Agent Skills specifikáció megsértését (hiányzó name/description, rossz nevek)
- a valószínűleg beégetett hitelesítő adatokat, a skillekhez csatolt
  szkriptekben és hivatkozásokban is (értéket sosem ír ki, csak sorszámot)
- a localhoston kívüli, nem biztonságos `http://` MCP URL-eket
- az azonos nevű, de platformonként eltérő definíciójú skilleket vagy MCP-szervereket
- egy determinisztikus, 0–100 közötti egészségpontszámot

## Sync: egy playbook, minden agent

```bash
apb sync .                       # plan only — shows what would be written
apb sync . --apply               # write the manifest and missing platform files
apb sync . --target=codex        # write only the named target(s) this run
```

A sync a talált konfigurációt a kanonikus `agentplaybook.json` manifestbe
normalizálja, majd legenerálja az egyes engedélyezett deployment targetekből
hiányzó fájlokat:

| Target | Skillek | MCP-szerverek | Utasítások |
|---|---|---|---|
| `claude` — Claude Code / Claude Cowork | `.claude/skills/<name>/SKILL.md` | `.mcp.json` | `AGENTS.md`-t importáló `CLAUDE.md` |
| `cursor` — Cursor | `.cursor/skills/<name>/SKILL.md` | `.cursor/mcp.json` | — |
| `codex` — ChatGPT / OpenAI Codex | `.codex/skills/<name>/SKILL.md` | `.codex/config.toml` | natívan olvassa az `AGENTS.md`-t |
| `copilot` — GitHub Copilot | `.github/skills/<name>/SKILL.md` | `.mcp.json` | projektutasítások / natív agentek |
| `gemini` — Gemini CLI | `.gemini/skills/<name>/SKILL.md` | a `.gemini/settings.json` MCP része | `GEMINI.md` / natív agentek |
| `antigravity` — Google Antigravity | `.agents/skills/<name>/SKILL.md` | — (globális konfig) | — |
| `grok` — Grok Bot (xAI) | `.agents/skills/<name>/SKILL.md` | — (fiókszintű MCP Box; jelentve) | natívan olvassa az `AGENTS.md`-t |
| `hermes` — Hermes Agent (Nous Research) | `.agents/skills/<name>/SKILL.md`, regisztrálva a `~/.hermes/config.yaml`-ban | `mcp_servers:` a `~/.hermes/config.yaml`-ban | natívan olvassa az `AGENTS.md`-t; persona → `~/.hermes/SOUL.md` |

`--target` nélkül a felismert platformok automatikusan engedélyezve vannak. A
`--target=<types>` megadásakor ebben a futásban csak a megnevezett targetek
íródnak, nem az automatikusan felismertek mellett. Az `antigravity` és a
`hermes` opt-in — vegyél fel egy bejegyzést az `agentplaybook.json`
`spec.targets` listájába:

```json
{ "id": "codex", "type": "codex", "enabled": true, "config": {} }
```

### Szinkronizálás eszközök között, nem egy projekten belül

A legtöbb ember skilljei egyáltalán nem projektben élnek — a `~/.cursor/skills`,
a `~/.claude/skills` mappában vagy egy Hermes-profilban vannak. A `--global`
ugyanezt a szétosztást tervezi meg ezek között az otthoni tárak között:

```bash
apb sync --global --target=claude,cursor,hermes        # plan
apb sync --global --target=claude,cursor,hermes --apply
```

A globális hatókör hordozható tára a `~/.agents/skills`, a manifest pedig a
`~/.agentplaybooks/agentplaybook.json` fájlban van, nem az otthoni
könyvtáradban. Két szándékos korlát:

- **Csak skillek és egyedi agentek.** Egy globális MCP-konfig hitelesítő
  adatokat tartalmaz — auth fejlécet, tokent —, és ha további két fájlba
  másolnánk a lemezen, az a titkot szétterítené, nem a problémát javítaná. Az
  `apb doctor --global` futtatásával megnézheted a kliensek közötti MCP-eltérést,
  és eldöntheted, mit kezdesz vele.
- **A kliens saját szállítású skilljei kimaradnak**: a Cursor managed készlete
  és a Hermes csomagolt skilljei a gyártó fájljai, nem a te konfigurációd. Ha
  tényleg kellenek, add meg az `--include-vendored` kapcsolót (az `apb doctor --global
  --include-vendored` is megmutatja őket).

### Ennek a gépnek a közzététele playbookként

```bash
apb login                    # once, per remote
apb push --global            # plan
apb push --global --apply    # create or update the workstation playbook
```

Ez feltölti a gép saját skilljeit, a `~/.agentplaybooks/remote.json` fájlt
ehhez a playbookhoz köti, az MCP-konfigurációt pedig teljesen helyben hagyja —
az otthoni hatókörű MCP-konfigban élnek az auth fejlécek, a playbook pedig
olyasmi, amit megosztasz.

### Egy már beégetett hitelesítő adat átvétele

```bash
apb secrets adopt --global                                  # plan: read-only, no vault key needed
apb secrets adopt --global --apply                          # store in the vault, change no file
apb secrets adopt --global --apply --rewrite=.cursor/mcp.json  # also replace the literal with ${VAR}
```

A terv megnevez minden talált hitelesítő adatot, a fájlt és a kulcsútvonalat,
ahol van, a hosszát, és azt, hogy az adott kliens dokumentáltan feloldja-e a
`${VAR}` hivatkozást — magát az értéket soha. Az `--apply` önmagában csak a
vaultot tölti fel: a lemezen semmi nem változik, így a ma működő konfiguráció
tovább működik. Literál értéket csak olyan fájlban cserél le, amelyet
kifejezetten megnevezel.

Az eredetiről szándékosan nem készül mentés: az a hitelesítő adat második,
nyílt szöveges másolata lenne. Ha pedig egy érték egyszer a lemezen volt, azt
rotálni kell — benne lehet a git-előzményekben, a shell-előzményekben és a
szerkesztő mentéseiben is. Ezután az érték úgy juthat el egy klienshez, hogy
soha többé nem írják le:

```bash
apb secrets run -- claude        # or: hermes chat, codex, ...
```

Biztonsági szabályok:

- `--apply` kifejezett megadása nélkül minden csak terv.
- Az azonos nevű, de eltérő tartalmú definíciók **konfliktusok**: jelentve és
  kihagyva, soha nem felülírva. Oldd fel az eltérést, majd futtasd újra.
- A módosuló fájlokról előbb mentés készül a `.agentplaybooks/backups/` alá.
- Titkos értékek soha nem kerülnek a manifestbe — csak környezeti hivatkozások.
- A sorvégek normalizálva vannak (a CRLF LF-ként számít), így ugyanannak a
  skillnek Windowson, macOS-en és Linuxon is ugyanaz a digestje. Egy vegyes
  platformú csapat nem lát fantomeltérést egy checkout-különbség miatt.

## Távoli szinkron: playbookok megosztása a csapattal

```bash
export AGENTPLAYBOOKS_API_KEY=<your-user-api-key>
apb login               # verify and store the key (~/.agentplaybooks, 0600)
apb playbooks           # list playbooks your key can access
```

### Auditnyom: export és ellenőrzés

Egy user API-kulccsal (vagy egy auditor közreműködő a sajátjával)
exportálható és ellenőrizhető a playbook hash-lánca. A vaultműveleteket végző
playbook kulcsok nem olvashatják a nyomot. Lásd: [Auditnapló](./audit-logs.md).

```bash
apb audit export <guid> --format=jsonl --since=2026-01-01T00:00:00Z --action=secret.
apb audit export --format=csv > trail.csv
apb audit verify <guid>
apb audit purge <guid> --days=365 --yes

apb push --apply        # hosted records + private versioned portable backup
apb backups <guid>      # list backup revision IDs
apb pull <guid> --apply # restore the latest portable backup
apb pull <guid> --snapshot=<id> --apply # restore an earlier revision
```

A privát mentés az utasításokat, a teljes skillfát (szkriptekkel és
assetekkel együtt), az egyedi agenteket, az MCP-hivatkozásokat és a manifestet
hordozza. Változtathatatlan, túléli a playbook rekordjának törlését, és a
tulajdonos GUID alapján helyreállíthatja. A vault értékei soha nem kerülnek
bele; a tetszőleges skill-asseteket ellenőrizd beágyazott hitelesítő adatok
szempontjából. A hosztolt playbook különálló skill- és MCP-rekordjai továbbra
is elérhetők az élő használathoz:

- **Helyi → hosztolt** (`push`): a projekt utasításfájlja, a bármelyik
  platformmappában megtalált skillek és MCP-szerverdefiníciók, valamint a
  kanonikus manifest felkerül a hozzákötött (vagy egy új) playbookba. Ha a
  gyökérben több utasításfájl is van, az `AGENTS.md` nyer; ha ezek egymásnak
  ellentmondanak, az konfliktus, a beágyazott utasításfájlok pedig helyben
  maradnak, mert egy alkönyvtárra vonatkoznak, nem a projektre. Magára a
  kapcsolatra (command, args, env, url, headers) a helyi fájlok az irányadók; a
  csak a hosztolt oldalon létező federációs beállítások — timeoutok, auth,
  hozzáférés, kurált eszközlisták, leírások — megmaradnak, nem íródnak felül. A
  helyben már nem létező távoli bejegyzésekhez nem nyúl.
- **Hosztolt → helyi** (`pull` + `sync --apply`): egy pillanatkép a hordozható
  fájlokat az `AGENTS.md`-be és az `.agents/` alá állítja vissza, majd a sync
  szétosztja őket az engedélyezett platformokra. Az eltérő meglévő fájlok
  konfliktusok, soha nem íródnak felül csendben. A pillanatkép nélküli régebbi
  playbookok a korábbi utasításaikra, a SKILL.md tartalomra és az
  MCP-szerverrekordjaikra esnek vissza.

A `push` megtagadja a hiányos feltöltést, ha a forrásdefiníciók ütköznek. A
mentés korlátja 1000 fájl, összesen 4 MiB és fájlonként 1 MiB. A pontos
hatókört és a platformkorlátokat lásd:
[Platformközi agentmentések](/docs/portable-agent-backups); a helyi
felülírások, a hookok, a jogosultsági beállítások és a worktree-k szándékosan
nem hordozhatók.

A Claude Code a `CLAUDE.md`-t olvassa, az `AGENTS.md`-t nem, viszont támogatja a
`@` importokat. Ezért a `claude` target nem másolja le az utasításaidat, hanem
egy `@AGENTS.md`-t tartalmazó `CLAUDE.md`-t ír. Egyetlen igazságforrás, nincs
mi elcsússzon. Ha már van `CLAUDE.md`-d ilyen import nélkül, a `sync` ezt
jelzi, ahelyett hogy átírná a fájlodat.

Egy friss gépen a hordozható tár az egyetlen dolog a lemezen, és az nem
deployment target — így semmi nem íródna ki. Kapcsold be azokat az eszközöket,
amelyeket használsz:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

Ha egyetlen target sincs engedélyezve, a `sync` azt is kilistázza, milyen
agent-eszközöket talált a felhasználódnál, hogy tudd, mit adj meg.

Az OpenAPI-federációs szerverek csak hosztolt képességek, helyi
kliensmegfelelőjük nincs; a `pull` jelenti őket, ahelyett hogy félig lefordított
konfigot írna. Titkos értékek egyik irányban sem mozognak — lásd lentebb.
Saját hosztolású telepítéshez használd a `--url=<base>` kapcsolót vagy az
`AGENTPLAYBOOKS_URL` változót.

## Export: egy playbook, egy Hermes-bot

Egy Hermes Agent bot egy profil: saját personával, skillekkel, modellel,
memóriával és előzményekkel. A Hermes egy könyvtárból vagy git URL-ből telepít
és frissít ilyet, ezért az `export hermes` ezt a könyvtárat írja meg egy
playbookból, ahelyett hogy egy második kiosztási mechanizmust találna ki.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

A könyvtárba a `distribution.yaml`, a playbook personájából készült `SOUL.md`
és a `skills/<name>/` kerül, amely minden skill `SKILL.md` fájlját tartalmazza
a hozzá csomagolt fájlokkal együtt. Semmit nem kér le a hálózatról: a forrás az,
amit a `pull` már kiírt, így ugyanaz a projekt offline is ugyanazt a
disztribúciót állítja elő.

**A negyedik parancs nem opcionális.** A `hermes profile create`-tel
ellentétben a `profile install` nem másol `config.yaml`-t, így a
disztribúcióból telepített botnak nincs providere és modellje, és semmire nem
tud válaszolni. A `sync --profile=<bot>` a telepítés saját konfigurációjából
hozza létre a bot konfigurációját, és beleolvasztja a playbook MCP-szervereit.
A terv jelzi, ha létrehozásról van szó, ahelyett hogy csendben egy teljes
konfigurációt másolna.

A disztribúció szándékosan nem hordoz saját `config.yaml`-t. A `profile
install` lecseréli ezt a fájlt, nem összefésüli, így ha szállítanánk egyet, az
felülírná a gépen beállított providereket, és a bot modelljét az exportáláskori
állapotra rögzítené. Hogy egy bot melyik modellt futtatja, az helyi döntés, és a
botonkénti módosíthatóság a fő oka annak, hogy egyáltalán legyen bot.

Egy későbbi változás átvételéhez futtasd újra a `pull` és az `export hermes`
parancsot, majd:

```bash
hermes profile update research
```

A disztribúció fájljai lecserélődnek; a bot munkameneteihez, memóriáihoz,
`.env` fájljához és konfigurációjához nem nyúl. A manifest csak azt deklarálja,
amit az export ténylegesen szállít, így egy persona nélküli playbook nem
tart igényt a `SOUL.md`-re, és egy frissítés nem törölhet egy kézzel megírt
`SOUL.md`-t.

Mivel a bot egy playbook, a playbook megosztása a botot is megosztja. Egy
kolléga, aki elfogad egy együttműködési meghívást, lefuttatja ugyanezt a négy
parancsot, és ugyanaz az agent lesz az övé is, saját memóriával és
előzményekkel.

## Melyik playbookon dolgozik egy parancs

A munkakönyvtár dönti el. A `pull --apply` és a `push` a projekt gyökerében
megírja a `.agentplaybooks/remote.json` fájlt, és minden playbookkal
kommunikáló parancs onnan olvassa a guid-ot:

```bash
apb secrets status                     # the playbook linked to this directory
apb secrets status ../other-project    # the playbook linked to that directory
apb secrets status --playbook=<guid>   # ignore the link, name the playbook
```

A hitelesítő adat feloldása külön történik, és soha nem a link fájlból: az
`AGENTPLAYBOOKS_PLAYBOOK_KEY`, ha be van állítva, egyébként a `secrets login`
által az adott szerverhez és guid-hoz elmentett, playbookhoz kötött kulcs. Egy
gépen több playbook kulcsa is lehet anélkül, hogy felcserélhetők lennének, és
ha olyan playbookra mutat link, amelyhez nincs kulcsod, az hiba, amely
megnevezi a futtatandó parancsot.

Az író parancsok először megnevezik a célt. Egy könyvtárral arrébb lenni könnyű
hiba, egy rossz vaultba került hitelesítő adatot pedig fárasztó visszacsinálni.

## Titkok: egyetlen nyílt szöveges érték sem kerül a lemezre

Kézi bevitelhez kérd meg az agentet, hogy készítse elő a
[rejtett bevitelű feltöltő segédet](./secure-secret-input.md), és futtasd a saját
termináloddal. Ez az értéket közvetlenül a kiválasztott vaultba küldi, anélkül
hogy a chaten vagy az agent eszközargumentumain keresztül haladna, és
megtagadja a látható bevitelt vagy az átirányítást. Ha a helyi futtatás nem
lehetséges, használd a vault webes felületét.

```bash
apb secrets login <guid>     # a playbook-scoped key, stored 0600
apb secrets status           # what's needed vs in the vault vs in this shell
pass show deploy/api | apb secrets push DEPLOY_API_KEY
apb secrets run -- npm run deploy
```

- A **`status`** csak neveket és állapotot ír ki: mire van szüksége a
  playbooknak, mi van a vaultban, mit jelölt a tulajdonos felfedhetőnek, mi van
  már beállítva a shelledben. Értéket soha.
- A **`push`** az értéket a standard bemenetről vagy a `--from-env=<VAR>`-ból
  veszi — soha nem parancssori argumentumból, mert az argv bekerül a
  shell-előzményekbe és a folyamatlistába. Kiírja a nevet, a cél playbookot és a
  karakterszámot, majd megköveteli, hogy beírd: `yes`. A már létező titkot a
  helyén rotálja, a tulajdonos felfedhetőségi jelzését, a hoszt-engedélylistát, a
  kategóriát és a lejáratot érintetlenül hagyva.
- A **`run`** a deklarált titkokat memóriába kéri le, egyetlen
  gyermekfolyamatba injektálja, majd kilép. Semmi nem íródik ki sehová. Azok a
  titkok, amelyeket a tulajdonos nem jelölt felfedhetőnek, a vaultban maradnak,
  és kihagyottként jelennek meg.
- Ezek a parancsok **playbookhoz kötött** API-kulcsot használnak a fiókszintű
  kulcsod helyett, így a titkokhoz hozzáférő hitelesítő adat egyetlen
  playbookra korlátozódik. Ha egyáltalán nem akarod tárolni, használd az
  `AGENTPLAYBOOKS_PLAYBOOK_KEY` változót.

Ha az agented MCP-szerverként kommunikál a hosztolt playbookkal, mindebből
semmire nincs szükséged: a `use_secret` eszközzel a platform szerveroldalon
injektálja a hitelesítő adatot, így az érték az agent kontextusába sem kerül be.

### OAuth-szolgáltató bekötése

Néhány kapcsolatot nem beilleszteni kell, hanem engedélyezni: refresh token kell
hozzá, és az elsőt csak böngésző tudja megszerezni. Az `auth` ezt végzi el
egyszer.

```bash
apb secrets push GOOGLE_CLIENT_SECRET   # the exchange needs it
apb auth gmail
```

Authorization code + PKCE folyamatot futtat loopback átirányítással, majd a
kódot átadja a szervernek, amely elvégzi a cserét, és a refresh tokent
egyenesen a vaultba írja. Sem a client secret, sem a refresh token nem érinti
ezt a gépet.

A `client_id` nem titok — benne van az authorize URL-ben, amelyet a böngésződ
megnyit —, ezért literál értékként az MCP-szerver
`transport_config.auth.client_id` mezőjében van, és a federáció is innen
olvassa. Az `auth` ugyanezt a mezőt olvassa, így nem kell megadni; a
`--client-id=…` és az `AGENTPLAYBOOKS_OAUTH_CLIENT_ID` felülírja. Részletek:
[Federált MCP és OpenAPI eszközök](./mcp-federation.md).

## A playbook a szerződést hordozza, nem a hitelesítő adatot

A playbook kimondja, milyen hitelesítő adatokra van szüksége; az értékek ott
maradnak, ahol a helyük van. A `sync` az MCP-konfigurációdban talált minden
környezeti hivatkozást (`${VAR}`, `$VAR`, `env:VAR`) összegyűjt a
`spec.secrets` alá:

```json
"secrets": [
  { "name": "DEPLOY_API_KEY", "ref": "env:DEPLOY_API_KEY", "required": true }
]
```

Ettől a playbook hordozható és önleíró lesz: egy csapattárs, aki lehúzza,
pontosan tudja, mely változókat kell beállítania, anélkül hogy bárki valaha
kulcsot küldene. Ha szerkesztesz egy bejegyzést — egy vaultra irányítod, vagy
opcionálisnak jelölöd —, a te változatod a következő sync után is megmarad. A
literál hitelesítő adatok soha nem íródnak a manifestbe és soha nem kerülnek
feltöltésre; a `doctor` megjelöli őket, a `push` pedig addig nem fut, amíg nem
cserélted le őket hivatkozásra.

## Connect: magát a playbookot érd el, ne egy másolatát

A `sync` és a `pull` a playbook *tartalmát* mozgatja azokba a fájlokba, amelyeket
az eszközeid olvasnak. A `connect` a másik irányt végzi: az eszközt a playbook
saját MCP-végpontjára irányítja, így a memória, a skillek és minden federált
eszköz élőben, egyetlen kapcsolaton keresztül érkezik.

```bash
agentplaybooks connect 011d8a7fa0ec4016 --target=claude --name=apbks-dev --apply
```

Ez a bejegyzést írja meg, és semmi mást:

```json
{
  "mcpServers": {
    "apbks-dev": {
      "type": "http",
      "url": "https://agentplaybooks.ai/api/mcp/011d8a7fa0ec4016",
      "headers": { "X-API-Key": "${APBKS_KEY_APBKS_DEV}" }
    }
  }
}
```

A kulcs soha nem kerül a fájlba — a konfiguráció a hivatkozást tartalmazza,
amelyet az eszköz indításkor old fel. Két részlet, amelyet érdemes tudni, mert
mindkettő csendben hibázik:

- **A változót az eszköz indítása előtt állítsd be.** Egy utólag hozzáadott
  változót a már futó folyamat nem lát, és ez belülről megkülönböztethetetlen az
  elutasított kulcstól: a kapcsolat létrejön, egyetlen eszköz sem jelenik meg,
  és a frissítés sikertelen.
- **A hitelesítő adat alapértelmezetten az `X-API-Key` fejlécbe kerül**, nem az
  `Authorization`-be. Egy kliens fenntarthatja az `Authorization`-t a saját
  hitelesítéskezeléséhez, és jelzés nélkül eldobhatja, amit oda teszel. A
  végpont mindkét fejlécet elfogadja; ha az `Authorization`-t szeretnéd, használd
  a `--key-header=Authorization` kapcsolót.

## Claude Code és Claude Cowork plugin

A repó marketplace-e az AgentPlaybooks Claude-plugint telepíti: a fiók
MCP-connectorát (OAuth, kulcs nélkül), egy playbooks skillt, valamint az
`/agentplaybooks:doctor` és `:sync` parancsot, amelyek ezt a CLI-t rögzített
verziójú `npx`-szel futtatják. A claude.ai chatben és a Coworkben is működik,
nem csak a Claude Code-ban — a claude.ai-on a **Customize → Plugins → Add marketplace**
alatt add hozzá. Lásd: [AgentPlaybooks a Claude-ban](/docs/claude). Claude Code-ban:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Telepítés után kérj Claude-tól például ilyeneket: *„auditáld az
agent-konfigurációmat”* vagy *„tedd elérhetővé a Claude-skilljeimet a Cursorban
és a ChatGPT-ben”* — a skill ismeri a biztonságos munkafolyamatot (előbb terv,
a jóváhagyásod után alkalmazás).

## További platformok

- **ChatGPT / Codex**: a skillek a `.codex/skills/` alá, az MCP-szerverek a
  `.codex/config.toml`-ba kerülnek — a Codex CLI és a ChatGPT kódoló agentje
  automatikusan felveszi őket.
- **Google Antigravity**: a projektszintű skilleket a `.agents/skills/` alól
  olvassa, ami pontosan az AgentPlaybooks hordozható tára — egy lehúzott
  playbook külön lépés nélkül Antigravity-kész.
- **Grok Bot (xAI)**: rögzített gyökérkészletből deríti fel a skilleket, és ebben
  a hordozható `.agents/skills/` tár is benne van (a `.claude/skills/`, a
  `.codex/skills/` és a `.cursor/skills/` mellett), a rendszerpromptja pedig
  közvetlenül betölti az `AGENTS.md`-t — így egy szinkronizált projekt
  hídfájl nélkül Grok-kész. Az **MCP-szerverek a kivétel**: a Grok Bot csak
  szerver*azonosítók* tömbjét tárolja a `~/.grokbot/settings.json` fájlban
  (`mcpBoxServers`), a definíciók a fiókod MCP Boxában élnek, így egyetlen
  projektfájl sem tudja létrehozni őket. A `sync` jelenti azokat a szervereket,
  amelyeket nem tudott átadni, ahelyett hogy csendben elejtené őket. A
  megkerülés egyetlen bejegyzés, egyszer: vedd fel a playbook saját
  MCP-végpontját (`POST /api/mcp/<guid>`) a Boxba, és a skillek, a memória, a
  canvas és a `use_secret` további szerverenkénti beállítás nélkül elér minden
  Grok Bot-munkamenetet.
- **Hermes Agent**: egy profil mindene a `~/.hermes` (vagy a `$HERMES_HOME`)
  alatt él. A sync nem másolja be a skilleket ebbe a profilba, hanem
  regisztrálja a hordozható tárat a `~/.hermes/config.yaml`
  `skills.external_dirs` listájában, így a Hermes ott olvassa őket, ahol vannak —
  semmi nem duplikálódik, és a következő `pull` újabb sync nélkül is élő.
  Névütközésnél a Hermes saját skilljei (`~/.hermes/skills/`) élveznek
  elsőbbséget. Az MCP-szerverek ugyanabba a `config.yaml`-ba olvadnak be (a
  megjegyzések és a nem érintett beállítások megmaradnak), a lehúzott persona
  pedig `~/.hermes/SOUL.md` lesz — meglévőt soha nem ír felül, mert a Hermes az
  első indításkor alapértelmezettet hoz ott létre. Az utasításokat natívan az
  `AGENTS.md`-ből olvassa, de a Hermes csak az *első* megtalált
  projektkontextus-fájlt tölti be (`.hermes.md` → `AGENTS.md` → `CLAUDE.md` →
  `.cursorrules`), ezért egy `AGENTS.md`-t elrejtő `.hermes.md` konfliktusként
  jelenik meg.
  A nyilvános playbookok skilljei közvetlenül a webről is telepíthetők:
  `hermes skills install well-known:https://agentplaybooks.ai/playbooks/<guid>/.well-known/skills/<name>`.
  Ha egy playbookot *Botként* szeretnél használni, nem a fő profil részeként,
  lásd lentebb az `export hermes` részt.
- **Cursor**: a skillek a `.cursor/skills/`, az MCP-szerverek a
  `.cursor/mcp.json` alatt vannak.
