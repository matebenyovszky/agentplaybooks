# Skillek

A skillek strukturált képességdefiníciók, amelyek leírják, mire képes egy AI-agent. Az [Anthropic skillstruktúra](https://docs.anthropic.com/en/docs/agents-and-tools/tool-use) formátumát követik, így kompatibilisek a Claude-dal és más AI-rendszerekkel.

## Mi az a skill?

A skill újrahasznosítható képességdefiníció, amely a következőket tartalmazza:

- **Név** - A skill egyedi azonosítója
- **Leírás** - Mit csinál a skill (az AI ez alapján mérlegel)
- **Definíció** - Strukturált paraméterek és séma (JSON Schema)
- **Példák** - Minta bemenetek/kimenetek, hogy az AI jobban megértse

## Miért érdemes skilleket használni?

1. **Hordozhatóság** - Ugyanaz a skill működik ChatGPT-ben, Claude-ban és egyéni agentekben
2. **Következetesség** - A szabványos formátum megbízható működést biztosít
3. **Újrahasznosíthatóság** - Egyszer hozod létre, mindenhol használod
4. **Közösség** - Böngéssz és vegyél fel skilleket a nyilvános tárból

## A skill felépítése

```json
{
  "name": "search_codebase",
  "description": "Search for code patterns, function definitions, or file contents in the project codebase",
  "definition": {
    "type": "object",
    "properties": {
      "query": {
        "type": "string",
        "description": "The search query or pattern to look for"
      },
      "file_type": {
        "type": "string",
        "description": "Filter by file extension (e.g., 'ts', 'py', 'md')",
        "optional": true
      },
      "max_results": {
        "type": "integer",
        "description": "Maximum number of results to return",
        "default": 10
      }
    },
    "required": ["query"]
  },
  "examples": [
    {
      "input": { "query": "handleSubmit", "file_type": "tsx" },
      "output": "Found 3 matches in src/components/..."
    }
  ]
}
```

## Bemutatók

Egy skill hivatkozhat olyan felvételekre, amelyeken őt magát hajtják végre; ezeket a `SKILL.md` frontmatterjében, a `demonstrations:` kulcs alatt kell megadni. Egy olyan robotikai alapmodellnél, amely egy vagy néhány bemutatóból tanul meg egy feladatot, ez a skill végrehajtható magja, nem pedig mellékes illusztráció — és a lista sorrendje a végrehajtás sorrendje.

```yaml
demonstrations:
  - provider: youtube
    ref: dQw4w9WgXcQ
    segments:
      - { start: 134, end: 158, label: grip the handle, comment: from below }
```

A csak szöveget olvasó kliens ugyanezeket a felvételeket időbélyeges listaként kapja meg, így egyik esetben sem vész el semmi. Lásd: [Bemutatók](./demonstrations.md).

## Nagy kódcsomagok

Egy skillhez legfeljebb 25 fájl csatolható, egyenként 256 KB-ig. Ha a kódja ennél nagyobb, ami a robot-skilleknél megszokott, a `SKILL.md` maradjon a playbookban, a kódra pedig a frontmatter `bundle:` blokkja mutasson a Git-tárolójában:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

A `commit` csak teljes hash lehet; ágat, taget vagy rövid hasht a rendszer elutasít, mert ezek az átnézés után is megváltozhatnak. A `path` és a `license` elhagyható. Ha a skill a tároló más részeire is hivatkozik, azokat az `include` alatt kell felsorolni:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r1d-fold-clothes
  include:
    - skills/r1d-sandwich
```

Ha a kód nincs Gitben, például letöltött csomag, lehet nyilvános `https` címen elérhető `.zip` vagy `.tar.gz` is, az SHA-256 értékével:

```yaml
bundle:
  archive: https://example.org/skills/pour-tea.zip
  sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
```

Az [OpenSauce](https://robot-opensauce.com) skilljeire az adott verzió archívumának címével és az OpenSauce által közzétett ellenőrzőösszeggel lehet hivatkozni. A letöltéshez OpenSauce-token kell, amelyet a letöltő parancs az őt futtató gép `OPENSAUCE_TOKEN` változójából olvas ki. A token csak az OpenSauce-hoz kerül, a playbook nem tárolja:

```yaml
bundle:
  archive: https://robot-opensauce.com/api/skills/OS-000104/versions/1.2.0/archive
  sha256: 02ed8f93a543e2e855ad74109a16b071082f28be3a9a0596568bf2ff55d4c270
```

[Saját telepítésen](./self-hosting.md#skill-csomagok) maga az archívum is eltárolható. Az AgentPlaybooks egyik módnál sem korlátozza a fájlok számát, méretét vagy a könyvtármélységet.

A `get_skill` a blokkot linkkel, a letöltő parancsokkal és azzal a könyvtárral együtt adja vissza, ahonnan a `SKILL.md` relatív linkjei indulnak. A Markdown-export ugyanezt mutatja. Az AgentPlaybooks a kódot nem futtatja és nem nézi át, magától pedig semmit nem tölt le: az tölti le, aki a skillt futtatja, és előtte érdemes átnéznie.

Teljes példa: [Unitree R1-7a kezdőcsomag](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort).

## Skillek létrehozása

### A dashboardon

1. Nyisd meg a playbookodat
2. Kattints az **"Add Skill"** gombra
3. Töltsd ki a skill adatait
4. Teszteld példabemenetekkel
5. Mentsd, és ha szeretnéd, tedd közzé a közösségnek

### API-n keresztül

```bash
POST /api/playbooks/:guid/skills
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "name": "my_custom_skill",
  "description": "Does something useful",
  "definition": { ... }
}
```

## Anthropic-kompatibilitás

Az AgentPlaybooks skilljei úgy készültek, hogy közvetlenül kompatibilisek legyenek az Anthropic tool use formátumával:

```python
# Python example with Claude
import anthropic

# Fetch skills from AgentPlaybooks
skills_response = requests.get("https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic")
tools = skills_response.json()["tools"]

# Use with Claude
client = anthropic.Anthropic()
response = client.messages.create(
    model="claude-sonnet-4-20250514",
    max_tokens=1024,
    tools=tools,  # Skills from AgentPlaybooks
    messages=[{"role": "user", "content": "Search for handleSubmit"}]
)
```

## OpenAI GPT-kompatibilitás

A skillek OpenAPI formátumban is exportálhatók a ChatGPT Custom GPT-khez:

```
GET /api/playbooks/:guid?format=openapi
```

Ez egy OpenAPI 3.0 specifikációt ad vissza, amely GPT Actionként használható.

## Kezdj egy munkafolyamattal

Az [Explore](/explore) oldalon gyakorlati felhasználási eseteket és kis, saját kiindulási playbookokat találsz:

- **Projektátadás** — vidd át az ellenőrzött döntéseket és a következő lépéseket egy másik munkamenetbe.
- **Kutatási összefoglaló** — válaszolj meg egy célzott kérdést forrásokkal és kifejezetten megnevezett bizonytalanságokkal.
- **Változás-felülvizsgálat** — vizsgálj meg egy változást, rangsorold a lényeges kockázatokat, és ellenőrizd az eredményt.

Mielőtt projektadatokat adnál hozzá, másold a kiindulási playbookot egy privát playbookba. Skilleket
a playbook dashboardján vehetsz fel vagy importálhatsz, és ott állíthatod be az MCP-kapcsolatokat is. Az Explore
a munkafolyamatokat mutatja be; nem skill- vagy MCP-piactér.

## Bevált gyakorlatok

1. **Világos leírások** - Az AI ez alapján dönti el, mikor használja a skillt
2. **Konkrét paraméterek** - A jól definiált sémák csökkentik a hibákat
3. **Példák** - Adj meg változatos példákat, hogy az AI jobban megértse
4. **Atomi skillek** - Minden skill egy dolgot csináljon jól
5. **Óvatos verziózás** - A sémák módosítása elronthatja a meglévő integrációkat

---

## Claude Coworkerrel kompatibilis skillek

A [Claude Coworker](https://claude.ai/cowork) az Anthropic asztali AI-agentje, amely fájlokat rendszerez, dokumentumokat konvertál és munkafolyamatokat automatizál. Az AgentPlaybooks skilljei MCP-n keresztül közvetlenül működnek a Coworkerrel.

### Fájlrendszerező skill

```json
{
  "name": "organize_files",
  "description": "Organize files in a folder according to rules based on file type, date, and naming patterns",
  "input_schema": {
    "type": "object",
    "properties": {
      "source_folder": {
        "type": "string",
        "description": "Path to folder containing files to organize"
      },
      "rules": {
        "type": "string",
        "description": "Organization rules in natural language (e.g., 'PDFs to Documents/PDFs, images to Photos by month')"
      },
      "dry_run": {
        "type": "boolean",
        "description": "Preview changes without moving files",
        "default": true
      }
    },
    "required": ["source_folder"]
  }
}
```

### Dokumentumformázó skill

```json
{
  "name": "format_document",
  "description": "Convert raw notes or data into formatted documents following company templates",
  "input_schema": {
    "type": "object",
    "properties": {
      "input_path": {
        "type": "string",
        "description": "Path to source document"
      },
      "template": {
        "type": "string",
        "enum": ["meeting_notes", "weekly_report", "project_brief", "custom"],
        "description": "Template to apply"
      },
      "output_format": {
        "type": "string",
        "enum": ["markdown", "html", "pdf"],
        "default": "markdown"
      }
    },
    "required": ["input_path", "template"]
  }
}
```

### Jelentéskészítő skill

```json
{
  "name": "generate_report",
  "description": "Generate structured reports from data files with optional charts and executive summary",
  "input_schema": {
    "type": "object",
    "properties": {
      "data_sources": {
        "type": "array",
        "items": {"type": "string"},
        "description": "Paths to data files (CSV, Excel, JSON)"
      },
      "report_type": {
        "type": "string",
        "enum": ["weekly", "monthly", "quarterly", "custom"]
      },
      "include_charts": {
        "type": "boolean",
        "description": "Include data visualizations",
        "default": true
      },
      "executive_summary": {
        "type": "boolean",
        "description": "Generate executive summary section",
        "default": true
      }
    },
    "required": ["data_sources", "report_type"]
  }
}
```

### Skillek használata a Coworkerrel

Exportáld a playbookod skilljeit a Claude Coworker számára:

```bash
# Export skills in Anthropic format
curl -s "https://apbks.com/api/playbooks/YOUR_GUID?format=anthropic" \
  | jq '.tools' > ~/Documents/CoworkerSkills/my_skills.json
```

Az MCP-kapcsolat a jobb út, mert így a skillek és a memória élők maradnak, nem
egyszeri másolatként kerülnek át. A Cowork a claude.ai-fiókodból olvassa a
pluginokat és a connectorokat: telepítsd az AgentPlaybooks plugint a
[Customize → Plugins](https://claude.ai/customize/plugins) oldalon, vagy vedd fel a
`https://agentplaybooks.ai/api/mcp/YOUR_GUID` címet egyéni connectorként — lásd
[AgentPlaybooks a Claude-ban](/docs/claude). A `claude_desktop_config.json` erre nem
alkalmas: csak helyi stdio szervereket tartalmaz, és az ott megadott `url` hibaüzenet
nélkül figyelmen kívül marad.
