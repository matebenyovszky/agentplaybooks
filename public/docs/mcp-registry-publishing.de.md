# AgentPlaybooks in der offiziellen MCP Registry veröffentlichen

AgentPlaybooks stellt einen entfernten Streamable-HTTP-MCP-Server bereit unter:

```text
https://agentplaybooks.ai/api/mcp/manage
```

Die Registry-Metadaten liegen im Wurzelverzeichnis des Repositorys als `server.json`. Der
Eintrag verwendet den Custom-Domain-Namespace `ai.agentplaybooks/agentplaybooks` und
wird über eine öffentliche Nachweisdatei authentifiziert, die von `agentplaybooks.ai` ausgeliefert wird.

## Vor dem Veröffentlichen

Deployen Sie den aktuellen `main`-Branch und überprüfen Sie den öffentlichen Endpunkt:

```powershell
$body = @{
  jsonrpc = "2.0"
  id = 1
  method = "initialize"
  params = @{
    protocolVersion = "2025-11-25"
    capabilities = @{}
    clientInfo = @{ name = "registry-check"; version = "1.0.0" }
  }
} | ConvertTo-Json -Depth 5

Invoke-RestMethod `
  -Uri "https://agentplaybooks.ai/api/mcp/manage" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

Die Ausführung von Werkzeugen erfordert einen AgentPlaybooks-User-API-Key im
Header `Authorization: Bearer apb_live_...`. Discovery und Initialisierung
benötigen keinen Key.

## Automatisch veröffentlichen

Der GitHub-Actions-Workflow **Publish MCP Registry** veröffentlicht genau die
`server.json` aus einem veröffentlichten CLI-Tag, nachdem der Workflow **Publish CLI**
erfolgreich war. Er läuft vom geschützten `main` aus; er führt niemals Code aus dem
Release-Tag aus. Der Tag muss auf einen Commit zeigen, der in `main` enthalten ist, die CLI- und
Registry-Versionen müssen übereinstimmen, und die npm-Version muss bereits öffentlich sein.

Der Ed25519-Seed ist als `MCP_REGISTRY_PRIVATE_KEY` in der GitHub-Umgebung
`mcp-registry-publish` gespeichert. Diese Umgebung erlaubt nur geschützte
Branches. Committen, drucken oder hängen Sie den privaten Schlüssel niemals an Build-Artefakte an.
Nur sein öffentlicher Nachweis gehört in die Route `/.well-known/mcp-registry-auth`.

Für ein bestehendes Release starten Sie den Workflow von `main` aus:

```sh
gh workflow run publish-mcp-registry.yml --ref main -f release_tag=cli-v0.8.0
```

Deployen Sie den passenden öffentlichen Nachweis, bevor Sie den Workflow ausführen. Wenn Sie den
Publisher-Schlüssel rotieren, aktualisieren Sie das Umgebungs-Secret und den öffentlichen Nachweis gemeinsam;
der vorherige Schlüssel authentifiziert nicht mehr, sobald der neue Nachweis deployt ist.

Der Workflow prüft das offizielle Publisher-Archiv gegen eine fest hinterlegte Prüfsumme,
authentifiziert sich mit dem Domain-Nachweis, veröffentlicht und verifiziert, dass genau diese Version
aktiv ist. Das erneute Ausführen für eine bereits aktive Version bewirkt nichts. Dadurch wird nichts
in Cursor, OpenAI oder anderen manuell geprüften Plugin-Verzeichnissen veröffentlicht.

Überprüfen Sie das Ergebnis:

```powershell
Invoke-RestMethod "https://registry.modelcontextprotocol.io/v0.1/servers?search=ai.agentplaybooks/agentplaybooks&version=latest"
```

Committen Sie den privaten Schlüssel nicht. Die Nachweisdatei enthält nur den zugehörigen
öffentlichen Schlüssel und kann gefahrlos deployt werden.

## Den versehentlichen historischen latest-Eintrag reparieren

Der frühe `1.0.0`-Eintrag wurde versehentlich veröffentlicht. Wird er als veraltet markiert, bleibt er
für die Auswahl der höchsten Version durch die Registry weiterhin infrage. Nachdem ein aktiver Ersatz
veröffentlicht und verifiziert wurde, kann der manuelle Workflow **Repair MCP Registry latest**
nur diesen historischen Eintrag ausblenden und das Ergebnis verifizieren:

```sh
gh workflow run repair-mcp-registry-latest.yml --ref main -f expected_version=0.8.0
```

Der Workflow prüft, dass der Ersatz aktiv ist und dass `1.0.0` bereits
als veraltet markiert oder gelöscht ist. Er verwendet die geschützte Publisher-Umgebung, führt keinen
Code aus Release-Branches aus, behält den historischen Eintrag mit `include_deleted=true`
und schlägt fehl, sofern `latest` nicht auf das erwartete aktive Release auflöst. Er löscht
weder den Namespace noch eine aktive Version. Das normale Veröffentlichen bleibt im
separaten automatischen Workflow.
