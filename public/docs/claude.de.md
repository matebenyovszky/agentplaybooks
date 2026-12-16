# AgentPlaybooks in Claude

Ihre Playbooks funktionieren in jeder Claude-Oberfläche — claude.ai im Web, Claude
Desktop, Cowork, Claude Code und den mobilen Apps — über einen einzigen
MCP-Endpunkt, der Sie mit Ihrem AgentPlaybooks-Konto anmeldet. Für Claude müssen
Sie keinen API-Key erstellen, kopieren oder rotieren.

Es gibt drei Wege. Wählen Sie danach, was Claude erreichen soll:

| Weg | Erreicht | Funktioniert in | Einrichtung |
|---|---|---|---|
| [**Das AgentPlaybooks-Plugin**](#das-plugin) | Jedes Playbook in Ihrem Konto, dazu einen Skill, der Claude beibringt, sie zu verwenden | Chat, Cowork, Claude Code | Einmal installieren, anmelden |
| [**Ein benutzerdefinierter Connector**](#ein-benutzerdefinierter-connector) | Ein Playbook oder das gesamte Konto | Web, Desktop, Cowork, mobil | URL einfügen, anmelden |
| [**Nur Claude Code**](#claude-code) | Ein Playbook oder das Konto, dazu lokal `doctor` und `sync` | Claude Code | Ein Befehl |

## Das Plugin

Das Plugin bündelt vier Dinge:

- den **AgentPlaybooks-Connector** für den Konto-Endpunkt
  (`https://agentplaybooks.ai/api/mcp/manage`). Jedes Playbook, das Ihnen gehört
  oder das Ihnen freigegeben wurde, ist darüber erreichbar — auch eines, das nach
  der Installation mit Ihnen geteilt wird —, und jeder Werkzeugaufruf nennt das
  Playbook, auf das er zielt;
- einen **Playbooks-Skill**, damit Claude weiß, dass es das richtige Playbook
  nachschlagen, auf Ihre Bitte hin dessen Persona und Anweisungen übernehmen,
  dauerhafte Fakten in dessen Memory ablegen statt sie zu wiederholen und vor
  jeder Änderung an Geteiltem nachfragen soll;
- die **Befehle `/agentplaybooks:doctor` und `/agentplaybooks:sync`** für
  Claude Code, die die Agent-Konfigurationsdateien eines Projekts prüfen und
  synchronisieren;
- in Claude Code eine **lokale Verbindung zu Ihren eigenen Servern**: jeder
  AgentPlaybooks-Server, bei dem Sie sich mit der CLI anmelden, auch einer in
  einem privaten Netzwerk — siehe [Selbst gehostete Instanzen](#selbst-gehostete-instanzen).

**Über claude.ai oder die Desktop-App.**

1. Öffnen Sie [Customize → Plugins](https://claude.ai/customize/plugins).
2. Sobald das Plugin im Verzeichnis von Anthropic gelistet ist, suchen Sie
   **AgentPlaybooks** unter **Discover** und wählen **Add**. Bis dahin — oder bei
   einem Tarif ohne dieses Verzeichnis — wählen Sie **Add → Add marketplace**,
   geben `matebenyovszky/agentplaybooks` ein und fügen daraus **AgentPlaybooks**
   hinzu.
3. Öffnen Sie den Tab **Connectors** des Plugins. Das Hinzufügen eines Plugins
   meldet Sie nirgends an: Wählen Sie **Add**, wenn der Connector *Not added*
   anzeigt, dann **Connect**, und melden Sie sich bei AgentPlaybooks an.

Ein in Ihrem Konto hinzugefügtes Plugin ist im Chat, in Cowork und — beim nächsten
Sitzungsstart — in Claude Code verfügbar. In Team- und Enterprise-Tarifen
entscheidet ein Owner, welche Plugin-Quellen Mitglieder sehen, und fügt den
Connector für die Organisation hinzu, wenn Mitglieder das nicht können.

**Über die Kommandozeile, in Claude Code.**

```text
/plugin marketplace add matebenyovszky/agentplaybooks
/plugin install agentplaybooks@agentplaybooks
```

Führen Sie dann `/mcp` aus, wählen Sie **agentplaybooks-account** und melden Sie
sich an.

Das Plugin enthält bewusst keine ausführbaren Dateien — claude.ai und Cowork
lehnen ein Plugin mit einem `bin/`-Verzeichnis ab —, daher führen seine Befehle
die veröffentlichte CLI über `npx` aus, fixiert auf die Version, mit der das
Plugin veröffentlicht wurde. Für die anderen Befehle der CLI (`connect`, `pull`,
`push`, `backups`) installieren Sie sie aus npm: siehe
[CLI](/docs/cli).

## Ein benutzerdefinierter Connector

Verwenden Sie diesen Weg, um Claude ein bestimmtes Playbook zu geben — sodass
dessen Persona und Anweisungen als eigener Prompt des Servers ankommen — oder wenn
Sie das Plugin nicht möchten.

1. Öffnen Sie [Customize → Connectors](https://claude.ai/customize/connectors) und
   wählen Sie **Add custom connector**. In einem Team- oder Enterprise-Tarif fügt
   ein Owner den Connector unter [Organization settings → Connectors](https://claude.ai/admin-settings/connectors)
   hinzu (**Add → Custom → Web**), und Mitglieder verbinden sich dann mit ihrem
   eigenen Konto. Der Free-Tarif erlaubt einen benutzerdefinierten Connector.
2. Fügen Sie die URL ein:
   - ein Playbook: `https://agentplaybooks.ai/api/mcp/<guid>` — kopieren Sie sie
     aus dem Tab **Integrations** des Playbooks;
   - das gesamte Konto: `https://agentplaybooks.ai/api/mcp/manage`.
3. Lassen Sie OAuth-Client-ID und -Secret leer. Fragt der Dialog, wie
   authentifiziert werden soll, wählen Sie **Sign in now** (in manchen Versionen
   des Dialogs **Always required** genannt); fragt er, wie Claude sich
   identifiziert, wählen Sie **Register automatically**.
4. Wählen Sie **Add**, dann **Connect**, und melden Sie sich bei AgentPlaybooks an.

Ein auf claude.ai hinzugefügter Connector ist auch in Claude Desktop, Cowork und
den mobilen Apps verfügbar. In einem Chat schalten Sie ihn über
**+ → Connectors** ein.

### Was die Anmeldung gewährt

Der Connector handelt als Sie. Er kann lesen und ändern, was Ihr Konto lesen und
ändern kann, in jedem Playbook, das er erreichen kann — nicht mehr. Jedes Werkzeug
gibt an, ob es nur liest: Rein lesende Werkzeuge — auflisten, suchen, abrufen —
laufen ohne Nachfrage, und Claude fragt vor einem Werkzeug nach, das ein Playbook
ändert, das andere Personen möglicherweise mitnutzen, es sei denn, Sie wählen für
dieses Werkzeug **Always allow**. Löschen und das Aufrufen eines verbundenen
Dienstes sind als destruktiv gekennzeichnet.

Secret-Werte erreichen Claude nie. `list_secrets` liefert nur Namen, und
`use_secret` führt die Anfrage aus, wobei der Wert auf dem AgentPlaybooks-Server
injiziert wird.

## Claude Code

Fügen Sie ein Playbook oder das Konto mit einem einzigen Befehl hinzu und melden
Sie sich dann über `/mcp` an:

```bash
claude mcp add --transport http apb-my-playbook https://agentplaybooks.ai/api/mcp/<guid>
```

```bash
claude mcp add --transport http agentplaybooks-account https://agentplaybooks.ai/api/mcp/manage
```

Für eine Konfiguration, die das ganze Team über das Repository teilt, verwenden
Sie stattdessen `apb connect <guid> --apply` oder `apb connect --account --apply`
— siehe [CLI](/docs/cli). Diese Befehle schreiben `.mcp.json`-Einträge, die einen
API-Key aus einer Umgebungsvariable lesen, für Clients und CI-Jobs, die keine
Browser-Anmeldung ausführen können.

## Die Konfigurationsdatei von Claude Desktop funktioniert hierfür nicht

`claude_desktop_config.json` beschreibt nur **lokale** Server: einen `command` und
seine Argumente, die auf Ihrem Rechner gestartet werden. Ein dort eingetragenes
`url` und `headers` werden ignoriert — der Server erscheint nie, und nichts meldet
einen Fehler. Frühere Versionen dieser Dokumentation haben genau das empfohlen.
Verwenden Sie das Plugin oder einen benutzerdefinierten Connector; beides
funktioniert in Claude Desktop.

## Selbst gehostete Instanzen

Ein selbst gehosteter AgentPlaybooks-Server funktioniert genauso, wenn in seinem
Supabase Auth der OAuth-Server aktiviert ist: Fügen Sie
`https://<your-server>/api/mcp/manage` oder `.../api/mcp/<guid>` als
benutzerdefinierten Connector hinzu. Claude verbindet sich von der Infrastruktur
von Anthropic aus, nicht von Ihrem Rechner, daher muss der Server von dort
erreichbar sein — für einen Server in einem privaten Netzwerk sind die
[MCP-Tunnel](https://claude.com/docs/connectors/mcp-tunnels/overview) von Claude
der unterstützte Weg.

In Claude Code erreicht das Plugin Ihre eigenen Server ohne all das. Seine
Verbindung **agentplaybooks-servers** läuft auf Ihrem Rechner und bedient jeden
AgentPlaybooks-Server, für den Sie mit der CLI einen User-API-Key gespeichert
haben — ohne OAuth-Server und für so viele Server, wie Sie sich anmelden:

```bash
npx --yes @agentplaybooks/cli@0.11.1 login --url=https://<your-server>
```

Die CLI nimmt den Key aus `AGENTPLAYBOOKS_API_KEY` oder fragt ihn ab, ohne den
Wert anzuzeigen. Geben Sie den Key lokal ein; fügen Sie ihn nicht in eine
Unterhaltung ein.

Verbinden Sie dann **agentplaybooks-servers** über `/mcp` neu. Bei mehr als einem
Server kennzeichnet `list_playbooks` jedes Playbook mit seinem Server, ein Aufruf,
der eine `playbook_id` nennt, geht an den Server, der dieses Playbook hat, und
`create_playbook` fragt, welcher Server verwendet werden soll. Jeder Key geht nur
an den Server, für den er gespeichert wurde, über HTTPS (oder HTTP zum eigenen
Rechner), und `logout --url=<your-server>` entfernt ihn wieder. Ein Server, dessen
Zertifikat von einer CA außerhalb des Zertifikatsspeichers des Betriebssystems
stammt, benötigt `NODE_EXTRA_CA_CERTS` im `env`-Block von
`~/.claude/settings.json` sowie in dem Terminal, in dem Sie `login` ausführen.

## Fehlerbehebung

- **Der Connector zeigt Connect oder Reconnect statt Connected.** Die Anmeldung
  wurde nicht abgeschlossen. Wählen Sie ihn erneut aus und schließen Sie die
  AgentPlaybooks-Anmeldung in dem sich öffnenden Fenster ab.
- **Es erscheinen keine Werkzeuge.** Öffnen Sie die Seite des Connectors und
  prüfen Sie **Tool permissions**. Ist die Liste leer, trennen Sie die Verbindung
  und verbinden Sie sich erneut.
- **Ein Werkzeugaufruf wird abgelehnt.** Die Ablehnung nennt die fehlende
  Berechtigung oder den Grund — zum Beispiel kann ein Playbook, das als Viewer mit
  Ihnen geteilt wurde, nicht beschrieben werden. Bitten Sie den Eigentümer des
  Playbooks, Ihre Rolle zu ändern.
- **Claude Code meldet, dass der Server eine Authentifizierung benötigt.** Führen
  Sie `/mcp` aus, wählen Sie den Server und wählen Sie **Authenticate**.
