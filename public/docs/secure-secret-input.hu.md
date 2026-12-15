---
title: Biztonságos titokbevitel — hitelesítő adatok az agent kontextusán kívül
---

# Titkok hozzáadása úgy, hogy az agent ne lássa őket

Ha egy agentnek playbook vaultban tárolt hitelesítő adatra van szüksége, készítse elő
a célhelyet és egy helyi beviteli segédprogramot, majd hagyja, hogy a felhasználó a
**saját termináljában** adja meg az értéket. Az agent csak a titok azonosítóját és az
eredményt kapja meg. Soha ne kérd az értéket chatben, és ne add át agent-eszköz argumentumaként,
a `store_secret`, a `rotate_secret` vagy egy terminálbeviteli eszköz argumentumát is beleértve.
Az eszközargumentumok akkor is megmaradhatnak a munkamenet-átiratokban, ha a terminál visszhangja ki van kapcsolva.

## Utasítások agenteknek

1. Egyeztessétek a szervert, a playbook GUID-ját, a titok azonosítóját, típusát, és azt, hogy
   új titokról vagy kifejezetten kért rotációról van-e szó. Ezek metaadatok;
   a leírások és a nevek nem tartalmazhatják a hitelesítő adatot.
2. Használd újra az átnézett [Python beviteli segédprogramot](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py)
   vagy [PowerShell beviteli segédprogramot](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1),
   amelyek a CLI skilljével együtt, a `scripts/` alatt érkeznek. Azt a futtatókörnyezetet válaszd,
   amely a felhasználó környezetében elérhető. Ha egyik sem
   érhető el, készíts egy egyenértékű rövid programot az alábbi védelmekkel.
   Hagyd, hogy a felhasználó átnézze; a program nem tartalmaz hitelesítő adatot.
3. Adj a felhasználónak egy **csak metaadatokat** tartalmazó parancsot. Ő maga futtatja
   egy megbízható helyi terminálban, az agent által vezérelt vagy rögzített terminálon kívül.
   Ne gyűjtsd be a bevitelt chaten, `write_stdin`-en, megosztott távoli konzolon,
   képernyőképeken vagy eszközeredményen keresztül. Ha helyi futtatás nem lehetséges, használd
   helyette a playbook **Secrets** webes felületét.
4. A sikert a vault metaadataival vagy a `get_secret_status` eszközzel ellenőrizd; az ellenőrzéshez soha ne fedd fel az
   értéket. Egy kapcsolati időtúllépés bizonytalan írási eredményt hagyhat maga után;
   újrapróbálkozás előtt ellenőrizd a metaadatokat. Meglévő nevet soha ne cserélj le automatikusan.
5. A későbbi API-hívásokhoz a szerveroldali `use_secret` / `use_secret_write` eszközöket részesítsd előnyben.
   Ne kapcsold be a felfedést pusztán egy hitelesítő adat tárolása vagy ellenőrzése miatt.

## Rejtett terminálbevitel

### Python

A segédprogramhoz Python 3.10+ kell, és csak a standard könyvtárát használja. Egy
átnézett repository-checkoutból futtasd te magad:

```sh
python packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py --playbook PLAYBOOK_GUID --name SERVICE_PASSWORD --category password
```

Windowson a `python` helyett `py -3` is használható. Telepített skill esetén a
csomagolt segédprogram tényleges útvonalát használd. Saját üzemeltetésnél hozzájön a
`--server https://vault.example.com`; ez a segédprogram HTTPS-originet fogad el,
URL-útvonal-előtag nélkül. Meglévő érték cseréjéhez kifejezetten add hozzá a `--rotate` kapcsolót.
A parancssor nem tartalmaz sem titokértéket, sem hitelesítési kulcsot.

### PowerShell

Ha a Python nem érhető el vagy nem alkalmas, használd a PowerShell segédprogramot. Támogatja a
Windows PowerShell 5.1-et és a PowerShell 7+-t, további modulok nélkül. Futtasd
külön folyamatként a saját konzolodban:

```powershell
powershell.exe -NoProfile -File packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1 -Playbook PLAYBOOK_GUID -Name SERVICE_PASSWORD -Category password
```

PowerShell 7+ esetén használd a `pwsh -NoProfile -File` parancsot ugyanazzal a szkripttel és argumentumokkal.
Saját üzemeltetésnél hozzájön a `-Server https://vault.example.com`; a cseréhez
`-Rotate` kell. A csak metaadatokat tartalmazó argumentumlistát a `-Help` mutatja meg. A szkriptfuttatást
a szervezetednek engedélyeznie kell; ehhez ne lazítsd a végrehajtási házirendet.
Ha a házirend vagy a konzol nem engedi, használd a vault webes felületét.

A segédprogramhoz `ConsoleHost` kell, át nem irányított konzolbemenettel és -kimenettel.
A [`Read-Host -AsSecureString`](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/read-host)
parancsot használja, és soha nem vált látható bevitelre. A nyílt szöveget nem adja át olyan cmdleteknek,
mint a `ConvertTo-Json`, sem PowerShell-függvényparamétereken vagy pipeline-kimeneten keresztül.
A szerializálás és a HTTP közvetlenül .NET-et használ, kikapcsolt automatikus átirányítással,
alapértelmezett tanúsítvány-ellenőrzéssel és 30 másodperces időtúllépéssel.
Az ideiglenes, nem felügyelt beviteli puffereket nullázza és felszabadítja, a módosítható JSON-puffereket
pedig a takarításkor kiüríti. A felügyelt stringek törlése nem garantálható.

Átirat-készítés, parancskövetés, debugger és futásidejű értékeket vizsgáló eszközök nélkül futtasd.
Ha felügyelt naplózási házirendek futásidejű értékeket vagy HTTP-törzseket rögzítenek,
jóváhagyott alternatívát használj ahelyett, hogy kikapcsolnád ezeket a házirendeket.
A `SecureString` a beviteli lépést védi; nem végponttól végpontig tartó titkosítás, és nem
garancia a folyamat vizsgálata ellen. A segédprogramot soha ne dot-source-old
hosszan futó munkamenetbe; feltöltés után lépj ki a különálló folyamatból.

### Közös viselkedés

Mindkét segédprogram megerősítés kérése előtt kiírja a célhelyet, majd rejtett bevitellel olvassa be
a playbook API-kulcsát és a titkot. Playbookhoz kötött, `secrets:write` jogosultságú kulcsot használj,
ne fiókszintű kezelőkulcsot. Az értéket a gépelési hibák kiszűrésére
kétszer kéri be, a folyamat memóriájában tartja, és egyetlen HTTPS-kérésben közvetlenül a
vaultba küldi. Nincs értékargumentum vagy környezetiváltozó-alapú
bevitel, nincs nyílt szöveges ideiglenes fájl, vágólapos lépés vagy a titkot tartalmazó gyermekparancs.
Az új bejegyzéseknél a felfedés ki van kapcsolva; a rotáció csak az új értéket küldi el,
a meglévő hozzáférési házirendet és lejáratot megtartja.

Minden helyettesítő segédprogram kötelező tulajdonságai:

- **Látható bevitel esetén zárt hibaállapot.** A Python `getpass` visszaválthat visszhangzó
  bevitelre; alakítsd a `GetPassWarning` figyelmeztetést kivétellé, és követelj meg interaktív
  terminált. A PowerShellnek alkalmas konzolt és `Read-Host -AsSecureString`-et kell megkövetelnie.
  Hitelesítő adatoknál soha ne cseréld a rejtett bevitelt `input()`-ra vagy sima `Read-Host`-ra.
- Hagyd bekapcsolva a TLS-tanúsítvány és a hosztnév ellenőrzését. Az átirányításokat utasítsd el ahelyett,
  hogy a hitelesítési fejlécet vagy a titkot tartalmazó törzset másik URL-re továbbítanád.
- Soha ne írd ki az értékeket, előtagokat, hash-eket vagy hosszakat, a kérések törzsét, a hitelesítési
  fejléceket, a szerver választörzseit vagy nyers kivételüzeneteket. Ennél a munkafolyamatnál kapcsold ki a HTTP-hibakeresési
  naplózást, a követést és a munkamenet-rögzítést. Csak rögzített
  siker/hiba üzenetet vagy biztonságos állapotkódot írj ki.
- Használj kifejezett létrehozás/rotáció választást, véges hálózati időtúllépést, és ne legyen automatikus
  újrapróbálkozás. Egy ismétlődő név nem jogosít fel cserére.
- Ne írd az értéket `.env` fájlba, shell-előzményekbe, fájlokba, memóriabejegyzésekbe, canvasra,
  skilltartalomba vagy konfigurációba. Ne indíts shellt behelyettesített titkokkal.

A Python a [getpass referenciájában](https://docs.python.org/3/library/getpass.html) dokumentálja a visszhangzó visszaváltást.
Az OWASP [naplózási útmutatója](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude)
is kizárja a jelszavakat, hozzáférési tokeneket és titkosítási kulcsokat a normál naplókból.

## A titokbevitel egyéb módjai

| Módszer | Mikor használd | Mit ellenőrizz |
|---|---|---|
| Vault webes felület | Csak böngészős agentek vagy nincs helyi futtatókörnyezet | A szándékolt szervert használd HTTPS-en; a felhasználó közvetlenül tölti ki |
| Rejtett bevitelű segédprogram | Egy ember jelszót vagy API-kulcsot gépel/illeszt be | A felhasználó saját terminálja; kikapcsolt visszhangzó visszaváltás; megtisztított kimenet |
| Jelszókezelőből `apb secrets push`-ba vezetett pipe | Az érték már egy megbízható jelszókezelőben van | Közvetlen pipe, nincs `echo`, shell-behelyettesítés, `tee`, fájlba irányítás vagy rögzített terminál |
| Korlátozott hatókörű, rövid élettartamú szolgáltatási hitelesítő adat | Automatizált kiépítés vagy CI | A platform titokkezelő mechanizmusával injektáld; kerüld, hogy az érték a modellen menjen át |

Jelszókezelős pipe esetén a telepített CLI-t a saját terminálodban futtasd, add meg
a cél playbookot, és a `--yes` kapcsolót csak azután használd, hogy átgondoltad: ez a parancs
rotálhat egy meglévő, azonos nevű titkot:

```sh
pass show deploy/api | apb secrets push DEPLOY_API_KEY --playbook=PLAYBOOK_GUID --yes
```

Az értéket előállító parancs **csak** a szándékolt értéket adhatja ki. A `pass show`
egyes bejegyzéseknél további sorokat is kiírhat; ilyen bejegyzéseknél ne használd változatlanul ezt a példát.
A CLI playbook-kulcsát külön, az `apb secrets login` paranccsal állítsd be.
Egyes CLI-hibák szerverdiagnosztikát is tartalmaznak; a fenti segédprogramok kézi bevitelnél
szándékosan szigorúbb kimenetkezelést alkalmaznak.

Ezek a módszerek távol tartják az értékeket a szokásos agent-átirattól és a parancs-előzményektől.
Nem védenek a kompromittált terminál, operációs rendszer, debugger,
billentyűnaplózó vagy a kérések törzsét naplózó szerver ellen. Az értékek szükségszerűen
rövid ideig a kliens/szerver memóriájában vannak; egyik futtatókörnyezet sem garantálhatja minden másolat törlését vagy
azt, hogy nem kerülnek swapba/összeomlási dumpba. Kapcsold ki a kérések törzsének rögzítését a vault
útvonalán, és megbízható eszközt használj. Ha egy hitelesítő adat már megjelent chatben vagy
naplókban, rotáld vagy vond vissza; egy üzenet törlése nem teszi semmissé a kiszivárgást.
