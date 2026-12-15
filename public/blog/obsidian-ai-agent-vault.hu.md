---
title: Az Obsidian-vaultod lehet az agented könyvtára, de nem a futtatókörnyezete
description: Az Obsidian emberekre, az AgentPlaybooks gépekre van optimalizálva. Hol fedi egymást a kettő, miben jobb az Obsidian, és hogyan teheted közzé egy vault skilljeit a Claude Code, a Cursor és a Codex számára úgy, hogy a jegyzeteid az Obsidianban maradnak.
date: 2026-08-03
author: Mate Benyovszky
---

# Az Obsidian-vaultod lehet az agented könyvtára, de nem a futtatókörnyezete

Ha Obsidianban jegyzetelsz, valószínűleg már próbáltad agentmunkára fogni a
vaultot. Egy `Prompts/` mappa. Skillenként egy jegyzet. Esetleg egy
fájlrendszer-MCP-szerver a vaultra irányítva, hogy a Claude olvasni tudja. Félig
működik, és nehéz pontosan megmondani, miért csak félig.

Íme a varrat, kertelés nélkül: **az Obsidian emberekre van optimalizálva. Az
AgentPlaybooks gépekre.** Egy vault kiváló könyvtár. Futtatókörnyezetnek nem
az. Minden, ami egy vault-mint-agentagy beállításban majdnem jónak tűnik, erre
az egy mondatra vezethető vissza.

Az alábbiakban semmi nem kéri, hogy költöztesd a jegyzeteidet.

## Az átfedés valódi

Mindkét oldal a frontmatterrel ellátott markdownt tekinti alapelemnek — egy
Obsidian-jegyzet és egy `SKILL.md` fizikailag ugyanolyan fájl. Mindkettő
ugyanazt ígéri a bezártságról: az egyik oldalon a te fájljaid, a te mappád,
örökre; a másikon az agentjeid bármely platformon a tieid maradnak. Mindkettő
végül az a hely lesz, ahol egy csapat újrahasznosítható folyamattudása
felhalmozódik.

Ez az átfedés az oka annak, hogy a kettő szinte magától összeilleszthető, és
annak is, hogy az emberek folyton azt várják, hogy az egyik leváltsa a másikat.

## Miben jobb az Obsidian

Ezt érdemes elsőként kimondani, mert igaz:

- **Írás és olvasás.** A szerkesztő, a visszahivatkozások, a gráfnézet, a
  mobilalkalmazás.
- **Strukturálatlan tudás.** Soha nem kell tudnod, mi egy jegyzet, mielőtt
  elkezded írni. Egy skill szerződés, ezért ott tudnod kell.
- **Nulla infrastruktúra.** Nincs fiók, nincs adatbázis, nincs hálózat. Egyesek
  számára ez követelmény, nem kényelmi szempont.
- **Sokkal nagyobb plugin-ökoszisztéma** és sokkal nagyobb közösség.
- **Évek személyes jegyzetei.** Az agentmemória nem erre készült, és nem is
  kell, hogy erre készüljön.

Ha egyedül dolgozol, egy gépen, egy agentplatformmal, és nincs szó API-kulcsról
— egy vault és egy fájlrendszer-MCP-szerver valóban elegendő beállítás. Egy
platform hozzáadása csak többletteher lenne. Ez őszinte ajánlás, és addig
érvényes, amíg meg nem jelenik a második géped, az első csapattársad vagy az
első hitelesítő adatod.

## Amire egy vault szerkezetéből adódóan nem képes

Ezek nem hiányzó funkciók. Abból következnek, hogy mi egy jegyzetmappa
*valójában*:

**Telepítés több agentplatformra.** Ugyanannak a skillnek a `.claude/skills/`,
a `.cursor/skills/`, a `.codex/skills/` (plusz egy `config.toml`), az
`.agents/skills/` és a `~/.hermes/config.yaml` helyre kell kerülnie — mindegyik
a helyes szerkezettel, és a másolatok közötti eltérés tényleges észlelésével.
Egy vaultnak nincs fogalma a deployment targetről. Erre való az `apb sync`.

**Hitelesítő adat biztonságos tárolása.** Ez a legélesebb pont. Abban a
pillanatban, amikor egy vaultra épülő AI-beállításnak API-kulcs kell, az a kulcs
nyílt szövegként a `.obsidian/plugins/<name>/data.json` fájlba kerül. Onnan a
Syncbe. És a git-előzményekbe, ha a vault verziókezelt. Az AgentPlaybooks
titkosítva tartja az értéket, és szerveroldalon injektálja, így a nyílt szöveg
soha nem éri el a lemezt vagy az agent kontextusát.

**Két agent egyidejű írása.** Egy Canvas-dokumentum `expectedVersion` értéket
vár, és elavult írásra HTTP `409`-et ad vissza, így a vesztes agent *tudja*, hogy
vesztett. Két agent, amely egy fájlszinkron-szolgáltatáson keresztül szerkeszt
egy jegyzetet, a szolgáltatástól függően összefésült vagy egymás mellé mentett
írásokat kap — és egyikük sem értesül róla, hogy a másik is ott volt.

**Jogosultságok kifejezése.** Egy vault megosztása az egészet megosztja. Egy
mappában nincs olyan, hogy „ez a csapattárs szerkesztheti a skilleket, de nem
rotálhatja a titkokat”.

## Mindkettő használata, már ma, plugin nélkül

Az `apb push` bármely `<name>/SKILL.md` szerkezetű mappából beolvassa a
skilleket. Egy vaultmappa pontosan ilyen szerkezetű lehet:

```text
MyVault/
  Skills/
    code-review/SKILL.md
    release-notes/SKILL.md
```

```bash
cd MyVault
apb login
apb push --apply
```

Te az Obsidianban írsz; a playbook elviszi a skilleket a csapattársaid
projektjeibe (lásd az utolsó részt). A másik irány is működik: az `apb pull`
egyszerű markdownként hozza le a megosztott skilleket az `.agents/skills/`
mappába — ez egy rejtett mappa, amelyet az Obsidian nem mutat —, ezért másold át
a kívánt skilleket a `Skills/` alá, hogy bármely más jegyzethez hasonlóan
olvashasd és hivatkozhass rájuk, a projektjegyzet pedig hivatkozhasson arra a
skillre, amely a projektet automatizálja.

És amikor egy agent befejez egy hosszú feladatot, a Canvas-dokumentuma is
markdown. Az agent ott ír, ahol az írás biztonságos és verziózott; te ott
olvasol, ahol az olvasás kellemes.

## Egyetlen szabály tartja tisztán mindkettőt

**Vault a tartós emberi tudásnak. Playbook-memória a gépi állapotnak.**

Döntések, megbeszélések jegyzetei, kutatás, félkész ötletek: vault. Munkaszintű
piszkozatállapot, feladatgráfok, futási állapot, strukturált tények, amelyeket
egy agent a következő munkamenetben visszaolvas: playbook-memória.

Ha az egyik irányban szeged meg ezt a szabályt, szennyezett gráfot és
szinkronizálási konfliktusok sorát kapod. Ha a másikban, egy kulcs-érték tárat
kapsz, amelyben nem lehet gondolkodni.

## Próbáld ki egy meglévő vaulton

Csak olvas, semmit nem ír:

```bash
apb doctor /path/to/MyVault
```

Jelenti az Agent Skills specifikáció megsértését, a valószínűleg beégetett
hitelesítő adatokat (csak sorszámmal, értéket soha), valamint a másolatok között
eltérővé vált definíciókat. Skilleket, agentutasításokat és MCP-konfigurációkat
olvas — más pluginok beállításait nem —, így egy valamelyik plugin
`data.json` fájljában ülő kulcsot kézzel kell felkutatnod.

A vault az a hely, ahol a skilleket megírod; az agenteszközök a projektjeidből
olvassák őket. Miután a skilleket pusholtad, futtasd ezt minden projektben:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

A `pull` az `.agents/skills/` alá teszi a skilleket, a `sync` pedig a
megnevezett eszközökbe írja őket — itt a `.claude/skills/` és a `.codex/skills/`
alá. Csak az a `SKILL.md` számít skillnek, amelynek frontmatterében van `name`
és `description`, és amely a skillről elnevezett mappában van; a `Prompts/`
mappa többi részéhez nem nyúl.

A jegyzeteid soha nem költöznek. Tartsd meg az Obsidiant.
