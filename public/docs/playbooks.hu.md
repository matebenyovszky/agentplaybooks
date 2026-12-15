# Mi az a playbook?

A **playbook** egy AI-agent teljes működési környezete — minden, amire a hatékony munkához szüksége van, egyetlen hordozható csomagban. Gondolj rá úgy, mint az AI „munkaprofiljára”, amely bármely platformra elkíséri.

## A probléma, amelyet a playbookok megoldanak

Ha különböző platformokon használsz AI-asszisztenseket (ChatGPT, Claude, Gemini Gemek/Gem agentek, helyi LLM-ek), ezekkel a nehézségekkel találkozol:

- **Széttöredezett tudás** - Minden platformnak saját memóriája és kontextusa van
- **Ismétlődő beállítás** - A rendszerpromptokat és konfigurációkat mindenhol újra létre kell hozni
- **Platformfüggőség** - Az AI felhalmozott tudása egyetlen szolgáltatásba van zárva
- **Nincs hordozhatóság** - Platformváltáskor mindent elölről kell kezdeni

Az AgentPlaybooks ezt egy **platformfüggetlen vault** biztosításával oldja meg, amelyhez bármely AI hozzáférhet.

## A playbook összetevői

A playbook azokat az elemeket egyesíti, amelyek együtt határozzák meg egy AI-agent teljes munkakörnyezetét:

### 1. Persona - személyiség és stílus

Az agent alapszemélyisége, kommunikációs stílusa és rendszerpromptja. Ez határozza meg, **HOGYAN** viselkedik és válaszol az agent.

```markdown
# Persona Example

You are a senior software architect with 15 years of experience.
You:
- Write clean, well-documented code
- Explain complex concepts simply
- Ask clarifying questions before making assumptions
- Prefer simplicity over cleverness
```

**Felhasználási esetek:**
- Egységes márkahang minden AI-interakcióban
- Szerepkörspecifikus viselkedés (programozó, író, elemző)
- Egyéni interakciós stílusok (formális, laza, technikai)

### 2. Projektutasítások - hogyan működik ez a projekt

Egy projekt vagy munkaterület mindig érvényes működési szabályai: build-parancsok,
konvenciók, amihez nem szabad hozzányúlni. Ezt a tartalmat tartják a helyi agent-eszközök
az `AGENTS.md` vagy a `CLAUDE.md` fájlban, és minden munkamenet teljes egészében betölti.

```markdown
# Project instructions

- Use pnpm, never npm.
- Run the test suite before committing.
- Do not edit anything under `/legacy` without asking.
```

Az utasítások és a persona szándékosan külön mezők. A persona azt írja le, *ki az agent*,
és projektről projektre veled tart; az utasítások azt, *hogyan működik
ez a projekt*, és a projektnél maradnak. Az a futtatókörnyezet, amelynek egyetlen rendszerpromptra van szüksége,
persona-először sorrendben fűzi össze őket.

A skillekkel ellentétben az utasításokat soha nem igény szerint választja ki a rendszer — mindig a
kontextusban vannak, ezért saját helyük van, és nem egy „main” nevű
skillbe valók.

**Felhasználási esetek:**
- Repository-konvenciók és build-parancsok
- Az egész csapat által közösen használt review- és kiadási szabályok
- Védőkorlátok („soha ne nyúlj az éles adatokhoz”)

### 3. Skillek - tudás és képességek

Hordozható SKILL.md utasítások és tudás, amelyeket az agent betölthet. A skillek azt írják le, **HOGYAN** érdemes egy feladathoz hozzáfogni; a futtatható hálózati műveletek az MCP/OpenAPI-integrációkhoz tartoznak.

```json
{
  "name": "Code review guide",
  "description": "Use when reviewing code for correctness and security",
  "content": "# Code review\nUse this checklist...",
  "licence": "MIT",
  "priority": 80
}
```

**Felhasználási esetek:**
- Strukturált feladatdefiníciók
- Cégspecifikus eljárások
- Szakterületi tudás (jogi, orvosi, műszaki)
- Csomagolt fájlok — szkriptek, referenciák, sablonok —, amelyek a skillel együtt utaznak
- [Bemutatók](./demonstrations.md): a feladat végrehajtásáról készült felvételek, végrehajtási sorrendben, megfigyelésből tanuló agentekhez

### 4. MCP-szerverek - eszközök és integrációk

Külső eszközök és API-k, amelyekhez az agent a [Model Context Protocolon](https://modelcontextprotocol.io/) keresztül hozzáfér. Az MCP szabványos módot ad arra, hogy az AI külső eszközöket használjon.

**Fontos:** Az AgentPlaybooks a föderált proxyján keresztül fedezi fel és futtatja a beállított MCP/OpenAPI-műveleteket. Az agentnek csak a playbook MCP-végpontjára van szüksége.

```json
{
  "name": "database_tools",
  "tools": [
    {
      "name": "query_database",
      "description": "Execute a read-only SQL query",
      "inputSchema": {
        "type": "object",
        "properties": {
          "query": { "type": "string" },
          "database": { "type": "string" }
        }
      }
    }
  ],
  "resources": [
    {
      "uri": "db://schema",
      "name": "Database Schema",
      "mimeType": "application/json"
    }
  ]
}
```

**Felhasználási esetek:**
- Adatbázis-hozzáférés
- Fájlrendszer-műveletek
- API-integrációk
- Egyéni eszközdefiníciók

### 5. Canvas - munkadokumentumok

Strukturált markdown-dokumentumok, amelyek az agent tartós munkaterületeként szolgálnak. Jegyzetek, piszkozatok, projektfájlok — dokumentumok, amelyeket az agent munkameneteken átívelően olvashat és írhat.

```markdown
# Project: Website Redesign

## Status
In Progress - Phase 2

## Key Decisions
- Using Next.js 16 with App Router
- Tailwind CSS for styling
- Supabase for backend

## Open Questions
- [ ] Confirm color palette with design team
- [ ] Review performance requirements

## Notes
2024-01-15: Initial meeting with stakeholders...
```

**Felhasználási esetek:**
- Projektdokumentáció
- Megbeszélések jegyzetei és összefoglalói
- Dokumentumpiszkozatok
- Kutatási jegyzetek
- Tartós jegyzetlapok

### 6. Memória - tartós kontextus

Kulcs-érték tároló tények, preferenciák és állapot munkameneteken átívelő megjegyzésére. Az agent hosszú távú memóriája strukturált adatokhoz.

```json
{
  "user_preferences": {
    "code_style": "functional",
    "preferred_language": "TypeScript",
    "verbosity": "concise"
  },
  "project_context": {
    "name": "AgentPlaybooks",
    "stack": ["Next.js", "Supabase", "Cloudflare"],
    "last_task": "Implemented i18n support"
  }
}
```

**Felhasználási esetek:**
- Felhasználói preferenciák
- Munkamenet-állapot
- Felhalmozott tények
- Konfigurációs adatok

### 7. Titkok - biztonságos hitelesítő adatok

Titkosított kulcs-érték vault API-kulcsok, jelszavak és tokenek tárolására. Az értékek AES-256-GCM titkosítással vannak tárolva. Alapértelmezés szerint soha nem jutnak el nyílt szövegként az AI-agentekhez (Proxy Only). Ehelyett az agentek a `use_secret` MCP-eszközzel szerveroldalon injektálják ezeket a hitelesítő adatokat a HTTP-kérésekbe. A felhasználók titkonként opcionálisan bekapcsolhatják az **API Key Reveal** beállítást, ha egy agentnek kifejezetten a nyers értékre van szüksége.

```json
{
  "OPENAI_API_KEY": "sk-...",
  "DB_PASSWORD": "super-secret-password"
}
```

**Felhasználási esetek:**
- API-hitelesítés (OpenAI, Anthropic, GitHub)
- Adatbázis-kapcsolati stringek
- Webhook-aláíró titkok
- Harmadik féltől származó szolgáltatások tokenjei

## Hogyan illeszkedik össze minden

```
┌─────────────────────────────────────────────────────────────┐
│                        PLAYBOOK                             │
│  "My Coding Assistant"                                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐         │
│  │   PERSONA   │  │   SKILLS    │  │ MCP SERVERS │         │
│  │             │  │             │  │             │         │
│  │ How I act   │  │ What I know │  │ Tools I use │         │
│  │ & respond   │  │ & can do    │  │ & connect   │         │
│  └─────────────┘  └─────────────┘  └─────────────┘         │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                     INSTRUCTIONS                      │  │
│  │                                                       │  │
│  │     Always-on rules for THIS project (AGENTS.md)      │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  │
│  │         CANVAS          │  │         MEMORY          │  │
│  │                         │  │                         │  │
│  │   Working documents     │  │   Persistent facts      │  │
│  │   Notes, drafts, files  │  │   Key-value storage     │  │
│  └─────────────────────────┘  └─────────────────────────┘  │
│                                                             │
│  ┌───────────────────────────────────────────────────────┐  │
│  │                       SECRETS                         │  │
│  │                                                       │  │
│  │      Encrypted keys, tokens, and credentials          │  │
│  └───────────────────────────────────────────────────────┘  │
│                                                             │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
              Works on ANY AI platform:
         ChatGPT • Claude • Gemini • Local LLMs
              • Custom Agents • Future Robots
```

## Hozzáférés a playbookodhoz

Közzététel után a playbookod több formátumban is elérhető:

| Formátum | URL | Felhasználási eset |
|--------|-----|----------|
| JSON | `/api/playbooks/GUID` | Programozott hozzáférés |
| Markdown | `/api/playbooks/GUID?format=markdown` | Ember által olvasható |
| OpenAPI | `/api/playbooks/GUID?format=openapi` | ChatGPT Actionök |
| Anthropic | `/api/playbooks/GUID?format=anthropic` | Claude API |
| MCP | `/api/mcp/GUID` | Model Context Protocol |

## Az első playbookod létrehozása

1. **Regisztrálj** az [apbks.com](https://apbks.com) oldalon
2. **Hozz létre egy playbookot** a dashboardon
3. **Adj hozzá egy personát** - Határozd meg az AI személyiségét
4. **Adj hozzá skilleket** - Határozd meg, mire képes
5. **Tedd közzé** - Tedd elérhetővé
6. **Kösd be** - Add meg az URL-t az AI-odnak

Részletes útmutatásért lásd: [Első lépések](./getting-started.md).

## Csapatmunka

A playbook tulajdonosa a **Sharing** lapon bejelentkezett személyeket hívhat meg szerkesztőként. Az elfogadott playbook **Shared** jelöléssel jelenik meg a szerkesztő dashboardján, és a saját playbookjai mellett szerkeszthető.

A szerkesztők módosíthatják a playbook nevét, leírását, konfigurációját, personáját, skilljeit, MCP-szervereit, mellékleteit, canvasát és memóriáját. A szerkesztők a titkokat is kezelhetik, és megtekinthetik az API-kulcsok metaadatait. A láthatóság, az együttműködők, az API-kulcsok létrehozása/rotálása/visszavonása és a playbook törlése felett kizárólag a tulajdonos rendelkezik.

Az emberi együttműködés szándékosan elkülönül az agent-hozzáféréstől. Meghívás helyett ne küldj Admin vagy Coworker API-kulcsot egy személynek: az API-kulcsok bearer hitelesítő adatok, a szerkesztői meghívás viszont az azt elfogadó fiókhoz kötődik, és függetlenül visszavonható.

A meghívási folyamatot, a jogosultsági mátrixot és a biztonsági modellt lásd: [Csapatmunka](./team-collaboration.md).

## Bevált gyakorlatok

### Personák
- Légy konkrét a kommunikációs stílust illetően
- Adj példákat jó válaszokra
- Határozd meg, mit NE tegyen az AI

### Skillek
- Használj egyértelmű, beszédes neveket
- Írd le a paramétereket
- Összetett skillekhez adj példákat

### Canvas
- Használj egységes dokumentumszerkezetet
- Lásd el időbélyeggel a jegyzeteket
- Rendszerezd egyértelmű fejlécekkel

### Memória
- Használj beszédes kulcsneveket
- Tartsd strukturáltan az értékeket (JSON)
- Dokumentáld, melyik kulcs mit tárol

## Következő lépések

- [Platformintegrációk](./platform-integrations.md) - Bekötés a ChatGPT-be, a Claude-ba és a Geminibe
- [MCP-integráció](./mcp-integration.md) - Részletesen a Model Context Protocolról
- [API-referencia](./api-reference.md) - A végpontok teljes dokumentációja

