# Első lépések

Ez az útmutató segít létrehozni az első playbookodat, és összekötni egy AI-agenttel.

## Előfeltételek

- Egy webböngésző
- Egy AI-platform (ChatGPT, Claude, Gemini Gems/Gem agentek vagy bármilyen egyedi agent)

## 1. lépés: Fiók létrehozása

1. Nyisd meg az [apbks.com](https://apbks.com) oldalt
2. Kattints a "Get Started" vagy a "Sign In" gombra
3. Regisztrálj e-maillel, Google- vagy GitHub-fiókkal

## 2. lépés: Az első playbook létrehozása

1. A Dashboardon kattints a **"Create Playbook"** gombra
2. Adj neki nevet (pl. "My AI Assistant")
3. A rendszer átvisz a Playbook Editorba

## 3. lépés: Persona megadása

A personák olyan rendszerpromptok, amelyek meghatározzák az AI személyiségét és viselkedését.

1. A Playbook Editorban nyisd meg a **Personas** fület
2. Adj meg egy nevet és egy rendszerpromptot:

```
You are a helpful coding assistant. You:
- Write clean, well-documented code
- Explain concepts clearly
- Suggest best practices
- Ask clarifying questions when needed
```

4. Mentsd a változtatásokat

## 4. lépés: Skillek hozzáadása (opcionális)

A skillek konkrét képességeket vagy feladatokat határoznak meg, amelyeket az AI el tud végezni.

1. Nyisd meg a **Skills** fület
2. Kattints az **"Add Skill"** gombra
3. Definiálj egy skillt, például "Code Review" néven:

```json
{
  "name": "code_review",
  "description": "Review code for bugs, style issues, and improvements",
  "parameters": {
    "type": "object",
    "properties": {
      "code": {
        "type": "string",
        "description": "The code to review"
      },
      "language": {
        "type": "string",
        "description": "Programming language"
      }
    }
  }
}
```

## 5. lépés: A playbook közzététele

1. Nyisd meg a **Settings** fület
2. Kapcsold be a **"Public"** beállítást, hogy a playbook elérhető legyen
3. Másold ki a playbook URL-jét: `https://apbks.com/api/playbooks/YOUR_GUID`

## 6. lépés: Összekötés az AI-jal

### Opcionális: emberi szerkesztő meghívása

Nyisd meg a **Sharing** részt, hozz létre egy egyszer használható meghívólinket, és küldd el privátban annak a csapattársnak, akinek szerkesztenie kell a playbookot. A link 72 óra után lejár, és egyszer fogadható el. A szerkesztők módosíthatják a tartalmat, kezelhetik a titkokat, és megtekinthetik az API-kulcsok metaadatait. Az API-kulcsok létrehozása, rotálása és visszavonása, a láthatóság, a megosztás és a törlés továbbra is csak a tulajdonos joga. Lásd: [Csapatmunka](./team-collaboration.md).

### ChatGPT-hez (Custom GPT)

1. Hozz létre egy új Custom GPT-t
2. Az Instructions mezőbe írd be:

```
Before responding, fetch my playbook for context:
GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Use the personas and skills defined there.
```

### Claude-hoz

Használd közvetlenül az MCP-végpontot:

```
GET https://apbks.com/api/mcp/YOUR_GUID
```

### Egyedi agentekhez

Kérd le a playbookot a számodra megfelelő formátumban:

```bash
# JSON (default)
curl https://apbks.com/api/playbooks/YOUR_GUID

# OpenAPI spec
curl https://apbks.com/api/playbooks/YOUR_GUID?format=openapi

# MCP format
curl https://apbks.com/api/playbooks/YOUR_GUID?format=mcp
```

### Megbízhatósági ciklus (minden agentnek ajánlott)

Használd ezt a munkamenet-indítási mintát, hogy az agent idővel is pontos maradjon:

1. **Kérj le friss kontextust** a playbookodból (`markdown`, `anthropic` vagy MCP).
2. **Végezd el a feladatot** csak a releváns skillekkel/erőforrásokkal (ne tölts be vakon mindent).
3. **Írd vissza a tanulságokat** a memóriába (`PUT /memory/:key`), hogy a következő munkamenet okosabban induljon.
4. **A nagyobb jegyzeteket/terveket** a Canvasban tárold, ha a memóriaértékek túl nagyok lesznek.

Minimális példa:

```text
Session start:
- GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

After task:
- PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/last_task_summary
  Authorization: Bearer YOUR_API_KEY
  Body: {"value": {"result": "...", "gotchas": ["..."]}, "tags": ["session", "learned"]}
```

## 7. lépés: AI-visszaírás engedélyezése (opcionális)

Engedd, hogy az AI információt tároljon a playbook memóriájában:

1. Nyisd meg az **API Keys** fület
2. Kattints a **"Generate New Key"** gombra
3. Másold ki a kulcsot (csak egyszer jelenik meg!)
4. Add át a kulcsot az AI-nak:

```
You can store memories at:
PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/memory_name
Authorization: Bearer YOUR_API_KEY
Body: {"value": {...}}
```

## Következő lépések

- [Platformintegrációk](./platform-integrations.md) - Részletes útmutató a ChatGPT, Claude, Gemini, Grok és API-integrációkhoz
- [Fedezz fel gyakorlati felhasználási eseteket](/explore), és másolj egy AgentPlaybooks kezdőcsomagot a saját privát playbookodba
- Olvasd el az [API-referenciát](./api-reference.md) az összes végponthoz
- Ismerd meg az [MCP-integrációt](./mcp-integration.md) a Claude-hoz
- Ossz meg biztonságosan emberekkel a [Csapatmunka](./team-collaboration.md) segítségével
