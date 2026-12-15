# Platformintegrációk

Ez az útmutató bemutatja, hogyan kötheted be az AgentPlaybooks playbookjaidat különböző AI-platformokba, webes felületeken és programozott API-kon keresztül egyaránt.

Tartós, több agentből álló csapattársakhoz lásd a
[Hordozható botcsapatok: Grok Bot és Hermes Bot Mode](./bot-platform-integrations.md) útmutatót.
Az az útmutató elkülöníti a már ma elérhető integrációkat a tervezett natív
telepítési adapterektől.

## Hermes natív memória

A Hermes Agent a CLI-jén és a Desktop beállításain keresztül natív
memóriaszolgáltatóként használhatja az AgentPlaybooks-ot. A [Hermes memória útmutató](./hermes-memory.md) alapján
telepítsd a plugint, és köss be egy **privát** playbookot playbookhoz kötött kulccsal.
Az alábbi, nyilvános playbookokra vonatkozó előfeltételek a személyes Hermes-memóriára nem érvényesek.

## Előfeltételek nyilvános playbook-integrációkhoz

Az integráció előtt győződj meg róla, hogy megvan:

1. Egy közzétett playbook nyilvános URL-lel: `https://apbks.com/api/playbooks/YOUR_GUID`
2. (Opcionális) Egy API-kulcs a visszaírási funkcióhoz
3. A választott formátum URL-je:
   - **JSON**: `/api/playbooks/YOUR_GUID` (Gemini Gemekhez ajánlott)
   - **Markdown**: `/api/playbooks/YOUR_GUID?format=markdown`
   - **OpenAPI**: `/api/playbooks/YOUR_GUID?format=openapi`
   - **Anthropic**: `/api/playbooks/YOUR_GUID?format=anthropic`
   - **MCP**: `/api/mcp/YOUR_GUID`

Megjegyzés: az MCP-manifeszt (`/api/playbooks/YOUR_GUID?format=mcp`) statikus export, az MCP-szerver végpontja (`/api/mcp/YOUR_GUID`) viszont élő MCP-szolgáltatás.

---

# 1. rész: Webes felületi integrációk

Ezek lépésről lépésre bemutatják, hogyan kötheted be a playbookokat az AI-platformok webes felületein.

---

## OpenAI ChatGPT (egyéni GPT-k)

A ChatGPT Plus, Team vagy Enterprise felhasználói egyéni GPT-ket hozhatnak létre, amelyek a playbookodat használják.

### 1. lépés: Új GPT létrehozása

1. Nyisd meg: [chat.openai.com](https://chat.openai.com)
2. Kattints a profilikonodra → **My GPTs** → **Create a GPT**
3. Vagy menj közvetlenül ide: [chatgpt.com/gpts/editor](https://chatgpt.com/gpts/editor)

### 2. lépés: A GPT beállítása

A **Create** lapon töltsd ki:

- **Name**: az asszisztensed neve
- **Description**: rövid leírás arról, mit csinál
- **Instructions**: ez a rendszerprompt

### 3. lépés: Rendszerutasítások hozzáadása

Az **Instructions** mezőbe írd be:

```
You are an AI assistant configured with a playbook from AgentPlaybooks.

IMPORTANT: At the start of each conversation, fetch your configuration:
1. Call the "getPlaybook" action to retrieve your personas, skills, and memory
2. Apply the persona(s) defined in the response
3. Use the skills as guidelines for your capabilities
4. Reference the memory for persistent context

Always follow the system prompts and guidelines defined in your playbook.
If the playbook contains memory entries, use them as context for your responses.
```

### 4. lépés: Action hozzáadása (API-integráció)

1. Görgess le az **Actions** részhez → kattints a **Create new action** gombra
2. Kattints az **Import from URL** gombra
3. Add meg az OpenAPI URL-edet:
   ```
   https://apbks.com/api/playbooks/YOUR_GUID?format=openapi
   ```
4. Kattints az **Import** gombra

Ez létrehoz egy `getPlaybook` nevű actiont, amely lekéri a konfigurációdat.

### 5. lépés: További képességek bekapcsolása

A legjobb eredményhez kapcsold be ezeket:

- ✅ **Web Browsing** - a playbook frissítéseinek lekéréséhez
- ✅ **Code Interpreter** - kódhoz kapcsolódó skillek futtatásához
- ✅ **DALL-E Image Generation** - ha a playbookod képekkel kapcsolatos skilleket tartalmaz

### 6. lépés: Modell- és érvelési beállítások

Összetett playbookoknál a legjobb eredményhez:

1. Ha elérhető, válaszd alapmodellnek a **GPT-4o**-t vagy a **GPT-4**-et
2. Érvelési feladatokhoz fontold meg a **Reasoning** mód bekapcsolását (o1/o3 modellek)

### 7. lépés: Tesztelés és közzététel

1. Teszteld a Preview panelen
2. Kattints a **Create** / **Update** gombra
3. Válaszd ki a láthatóságot: **Only me**, **Anyone with a link** vagy **Public**

### Haladó: memória-visszaírás

Ahhoz, hogy a GPT emlékeket tudjon visszamenteni a playbookba:

1. Adj hozzá egy újabb actiont ezzel az OpenAPI-sémával:

```yaml
openapi: 3.1.0
info:
  title: AgentPlaybooks Memory API
  version: "1.0"
servers:
  - url: https://apbks.com
paths:
  /api/playbooks/{guid}/memory/{key}:
    put:
      operationId: writeMemory
      summary: Store a memory entry
      parameters:
        - name: guid
          in: path
          required: true
          schema:
            type: string
          description: Your playbook GUID
        - name: key
          in: path
          required: true
          schema:
            type: string
          description: Memory key name
      requestBody:
        required: true
        content:
          application/json:
            schema:
              type: object
              properties:
                value:
                  type: object
                  description: The value to store
      responses:
        "200":
          description: Memory saved successfully
      security:
        - bearerAuth: []
components:
  securitySchemes:
    bearerAuth:
      type: http
      scheme: bearer
```

2. Az Action beállításaiban állítsd az **Authentication** értékét **API Key**-re
3. Add meg az AgentPlaybooks API-kulcsodat (formátum: `apb_live_xxx...`)

---

## Anthropic Claude (claude.ai)

### Ajánlott: a plugin vagy egy connector

A Claude élőben, MCP-n keresztül kapcsolódik a playbookhoz — a weben, a Claude Desktopban,
a Cowork-ben és mobilon —, és az AgentPlaybooks-fiókoddal lép be, így nincs
beillesztendő kulcs:

- **Az AgentPlaybooks plugin** a fiókod minden playbookját eléri, és hozzáad egy
  skillt a használatukhoz. Itt adhatod hozzá:
  [Customize → Plugins](https://claude.ai/customize/plugins).
- **Egy egyéni connector** egy playbookot ér el — így annak personája és utasításai
  érvényesülnek —, vagy a teljes fiókot. Add hozzá a `https://agentplaybooks.ai/api/mcp/YOUR_GUID` címet
  a [Customize → Connectors](https://claude.ai/customize/connectors) alatt.

Az [AgentPlaybooks a Claude-ban](/docs/claude) oldalon mindkettő lépésről lépésre megtalálható, a
Team és Enterprise előfizetéseket is beleértve. Az alábbi módszerek ehelyett egy Projectbe
másolják a playbookot; connector nélkül is működnek, de a memória és a skillek nem maradnak élők.

### 1. módszer: Projectek használata

A Claude Pro és Team felhasználói egyéni utasításokkal ellátott Projecteket hozhatnak létre.

#### 1. lépés: Project létrehozása

1. Nyisd meg: [claude.ai](https://claude.ai)
2. Kattints az oldalsávban a **Projects** elemre
3. Kattints a **+ New Project** gombra
4. Nevezd el a projektet

#### 2. lépés: Projektutasítások hozzáadása

A **Project Instructions** mezőbe írd be:

```
## Your Configuration

Fetch your playbook configuration from:
https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Follow the personas, skills, and guidelines defined there.

## Initial Setup

At the start of each conversation:
1. Reference the playbook context provided above
2. Apply the persona defined in the playbook
3. Use the skills as your capability guidelines
4. Check memory entries for persistent context

## Memory Management

To view current memories:
https://apbks.com/api/playbooks/YOUR_GUID/memory

When you need to remember something for future conversations, inform the user
that they can manually update the playbook memory, or provide them with the
data to save.
```

#### 3. lépés: Tudásfájlok hozzáadása (opcionális)

1. Kattints az **Add content** → **Add files** elemre
2. Töltsd le a playbookodat szövegfájlként:
   ```
   curl https://apbks.com/api/playbooks/YOUR_GUID?format=markdown -o playbook.md
   ```
3. Töltsd fel a `playbook.md` fájlt a projektbe

#### 4. lépés: Modellbeállítások

A legjobb eredményhez:
- Összetett feladatokhoz használd a **Claude Sonnet 4** vagy a **Claude Opus 4** modellt
- Érvelésigényes playbookokhoz kapcsold be az **Extended thinking** funkciót
- Állíts be megfelelő **Thinking budget** értéket (összetett elemzéshez magasabbat)

### 2. módszer: Kézi rendszerprompt

Projectek nélküli, egyedi beszélgetésekhez:

1. Indíts új chatet
2. Az első üzenetedbe írd bele:

```
Please configure yourself with this playbook:

[Paste the content from: https://apbks.com/api/playbooks/YOUR_GUID?format=markdown]

Follow these instructions as your operational guidelines for this conversation.
```

---

## Google Gemini (Gemek / Gem agent)

### Gemek használata (Gemini Advanced)

A Gemini Advanced felhasználói egyéni utasításokkal ellátott Gemeket hozhatnak létre.

#### 1. lépés: Gem létrehozása

1. Nyisd meg: [gemini.google.com](https://gemini.google.com)
2. Kattints az oldalsávban a **Gem manager** elemre
3. Kattints a **+ New Gem** gombra

#### 2. lépés: A Gem beállítása

- **Name**: az asszisztensed neve
- **Instructions**: írd be a rendszerpromptodat

#### 3. lépés: Rendszerutasítások hozzáadása (Gemekhez a JSON jól működik)

```
You are an AI assistant configured with an AgentPlaybooks playbook.

## Your Configuration

At the start of each conversation, reference your playbook configuration.
For Gemini Gems, the JSON format works well:
https://apbks.com/api/playbooks/YOUR_GUID

## Personas
[Copy the personas section from your playbook's markdown export]

## Skills
[Copy the skills section from your playbook's markdown export]

## Memory
Check for persistent context at: https://apbks.com/api/playbooks/YOUR_GUID/memory

## Operating Guidelines
1. Always follow your defined persona(s)
2. Use your skills as capability guidelines
3. Reference memory for context about the user or project
4. Be consistent with your playbook's defined behavior
```

#### 4. lépés: Bővítmények bekapcsolása

Ha a playbookod webes skilleket tartalmaz:
- Kapcsold be a **Google Search** bővítményt
- Dokumentumokkal kapcsolatos skillekhez kapcsold be a **Google Workspace** bővítményt

#### 5. lépés: Modellbeállítások

Érvelésigényes playbookokhoz:
- Összetett feladatokhoz a Gemini 2.0 Flash with Thinking ajánlott
- Kutatásorientált playbookokhoz kapcsold be a Deep Research funkciót

### Alternatíva: Google AI Studio

Nagyobb kontrollhoz használd az [aistudio.google.com](https://aistudio.google.com) oldalt:

1. Hozz létre új promptot
2. Add meg a playbook tartalmát rendszerutasításként
3. Mentsd el hangolt promptként, hogy újra felhasználhasd

---

## xAI Grok

### Grok Bot (korai béta)

A [Grok Bot](https://x.ai/news/introducing-grok-bot) minden Botnak egy mindig bekapcsolt
felhős számítógépet ad, és lehetővé teszi, hogy weboldalakon és alkalmazásokon keresztül dolgozzon,
olyan felületeken is, amelyeknek nincs API-juk vagy MCP-szerverük. A Botok megtanulhatják a bemutatott rutinokat,
dolgozhatnak párhuzamosan, üzenhetnek egymásnak, és csoportos chatekben koordinálhatnak.

2026. augusztus 18-i állapot szerint az xAI bevezető anyagai nem dokumentálnak nyilvános Bot-kezelő
API-t, MCP-csatlakozási pontot vagy hordozható import/export formátumot. A
jelenlegi áthidalás ezért web- és computer-use-alapú, nem natív connector.

Nyilvános, csak olvasható playbookhoz add meg a Botnak ezt az URL-t:

```text
https://agentplaybooks.ai/api/playbooks/YOUR_GUID?format=markdown
```

Kérd meg, hogy a feladat megkezdése előtt olvassa el a playbookot, és a personát, az
utasításokat és a skilleket kezelje működési kontextusként. Mivel a Bot képes
webalkalmazásokban dolgozni, az AgentPlaybooks dashboardot is használhatja, mint bármely más
oldalt.

Ne illessz be fiókszintű API-kulcsot egy Bot-beszélgetésbe. A privát és
visszaíró munkafolyamatok dedikált, playbookhoz kötött hitelesítő adatot használjanak
biztonságos hitelesítési folyamaton keresztül, vagy a tervezett rövid élettartamú hozzáférési engedélyeket.

### Grok chat és modell-API

Hagyományos Grok-chatekhez vagy az xAI modell-API-jával készült alkalmazásokhoz kérd le a
playbookot Markdownként, és használd rendszerkontextusként:

```
You are an AI assistant operating according to an AgentPlaybooks configuration.

## Playbook URL
https://apbks.com/api/playbooks/YOUR_GUID

## Instructions
1. Fetch and follow the playbook configuration at the start of each conversation
2. Apply the persona(s) defined in the playbook
3. Use skills as your capability guidelines
4. Reference memory for persistent context

## Persona
[Paste your persona content here]

## Skills
[List your skills here]

## Memory Context
Check: https://apbks.com/api/playbooks/YOUR_GUID/memory
```

A Grok Bot és az xAI modell-API különálló integrációs felületek. Ne feltételezd,
hogy a modell-API eszközei automatikusan elérhetővé válnak egy Grok Bot számára.

---

## Nous Hermes Agent és Bot Mode

A [Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
a Hermes-profilokból tartós Botok névsorát hozza létre. Minden profilnak lehet
saját modellje, `SOUL.md` fájlja, memóriája, skilljei, MCP-szerverei, hitelesítő adatai, munkamenetei
és rutinjai.

Jelenlegi AgentPlaybooks-támogatás:

```bash
# Synchronize standard Agent Skills into the Hermes skill store
apb sync --target=hermes --apply
```

A Hermes távoli HTTP MCP-szerverként is csatlakozhat egy hosztolt playbookhoz, ha
a playbook végpontját hozzáadod a kiválasztott profil `mcp_servers`
konfigurációjához:

```yaml
mcp_servers:
  agentplaybooks:
    url: "https://agentplaybooks.ai/api/mcp/YOUR_GUID"
    headers:
      Authorization: "Bearer ${AGENTPLAYBOOKS_PLAYBOOK_KEY}"
```

A jelenlegi CLI-cél az alapértelmezett Hermes-tárba szinkronizálja a skilleket; még
nem hoz létre és nem konfigurál teljesen egy névvel ellátott Bot Mode-profilt. A tervezett,
profilokat ismerő adapter a personát a `SOUL.md` fájlra, a skilleket a profil
skillkönyvtárára, az MCP-definíciókat a profil konfigurációjára, a titkok nevét pedig
egy `.env.EXAMPLE` fájlra képezi le, értékek másolása nélkül. A pontos állapotot és az ütemtervet
lásd a [hordozható Bot-csapat tervében](./bot-platform-integrations.md).

---

## Claude Cowork és Claude Desktop

A Cowork a Claude asztali app agent módja, amely képes fájlokat rendszerezni,
dokumentumokat konvertálni és többlépéses munkafolyamatokat futtatni. A pluginokat és connectorokat
a claude.ai-fiókodból olvassa be, így az ott bekötött playbook már elérhető
a Cowork-ben és a Claude Desktop chatjében is.

### 1. módszer: Plugin vagy connector (ajánlott)

Telepítsd az AgentPlaybooks plugint innen:
[Customize → Plugins](https://claude.ai/customize/plugins), vagy add hozzá a
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` címet egyéni connectorként a
[Customize → Connectors](https://claude.ai/customize/connectors) alatt, majd lépj be.
Lásd: [AgentPlaybooks a Claude-ban](/docs/claude). A Cowork-ben a plugin parancsai
`/agentplaybooks:doctor` és `/agentplaybooks:sync` néven futnak.

Ne add hozzá a `claude_desktop_config.json` fájlhoz: ez a fájl csak helyi stdio
szervereket tartalmaz, és az oda írt `url` hibaüzenet nélkül figyelmen kívül marad.

A Cowork a következőkhöz fér hozzá:
- **Eszközök** — a playbook összes skillje hívható függvényként
- **Erőforrások** — personák, memória és skilldefiníciók
- **Tartós memória** — munkameneteken átívelő kontextus

### 2. módszer: Exportálás skillmappába

Exportáld a playbook skilljeit egy helyi mappába:

```bash
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Az app beállításaiban irányítsd a Claude Coworkert erre a mappára.

### 3. módszer: Rendszerprompt referenciadokumentumon keresztül

1. Exportáld markdownként:
   ```bash
   curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown" > ~/Documents/playbook.md
   ```

2. Add hozzá a `playbook.md` fájlt referenciaként a Coworkernek kijelölt mappáidhoz.

### Mintaskillek a Claude Coworkerhez

```json
{
  "name": "organize_files",
  "description": "Organize files according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {"type": "string", "description": "Folder containing files to organize"},
      "rules": {"type": "string", "description": "Organization rules in natural language"}
    },
    "required": ["source_folder"]
  }
}
```

```json
{
  "name": "generate_report",
  "description": "Generate structured reports from data files with charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {"type": "array", "items": {"type": "string"}},
      "report_type": {"type": "string", "enum": ["weekly", "monthly", "quarterly"]}
    },
    "required": ["data_sources", "report_type"]
  }
}
```

---

## Clawdbot (saját üzemeltetésű AI-asszisztens)

A Clawdbot nyílt forráskódú, saját üzemeltetésű AI-asszisztens, amely a WhatsAppot, a Telegramot és a Discordot köti össze a Claude/ChatGPT/Gemini API-kkal. Teljes MCP-támogatással rendelkezik, és az adatvédelem érdekében helyi hardveren fut.

### 1. lépés: Az MCP-végpont beszerzése

Minden nyilvános playbook biztosít egy MCP-végpontot:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### 2. lépés: A Clawdbot beállítása

Add hozzá a Clawdbot `config.yaml` fájljához:

```yaml
llm:
  provider: anthropic
  model: claude-sonnet-4-20250514

mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### 3. lépés: Memória-visszaírás bekapcsolása (opcionális)

Kétirányú memóriaszinkronhoz adj hozzá hitelesítést:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx  # Your AgentPlaybooks API key
    write_enabled: true
```

### 4. lépés: A kapcsolat ellenőrzése

```bash
clawdbot status

# Output:
# MCP Servers:
#   ✓ agent-playbook (connected)
#     - Tools: 5 available
#     - Resources: 3 available
```

### Amit a Clawdbot a playbookodból örököl

| Playbook-összetevő | Clawdbot-funkció |
|-------------------|------------------|
| Skillek | A list_skills / get_skill eszközökkel érhetők el |
| Personák | Rendszerprompt szerinti viselkedés |
| Memória | Platformok között megosztott állapot |

### Clawdbotra kész mintaplaybook

```json
{
  "name": "Clawdbot Personal Assistant",
  "personas": [{
    "name": "Assistant",
    "system_prompt": "You are a helpful personal assistant. Be concise in messaging contexts."
  }],
  "skills": [
    {"name": "quick_search", "description": "Search web and return brief summary"},
    {"name": "set_reminder", "description": "Create reminder via current platform"},
    {"name": "manage_task", "description": "Add, complete, or list tasks"}
  ],
  "memory": {
    "preferred_language": "en",
    "notification_hours": "09:00-22:00"
  }
}
```

---

## Összehasonlító táblázat: webes felületek

| Platform | Egyéni utasítások | Actionök/eszközök | Memória | Érvelési mód |
|----------|-------------------|---------------|--------|----------------|
| ChatGPT (GPT) | ✅ Rendszerprompt | ✅ OpenAPI Actionök | ✅ API-n keresztül | ✅ o1/o3 modellek |
| Claude (web, Desktop, mobil) | ✅ Playbook-utasítások connectoron keresztül | ✅ MCP-eszközök | ✅ MCP-n keresztül | ✅ Extended thinking |
| Gemini | ✅ Gemek | ⚠️ Csak bővítmények | 📥 Csak olvasható | ✅ Thinking mód |
| Grok | ✅ Projectek | ⚠️ Korlátozott | 📥 Csak olvasható | ✅ Thinking mód |
| Claude Cowork | ✅ Plugin vagy connector | ✅ MCP-eszközök | ✅ MCP-n keresztül | ✅ Beépített |
| Clawdbot | ✅ MCP-konfiguráció | ✅ MCP-eszközök | ✅ Kétirányú | ✅ A háttér-LLM-en keresztül |

---

# 2. rész: Programozott / API-integrációk

Ezek az utasítások olyan fejlesztőknek szólnak, akik playbookokat építenek be az alkalmazásaikba.

---

## Cursor IDE

A Cursor natív MCP-támogatással rendelkező, AI-alapú kódszerkesztő. Egy AgentPlaybooks playbook bekötésével a Cursor AI-agentje hozzáfér a playbookod eszközeihez, erőforrásaihoz és memóriájához.

**Egy kattintással:** [Add hozzá az AgentPlaybooks-fiókodat a Cursorhoz](cursor://anysphere.cursor-deeplink/mcp/install?name=agentplaybooks&config=eyJ0eXBlIjoiaHR0cCIsInVybCI6Imh0dHBzOi8vYWdlbnRwbGF5Ym9va3MuYWkvYXBpL21jcC9tYW5hZ2UifQ%3D%3D), vagy csak egy adott playbookhoz használd a playbook **Integrations** lapján található **Add to Cursor** gombot. A VS Code-hoz ugyanilyen linkek vannak — lásd az [egykattintásos telepítést](/docs/mcp-integration). Az alábbi lépések a kézi utat írják le, API-kulccsal.

### 1. lépés: Az MCP-végpont beszerzése

A playbookod MCP-végpontja:

```
https://apbks.com/api/mcp/YOUR_GUID
```

> **Tipp:** A playbook dashboardjának **Integrations** lapján azonnal másolható konfigurációt találsz a helyes GUID-dal.

### 2. lépés: MCP-konfiguráció hozzáadása

Hozd létre vagy szerkeszd a `.cursor/mcp.json` fájlt a projekt gyökerében (projektszintű beállításhoz) vagy a `~/.cursor/mcp.json` fájlt (globális beállításhoz):

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID"
    }
  }
}
```

**Privát playbookokhoz** adj hozzá hitelesítési fejléceket:

```json
{
  "mcpServers": {
    "apb-my-playbook": {
      "url": "https://apbks.com/api/mcp/YOUR_GUID",
      "headers": {
        "Authorization": "Bearer apb_live_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
      }
    }
  }
}
```

### 3. lépés: A Cursor újraindítása

A konfiguráció mentése után indítsd újra a Cursort, vagy töltsd újra az ablakot. A playbook MCP-eszközei megjelennek a Cursor eszközpaneljén.

### 4. lépés: A kapcsolat ellenőrzése

Amikor a Cursor megjeleníti az elérhető MCP-eszközöket, látnod kell a playbookod beépített eszközeit. A beépített eszközök között van a `list_skills`, `get_skill`, `read_memory`, `write_memory`, `search_memory`, `read_canvas` stb. A skillek a `list_skills` és `get_skill` eszközökkel érhetők el — nem jelennek meg külön eszközként.

### Amit a Cursor a playbookodból kap

| Playbook-összetevő | Cursor-integráció |
|---|---|
| Skillek | A list_skills / get_skill eszközökkel és a Skills erőforráson keresztül érhetők el |
| Personák | Rendszerprompt-kontextus erőforrásokon keresztül |
| Memória | Tartós kulcs-érték tároló (olvasás/írás) |
| Canvas | Strukturált dokumentum-munkaterület |
| Titkok | Szerveroldali hitelesítőadat-proxy |

### Megjegyzések a hitelesítéshez

- **Nyilvános playbookok**: olvasási hozzáféréshez nem kell API-kulcs
- **Privát playbookok**: Playbook API-kulcs szükséges az `Authorization` fejlécben
- **Írási műveletekhez** (memória, canvas) mindig megfelelő jogosultságú API-kulcs kell
- API-kulcsot a playbook dashboardjának **Integrations** lapján generálhatsz

### Hibaelhárítás

- Ellenőrizd, hogy a `.cursor/mcp.json` érvényes JSON-e (nincs záró vessző, helyes az idézőjelezés)
- Ellenőrizd, hogy a GUID egyezik-e a playbookoddal
- Privát playbookoknál ellenőrizd, hogy az API-kulcs `apb_live_` előtaggal kezdődik-e, és nincs-e visszavonva
- Teszteld a végpontot: `curl -s https://apbks.com/api/mcp/YOUR_GUID | head -c 200`

---

## Claude Code (CLI-agent)

A Claude Code az Anthropic agentikus CLI-eszköze programozási feladatokhoz.

### 1. módszer: MCP-konfiguráció használata

A legtisztább integráció az MCP-n (Model Context Protocol) keresztül történik.

#### 1. lépés: Az MCP beállítása

Add hozzá a playbookot, majd lépj be a `/mcp` alatt — a végpont OAuth-ot használ, így nem kell
kulcs:

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/YOUR_GUID
```

Vagy telepítsd a plugint, amely hozzáadja a fiók-connectort (minden playbookot), valamint a
`/agentplaybooks:doctor` és `/agentplaybooks:sync` parancsokat:

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

A csapat által a repositoryban megosztott `.mcp.json` fájlhoz az `apb connect YOUR_GUID --apply`
olyan bejegyzést ír, amely helyette környezeti változóból olvas API-kulcsot —
CI-feladatokhoz és olyan kliensekhez, amelyek nem tudnak böngészős belépést futtatni. A `claude_desktop_config.json`
egy másik alkalmazás fájlja, és csak helyi stdio szervereket fogad el.

#### 2. lépés: A kapcsolat ellenőrzése

```bash
claude mcp list
```

A playbookod eszközeinek és erőforrásainak meg kell jelenniük.

#### 3. lépés: Használat a Claude Code-ban

A Claude Code futtatásakor automatikusan hozzáfér a következőkhöz:
- a playbookod eszközei (a skillekből)
- a playbookod erőforrásai (personák, memória, skillek)

```bash
claude "Use my playbook configuration to review this code"
```

### 2. módszer: Rendszerprompt-fájl

Hozz létre egy `.claude` vagy `CLAUDE.md` fájlt a projektedben:

```markdown
# Project Configuration

## Playbook
This project uses AgentPlaybooks configuration from:
https://apbks.com/api/playbooks/YOUR_GUID

## Persona
[Paste your persona here]

## Skills
[Paste your skills here]

## Guidelines
1. Follow the persona defined above
2. Use skills as your capability reference
3. Check memory at the URL above for context
```

### 3. módszer: Rendszerprompt a parancssorban

```bash
claude --system-prompt "$(curl -s https://apbks.com/api/playbooks/YOUR_GUID?format=markdown)" "Your task here"
```

---

## OpenAI Responses API (GPT-5 / GPT-4.1)

A Responses API az OpenAI új agentikus API-ja, amely támogatja az eszközöket és a többfordulós beszélgetéseket.

### Alapintegráció

```python
import openai
import requests

# Fetch playbook configuration
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = openai.OpenAI()

# Create response with playbook context
response = client.responses.create(
    model="gpt-4.1",  # or gpt-5
    instructions=playbook["system_prompt"],
    input="Your user message here",
    tools=convert_anthropic_to_openai_tools(playbook["tools"]),
    # Enable reasoning for complex tasks
    reasoning={
        "effort": "high"  # low, medium, high
    }
)

print(response.output_text)
```

### Segédfüggvény az eszközök átalakításához

```python
def convert_anthropic_to_openai_tools(anthropic_tools):
    """Convert Anthropic tool format to OpenAI format"""
    openai_tools = []
    for tool in anthropic_tools:
        openai_tools.append({
            "type": "function",
            "function": {
                "name": tool["name"],
                "description": tool["description"],
                "parameters": tool["input_schema"]
            }
        })
    return openai_tools
```

### Memória-visszaírással

```python
import requests

def write_memory(guid, key, value, api_key):
    """Write a memory entry to the playbook"""
    response = requests.put(
        f"https://apbks.com/api/playbooks/{guid}/memory/{key}",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json"
        },
        json={"value": value}
    )
    return response.json()

# Use in your agent loop
write_memory("YOUR_GUID", "last_task", {"summary": "Completed code review"}, "apb_live_xxx")
```

### Teljes agentikus ciklus példa

```python
import openai
import requests
from typing import Generator

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def get_playbook():
    """Fetch current playbook configuration"""
    response = requests.get(
        f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    )
    return response.json()

def run_agent(user_input: str) -> Generator[str, None, None]:
    """Run the agent with playbook configuration"""
    playbook = get_playbook()
    client = openai.OpenAI()
    
    response = client.responses.create(
        model="gpt-4.1",
        instructions=playbook["system_prompt"],
        input=user_input,
        tools=convert_anthropic_to_openai_tools(playbook.get("tools", [])),
        reasoning={"effort": "high"},
        stream=True
    )
    
    for event in response:
        if event.type == "response.output_text.delta":
            yield event.delta

# Usage
for chunk in run_agent("Review this code for security issues"):
    print(chunk, end="", flush=True)
```

---

## Anthropic Claude API

### A Messages API használata eszközökkel

```python
import anthropic
import requests

# Fetch playbook in Anthropic format
playbook_url = "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
playbook = requests.get(playbook_url).json()

client = anthropic.Anthropic()

message = client.messages.create(
    model="claude-sonnet-4-20250514",  # or claude-opus-4
    max_tokens=8192,
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Your message here"}
    ]
)

print(message.content)
```

### Extended Thinkinggel

Összetett érvelési feladatokhoz:

```python
message = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=16000,
    thinking={
        "type": "enabled",
        "budget_tokens": 10000  # Adjust based on complexity
    },
    system=playbook["system_prompt"],
    tools=playbook["tools"],
    messages=[
        {"role": "user", "content": "Analyze this complex problem..."}
    ]
)

# Access thinking process
for block in message.content:
    if block.type == "thinking":
        print("Thinking:", block.thinking)
    elif block.type == "text":
        print("Response:", block.text)
```

### Agentikus ciklus eszközfuttatással

```python
import anthropic
import requests

PLAYBOOK_GUID = "YOUR_GUID"
API_KEY = "apb_live_xxx"

def run_claude_agent(task: str):
    """Run Claude agent with playbook and tool handling"""
    playbook_url = f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=anthropic"
    playbook = requests.get(playbook_url).json()
    
    client = anthropic.Anthropic()
    messages = [{"role": "user", "content": task}]
    
    while True:
        response = client.messages.create(
            model="claude-sonnet-4-20250514",
            max_tokens=8192,
            system=playbook["system_prompt"],
            tools=playbook.get("tools", []),
            messages=messages
        )
        
        # Check for tool use
        tool_use_blocks = [b for b in response.content if b.type == "tool_use"]
        
        if not tool_use_blocks:
            # No more tools, return final response
            return "".join(b.text for b in response.content if b.type == "text")
        
        # Handle tool calls
        messages.append({"role": "assistant", "content": response.content})
        
        tool_results = []
        for tool_use in tool_use_blocks:
            result = execute_tool(tool_use.name, tool_use.input)
            tool_results.append({
                "type": "tool_result",
                "tool_use_id": tool_use.id,
                "content": str(result)
            })
        
        messages.append({"role": "user", "content": tool_results})

def execute_tool(name: str, input_data: dict):
    """Execute a tool - implement based on your playbook's skills"""
    # Example: memory operations
    if name == "read_memory":
        return requests.get(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory"
        ).json()
    elif name == "write_memory":
        return requests.put(
            f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}/memory/{input_data['key']}",
            headers={"Authorization": f"Bearer {API_KEY}"},
            json={"value": input_data["value"]}
        ).json()
    else:
        return {"error": f"Unknown tool: {name}"}
```

---

## xAI Grok API

### Alapintegráció

```python
import requests

GROK_API_KEY = "your_grok_api_key"
PLAYBOOK_GUID = "YOUR_GUID"

# Fetch playbook
playbook = requests.get(
    f"https://apbks.com/api/playbooks/{PLAYBOOK_GUID}?format=markdown"
).text

# Call Grok API
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3",  # or grok-3-thinking
        "messages": [
            {
                "role": "system",
                "content": playbook
            },
            {
                "role": "user",
                "content": "Your message here"
            }
        ],
        "temperature": 0.7
    }
)

print(response.json()["choices"][0]["message"]["content"])
```

### Thinking móddal

```python
response = requests.post(
    "https://api.x.ai/v1/chat/completions",
    headers={
        "Authorization": f"Bearer {GROK_API_KEY}",
        "Content-Type": "application/json"
    },
    json={
        "model": "grok-3-thinking",  # Enable thinking
        "messages": [
            {"role": "system", "content": playbook},
            {"role": "user", "content": "Analyze this complex problem..."}
        ],
        "reasoning_effort": "high"  # low, medium, high
    }
)
```

---

## Google Gemini API

### Alapintegráció

```python
import google.generativeai as genai
import requests

genai.configure(api_key="YOUR_GEMINI_API_KEY")

# Fetch playbook
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=markdown"
).text

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash-thinking-exp",  # With thinking
    system_instruction=playbook
)

response = model.generate_content("Your message here")
print(response.text)
```

### Függvényhívással

```python
import google.generativeai as genai
import requests

# Fetch playbook with tools
playbook = requests.get(
    "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic"
).json()

# Convert to Gemini format
def convert_to_gemini_tools(anthropic_tools):
    tools = []
    for tool in anthropic_tools:
        tools.append({
            "name": tool["name"],
            "description": tool["description"],
            "parameters": tool["input_schema"]
        })
    return tools

model = genai.GenerativeModel(
    model_name="gemini-2.0-flash",
    system_instruction=playbook["system_prompt"],
    tools=convert_to_gemini_tools(playbook.get("tools", []))
)

chat = model.start_chat()
response = chat.send_message("Your message here")
print(response.text)
```

---

## Általános integrációs sablon

Bármely LLM-hez, amely támogatja a rendszerpromptokat:

```python
import requests
from typing import Any

class PlaybookAgent:
    def __init__(self, playbook_guid: str, api_key: str = None):
        self.guid = playbook_guid
        self.api_key = api_key
        self.base_url = "https://apbks.com/api"
    
    def get_playbook(self, format: str = "anthropic") -> dict:
        """Fetch playbook configuration"""
        response = requests.get(
            f"{self.base_url}/playbooks/{self.guid}?format={format}"
        )
        return response.json() if format != "markdown" else {"content": response.text}
    
    def get_system_prompt(self) -> str:
        """Get just the system prompt"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("system_prompt", "")
    
    def get_tools(self) -> list:
        """Get tools in Anthropic format"""
        playbook = self.get_playbook("anthropic")
        return playbook.get("tools", [])
    
    def get_memory(self, key: str = None) -> Any:
        """Read memory entries"""
        url = f"{self.base_url}/playbooks/{self.guid}/memory"
        if key:
            url += f"?key={key}"
        return requests.get(url).json()
    
    def write_memory(self, key: str, value: Any) -> dict:
        """Write a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for write operations")
        
        return requests.put(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json"
            },
            json={"value": value}
        ).json()
    
    def delete_memory(self, key: str) -> dict:
        """Delete a memory entry (requires API key)"""
        if not self.api_key:
            raise ValueError("API key required for delete operations")
        
        return requests.delete(
            f"{self.base_url}/playbooks/{self.guid}/memory/{key}",
            headers={"Authorization": f"Bearer {self.api_key}"}
        ).json()


# Usage example
agent = PlaybookAgent("YOUR_GUID", "apb_live_xxx")

# Get system prompt for any LLM
system_prompt = agent.get_system_prompt()

# Get tools (convert format as needed for your LLM)
tools = agent.get_tools()

# Read/write memory
memories = agent.get_memory()
agent.write_memory("last_session", {"task": "code review", "completed": True})
```

---

## Összehasonlító táblázat: API-integrációk

| Platform | SDK/API | Eszköztámogatás | Thinking/érvelés | Legjobb formátum |
|----------|---------|---------------|-------------------|-------------|
| Cursor IDE | MCP | ✅ MCP-eszközök | ✅ Beépített | `mcp` |
| OpenAI Responses | `openai` | ✅ Függvények | ✅ reasoning.effort | `anthropic` |
| Anthropic Claude | `anthropic` | ✅ Eszközök | ✅ thinking.budget | `anthropic` |
| Google Gemini | `google-generativeai` | ✅ Függvények | ✅ thinking modellek | `anthropic` |
| xAI Grok | REST API | ✅ Függvények | ✅ reasoning_effort | `markdown` |
| Claude Code | MCP | ✅ MCP-eszközök | ✅ Beépített | `mcp` |

---

## Ajánlott beállítások felhasználási esetenként

### Összetett érvelési feladatokhoz

| Platform | Modell | Beállítások |
|----------|-------|----------|
| OpenAI | gpt-4.1 / o3 | `reasoning.effort: "high"` |
| Anthropic | claude-opus-4 | `thinking.budget_tokens: 10000+` |
| Google | gemini-2.0-flash-thinking | Alapértelmezetten bekapcsolt thinking |
| xAI | grok-3-thinking | `reasoning_effort: "high"` |

### Gyors, egyszerű feladatokhoz

| Platform | Modell | Beállítások |
|----------|-------|----------|
| OpenAI | gpt-4.1-mini | `reasoning.effort: "low"` |
| Anthropic | claude-sonnet-4 | Thinking nélkül |
| Google | gemini-2.0-flash | Alapértelmezett |
| xAI | grok-3 | Alapértelmezett |

### Agentikus munkafolyamatokhoz

| Platform | Modell | Ajánlott felállás |
|----------|-------|-------------------|
| OpenAI | gpt-4.1 | Responses API eszközökkel |
| Anthropic | claude-sonnet-4 | Messages API eszközciklussal |
| Claude Code | claude-sonnet-4 | MCP-integráció |
| Google | gemini-2.0-flash | Függvényhívás |

---

## Hibaelhárítás

### Gyakori problémák

**„Playbook not found” hiba**
- Győződj meg róla, hogy a playbookod **Public** beállítású
- Ellenőrizd, hogy a GUID helyes-e
- Ellenőrizd az URL formátumát

**Nem működnek az eszközök**
- Ellenőrizd, hogy a skillek megfelelően vannak-e definiálva a playbookodban
- Ellenőrizd, hogy a format paraméter megfelel-e a platformod elvárásainak
- A legtöbb platformon tesztelj a `?format=anthropic` paraméterrel

**Sikertelen memóriaírás**
- Győződj meg róla, hogy van `memory:write` jogosultságú API-kulcsod
- Ellenőrizd az Authorization fejléc formátumát: `Bearer apb_live_xxx`
- Ellenőrizd, hogy az API-kulcs aktív-e és nem járt-e le

**Sebességkorlátozás**
- Az alkalmazásszintű korlátok tervezettek, az API jelenleg nem garantálja őket
- A `429 Too Many Requests` válaszokat exponenciális visszalépéssel kezeld
- Ahol indokolt, gyorsítótárazd a playbook konfigurációját

### Segítség

- [API-referencia](./api-reference.md) - A végpontok teljes dokumentációja
- [MCP-integráció](./mcp-integration.md) - A Model Context Protocol részletei
- [GitHub Issues](https://github.com/matebenyovszky/agentplaybooks/issues) - Hibák bejelentése


