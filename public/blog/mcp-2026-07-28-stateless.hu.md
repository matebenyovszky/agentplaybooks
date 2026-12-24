---
title: Az AgentPlaybooks már az MCP 2026-07-28-at beszéli — állapotmentesen, minden végponton
description: Mindkét MCP-végpont, a Claude plugin helyi hídja, a CLI stdio-relay-e és az MCP-federáció már az állapotmentes 2026-07-28-as változatot beszéli, a régebbi kliensek pedig ugyanazon az URL-en tovább működnek.
date: 2026-12-15
author: Mate Benyovszky
---

# Az AgentPlaybooks már az MCP 2026-07-28-at beszéli — állapotmentesen, minden végponton

A Model Context Protocol **2026-07-28**-as változata, amelyet sokan „MCP 2.0”
néven emlegetnek, bár a specifikáció maga nem használ ilyen nevet, a bevezetése
óta a legnagyobb változás az MCP-ben. Eltűnik belőle az `initialize` kézfogás és a
protokollszintű session. Minden kérés maga hozza a protokollverziót, a kliens
azonosítóját és képességeit a `_meta` mezőben, és a HTTP-fejlécek is
megismétlik ezeket, hogy egy terheléselosztó a törzs elolvasása nélkül
irányíthassa a kérést. Ha egy kliens tudni akarja, mit kínál a szerver, a
`server/discover` metódust hívja.

Az AgentPlaybooks mindenhol támogatja az új változatot, ahol MCP-t beszél. A
régebbi változatokra épülő kliensek ugyanazokon az URL-eken tovább működnek.
Neked semmit sem kell módosítanod.

## Mit jelent itt a „két korszak”

A specifikáció *modernnek* (2026-07-28) és *legacy*-nek (2025-11-25 és
korábbi) nevezi a két világot. Egy szerver egy végponton kiszolgálhatja
mindkettőt, és aszerint dönt, hogyan nyitja a kliens a beszélgetést. Mi is
pontosan így teszünk:

- Az a kérés, amelyben ott van a `_meta["io.modelcontextprotocol/protocolVersion"]`,
  vagy amely `server/discover`-rel nyit, állapotmentesen fut: nincs session, és
  a fejléceket a törzzsel vetjük össze.
- Az `initialize`-zal nyitó kliens megkapja a várt kézfogást, a kért
  legújabb legacy változattal.

Az eszközök, erőforrások és skillek kezelése mindkét esetben ugyanaz. Csak a
boríték különbözik, és egyetlen kódrész teszi hozzá minden válaszhoz, amit a
modern változat megkövetel.

## Mi változott végpontonként

**Playbook-végpont (`/api/mcp/<guid>`) és fiókvégpont (`/api/mcp/manage`).**
Mindkettő válaszol a `server/discover`-re a támogatott verziókkal, a
képességekkel és az utasításokkal. Modern kérésnél:

- minden eredményben ott a `resultType`;
- a discovery-, list- és read-eredményekben ott vannak a `ttlMs` és
  `cacheScope` gyorsítótár-jelzések. `public` jelölést csak az a publikus
  playbook kap, amelyet mindenféle hitelesítő adat nélkül kérdeztek;
- ismeretlen erőforrásra `-32602` jön, ahogy a változat előírja;
- ha a fejléc és a törzs eltér, `400` és `-32020` a válasz, nem támogatott
  verzióra pedig `400` és `-32022`, az újrapróbálható verziók listájával;
- a `ping`, az `initialize` és a változatból kikerült többi metódus `404`-et és `-32601`-et kap.

A fiókvégpont továbbra is a discovery előtt kér hitelesítést, mert OAuth-tal
védett erőforrás, és az OAuth-kliens a `401`-ből tudja meg, hogy be kell
jelentkeznie. A privát playbook továbbra is kulcs nélkül válaszol a
discovery-re, mert a kézfogása nem indíthat el olyan OAuth-folyamatot, amely
sehová sem vezet.

**Origin-ellenőrzés.** Mindkét végpont `403`-mal utasítja el a más oldalról
érkező böngészős kérést, mindkét korszakban. Ez a transzport védelme a DNS
rebinding ellen. Leginkább a privát hálózatban futó saját telepítésnél számít,
mert ott egy internetes oldal különben a látogató böngészőjén keresztül érhetné
el a szervert. A connectorok, a CLI és a gatewayek nem küldenek `Origin`
fejlécet, rájuk ez nincs hatással. Saját telepítésnél az `ALLOWED_ORIGINS`
sorolja fel a saját webes originöket.

**MCP-federáció.** Ha egy playbook külső MCP-szervert kapcsol be, az
AgentPlaybooks most modern módban nyit. Csak akkor vált kézfogásra, ha a
szerver nem ismeri fel a kérést, és szerverenként megjegyzi a választ. A
kapcsolatteszt megmutatja, melyik korszak válaszolt.

**A Claude plugin helyi hídja.** Claude Code-ban a plugin
`agentplaybooks-servers` kapcsolata minden olyan AgentPlaybooks-szervert
kiszolgál, amelyre a CLI-vel bejelentkeztél. Mostantól a Claude modern
kéréseit is fogadja. A szerverek felé mindegyikkel a saját korszakában
beszél: egy friss szerverrel állapotmentesen, egy régebbi saját telepítéssel
kézfogással és sessionnel.

**A CLI stdio-relay-e (`apb mcp stdio`).** A Hermes és más stdio-kliensek által
használt relay most átmásolja a modern kérésből a verzió-, metódus- és
névfejlécet. A modern elutasításokat is a hibakódjukkal adja tovább, így a
kliens újrapróbálhat vagy visszaválthat, és nem egy általános hibát lát.

## Amit beépítettünk, és amit még kihagyunk

A változat bevezeti a `subscriptions/listen`-t a változásértesítésekhez, és a
többkörös kéréseket arra, hogy egy hívás közben a felhasználótól kérdezni
lehessen. Mindkettőt a modern korszakban szolgáljuk ki. A kézfogással nyitó
kliensek változatlanok.

Egy modern `tools/call` hiányzó kötelező argumentummal
`resultType: "input_required"` választ ad, aláírt `requestState`-tel, amelyet
a kliens a következő körben visszaküld.

A `subscriptions/listen` egy POST, amely SSE-streamet nyit. A szerver a kérés
időkeretén belül lekérdezi a változásokat, majd lezárja; Durable Object nincs.
A `MCP_LISTEN=on|entitled|off` kapcsolja. A hosztolt szolgáltatáson a listen
addig ki van kapcsolva, amíg a fióknak nincs `live_notifications`
jogosultsága.

Amit még kihagyunk: nincs izolátumok közötti push — a Workersön egy listen
csak azt látja, amit ez a kérés lekérdezni tud —, és a federált upstream
szerverekhez nem nyitunk `subscriptions/listen`-t.

## Próbáld ki

```bash
curl -s https://agentplaybooks.ai/api/mcp/YOUR_GUID \
  -H 'Content-Type: application/json' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: server/discover' \
  -d '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{
        "io.modelcontextprotocol/protocolVersion":"2026-07-28",
        "io.modelcontextprotocol/clientCapabilities":{}}}}'
```

A részletek az [MCP-integrációs útmutatóban](/docs/mcp-integration) vannak, a
*Protocol versions* szakaszban.
