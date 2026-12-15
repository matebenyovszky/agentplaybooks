# Architektúra

Ez a dokumentum az AgentPlaybooks műszaki architektúráját írja le.

## Rendszeráttekintés

```
┌─────────────────────────────────────────────────────────────────┐
│                        AI Consumers                             │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────────────┐ │
│  │ ChatGPT  │  │  Claude  │  │  Custom  │  │  Enterprise AI   │ │
│  │  (GPTs)  │  │  (MCP)   │  │  Agents  │  │     Systems      │ │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘  └────────┬─────────┘ │
│       │             │             │                 │           │
│       │  OpenAPI    │   MCP       │   REST/JSON/    │           │
│       ▼             ▼             ▼      Markdown   ▼           │
└───────┴─────────────┴─────────────┴─────────────────┴───────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                    Cloudflare Edge Network                      │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Cloudflare Workers                      │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐    │  │
│  │  │  REST API   │  │   OpenAPI   │  │   MCP Server    │    │  │
│  │  │   (Hono)    │  │  Generator  │  │    Endpoint     │    │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘    │  │
│  └───────────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────────┐  │
│  │                   Cloudflare Pages                        │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────────┐    │  │
│  │  │   Landing   │  │  Dashboard  │  │      Docs       │    │  │
│  │  │    Page     │  │   (React)   │  │     (MDX)       │    │  │
│  │  └─────────────┘  └─────────────┘  └─────────────────┘    │  │
│  └───────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────────┐
│                         Supabase                                │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────────┐  │
│  │    Auth     │  │  PostgreSQL │  │   Row Level Security    │  │
│  │  (JWT/OAuth)│  │  (Database) │  │      (RLS Policies)     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

## Technológiai stack

| Réteg | Technológia | Cél |
|-------|------------|---------|
| Frontend | Next.js 16 + React 19 | Szerveroldali renderelés, App Router |
| Stílus | Tailwind CSS 4 | Utility-first CSS |
| Animáció | Framer Motion | Gördülékeny animációk |
| UI-komponensek | Aceternity UI | Modern, akadálymentes komponensek |
| i18n | next-intl | Többnyelvű támogatás (EN/HU/DE/ES) |
| API | Hono | Gyors, könnyűsúlyú API-keretrendszer |
| Adatbázis | Supabase PostgreSQL | Relációs adatok RLS-sel |
| Hitelesítés | Supabase Auth | JWT, OAuth (Google, GitHub) |
| Hosztolás | Cloudflare Pages/Workers | Edge computing, globális CDN |
| Dokumentáció | MDX | Markdown + React-komponensek |

## Egységes műveleti sík

Az MCP, az OpenAPI/REST és a dashboard ugyanannak a playbook-műveleti modellnek a
vetületei. A playbook üzleti szabályai nem egy protokolladapterbe tartoznak.

- **Felhasználói vezérlősík:** a `POST /api/mcp/manage` képes playbookokat létrehozni/listázni, és
  minden playbook-műveletet elérhetővé tesz egy kötelező `playbook_id` argumentummal.
- **Közvetlen playbook-sík:** a `POST /api/mcp/:guid` ugyanezeket a playbook-műveleteket
  teszi elérhetővé, a playbook identitását az URL-ben rögzítve.
- **OpenAPI/REST vetületek:** a `POST /api/control/:operation` a felhasználói
  vezérlősíkot tükrözi; a `POST /api/playbooks/:guid/operations/:operation` a
  közvetlen playbook-síkot tükrözi.
- **Dashboard:** a dashboard felé néző REST-útvonalak ugyanazt a közös hitelesítést és
  playbook-repositorykat használják a listázáshoz és a létrehozáshoz. A szerkesztőkomponensek továbbra is
  a közös `StorageAdapter` szerződést használják.

A kanonikus eszközkatalógus generálja az MCP-sémákat és az OpenAPI-műveletek
útvonalait is. Egy új playbook-művelet ezért mindkét hatókörben elérhetővé válik
anélkül, hogy az implementációját másolni kellene. A bekötött MCP-szerverek dinamikus eszközei
a közvetlen végponton névtérrel ellátva maradnak; a stabil `call_connected_tool`
művelet teszi lehetővé, hogy a felhasználói vezérlősík egy playbook létrehozása után meghívja őket.

```
                         shared playbook operation catalog
                                      │
                 ┌────────────────────┼────────────────────┐
                 ▼                    ▼                    ▼
        user MCP + playbook_id   direct MCP + :guid   OpenAPI/REST paths
                 │                    │                    │
                 └────────────────────┴────────────────────┘
                                      │
                          shared auth + repositories
                                      │
                                  Supabase
```

## Adatbázisséma

```
┌─────────────────┐       ┌─────────────────┐
│     users       │       │    playbooks    │
│  (auth.users)   │◄──────│                 │
├─────────────────┤  1:N  ├─────────────────┤
│ id (UUID)       │       │ id (UUID)       │
│ email           │       │ user_id (FK)    │
│ ...             │       │ guid (unique)   │
└─────────────────┘       │ name            │
                          │ is_public       │
                          └────────┬────────┘
                                   │
              ┌────────────────────┼────────────────────┐
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
    │    personas     │  │     skills      │  │   mcp_servers   │
    ├─────────────────┤  ├─────────────────┤  ├─────────────────┤
    │ id              │  │ id              │  │ id              │
    │ playbook_id(FK) │  │ playbook_id(FK) │  │ playbook_id(FK) │
    │ name            │  │ name            │  │ name            │
    │ system_prompt   │  │ content         │  │ tools (JSONB)   │
    │ metadata        │  │ licence/priority│  │ transport config│
    └─────────────────┘  └─────────────────┘  └─────────────────┘
              
              ┌────────────────────┼────────────────────┐
              │                    │                    │
              ▼                    ▼                    ▼
    ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐
    │    memories     │  │    api_keys     │  │ playbook_public │
    ├─────────────────┤  ├─────────────────┤  │     _items      │
    │ id              │  │ id              │  ├─────────────────┤
    │ playbook_id(FK) │  │ playbook_id(FK) │  │ playbook_id     │
    │ key             │  │ key_hash        │  │ item_type       │
    │ value (JSONB)   │  │ permissions[]   │  │ item_id         │
    └─────────────────┘  └─────────────────┘  └─────────────────┘

    ┌─────────────────┐  ┌─────────────────┐
    │  public_skills  │  │ public_mcp_     │
    │                 │  │    servers      │
    ├─────────────────┤  ├─────────────────┤
    │ id              │  │ id              │
    │ author_id       │  │ author_id       │
    │ name            │  │ name            │
    │ tags[]          │  │ tags[]          │
    │ usage_count     │  │ usage_count     │
    │ is_verified     │  │ is_verified     │
    └─────────────────┘  └─────────────────┘
```

## Kérésfolyamat

### Nyilvános playbook olvasása

```
1. Client → GET /api/playbooks/:guid?format=mcp
2. Cloudflare Worker receives request
3. Hono router matches route
4. Query Supabase (uses anon key, RLS allows public playbooks)
5. Format response based on ?format parameter
6. Return to client
```

### Hitelesített visszaírás

```
1. AI Agent → PUT /api/playbooks/:guid/memory/:key
   Headers: Authorization: Bearer apb_live_xxx
2. Cloudflare Worker receives request
3. Extract API key from header
4. Hash key, query api_keys table (service role, bypass RLS)
5. Verify key exists, is active, has permissions
6. Check key belongs to requested playbook
7. Perform write operation
8. Update last_used_at
9. Return success
```

## Biztonsági modell

### Sorszintű biztonság (RLS)

Minden táblán be van kapcsolva az RLS. A legfontosabb házirendek:

```sql
-- Playbooks: owner can do everything, public playbooks readable by all
CREATE POLICY "Users can manage own playbooks" ON playbooks
    FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Public playbooks are readable" ON playbooks
    FOR SELECT USING (is_public = true);

-- Memories: owner only (API key access handled at API level)
CREATE POLICY "Owner access memories" ON memories
    FOR ALL USING (
        EXISTS (SELECT 1 FROM playbooks 
                WHERE playbooks.id = memories.playbook_id 
                AND playbooks.user_id = auth.uid())
    );
```

### API-kulcsok biztonsága

- A kulcsokat tárolás előtt SHA-256-tal hash-eljük
- A nyílt kulcs csak egyszer, a generáláskor jelenik meg
- A kulcsok azonnal visszavonhatók
- Opcionális lejárati dátumok
- Részletes jogosultságok (`memory:write`, `skills:write` stb.)

### Emberi együttműködés biztonsága

- Az emberi szerkesztői tagságot a bearer API-kulcsoktól elkülönítve, a `playbook_collaborators` táblában tároljuk
- A meghívólinkek 256 bit véletlenszerűséget tartalmaznak; csak az SHA-256 kivonatukat tároljuk
- A linkek egyszer használhatók, 72 óra után lejárnak, és atomikusan az elfogadó fiókhoz kötődnek
- A szerkesztők módosíthatják a tartalmat, kezelhetik a titkokat és megtekinthetik az API-kulcsok metaadatait; az API-kulcsok létrehozása/rotálása/visszavonása, a láthatóság, a megosztás, a tulajdonjog és a törlés a tulajdonos kizárólagos joga marad
- Egy tagság eltávolítása azonnal visszavonja a fiókalapú hozzáférést, az integrációs kulcsok rotálása nélkül

### Titkok titkosítása

- A mesterkulcs a `SECRETS_ENCRYPTION_KEY` környezeti változóban van tárolva
- Felhasználónkénti titkosítási kulcsok HKDF-fel (HMAC-alapú kulcsszármaztató függvény) származtatva
- AES-256-GCM véletlen IV-kkel — a titkosított szöveg, az IV és a hitelesítő tag külön tárolva
- Proxy-minta: az agentek a `use_secret` (olvasás) vagy a `use_secret_write` (írás) eszközt hívják → a szerver visszafejti → beinjektálja a HTTP-kérésbe → csak a választ adja vissza
- Az RLS-házirendek a titkokhoz való hozzáférést a playbook tulajdonosára és a service role-ra korlátozzák

## Telepítés

```
GitHub Repository
       │
       ▼
GitHub Actions (CI/CD)
       │
       ├──► Build Next.js ──► Cloudflare Pages
       │
       └──► Build Workers ──► Cloudflare Workers
```

A teljes alkalmazás telepíthető lenne a Cloudflare edge hálózatára.

A saját üzemeltetés bizalmi határai, a kriptográfiai állítások (csak az, amit a kód ténylegesen csinál) és az ismert hiányosságok a [biztonsági dokumentumcsomagban](./security.md) találhatók (a repositoryban a `docs/security/` alatt; a magyar `*.hu.md` a beszállítói értékelés eredeti változata).
