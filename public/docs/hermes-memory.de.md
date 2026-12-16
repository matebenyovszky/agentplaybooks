# Hermes-Memory-Provider

![Plugin-Karte von AgentPlaybooks Hermes Memory](/plugin-catalog/hermes-memory.png)

AgentPlaybooks lässt sich in Hermes Agent als nativer Memory-Provider auswählen.
Es speichert dauerhafte Fakten in einem privaten Playbook, stellt sie über
Sitzungen hinweg bereit und ermöglicht es Ihnen, sie in AgentPlaybooks
einzusehen, zu korrigieren, zu archivieren oder zu löschen.
Für Playbook-Skills, MCP- und OpenAPI-Werkzeuge sowie die Authentifizierung in
Hermes siehe das separate [Plugin AgentPlaybooks Tools](./hermes-portable-agents.md).

## Installieren und konfigurieren

Verwenden Sie Hermes **0.22.4 oder neuer**. Die Kompatibilität wird gegen die
Upstream-Revision getestet, die in unserem [Kompatibilitäts-Workflow](https://github.com/matebenyovszky/agentplaybooks/blob/main/.github/workflows/hermes-memory.yml) fixiert ist.

1. Erstellen Sie in AgentPlaybooks ein **privates Playbook für dieses Hermes-Profil**.
2. Erstellen Sie im Tab **Integrations** dieses Playbooks einen auf das Playbook
   beschränkten API-Key mit den Berechtigungen `memory:read` und `memory:write`.
   Die Rolle **Coworker** enthält beide. Ein Kontoverwaltungs-Key ersetzt keinen
   Playbook-Key.
3. Installieren Sie das Plugin in das vorgesehene Hermes-Profil:

```bash
hermes plugins install agentplaybooks-memory
hermes memory setup
hermes memory status
```

Wählen Sie im Einrichtungsassistenten **agentplaybooks-memory** aus und geben Sie
die GUID des privaten Playbooks, den API-Key und die Dienst-URL ein (Standard
`https://agentplaybooks.ai`). Hermes Desktop zeigt außerdem die nativen
Memory-Einstellungen des Providers an. Die Konfiguration liegt in
`$HERMES_HOME/agentplaybooks/config.json`; der Schlüssel gehört als
`AGENTPLAYBOOKS_MEMORY_API_KEY` in den Secret-Speicher des Hermes-Profils, nicht in
diese JSON-Datei.
Bei mehreren Profilen wählen Sie das vorgesehene Profil mit `HERMES_HOME` aus,
bevor Sie das Plugin installieren und konfigurieren. Der Katalogeintrag fixiert
den geprüften Quell-Commit. Die direkte Installation aus dem Repository
funktioniert ebenfalls mit
`hermes plugins install matebenyovszky/agentplaybooks/packages/hermes-memory/agentplaybooks`;
diesen Weg können Sie mit `--ref <full-commit-sha>` fixieren.

**Status im Plugin-Store, 23. September 2026:**
[Hermes hat den Katalogeintrag gemergt](https://github.com/NousResearch/hermes-agent/pull/119450),
und `agentplaybooks-memory` hat eine [Live-Plugin-Seite](https://hermes-agent.nousresearch.com/docs/plugins/agentplaybooks-memory).
Ältere Hermes-Installationen
müssen den Katalog möglicherweise aktualisieren oder ein Update durchführen, um
den neuen Eintrag zu sehen.

### Installation über die AgentPlaybooks-CLI

Installieren Sie CLI 0.11.1, zeigen Sie dann die profilbezogene Einrichtung als
Vorschau an und wenden Sie sie an:

```bash
npm install -g @agentplaybooks/cli@0.11.1
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work
apb memory setup PRIVATE_PLAYBOOK_GUID --target=hermes --profile=work --apply
HERMES_HOME=~/.hermes/profiles/work hermes memory setup
HERMES_HOME=~/.hermes/profiles/work hermes memory status
```

`--hermes-home` wählt das Installationsverzeichnis; `--profile` wählt das darin
benannte Profil. Bestehende abweichende Plugin-Dateien müssen über Hermes
aktualisiert oder explizit abgeglichen werden. Die Einrichtung überschreibt sie
nie und migriert keine bestehende Memory.
Memory 0.3.0 verwendet für gespiegeltes Ersetzen und Entfernen exakt den
`previous_content` von Hermes. Eine mehrdeutige oder fehlende Identität führt zu
einem sicheren Abbruch (fail closed) und erfordert einen Abgleich.

Memory 0.3.1 prüft private Sichtbarkeit und Memory-Zugriff in einer einzigen
authentifizierten API-Anfrage mit `private_check=1`, ohne den erwarteten anonymen
404 älterer Clients. Anfragen werden als `AgentPlaybooks-Hermes-Memory/0.3.1`
gekennzeichnet. Jeder Schreibvorgang prüft Privatsphäre und Zugangsdaten weiterhin
erneut; ältere Server behalten die bisherige Prüfung. Bereits installierte Plugins
und fixierte Katalog-/npm-Pakete benötigen ein Update, um dieses Verhalten zu
nutzen; ein Deployment nur des Servers aktualisiert sie nicht.

## Tägliche Nutzung

Memory 0.4.0 verwendet standardmäßig `recall_mode: explicit`: Nur Aufrufe von
Memory-Werkzeugen führen Suchen aus. Initialisierung und ungenutzte
Prefetch-Callbacks sind offline. Für automatisches Abrufen in jeder Runde setzen
Sie `recall_mode` in den Memory-Provider-Einstellungen auf `automatic`.
Ein Update des installierten Providers ist erforderlich; ein Server-Deployment
ändert das Verhalten des Clients nicht. Starten Sie nach einer Änderung des
Konto-Keys oder des Playbooks das gewählte Hermes-Profil neu, um alte Clients und
den Abrufzustand zu verwerfen.

| Werkzeug | Zweck |
|---|---|
| `apb_memory_search` | Literalen Text suchen oder ohne Abfrage die aktuellen Erinnerungen auflisten |
| `apb_memory_read` | Einen bekannten Schlüssel lesen, auch einen archivierten Eintrag |
| `apb_memory_write` | Einen Schlüssel mit JSON-Wert, Zusammenfassung und Ebene anlegen oder aktualisieren |
| `apb_memory_history` | Frühere Versionen eines Schlüssels einsehen |
| `apb_memory_archive` | Einen Eintrag aus der normalen Suche ausblenden, Inhalt und Verlauf aber behalten |
| `apb_memory_delete` | Einen Eintrag und seinen entfernten Verlauf dauerhaft entfernen |

Für einen ersten Test bitten Sie Hermes, `project_language` mit dem Wert
`{"language":"Hungarian"}` über `apb_memory_write` zu speichern. Starten Sie eine
neue Sitzung und bitten Sie Hermes, diesen Schlüssel zu lesen. Korrigieren Sie
den Wert im AgentPlaybooks-Editor, bitten Sie Hermes dann, ihn erneut zu lesen und
seinen Verlauf einzusehen. Archivieren Sie den Testeintrag, prüfen Sie, dass die
normale Suche ihn ausschließt, und löschen Sie ihn, wenn Sie fertig sind.

Der Provider spiegelt außerdem neue erfolgreiche, explizite Schreibvorgänge über
das eingebaute Memory-Werkzeug von Hermes. Hinzufügen, Ersetzen und Entfernen
werden unterstützt; beim Ersetzen bleiben der Schlüssel des entfernten Eintrags
und sein Verlauf erhalten. Schreibvorgänge tragen Metadaten zu Agent, Sitzung,
Autor, Plattform und Quelle. Nur Kontexte des primären Agents schreiben.

Die lokalen Dateien `MEMORY.md` und `USER.md` von Hermes bleiben aktiv. **Eine
entfernte Korrektur schreibt keine lokale Kopie um.** Wurde ein Fakt aus der
lokalen Memory gespiegelt, korrigieren oder entfernen Sie ihn auch dort.
Dauerhaftes Vergessen erfordert das Entfernen beider Kopien; Archivieren behält
die Information.

## Profilgrenzen und geteiltes Wissen

Verwenden Sie ein privates Memory-Playbook pro Profil. Alle, die dieses Profil
verwenden können, teilen seine Memory, auch Teilnehmende, die sein
Messaging-Gateway nutzen. Autor-Metadaten halten die Herkunft fest; sie schaffen
keine Zugriffsbeschränkungen pro Person. Verwenden Sie getrennte Profile und
private Playbooks, wenn Benutzer isolierte Erinnerungen benötigen.

Das optionale `shared_playbooks` in der Einrichtung akzeptiert kommagetrennte
Playbook-GUIDs. Diese Quellen sind schreibgeschützt und werden über das Argument
`source` eines Werkzeugs ausgewählt; das automatische Abrufen durchsucht
persönliche und konfigurierte Team-Playbooks, schreibgeschützte Quellen werden
explizit abgefragt. Das CLI-Äquivalent ist
`--shared=<guid>,<guid>`.

Öffentliche geteilte Quellen benötigen keinen Schlüssel. Für eine private geteilte
Quelle konfigurieren Sie einen separaten schreibgeschützten Schlüssel in der
Secret-Umgebung des Profils:
`AGENTPLAYBOOKS_SHARED_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY`. Der Provider
verwendet den persönlichen Playbook-Key nie für geteilte Quellen.

Persönliche Schreibvorgänge lehnen öffentliche und nicht gelistete Playbooks ab.
Halten Sie das Playbook privat: Wird seine Sichtbarkeit später geändert, werden
die vorhandenen Inhalte gemäß dem Zugriffsmodell des Dienstes offengelegt.
Sichtbarkeitsprüfungen und Schreibvorgänge sind getrennte Anfragen, keine atomare
Sichtbarkeitssperre.

### Team-Memory

Ein Team, das an derselben Sache arbeitet, kann eine **beschreibbare** Memory
teilen: ein privates Playbook für dieses Team. Tragen Sie es in `team_playbooks`
ein (CLI: `--team=<guid>`) und geben Sie dem Profil jedes Mitglieds seinen
Schlüssel als
`AGENTPLAYBOOKS_TEAM_<GUID_WITHOUT_HYPHENS_UPPERCASE>_API_KEY`. Ein auf das
Playbook beschränkter Key mit `memory:read` und `memory:write` funktioniert.

- Schreiben, Archivieren und Löschen erreichen es, wenn `source` auf die
  Team-GUID gesetzt ist. Ohne `source` gehen Schreibvorgänge weiterhin in die
  persönliche Memory.
- Das automatische Abrufen durchsucht die persönliche Memory und bis zu sieben
  konfigurierte Team-Playbooks. Team-Ergebnisse sind mit der Team-GUID
  gekennzeichnet.
- Team-Schreibvorgänge werden abgelehnt, wenn das Playbook öffentlich oder nicht
  gelistet ist, genau wie persönliche. Eine als geteilt eingetragene Quelle bleibt
  schreibgeschützt. Eine GUID, die sowohl als geteilt als auch als Team
  eingetragen ist, zählt als Team.
- Das Spiegeln der eingebauten Memory von Hermes geht immer in die persönliche
  Memory.

Wenn die Sache abgeschlossen ist, archivieren oder löschen Sie das Team-Playbook
und entfernen es aus `team_playbooks`.

## Suche und derzeitige Grenzen

Das optionale automatische Abrufen extrahiert bis zu vier Schlüsselwörter,
durchsucht persönliche und Team-Quellen gleichzeitig (insgesamt bis zu acht
Quellen und acht Suchanfragen, vier Worker, ein Zeitbudget von vier Sekunden)
und ordnet und dedupliziert die Treffer. Es fügt höchstens acht kurze Datensätze
und 8.000 Zeichen ein; verwenden Sie `apb_memory_read` für den vollständigen
Inhalt. Langsame Quellen unterdrücken keine bereits vorliegenden Ergebnisse.
Englische und ungarische Stoppwörter werden gefiltert; dies ist lexikalischer
Abgleich, keine Embeddings und keine morphologische oder semantische Suche. Das
explizite `apb_memory_search` bleibt literal und unverändert.

Das Plugin lädt keine vollständigen Unterhaltungen hoch, extrahiert keine Fakten
automatisch, importiert keine bestehenden lokalen Erinnerungen in großen Mengen
und fügt weder einen Ergebnis-Cache noch eine Offline-Warteschlange oder
automatische Wiederholungen hinzu. Wiederholte automatische Abfragen werden
30 Sekunden lang unterdrückt; 401/403 pausiert authentifizierte Anfragen für
60 Sekunden. Fehlgeschlagene explizite API-Operationen werden gemeldet, statt für
später in eine Warteschlange gestellt zu werden.

Siehe den [Leitfaden zur Memory-API](./memory.md) zu Ebenen, Zeitstempeln,
Verlauf und Archivierung sowie den [Quellcode und die Tests des Providers](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory)
für Implementierungsdetails. Die automatisierten Prüfungen testen den
REST-Vertrag sowie den echten Hermes-Loader, das Desktop-Schema, die
Werkzeuginjektion, die Memory-Write-Hooks und den Profilwechsel gegen einen
lokalen HTTP-Testserver; sie verwenden kein Live-Konto.

## Unnötigen Datenverkehr vermeiden (0.3.2)

Es gibt keinen Polling-Timer. Kurze englische/ungarische Bestätigungen
(einschließlich `köszönöm`, `rendben` und `oké`) überspringen das automatische
Abrufen. Dieselbe Abfrage in derselben Sitzung und mit denselben Quellen wird
30 Sekunden lang unterdrückt; nur ein begrenzter Digest im Arbeitsspeicher wird
aufbewahrt, und kein abgerufener Inhalt wird zwischengespeichert oder erneut
abgespielt. Eine erfolgreiche explizite Memory-Änderung hebt diese Unterdrückung
auf. Explizite Such-/Lesewerkzeuge bleiben immer verfügbar.

Das automatische Abrufen serialisiert die Schlüsselwörter innerhalb jeder Quelle,
während verschiedene Quellen parallel durchsucht werden. Eine fehlgeschlagene
Quelle stoppt sofort und wird 60 Sekunden lang übersprungen, sodass sich ein
Fehler nicht in vier Anfragen auffächert. Andere Quellen laufen weiter.
Das nächste vom Benutzer ausgelöste Abrufen nach diesem Intervall kann es erneut
versuchen; es wird keine Wiederholung im Hintergrund geplant. Die private
Sichtbarkeit wird vor jedem Schreibvorgang weiterhin neu geprüft.
