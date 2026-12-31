---
title: "Skillt a közös tárak adnak. A robotnak otthon kell."
description: A Unitree és az OpenSauce közös robotskill-tárakat épít. Az AgentPlaybooks magát a fizikai agentet tárolja, és a skilljei egy része ezekből a tárakból érkezik.
date: 2026-12-31
author: Mate Benyovszky
---

# Skillt a közös tárak adnak. A robotnak otthon kell.

Az AgentPlaybooks nem robotskill-áruház. Itt magát a fizikai agentet tároljuk: ki
ő, milyen szabályokat követ, mit tanult meg az épületedben, mit nyithat ki, és
milyen skilleket használ. A skillek egy része a sajátja lesz, sok pedig közös
tárakból érkezik.

Ezek a tárak már léteznek. Októberben a Unitree közzétette a
[RobotSkillst](https://github.com/unitreerobotics/unitree_robotskills), amelyben
16 skill van a saját robotjaihoz. Decemberben az
[OpenSauce](https://arxiv.org/abs/2612.17072) tanulmánya bemutatott egy platformot
robotskillek megosztására, és megmutatta, hogy egy kódoló agent új tréning nélkül
is át tud igazítani egy skillt egyik robotról a másikra.

Szerintünk ez jó hír, és nem akarunk egy harmadik tárat építeni.

## A skillt az agent használja

Képzelj el két egyforma robotkart két műhelyben, amelyek ugyanazzal a közzétett
skillel válogatnak filctollakat. A skill ugyanaz. Szinte minden más eltér: a
kamera kalibrációja, az asztal, a közelben dolgozó emberek, az, hogy melyik kar
milyen ajtókat és szolgáltatásokat használhat, és az is, hogy mi ment félre múlt
kedden.

Ezek egyike sem a közös skillbe való, hanem az agenthez tartozik. Ha egy laptopon,
egy csevegés előzményeiben és valaki fejében van szétszórva, akkor elvész, amikor
a laptop, a modell vagy az ember cserélődik.

Egy playbook mindezt egy helyen tartja:

```text
Playbook: a B műhely robotkarja
├── persona és szabályok   hogyan viselkedik, mikor nem mozdulhat
├── skillek
│   ├── filcválogatás      a Unitree tárából, egy verzióhoz rögzítve
│   └── helyszíni setup    saját
├── memória                kalibrációs jegyzetek, korábbi futások, mi hibázott és hol
├── titkok                 a nevében használjuk őket, de nem kapja kézbe
├── kapcsolatok            a hívható eszközök és szolgáltatások
└── előzmények             ki mit módosított, melyik titkot használták
```

## Mi hová tartozik

| Mire van szüksége egy fizikai agentnek | Közös skilltár | Az agent playbookja |
| --- | --- | --- |
| Hogyan kell elvégezni egy feladatot | A közzétett skill és a kódja | Melyik skillt használja ez az agent, és melyik verzióban |
| Bizonyíték, hogy a skill működik | Demóvideók (Unitree), mért átvihetőség és reprodukciós feljegyzések (OpenSauce) | Mi történt, amikor ez a robot itt kipróbálta |
| Illeszkedés a robothoz | Egy skill egy robothoz (Unitree), átigazítás új robotra (OpenSauce) | Az az átigazított változat, amelyik mellett döntöttél |
| Kalibráció | Kiindulópont | Jegyzetek ehhez a robothoz, ezen a helyszínen |
| Memória | Egy-egy skillen belül, ha van | Minden skilljének közös, hely, feladat és idő szerint kereshető |
| Szabályok és persona | A feladat biztonsági korlátai | Minden feladatra érvényes állandó szabályok |
| Titkok | A helyi beállításra bízva, vagy nincs róla leírás | Titkosított vault; a szerver úgy is elvégezheti a hívást, hogy az értéket nem mutatja meg |
| Elszámoltathatóság | Futási naplók egyes skillekben | Napló a titokhasználatról, eszközhívásokról és módosításokról, amelyen az utólagos változtatás kimutatható |

A közös tárakról szóló oszlop a Unitree repóján és az OpenSauce tanulmányán alapul,
ahogy 2026. december 31-én olvastuk őket. A Unitree navigációs skillje például már
most jó helyi térképet vezet a helyekről. A playbook arra való, amiről az agent
többi skilljének is tudnia kell.

## Egy skill behozása közös tárból

Egy playbookban lévő skill megnevezheti azt a Git-repót, ahol a kódja van, pontos
commitig:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

Az utasítások a playbookban vannak, a kód pedig azoknál marad, akik karbantartják.
A commit azért rögzített, mert ez a kód egy robotkart mozgathat: annak kell futnia,
amit átnéztél.

Egy skill kódját háromféleképpen hozhatod be:

- **Gitből**, rögzített committal, ahogy fent.
- **Nyilvános letöltésből**, ZIP vagy tar.gz fájlként, SHA-256 ellenőrzőösszeggel.
  Ez a csomagként megosztott skilleknek való.
- **A saját szerveredről.** Ha [magad üzemelteted](/docs/self-hosting) az
  AgentPlaybookst, ott a teljes csomagot is tárolhatod.

Egyiknél sem korlátozzuk a fájlok számát, méretét vagy a mappák mélységét. Ez azért
fontos, mert a robotskillek nagyok: a Unitree tárában a legnagyobb több mint 500
fájlból áll. Mind a 16-ot ellenőriztük Git-hivatkozással, és mind a 16-ot eltároltuk,
majd visszatöltöttük egy saját üzemeltetésű tesztrendszeren. A fájlok változatlanul
jöttek vissza. Az általunk üzemeltetett szolgáltatásban a kódra mindig csak
hivatkozunk, sosem tároljuk.

Ez az, amivé válni szeretnénk: a platform a skillek mögött, ahol bármelyik tár
skillje találkozhat az őt használó agenttel. OpenSauce-csomagot még nem próbáltunk.

Az AgentPlaybooks nem futtatja és nem nézi át a kódot. Az tölti le, aki a skillt
futtatja, és előtte érdemes elolvasnia. Az
[R1-7a mintánk](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort)
teljes példa: benne van a Unitree skillje, egy saját helyszíni beállító skill, és
az, hogy mikor kell a karnak mozdulatlannak maradnia.

## Miért élje túl az agent a saját alkatrészeit

**A modell cserélődni fog.** A Unitree a filcválogató skillhez már most három
különböző modellt sorol fel. Az agent memóriájának, szabályainak és
jogosultságainak túl kell élniük a váltást.

**A skillek cserélődni fognak.** Megjelenik majd egy jobb. Úgy kell tudnod
lecserélni, hogy közben ne vesszen el, amit a saját helyszínedről tudsz.

**A hardver cserélődni fog.** A kalibrációt újra el kell végezni, de az épület, az
emberek és a tanulságok ugyanazok maradnak.

**Valaki meg fogja kérdezni, mi történt.** Az [auditnapló](/docs/audit-logs)
megmutatja, melyik titkot használták, és ki módosította a beállításokat. A mozgást
nem rögzíti, az továbbra is a robot saját naplóiba való.

## Amit még nem tudunk

- **Megmutatni egy robotot, amint playbookból végez valódi munkát.** Még egyet sem
  futtattunk végig, sem szimulációban, sem hardveren. A mintának csak a betöltését
  és a szerkezetét ellenőriztük.
- **Robotot mozgatni vagy megállítani.** Egy playbook kimondhatja, hogy a fizikai
  műveletekhez jóváhagyás kell, és hogy kötelező a vészleállító. Ezt a gépen semmi
  sem kényszeríti ki benne. Ez továbbra is a robot vezérlőjének és a mellette álló
  embernek a dolga.
- **Megmondani, melyik skill melyik robothoz illik.** A playbookban még nincs
  robotprofil, ezért semmi sem figyelmeztet, ha egy skill másik karhoz készült.
- **Másik robothoz igazítani egy skillt.** Ezen az OpenSauce dolgozik.

## Merre tart ez

A robotok a projekt első hete, 2026 januárja óta a terveink részei. Októberben
jöttek a [skillek, amiket egy robot megnézhet](/blog/skills-a-robot-can-watch).
Most, hogy megérkeznek a közös tárak, világosabb, mi a legfontosabb számunkra: a
skill lehet közös, de minden fizikai agentnek kell egy saját hely.

Ha van robotod, akár laborban, akár otthon, és szeretnél neki ilyen helyet adni,
[nyiss egy issue-t](https://github.com/matebenyovszky/agentplaybooks/issues). Az
első valódi futásból többet tanulunk majd, mint egy újabb táblázatból.

*Az AgentPlaybooks nem áll kapcsolatban sem a Unitree-vel, sem az OpenSauce-szal.*
