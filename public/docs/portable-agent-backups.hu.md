# Platformközi AI-agent-konfiguráció mentése

Az AgentPlaybooks hordozható munkakészlettel hidalja át a támogatott AI-kódoló agenteket. A CLI az `apb doctor` paranccsal auditálja a helyi konfigurációt, az `apb sync` paranccsal egységesíti, az `apb push` futtatásakor pedig változtathatatlan, privát mentési verziót tárol. Másik gépen az `apb pull` visszaállítja ezt a munkakészletet, az `apb sync --target=... --apply` pedig előállítja az egyes kliensek által várt fájlokat.

Ez hasznos **AI-agent-migrációhoz**, **Agent Skills mentéshez**, **egyedi agentek hordozásához** és **MCP-konfiguráció helyreállításához**. Gyakorlati híd a közös konfigurációs modellhez — nem ígéret arra, hogy minden gyártóspecifikus funkció mindenhol azonosan működik.

## Mi kerül a mentésbe?

Minden hordozható pillanatkép tartalmazza:

- A kiválasztott projektutasítás-fájlt `AGENTS.md`-ként és az `agentplaybook.json` manifestet.
- A teljes Agent Skills könyvtárakat, a `SKILL.md`-vel, szkriptekkel, hivatkozásokkal és bináris assetekkel együtt.
- A hordozható egyedi agenteket, a közös promptmezőikkel és a támogatott gyártóspecifikus kiegészítésekkel együtt.
- Az MCP-szerverdefiníciókat és a titok**hivatkozásokat**, például `${DOCS_TOKEN}`; a CLI nem kéri le a vaultban tárolt értékeket.
- Az opcionális hordozható persona fájlt.

A mentés a playbook GUID-ja szerint verziózott, és a tulajdonos számára akkor is elérhető marad, ha a playbook rekordját törölték. A pillanatkép akkor is privát, ha maga a playbook nyilvános. A szerver tárolás előtt ellenőrzi az útvonalakat, az ellenőrzőösszegeket, a fájlszám- és méretkorlátokat, valamint a nyilvánvaló, szövegesen beégetett hitelesítő adatokat. A jelenlegi korlát 1000 fájl, összesen 4 MiB és fájlonként 1 MiB.

Tetszőleges skill-asseteknél a hitelesítőadat-felismerés szükségszerűen heurisztikus. Pusholás előtt nézd át a feltöltési tervet és a skill fájljait; titkot ne tegyél a skill erőforrásai közé.

A `CLAUDE.local.md`, a `settings.local.json`, a jogosultsági beállítások, a hookok, a worktree-k és a tetszőleges alkalmazásadatok szándékosan kimaradnak ebből a hordozható mentésből. Egy hosztolt OpenAPI-federációs szervernek és egy platform fiókszinten kezelt MCP-kapcsolatának lehet, hogy nincs helyi fájlos megfelelője.

## Mentés, ellenőrzés és visszaállítás

```bash
apb doctor . --strict
apb push .                 # review the upload plan
apb push . --apply         # hosted records + private portable snapshot
apb backups PLAYBOOK_GUID  # list backup revision IDs

apb pull PLAYBOOK_GUID ../recovered --apply
apb sync ../recovered --target=claude,cursor,codex,copilot,gemini --apply

# Restore an earlier revision without overwriting different local files:
apb pull PLAYBOOK_GUID ../older --snapshot=SNAPSHOT_ID --apply
```

A `push` nem alkalmaz részleges mentést, ha a definíciók ütköznek. A `pull` létrehozza a hiányzó fájlokat, az eltérő meglévő fájlokat pedig konfliktusként jelzi. Nem írja felül őket csendben. Ha egy playbookot töröltek, a tulajdonosa GUID alapján továbbra is visszaállíthatja a legutóbbi mentést, majd a helyreállított projektet egy új playbookba pusholhatja.

A privát pillanatképek kiegészítik a hosztolt playbook élő skilljeit és MCP-eszközeit. Nem helyettesítik a Git-repódat, és nem mentései a titoktárnak. Az API-kulcsot tartsd biztonságban; a visszaállításhoz ugyanaz a fiók kell.

## Mely agentplatformok támogatottak?

A helyi `sync` adapterek a Claude Code, a Cursor, az OpenAI Codex, a GitHub Copilot, a Gemini CLI, a Google Antigravity, a Grok Bot és a Hermes Agent platformot fedik le. Az Agent Plugins 1.0 import/export külön csomagútvonal a hordozható skillekhez és MCP-szerverekhez. Az egyedi agenteket az AgentPlaybooks kiegészítése hordozza, és a támogatott kliensek natív formátumára alakítja.

A közös mezők platformok között is átvihetők; a csak egy kliensre jellemző mezők ott maradnak meg, ahol ábrázolhatók, a nem támogatott funkciókat pedig jelzi a rendszer. Például a Grok Bot fiókszintű MCP Boxát nem egy projektfájl hozza létre. A visszaállítás után futtatott `apb doctor` megmutatja a megmaradt eltéréseket. A pontos fájlmegfeleltetéseket lásd: [CLI és szerkesztő-pluginok](/docs/cli) és [Platformintegrációk](/docs/platform-integrations).

## Javítja ez az AI-keresőkben való láthatóságot?

Ez az oldal olyan leíró kifejezéseket használ, mint a *platformközi AI-agent-konfiguráció*, a *hordozható Agent Skills*, az *Agent Plugins kompatibilitás* és az *AI-agent mentés és visszaállítás*, hogy az emberek és a keresőrendszerek megérthessék a funkciót. Nincs szükség AEO/GEO trükkre vagy külön, csak AI-nak szóló fájlra; a fő cél a pontos, feltérképezhető és hasznos dokumentáció.
