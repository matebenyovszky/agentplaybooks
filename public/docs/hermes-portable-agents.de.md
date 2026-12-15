# AgentPlaybooks Tools für Hermes

![AgentPlaybooks Tools für Hermes](/plugin-catalog/hermes-tools.png)

Das Plugin **AgentPlaybooks Tools** hilft Hermes, Skills und Werkzeuge aus Ihren
Playbooks zu verwenden. Es führt Sie durch das Verbinden gehosteter MCP-Werkzeuge,
einschließlich föderierter MCP- und OpenAPI-Dienste, durch das Einrichten der
Authentifizierung und durch das Synchronisieren privater Skills in das gewählte
Hermes-Profil. Es ergänzt das separate Plugin
[AgentPlaybooks Memory](./hermes-memory.md).

Das Plugin installiert einen Skill, keinen Hintergrunddienst. Es verwendet die
separat installierte `apb`-CLI, um geprüfte Änderungen am gewählten Hermes-Profil
vorzunehmen. Zugangsdaten werden in der Secret-Umgebung dieses Profils oder im
AgentPlaybooks-Vault konfiguriert; das Plugin fordert Sie nie auf, ein Secret in
den Chat einzufügen.

## Installation

Das Paket im Hermes-Katalog heißt `agentplaybooks-tools`:

```bash
hermes plugins install agentplaybooks-tools --no-enable
hermes plugins enable agentplaybooks-tools
npm install -g @agentplaybooks/cli@0.11.0
apb --version
```

Die CLI erfordert Node.js 20 oder neuer. Für ein entferntes Hermes-Gateway
installieren Sie Node.js und `apb` auf dem Host bzw. Container des Gateways. Wenn
Sie diesen Skill in ein entferntes Profil installieren, wird die CLI weder auf
Ihrem Mac noch auf dem Gateway installiert.

## Geführte Einrichtung (CLI 0.8.0)

Führen Sie diese Befehle auf dem Host bzw. Container des Gateways im
Projektverzeichnis aus. `--profile=work` wählt ein benanntes Profil unterhalb des
Installationsverzeichnisses; `--hermes-home=/path` wählt das
Installationsverzeichnis explizit. Verwenden Sie dieselbe Auswahl für Einrichtung,
Verbindung, Memory-Einrichtung und Diagnose.

```bash
apb login
apb hermes setup <playbook-guid> . --profile=work
apb hermes setup <playbook-guid> . --profile=work --apply
apb hermes doctor <playbook-guid> . --profile=work --check
```

Die Vorschau prüft Node.js, Hermes, die Berechtigungen am Ziel und das
Vorhandensein der Zugangsdaten und listet dann die wiederherzustellenden
Playbook-Dateien und die zusammenzuführende Profilkonfiguration auf. Die
Wiederherstellung umfasst vollständige Skill-Bäume und ihre mitgebrachten
Ressourcen. Gehostete MCP-/OpenAPI-Definitionen bleiben hinter dem einzigen
MCP-Endpunkt des Playbooks. Bestehende Konflikte stoppen die gesamte Einrichtung.
Gehostete Werkzeuge verwenden eine einzige Playbook-MCP-Verbindung; die Keys der
Upstream-Dienste bleiben im AgentPlaybooks-Vault.

Die Standardverbindung referenziert `APBKS_KEY_AGENTPLAYBOOKS`. Konfigurieren Sie
einen auf das Playbook beschränkten Key in der Secret-Umgebung des gewählten
Profils; `apb login` authentifiziert die Skill-Downloads separat mit Ihrem
Konto-Key. `--tools-only` überspringt die Wiederherstellung der Dateien und die
Kontoanmeldung. Keys werden nie in die Konfiguration kopiert.

`--apply` überprüft die MCP-Initialisierung und die Werkzeugliste mit der
Key-Umgebung dieses Prozesses, ohne ein Werkzeug aufzurufen. Ein fehlender oder
abgelehnter Key führt zu Exit-Code 2, auch wenn die Dateien installiert wurden:
Konfigurieren Sie den Key, starten Sie das Gateway neu und führen Sie
`doctor --check` aus dieser Umgebung erneut aus. Eine in der `.env` des Profils
deklarierte Variable wird separat gemeldet; sie beweist nicht, dass das laufende
Gateway sie geladen hat. `doctor` ohne `--check` führt keine Netzwerkaufrufe aus.

## Die Werkzeuge eines Playbooks verbinden

Authentifizieren Sie die CLI und zeigen Sie dann eine bereichsbezogene Verbindung
als Vorschau an:

```bash
apb login
apb connect <playbook-guid> --target=hermes
```

Prüfen Sie den Plan. Er zeigt den Namen der Umgebungsvariable für den benötigten,
auf das Playbook beschränkten API-Key. Fügen Sie dieses Secret dem gewählten
Hermes-Profil hinzu und wenden Sie dann die Verbindung an:

```bash
apb connect <playbook-guid> --target=hermes --apply
```

Die Verbindung stellt die gehosteten MCP-Werkzeuge des Playbooks bereit,
einschließlich konfigurierter föderierter MCP- und OpenAPI-Dienste. Die
Zugangsdaten der Upstream-Dienste bleiben im AgentPlaybooks-Vault; Hermes erhält
Zugriff auf die Werkzeuge, ohne dass die Secret-Werte der Upstream-Dienste in
seine Konfiguration kopiert werden.

## Private Skills hinzufügen

Ziehen Sie die geprüften Skill-Dateien in das Projekt und synchronisieren Sie sie
mit Hermes:

```bash
apb pull <playbook-guid> .
apb pull <playbook-guid> . --apply
apb sync . --target=hermes
apb sync . --target=hermes --apply
```

Jeder Befehl ohne `--apply` zeigt seine Änderungen als Vorschau an. Prüfen Sie den
Plan, bevor Sie ihn anwenden. Öffentliche Skills lassen sich auch direkt über die
`/.well-known/skills/`-URL eines Playbooks installieren.

Details zur CLI und zu den Geltungsbereichen der Authentifizierung finden Sie im
[CLI-Leitfaden](./cli.md) und im [Hermes-Memory-Leitfaden](./hermes-memory.md).

## Hermes-Verbindungen ohne HTTP-Datenverkehr im Leerlauf

CLI 0.8.1 erstellt Hermes-Verbindungen über `apb mcp stdio`. Hermes kommuniziert
mit diesem lokalen Prozess über stdin/stdout; das Relay kontaktiert den
JSON-MCP-Endpunkt von AgentPlaybooks nur bei tatsächlichen Anfragen. Lokale
`ping`-Anfragen erreichen den gehosteten Server nie. Es gibt kein
Netzwerk-Keepalive, kein Polling und keine automatischen Wiederholungen.
Keys stammen aus der Umgebung des gewählten Profils, nie aus Befehlsargumenten.

Bestehende direkte HTTP-Einträge werden als Konflikte gemeldet und nicht
stillschweigend ersetzt. Für die Migration sichern Sie die Profilkonfiguration und
ersetzen nur den gewählten Eintrag durch die geprüfte stdio-Definition aus
`apb connect --target=hermes`. Behalten Sie seine Zugangsdatenvariable und seinen
Endpunkt bei. Starten Sie das Gateway bzw. Dashboard nach der Migration neu.
Setzen Sie nicht HTTP-`keepalive_interval: 0`: Hermes 0.22.5 hebt diesen Wert auf
fünf Sekunden an.
