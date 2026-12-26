# Csapatmunka

A playbookok tulajdonosai más, bejelentkezett felhasználókat is meghívhatnak egy playbook szerkesztésére anélkül, hogy API-kulcsot osztanának meg.

A jogosultsági modell szándékosan kicsi: egy elsődleges tulajdonos, társtulajdonosok és két
közreműködői szerepkör, **Editor** és **Auditor**. Az Editorok a tartalmat módosítják.
Az Auditorok az auditnaplót olvassák és exportálják, valamint annyi playbook-metaadatot
látnak, amennyi a playbook megnevezéséhez kell. Az Editorok titkokat is kezelhetnek, és
megtekinthetik az API-kulcsok metaadatait; az Auditorok nem olvashatnak titkokat, és nem
másolhatják a playbook tartalmát. A társtulajdonosok minden tulajdonosi joggal rendelkeznek:
API-kulcsok, közreműködők, láthatóság, audit és törlés. Az API-kulcsok létrehozása, cseréje és
visszavonása, a megosztás, a láthatóság és a törlés a tulajdonosoknál marad. Bármely tulajdonos
elsődleges tulajdonossá léptethet egy elfogadott társtulajdonost. A tulajdonjog átruházása
`playbook.transfer` auditeseményt ír.

## Playbook megosztása

1. Nyisd meg a playbookot a dashboardon.
2. Nyisd meg a **Sharing** lapot.
3. Hozz létre egy meghívólinket, és azonnal másold ki.
4. Küldd el a linket a kiszemelt közreműködőnek egy megbízható csatornán.
5. A közreműködő megnyitja a linket, szükség esetén bejelentkezik, átnézi a hozzáférés összefoglalóját, és elfogadja.

A megosztott playbook ezután **Shared** jelöléssel megjelenik a szerkesztő dashboardján.

A link 72 óra után lejár, egyszer fogadható el, és csak SHA-256 hashként tároljuk. A tulajdonos bármikor visszavonhat egy függő linket, vagy eltávolíthat egy szerkesztőt.

Egy playbooknak összesen legfeljebb 25 aktív szerkesztője és függő meghívója lehet. A lejárt függő meghívók akkor törlődnek, amikor a tulajdonos új linket hoz létre.

## Hozzáférési határok

| Képesség | Tulajdonos | Editor | Auditor |
| --- | --- | --- | --- |
| Playbook tartalmának megtekintése és szerkesztése | Igen | Igen | Csak metaadatok |
| Skillek, MCP-szerverek, persona, csatolmányok, canvas és memória szerkesztése | Igen | Igen | Nem |
| Auditnaplók olvasása / exportálása / ellenőrzése | Igen | Nem | Igen |
| Láthatóság módosítása | Igen | Nem | Nem |
| Közreműködők kezelése | Igen | Nem | Nem |
| Playbook API-kulcsainak metaadatai | Igen | Igen | Nem |
| Playbook API-kulcsainak létrehozása, cseréje vagy visszavonása | Igen | Nem | Nem |
| Titkok megtekintése vagy kezelése | Igen | Igen | Nem |
| Playbook törlése | Igen | Nem | Nem |

A társtulajdonosok minden tulajdonosi joggal rendelkeznek. Bármely tulajdonos elsődleges tulajdonossá léptethet egy elfogadott társtulajdonost. Az átruházás `playbook.transfer` auditeseményt ír.

A szerkesztő a saját, fiókszintű User API Key kulcsával is automatizálhatja azokat a tartalmi műveleteket, amelyeket a fiókja végezhet. Ugyanazok a csak tulajdonosra vonatkozó határok érvényesek. A playbookhoz kötött API-kulcs külön gépi hitelesítő adat marad, és nem hoz létre közreműködői tagságot.

## Megosztás csoporttal

A tulajdonos egyenkénti meghívás helyett csoporttal is megoszthatja a playbookot. Nyisd meg a **Sharing** lapot, és válaszd a **Share with a group** lehetőséget. Nincs elfogadandó meghívó: a megosztás azonnal él. A meglévő csapatokra épülő hozzáférés segít teljesíteni a hozzáférés-kezelési követelményeket.

- A **helyi csoportokat** a **Dashboard → Groups** alatt lehet kezelni. A létrehozó az első csoportkezelő; a kezelők a bejelentkezési cím alapján vesznek fel tagokat. A helyi tagság nem évül el.
- A **Microsoft Entra ID-csoportokat** az objektumazonosítójukkal kell regisztrálni. A tagjaikat az Entra ID-ban kezelik, nem az AgentPlaybooksban.

A csoportos megosztás csak **Editor** vagy **Auditor** szerepkört adhat, tulajdonosi vagy társtulajdonosi jogot soha. Ha valaki egyénileg is meghívást kapott, vagy több csoport tagja, a legerősebb szerepkör érvényes. A csoportos megosztás beleszámít a playbookonkénti 25-ös korlátba.

### Entra ID-tagság

A tagság az ID token `groups` claimjéből másolódik át asztali bejelentkezéskor (`agentplaybooks login --entra`) és a munkamenet minden megújításakor. A webes dashboardra való bejelentkezés nem frissíti. Ha egy bejelentkezés `groups` claimje már nem sorolja fel a csoportot, a tagság megszűnik.

Ha a tokenben nincs `groups` claim, vagy a token csoport-overage-t jelez (`_claim_names` / `_claim_sources`, vagy `hasgroups` — jellemzően körülbelül 200-nál több csoport), az adott felhasználó Entra-eredetű tagságait elavultnak tekintjük, és azonnal eltávolítjuk. A helyi csoportokat ez nem érinti. A korlátot elérő tenanteknél csoportszűrést, alkalmazásszerepköröket, vagy a **Groups assigned to the application** beállítást kell használni, hogy a claim a limit alatt maradjon.

A tagság az azt megerősítő utolsó bejelentkezés után 168 órával évül el. Saját üzemeltetésű példányon ezt az `ENTRA_GROUP_MAX_AGE_HOURS` beállítással lehet módosítani (legalább 1).

### Audit és visszavonás

A csoportos megosztás minden változása bekerül a playbook auditnaplójába: `collaborator.invite` a létrehozáskor és `collaborator.remove` az eltávolításkor, akkor is, ha a csoportot törlik. A szerepkör módosításához távolítsd el a megosztást, majd add hozzá újra. A célpont `collaborator:group:<group id>`. A csoporthoz való csatlakozás és a kilépés nem kerül be a playbook auditnaplójába, kivéve ha az Entra-eredetű tagságokat azért dobjuk el, mert a token nem igazolta őket: ilyenkor `entra.groups_unverified` esemény íródik az okkal (`missing_claim` vagy `overage`) és az eldobott tagságok számával.

## Miért nem API-kulcsot használunk emberekhez

A playbook API-kulcsai agenteknek és integrációknak szánt bearer hitelesítő adatok. Nem kötődnek emberi identitáshoz, és lemásolhatók vagy továbbküldhetők. Az együttműködési meghívók ehelyett ahhoz a hitelesített fiókhoz kötik a hozzáférést, amely elfogadja az egyszer használatos linket, így a hozzáférés visszakövethető és egymástól függetlenül visszavonható.

## Biztonsági tulajdonságok

- A meghívótokenek 256 bit kriptográfiai véletlenséget tartalmaznak, és csak létrehozáskor kapod vissza őket.
- Az adatbázis csak SHA-256 lenyomatot tárol; a nyers link később nem állítható vissza.
- Az elfogadás atomi, így párhuzamos próbálkozások nem használhatják fel újra ugyanazt a meghívót.
- A függő linkek 72 óra után lejárnak, és elfogadás előtt visszavonhatók.
- A tulajdonos nem fogadhatja el a saját meghívóját.
- Egy szerkesztő eltávolítása azonnal megszünteti a tagságon alapuló hozzáférést, az agentek API-kulcsainak cseréje nélkül.
- Az Editorok kezelhetik a titkokat, és megtekinthetik az API-kulcsok metaadatait. Az API-kulcsok módosítása, a láthatóság, a megosztás, a tulajdonjog és a törlés kizárólag a tulajdonosé marad. Az Auditorok nem férnek hozzá a titkok értékeihez, és nem forkolhatják a tartalmat.

A le nem járt meghívólinket kezeld ideiglenes hitelesítő adatként. Privát csatornán küldd el, vond vissza, ha rossz emberhez jut, és hozz létre helyette újat.

## Együttműködési API

A dashboard munkamenettel hitelesített végpontokat használ. Az együttműködés kezelését soha nem lehet playbook API-kulccsal engedélyezni.

| Metódus | Végpont | Ki | Cél |
| --- | --- | --- | --- |
| `GET` | `/api/playbooks/:id/collaborators` | Tulajdonos | Szerkesztők, valamint függő vagy lejárt meghívók listázása |
| `POST` | `/api/playbooks/:id/collaborators` | Tulajdonos | Egyszer használatos meghívó létrehozása |
| `DELETE` | `/api/playbooks/:id/collaborators/:collaboratorId` | Tulajdonos | Szerkesztő eltávolítása vagy meghívó visszavonása |
| `POST` | `/api/playbooks/:id/ownership` | Tulajdonos | Elfogadott társtulajdonos előléptetése elsődleges tulajdonossá |
| `GET` | `/api/collaboration-invites/:token` | Bárki, akinél a link van | Érvényes meghívó előnézete |
| `POST` | `/api/collaboration-invites/:token` | Bejelentkezett címzett | A meghívó elfogadása |

A létrehozási válasz egyszer tartalmazza az `invite_path` mezőt. A teljes URL-t a saját telepítésed originjével állítsd össze, és ne naplózd vagy tárold szokásos analitikai adatként.

## Hozzáférés visszavonása

Nyisd meg a **Sharing** lapot, keresd meg a szerkesztőt vagy a meghívót, és válaszd az eltávolítást. Egy aktív szerkesztő eltávolítása nem törli a fiókját és a korábban hozzáadott tartalmait; csak a jövőbeli, tagságon alapuló hozzáférést szünteti meg. Ha az illető külön playbook-kulcsot vagy User API Key kulcsot is kapott, azt a hitelesítő adatot külön vond vissza.

## Hibaelhárítás

- **A meghívó nem érhető el:** a link érvénytelen, lejárt, visszavonták, vagy már elfogadták. Kérj új linket a tulajdonostól.
- **A tulajdonos a saját linkjét nyitotta meg:** a tulajdonos nem csatlakozhat szerkesztőként a saját playbookjához.
- **Egy eltávolított szerkesztőnek még van agent-hozzáférése:** nézd meg, nincs-e külön API-kulcsa; a közreműködő eltávolítása nem vonja vissza a nem kapcsolódó hitelesítő adatokat.
- **Hiányzik egy megosztott playbook:** ellenőrizd, hogy a meghívót a megfelelő fiókkal fogadták-e el, majd frissítsd a dashboardot.
