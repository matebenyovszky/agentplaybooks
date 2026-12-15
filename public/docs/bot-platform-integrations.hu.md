# Hordozható botcsapatok: Grok Bot és Hermes Bot Mode

Utoljára ellenőrizve: **2026-08-18**

A Grok Bot és a Hermes Bot Mode egyaránt tartós csapattársként kezeli az
agenteket, nem eldobható chatként. Az AgentPlaybooks ezeket gyártósemleges
igazságforrásként egészítheti ki az agent definíciójához, miközben a
végrehajtási környezet továbbra is az adott platform marad.

Ez az oldal elkülöníti a már ma működő integrációkat azoktól a telepítési
funkcióktól, amelyeket meg akarunk építeni. Nem állít olyan API-t vagy
connectort, amelyet egy platform nem tett közzé.

## Ellenőrzött platformképességek

### Grok Bot

Az xAI 2026. augusztus 11-én jelentette be a [Grok Botot](https://x.ai/news/introducing-grok-bot)
korai bétában. A bejelentés a következőket írja le:

- minden Botnak saját, mindig bekapcsolt felhős számítógépe van;
- weboldalakon és alkalmazásokban is dolgozik, olyan felületeken is, amelyeknek
  nincs API-ja vagy MCP-szervere;
- a beszélgetések az asztali és a mobilos alkalmazás között közösek;
- rutinokat tanul meg abból, hogy figyeli, ahogy a felhasználó végigcsinál egy
  munkafolyamatot;
- több Bot dolgozhat párhuzamosan, közvetlen Bot–Bot üzenetekkel és
  csoportos chatekkel;
- jóváhagyásért visszaadja a feladatot, ha emberi döntés kell.

A bejelentési anyag **nem** dokumentál nyilvános Bot-kezelő API-t, MCP
csatlakozási pontot vagy hordozható Bot import/export formátumot. Bármely
jelenlegi AgentPlaybooks-kapcsolatot web/computer-use alapúként kezelj, ne natív
Grok Bot adapterként.

### Hermes Bot Mode

A [Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
a Hermes Desktop beépített része. Egy Bot egy
[Hermes-profil](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/profiles.md),
elkülönített konfigurációval, modellel, `SOUL.md`-vel, memóriával,
munkamenetekkel, skillekkel, hitelesítő adatokkal, cron jobokkal és
gateway-állapottal.

A Bot Mode névsort, tartós Bot Chatet, rutinokat, közvetlen említéseket,
csoportos chateket és gépek közötti társakat ad hozzá. A Hermes a szabványos
Agent Skilleket és a
[helyi vagy távoli MCP-szervereket](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/features/mcp.md)
is támogatja.

A Hermes-profilok exportálhatók vagy közzétehetők Hermes-specifikus
Git-disztribúcióként, és ma így lesz egy playbookból Bot. Egy
Hermes-disztribúció egy telepítési kimenet; a playbook más futtatókörnyezetekbe
is hordozható marad.

```bash
apb pull <playbook-guid> --apply            # the playbook onto disk
apb export hermes ./bots/research --apply   # as a Hermes distribution
hermes profile install ./bots/research --name research
apb sync --target=hermes --profile=research --apply
```

Az első két parancs az AgentPlaybooksé, a harmadik a Hermes saját telepítője, a
negyedik pedig működő konfigurációt ad az új Botnak. Ez az utolsó lépés nem
opcionális: a `hermes profile create`-tel ellentétben a `profile install` nem
másol `config.yaml`-t, így a disztribúcióból telepített Botnak nincs providere
és modellje, amíg valami létre nem hoz egyet. A `sync --profile=<bot>` a
telepítés saját konfigurációjából hozza létre, és beleolvasztja a playbook
MCP-szervereit.

Egy disztribúció szándékosan nem hordoz saját `config.yaml`-t, mert a
`profile install` lecseréli ezt a fájlt, nem összefésüli: ha szállítanánk egyet,
az felülírná a gépen beállított providereket, és a Bot modelljét az
exportáláskori állapotra rögzítené. Hogy egy Bot melyik modellt futtatja, az
helyi döntés.

A későbbi változások ugyanígy jutnak el. Futtasd újra a `pull` és az
`export hermes` parancsot, majd a `hermes profile update research` parancsot: a
disztribúció fájljai lecserélődnek, a Bot munkameneteihez, memóriáihoz és
konfigurációjához pedig nem nyúl.

Mivel egy Bot egy playbook, a playbook megosztása a Botot is megosztja. Egy
kolléga, aki elfogad egy együttműködési meghívást, lefuttatja ugyanezt a négy
parancsot, és ugyanaz az agent lesz az övé is, saját memóriával és
előzményekkel.

## Integrációs állapot

| Képesség | Grok Bot | Hermes Bot Mode |
|---|---|---|
| Nyilvános playbook olvasása | Elérhető web/Markdown exportokon keresztül | Elérhető webes exportokon vagy MCP-n keresztül |
| Hosztolt playbook MCP használata | Nincs dokumentált csatlakozási pont | Távoli HTTP MCP-ként támogatott |
| Agent Skills helyi használata | Nincs dokumentált importfelület | A CLI a szabványos skilleket a hozzájuk csomagolt fájlokkal együtt a `~/.hermes/skills/` alá vagy egy Bot saját profiljába szinkronizálja |
| Platformszintű Bot/profil létrehozása | Dokumentált külső API-n keresztül nem elérhető | Az `apb export hermes` megírja azt a disztribúciót, amelyet a `hermes profile install` beolvas |
| Teljes playbook-telepítés | Tervezett, miután lesz támogatott xAI-felület | Elérhető: persona, skillek és a hozzájuk csomagolt fájlok disztribúcióként, MCP-szerverek és modell a `sync --profile` révén |
| Eltérésészlelés | Tervezett | Meglévő skill-eltérésészlelés; a teljes profil eltérésészlelése tervezett |

## Ajánlott termékmodell

Ne egy futtatókörnyezet-specifikus Bot legyen a kanonikus objektum.

### Playbook

Egy playbook egy agentet definiál:

- persona és állandó utasítások;
- Agent Skills;
- MCP- és OpenAPI-kapcsolatok;
- tartós memória és memóriaszabályok;
- titoknevek és követelmények, soha nem hordozható titkos értékek;
- munkafolyamat- és artefaktum-konvenciók.

### Telepítés

Egy telepítés (deployment) egy playbookot köt egy futtatókörnyezet-példányhoz:

```json
{
  "playbook": "research-agent-guid",
  "target": "hermes",
  "externalId": "researcher",
  "sourceRevision": "sha256:...",
  "lastSyncedAt": "2026-08-18T10:00:00Z",
  "status": "in_sync"
}
```

A telepítés birtokolja a célspecifikus beállításokat, és követi az eltérést.
Nem válik az agent igazságforrásává.

### Csapat vagy flotta

Egy csapat több playbookot kapcsol össze anélkül, hogy összevonná az
identitásukat vagy a memóriájukat:

```yaml
name: product-launch
members:
  - playbook: coordinator
    role: chief-of-staff
  - playbook: researcher
    role: research
  - playbook: writer
    role: communications
groups:
  - name: launch-room
    members: [coordinator, researcher, writer]
handoffs:
  - from: researcher
    to: writer
    artifact: research-brief
```

Ez egy Grok Bot csoport vagy egy Hermes Bot Mode névsor hordozható megfelelője.
Minden tag önállóan telepíthető marad.

## Hermes-telepítési megfeleltetés

Az első natív megvalósításnak a Hermest kell céloznia, mert a vonatkozó
formátumok és parancsok nyíltak.

| AgentPlaybooks-összetevő | Hermes-telepítési kimenet |
|---|---|
| Persona | a profil `SOUL.md` fájlja |
| Általános utasítások | disztribúciós/projektutasításként megőrizve |
| Skillek | a profil `skills/<name>/SKILL.md` fájljai |
| MCP-szerverek | a profil `mcp.json` fájlja vagy a `config.yaml` `mcp_servers` bejegyzései |
| Szükséges titkok | `.env.EXAMPLE`; az értékek helyben maradnak |
| Rutinok | a profil `cron/` definíciói, amint a rutinok bekerülnek a hordozható sémába |
| Futásidejű memória | opt-in [natív memóriaszolgáltató](./hermes-memory.md), profilonként egy privát playbookkal; a meglévő helyi memóriát nem importálja tömegesen |

Javasolt CLI:

```bash
# Preview only
apb deploy <id-or-guid> --target=hermes --profile=researcher

# Apply after reviewing the plan
apb deploy <id-or-guid> --target=hermes --profile=researcher --apply

# Compare target state with the canonical playbook
apb deployments diff --target=hermes --profile=researcher
```

Az adapternek meg kell tartania a CLI meglévő garanciáit: előbb terv, mentések,
explicit konfliktusok, nincs csendes felülírás, és nincsenek titkos értékek a
hordozható manifestben.

## Grok Bot híd

Amíg az xAI nem tesz közzé támogatott Bot-integrációs felületet, a feladathoz
illő, legkisebb jogosultságú utat használd:

1. Nyilvános, csak olvasható anyaghoz add meg a Botnak a playbook Markdown URL-jét:

   ```text
   https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
   ```

2. Böngészős munkához hagyd, hogy a Bot ugyanúgy használja az AgentPlaybooks
   alkalmazást, mint bármely más weboldalt. Fiókszintű API-kulcsot ne tegyél
   chatüzenetbe.
3. Privát vagy visszaírást igénylő munkafolyamatokhoz várd meg a hatókörös
   hozzáférési engedélyeket, vagy használj dedikált, playbookhoz kötött
   hitelesítő adatot egy biztonságos hitelesítőadat-folyamaton keresztül.
4. A kanonikus personát, a skilleket és a kiválasztott tartós memóriát tartsd a
   playbookban, hogy egy jövőbeli natív connector migráció nélkül telepíthesse
   őket.

A tervezett hozzáférésiengedély-modell különösen fontos a számítógépet használó
Botoknál: egy rövid életű, visszavonható engedélynek egy Botot, egy playbookot,
egy explicit művelet-engedélylistát és opcionálisan egy munkafolyamat-futtatást
kell engedélyeznie.

## Közös API-felület

Mindkét futtatókörnyezeti adapternek ugyanazokat a kanonikus playbook-műveleteket
kell hívnia, amelyek már most is a dashboardot működtetik:

```text
User control-plane MCP:  POST /api/mcp/manage
Playbook MCP:            POST /api/mcp/:guid
User OpenAPI/REST:       POST /api/control/:operation
Playbook OpenAPI/REST:   POST /api/playbooks/:guid/operations/:operation
Playbook OpenAPI spec:   GET  /api/playbooks/:guid?format=openapi
```

Egy platformadapter a konfigurációt és a hitelesítő adatokat fordítja le. Nem
valósíthatja meg újra a playbook üzleti logikáját.

## Megvalósítási ütemterv

1. A hatókörös hozzáférési engedély primitívjének hozzáadása a biztonságos
   computer-use és külső agent-hozzáférés érdekében.
2. A CLI bővítése profiltudatos Hermes-telepítési adapterrel.
3. Telepítési rekordok, revízióhashek és kétirányú eltérésjelentések bevezetése.
4. Hordozható csapat/flotta manifest és rutinséma hozzáadása.
5. Natív Grok Bot adapter építése csak akkor, ha az xAI támogatott API-t vagy
   import/export felületet tesz elérhetővé.

Ez a sorrend gyorsan konkrét integrációt ad a Hermes-felhasználóknak, és
biztonságos kapcsolódási modellt készít elő a Grok Bothoz anélkül, hogy egy
privát bétát visszafejtenénk.
