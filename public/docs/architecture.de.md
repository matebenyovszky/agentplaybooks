# Architektur

Dieses Dokument beschreibt die technische Architektur von AgentPlaybooks.

## Systemüberblick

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

## Technologie-Stack

| Schicht | Technologie | Zweck |
|-------|------------|---------|
| Frontend | Next.js 16 + React 19 | Serverseitiges Rendering, App Router |
| Styling | Tailwind CSS 4 | Utility-first-CSS |
| Animation | Framer Motion | Flüssige Animationen |
| UI-Komponenten | Aceternity UI | Moderne, barrierefreie Komponenten |
| i18n | next-intl | Mehrsprachigkeit (EN/HU/DE/ES) |
| API | Hono | Schnelles, schlankes API-Framework |
| Datenbank | Supabase PostgreSQL | Relationale Daten mit RLS |
| Auth | Supabase Auth | JWT, OAuth (Google, GitHub) |
| Hosting | Cloudflare Pages/Workers | Edge Computing, globales CDN |
| Docs | MDX | Markdown + React-Komponenten |

## Einheitliche Operationsebene

MCP, OpenAPI/REST und das Dashboard sind Projektionen desselben
Playbook-Operationsmodells. Geschäftsregeln für Playbooks gehören nicht in einen Protokolladapter.

- **Benutzer-Steuerungsebene:** `POST /api/mcp/manage` kann Playbooks erstellen/auflisten und
  stellt jede Playbook-Operation mit einem erforderlichen Argument `playbook_id` bereit.
- **Direkte Playbook-Ebene:** `POST /api/mcp/:guid` stellt dieselben Playbook-Operationen
  bereit, wobei die Playbook-Identität in der URL gebunden ist.
- **OpenAPI/REST-Projektionen:** `POST /api/control/:operation` spiegelt die Benutzer-Steuerungsebene;
  `POST /api/playbooks/:guid/operations/:operation` spiegelt die
  direkte Playbook-Ebene.
- **Dashboard:** Die REST-Routen für das Dashboard verwenden dieselbe gemeinsame Authentifizierung und
  dieselben Playbook-Repositories zum Auflisten und Erstellen. Editor-Komponenten nutzen weiterhin
  den gemeinsamen `StorageAdapter`-Vertrag.

Der kanonische Werkzeugkatalog erzeugt sowohl MCP-Schemas als auch OpenAPI-Operationspfade.
Eine neu hinzugefügte Playbook-Operation ist daher in beiden Geltungsbereichen verfügbar,
ohne dass ihre Implementierung kopiert wird. Dynamische Werkzeuge verbundener MCP-Server
bleiben auf dem direkten Endpunkt mit Namensraum versehen; die stabile Operation `call_connected_tool`
erlaubt es der Benutzer-Steuerungsebene, sie nach dem Erstellen eines Playbooks aufzurufen.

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

## Datenbankschema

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

## Anfrageablauf

### Lesen eines öffentlichen Playbooks

```
1. Client → GET /api/playbooks/:guid?format=mcp
2. Cloudflare Worker receives request
3. Hono router matches route
4. Query Supabase (uses anon key, RLS allows public playbooks)
5. Format response based on ?format parameter
6. Return to client
```

### Authentifiziertes Write-back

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

## Sicherheitsmodell

### Row Level Security (RLS)

Für alle Tabellen ist RLS aktiviert. Wichtige Richtlinien:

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

### API-Key-Sicherheit

- Keys werden vor dem Speichern mit SHA-256 gehasht
- Der Klartext-Key wird nur einmal bei der Erzeugung angezeigt
- Keys können sofort widerrufen werden
- Optionale Ablaufdaten
- Granulare Berechtigungen (`memory:write`, `skills:write` usw.)

### Sicherheit der menschlichen Zusammenarbeit

- Die Mitgliedschaft menschlicher Editoren wird getrennt von Bearer-API-Keys in `playbook_collaborators` gespeichert
- Einladungslinks enthalten 256 Bit Zufälligkeit; gespeichert werden nur ihre SHA-256-Digests
- Links sind einmalig verwendbar, laufen nach 72 Stunden ab und werden atomar an das annehmende Konto gebunden
- Editoren dürfen Inhalte bearbeiten, Secrets verwalten und API-Key-Metadaten einsehen; Erstellung/Rotation/Widerruf von API-Keys, Sichtbarkeit, Freigabe, Eigentümerschaft und Löschung bleiben dem Eigentümer vorbehalten
- Das Entfernen einer Mitgliedschaft widerruft den kontobasierten Zugriff sofort, ohne dass Integrations-Keys rotiert werden müssen

### Verschlüsselung von Secrets

- Der Master-Key wird als Umgebungsvariable `SECRETS_ENCRYPTION_KEY` gespeichert
- Benutzerspezifische Verschlüsselungsschlüssel werden per HKDF (HMAC-based Key Derivation Function) abgeleitet
- AES-256-GCM mit zufälligen IVs – Chiffretext, IV und Auth-Tag werden getrennt gespeichert
- Proxy-Muster: Agents rufen `use_secret` (Lesen) oder `use_secret_write` (Schreiben) auf → der Server entschlüsselt → fügt den Wert in die HTTP-Anfrage ein → gibt nur die Antwort zurück
- RLS-Richtlinien beschränken den Zugriff auf Secrets auf den Playbook-Eigentümer und die Service-Rolle

## Deployment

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

Die gesamte Anwendung könnte in das Edge-Netzwerk von Cloudflare deployt werden.

Vertrauensgrenzen beim Self-Hosting, Kryptografie-Aussagen (nur das, was der Code tatsächlich tut) und bekannte Lücken finden Sie im [Sicherheitsdokumentationspaket](./security.md) (`docs/security/` im Repository; das ungarische `*.hu.md` ist das Original für die Lieferantenbewertung).
