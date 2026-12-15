---
title: Python titkok — helyi appok, Docker és CI
---

# Python titkok az alkalmazás indításakor

Az `agentplaybooks-secrets` Python csomag a vault hitelesítő adatait közvetlenül az
alkalmazás memóriájába tölti. Python 3.10+ kell hozzá, nincsenek futásidejű függőségei, és nem igényel
Node.js-t. A meglévő alkalmazások megtarthatják az `os.environ`-alapú konfigurációjukat:

```python
from apb_secrets import load_env
load_env(["DATABASE_URL", "SERVICE_API_KEY"])

# Import application settings and start the app after loading succeeds.
```

A már létező környezeti változók élveznek elsőbbséget, az üres stringeket is beleértve. Ha a CI/CD már
megadja az összes kiválasztott változót, ez a hívás nem igényel APBKS hitelesítő adatot vagy hálózatot.
A hiányzó változókat egyetlen kérésben tölti be; hiba esetén a környezet változatlan marad,
és `SecretsError` kivétel keletkezik. Opcionális nevek és helyi–vault névleképezések is támogatottak.

## Telepítés forrásból

A csomag még nincs közzétéve a PyPI-on. Az AgentPlaybooks repositoryból:

```sh
python -m pip install ./packages/python-secrets
```

Éles környezethez építs wheelt, vagy rögzíts egy átnézett repository-commitot, amely tartalmazza a
csomagot. A telepítéshez, konfigurációhoz és futtatható példákhoz lásd a [csomag útmutatóját](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets).

## API-kulcsok

Állítsd be az `AGENTPLAYBOOKS_PLAYBOOK_GUID` változót, és adj meg egy playbookhoz kötött, `secrets:read` jogosultságú kulcsot
az `AGENTPLAYBOOKS_PLAYBOOK_KEY` változóban vagy egy csatolt `AGENTPLAYBOOKS_PLAYBOOK_KEY_FILE` fájlban.
A fiókkezelési kulcs ezt nem helyettesíti. Minden helyben használt titoknál kapcsold be az
**Allow API Key Reveal** beállítást; a csak proxyn keresztül használható titkok szerveroldalon maradnak.

## Klienstanúsítványok (mTLS)

Tanúsítványalapú hitelesítéshez API-kulcs helyett ezeket az útvonalakat állítsd be:

```text
AGENTPLAYBOOKS_CLIENT_CERT_FILE=/run/secrets/apb_client_cert
AGENTPLAYBOOKS_CLIENT_KEY_FILE=/run/secrets/apb_client_key
```

A playbook **API Keys** paneljén nyisd meg a **Certificate access for applications** részt.
Regisztráld az alkalmazás tanúsítványának SHA-256 ujjlenyomatát, a pontosan engedélyezett titkok
nevét, és opcionálisan a hozzáférés lejáratát. Magának a tanúsítványnak is érvényesnek kell lennie, és
a Cloudflare-nek ellenőriznie kell az API hosztnevére. A meglévő felfedési jelző
az API-kulcsos és az mTLS-alapú futásidejű hozzáférésre egyaránt vonatkozik.

```sh
openssl x509 -in apb-client.crt -noout -fingerprint -sha256
```

Az `=` utáni hexadecimális ujjlenyomatot illeszd be; a privát kulcsot soha ne töltsd fel. Minden
alkalmazáshoz/környezethez külön tanúsítványt használj. Az ezen a panelen végzett visszavonás
a következő betöltést blokkolja, de a futó appoknál már meglévő hitelesítő adatokat nem tudja eltávolítani.
Ha a korábban kiadott értékeknek változniuk kell, rotáld a vault titkait, és indítsd újra a felhasználó alkalmazásokat.

A hosztolt telepítések az identitást kizárólag a Cloudflare/OpenNext megbízható TLS-kontextusából veszik,
soha nem a kliens által küldött `Client-Cert` / `Cf-Cert-*` fejlécekből.
A saját üzemeltetésű Node/Docker originek a `MTLS_MODE=proxy` beállítással engedélyezik a tanúsítványos klienseket
nginx, Caddy vagy Traefik mögött — lásd: [Önhosztolt mTLS](./self-hosted-mtls.md).
A helyi Python- és Docker-kliensek csatlakozhatnak Cloudflare-telepítéshez vagy
ilyen megbízható TLS-lezáróhoz is.

## Docker és meglévő CI

A csomag külön API-kulcsos és mTLS-es Compose-példákat tartalmaz. A hitelesítő adatok
futásidőben, a `/run/secrets` alá csatolva érkeznek, nem kerülnek bele az image-be. A Compose fájlalapú
titkai hoszt bind mountokat használnak; védd a forrásfájlokat, és adj olvasási jogot az alkalmazás
felhasználójának. Ugyanez a betöltő munkaállomáson is működik, közönséges védett fájlútvonalakkal.

Ha a migráció alatt megtartod a `load_dotenv()` hívást, futtasd a `load_env()` előtt, hogy megmaradjon
a helyi elsőbbség. Az `override=True` beállítást csak akkor használd, ha szándékosan felül akarod írni a meglévő
környezeti értékeket. A felhasználók átállítása után távolítsd el a migrált titkokat a `.env` fájlból.

A betöltőt a beállításokat olvasó modulok importálása és a
munkaszálak indítása előtt hívd meg. A környezeti értékeket a gyermekfolyamatok öröklik. Olyan értékhez,
amelynek csak Pythonban szabad maradnia:

```python
from apb_secrets import SecretsClient

vault = SecretsClient.from_env()
password = vault.get("DB_PASSWORD")
# Pass password directly to the existing database driver or SDK.
```

Az SQL-kapcsolatok továbbra is közvetlen kapcsolatok a szokásos adatbázis-meghajtón keresztül.
Az APBKS HTTP-proxy nem visz natív SQL-forgalmat. Az indításkori betöltésnek nincs
automatikus frissítése vagy lemezes gyorsítótára; a rotáció a következő betöltéskor/újraindításkor érvényesül.

## Szerveroldali bevezetés

Alkalmazd a `secret_clients` migrációt a meglévő Supabase-telepítésen keresztül,
majd telepítsd a futásidejű API-t. Ezután az API-kulcsos mód már használható. Cloudflare-en az mTLS-hez
kapcsold be a klienstanúsítvány-ellenőrzést a választott API-hosztnéven, regisztráld az egyes
alkalmazásidentitásokat, és teszteld a tényleges futtatókörnyezetükből. Docker/helyi környezetben állítsd be a
`MTLS_MODE=proxy` értéket egy TLS-lezáró mögött, az [Önhosztolt mTLS](./self-hosted-mtls.md) leírása szerint.
A meglévő böngészős és API-kulcsos forgalmat nem kell
csak mTLS-t engedő szabály mögé kényszeríteni.

Futásidejű végpont: `POST /api/playbooks/:guid/secrets/resolve`, `names`, opcionális
`optional_names` és `auth_mode` (`api_key` vagy `mtls`) mezőkkel. Legfeljebb 100 különböző nevet
fogad el. Siker esetén `values` és `missing_optional` mezőket ad vissza; hiba esetén nem ad vissza
titokértéket. Az opcionális név a hiányt tolerálja, a jogosultsági hibát soha.

Csak a tulajdonos által végezhető kezelés: `GET/POST /api/playbooks/:guid/secret-clients` és
`DELETE /api/playbooks/:guid/secret-clients/:id`. A regisztráció a `name`,
`certificate_sha256`, `secret_names` és opcionálisan az `expires_at` mezőket fogadja el. Az API-kulcsok és a
tanúsítványos kliensek nem regisztrálhatják saját magukat. A nyilvántartás csak service role-lal érhető el,
RLS-sel; az audit események a neveket és az identitást őrzik meg, az értékeket soha.

A teljes [csomag-útmutató és a példák](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/python-secrets)
tartalmazzák a bevezetési ellenőrzőlistát, a Docker-parancsokat és a korlátozásokat.
