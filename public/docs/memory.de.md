# Memory

Memory ist ein persistentes, hierarchisches Speichersystem, aus dem KI-Agents lesen und in das sie schreiben können. Es ermöglicht Agents, Kontext über Sitzungen hinweg zu erhalten, komplexe Aufgabenpläne zu verwalten und Informationen zwischen KI-Plattformen zu teilen.

## Nativer Memory-Provider für Hermes

Folgen Sie der [Einrichtungsanleitung für Hermes Memory](./hermes-memory.md) für die direkte Installation,
die Konfiguration, eine Prüfung in der ersten Sitzung und den aktuellen Status im Plugin-Store.

AgentPlaybooks enthält einen nativen Hermes-Provider in
[`packages/hermes-memory`](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory).
Er integriert sich in `hermes memory setup` und die Memory-Einstellungen von Hermes Desktop,
spiegelt explizite Schreibvorgänge in das eingebaute Memory und stellt Werkzeuge zum Lesen, Schreiben und Durchsuchen von Memory,
zum Archivieren, Löschen und für den Verlauf bereit. Verwenden Sie ein separates **privates Playbook pro Profil**.
Geteilte Playbooks sind explizit konfigurierte, schreibgeschützte Quellen.

Der Provider verwendet derzeit die wörtliche Suche dieser API. Er führt keinen semantischen
Abruf durch, lädt keine vollständigen Unterhaltungen hoch und implementiert weder Caching noch Wiederholungsversuche. Die
lokalen MEMORY.md/USER.md von Hermes bleiben aktiv: Das Korrigieren eines gespiegelten Fakts aus der Ferne
schreibt die lokale Kopie nicht um. Korrigieren oder entfernen Sie bei Bedarf beide Kopien.

Ab einem CLI-Release, das den Provider enthält:

```bash
apb memory setup <private-playbook-guid> --target=hermes
apb memory setup <private-playbook-guid> --target=hermes --apply
hermes memory setup
```

Setzen Sie den auf das Playbook beschränkten `AGENTPLAYBOOKS_MEMORY_API_KEY` über die Secret-Einrichtung
von Hermes. Der Provider ist im Hermes-Plugin-Katalog gelistet; die Installation aus einem Source-Checkout und
aus dem Katalog ist in der oben verlinkten Anleitung dokumentiert.

## Memory-Ebenen

Memory verwendet eine dreistufige Hierarchie, die vom menschlichen Gedächtnis inspiriert ist:

| Ebene | Zweck | Standardpriorität |
|------|---------|-----------------|
| **working** | Aktiver Notizblock für aktuelle Aufgaben | Höchste |
| **contextual** | Hintergrundkontext und aktuelle Informationen (Standard) | Mittel |
| **longterm** | Dauerhaftes Wissen und abgeschlossene Arbeit | Niedrigste |

Ebene und Archivstatus sind unabhängig voneinander. Ein aktiver Langzeit-Memory-Eintrag ist weiterhin durchsuchbar; ein archivierter Eintrag ist in der normalen Suche und im Kontext verborgen.

## Memory-Typen

- **flat** (Standard) — Einfache Schlüssel-Wert-Paare für Fakten, Präferenzen und Zustand
- **hierarchical** — Aufgabengraphen mit Eltern-Kind-Beziehungen und Statusverfolgung

## Anwendungsfälle

### Einfaches Memory (flach)

Fakten, Präferenzen und Kontext speichern:

```json
PUT /api/playbooks/:guid/memory/user_profile
{
  "value": {
    "name": "John Smith",
    "role": "Senior Developer",
    "preferences": { "language": "TypeScript" }
  },
  "tier": "contextual",
  "tags": ["profile", "preferences"]
}
```

### Aufgabengraphen (hierarchisch)

Mehrstufige Aufgabenpläne erstellen, an denen Agent-Schwärme parallel arbeiten können:

```json
// Via MCP tool: create_task_graph
{
  "plan_key": "refactor-auth",
  "plan_summary": "Refactor authentication to use JWT",
  "tasks": [
    { "key": "research", "description": "Research JWT best practices" },
    { "key": "implement", "description": "Implement JWT middleware", "depends_on": ["research"] },
    { "key": "test", "description": "Write integration tests", "depends_on": ["implement"] }
  ]
}
```

Jede Aufgabe erhält einen eigenen Memory-Knoten mit Statusverfolgung (`pending` → `running` → `completed`). Wenn alle Kinder abgeschlossen sind, wird das Elternelement automatisch abgeschlossen.

## Memory lesen

### Über die API (Suchen und Auflisten)

```bash
GET /api/playbooks/:guid/memory
GET /api/playbooks/:guid/memory?tier=working
GET /api/playbooks/:guid/memory?memory_type=hierarchical
GET /api/playbooks/:guid/memory?search=coffee&limit=50&offset=0
GET /api/playbooks/:guid/memory?after=2026-09-01T00:00:00Z&before=2026-09-30T23:59:59Z
```

Die Suche umfasst Schlüssel, vollständige JSON-Werte, Beschreibungen und Zusammenfassungen. Sie unterscheidet nicht zwischen Groß- und Kleinschreibung und behandelt den Suchtext wörtlich, einschließlich `%` und `_`. Tag-Filter treffen auf jeden der angefragten Tags zu. Standardmäßig werden die neuesten 100 **aktuellen, nicht archivierten** Einträge zurückgegeben, absteigend nach `memory_at` sortiert; `limit` akzeptiert 1–200 und `offset` ermöglicht Paginierung. `after` und `before` sind inklusive Grenzen für `memory_at` und erfordern einen ISO-Zeitstempel mit Zeitzone. REST schließt Kinder standardmäßig ein; MCP `search_memory` liefert standardmäßig Wurzeleinträge (`include_children: true` schließt Kinder ein).

Die Migration fügt auf beiden Storage-Engines Indizes nach Playbook/Zeit hinzu. Standardmäßige Postgres-Heap-Tabellen erhalten außerdem Trigramm-Suchindizes; OrioleDB verwendet dieselbe wörtliche Suchsemantik mit den unterstützten B-Tree-Filtern, ohne die bestehende Storage-Engine zu ändern.

### Über die API (bestimmter Schlüssel)

```bash
GET /api/playbooks/:guid/memory?key=user_profile
```

Ein direkter Lesezugriff per Schlüssel liefert den aktuellen Eintrag, auch wenn er archiviert ist. Andere Suchen liefern ein Array.

## Memory-Zeit

`memory_at` ist der einzige beschreibbare Memory-Zeitstempel. Geben Sie ihn an, wenn sich der Memory-Eintrag auf einen bestimmten Zeitpunkt bezieht; lassen Sie ihn beim Schreiben eines Werts weg, um den Zeitpunkt des Speicherns zu verwenden. Lesezugriffe geben ihn zurück, und der Editor zeigt ihn in lokaler Zeit an. Reine Archivierungs- und administrative Änderungen behalten ihn bei. Kontext wie Konfidenz, Quelle oder zusätzliche Daten gehört in den JSON-Wert, falls der Agent ihn benötigt.

```json
{
  "value": { "location": "hallway drawer" },
  "memory_at": "2026-09-11T10:21:00+02:00"
}
```

Bestehende Einträge erhalten während der Migration ihr bisheriges `updated_at` als `memory_at`. Der Verlauf beginnt mit dem Anwenden der Migration; früher überschriebene Werte lassen sich nicht wiederherstellen.

## Archiv und Verlauf

Inhaltliche Änderungen speichern die vorherige Version automatisch in derselben Datenbanktransaktion. Das Lesen eines Memory-Eintrags oder das alleinige Ändern seiner Ebene, Priorität oder seines Archivstatus erzeugt keine Revision. Explizite Änderungen an `memory_at` hingegen schon. Der Eintrag behält seine Identität, und der Verlauf ist mit ihm verknüpft.

```text
GET /api/playbooks/:guid/memory?scope=archived&search=drawer
GET /api/playbooks/:guid/memory?scope=all&search=drawer
GET /api/playbooks/:guid/memory?history_key=user_profile
```

- `scope=active` (Standard): aktuelle, nicht archivierte Einträge.
- `scope=archived`: manuell archivierte Einträge **und** vorherige Versionen.
- `scope=all`: beide Gruppen.
- `history_key`: vorherige Versionen eines Eintrags, identifiziert über seinen aktuellen Schlüssel. Nicht mit `key` oder `id` kombinieren.

Suchergebnisse enthalten `memory_id` (den ursprünglichen Eintrag) und `history_id` (null bei einem aktuellen Eintrag, eine Revisions-ID bei einer vorherigen Version). Suchen mit Scope werden nach Memory-Zeit sortiert; der Verlauf pro Eintrag wird nach den Aktualisierungszeiten der gespeicherten Versionen sortiert. Für den Verlauf gelten dieselben Leseberechtigungen des Playbooks wie für das aktuelle Memory. Archivierung ist keine Datenschutzgrenze.

Verwenden Sie die Editor-Aktionen **Archive**, **Memory history** und **Restore this version**, um Einträge zu pflegen. MCP-Clients können ausgewählte Schlüssel mit `archive_memories` archivieren, Versionen mit `get_memory_history` einsehen und eine Version wiederherstellen, indem sie deren Inhalt und ursprüngliches `memory_at` mit `is_archived: false` in den aktuellen Schlüssel schreiben. Dabei wird auch der ersetzte Inhalt als Verlauf gespeichert. `promote_memory` stellt die Sichtbarkeit wieder her, ohne den Inhalt zu ersetzen.

Die Management-API akzeptiert eine reine Archivierungsänderung, ohne dass der Wert erneut gesendet werden muss:

```text
PUT /api/manage/playbooks/:id/memory/:key
{ "is_archived": true }
```

Der öffentliche Schreib-Endpunkt per Schlüssel und MCP `write_memory` erfordern `value`; sie akzeptieren außerdem `is_archived`. Ein endgültiges Löschen entfernt den Eintrag **und seinen Verlauf**. Verwenden Sie die Archivierung, um beides zu behalten.

## Memory schreiben

Schreiben erfordert einen API-Key mit der Berechtigung `memory:write`.

### Einen Wert setzen/aktualisieren

```bash
PUT /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
Content-Type: application/json

{
  "value": { "name": "Updated Name" },
  "tier": "working",
  "priority": 80,
  "tags": ["important"],
  "summary": "Updated user profile",
  "memory_type": "flat",
  "status": null,
  "parent_key": null,
  "metadata": {}
}
```

### Einen Wert löschen

```bash
DELETE /api/playbooks/:guid/memory/:key
Authorization: Bearer apb_live_xxx
```

## MCP-Memory-Werkzeuge

Wenn Sie AgentPlaybooks über MCP verwenden, stehen diese Werkzeuge zur Verfügung:

| Werkzeug | Beschreibung |
|------|-------------|
| `read_memory` | Einen bestimmten Memory-Eintrag per Schlüssel lesen |
| `search_memory` | Nach Text, Tags, Ebene, Typ, Status, Memory-Zeit und Archiv-Scope suchen |
| `get_memory_history` | Die vorherigen Versionen eines aktuellen Schlüssels lesen |
| `write_memory` | Einen Wert mit optionaler Memory-Zeit und optionalem Archivstatus schreiben; vorherigen Inhalt aufbewahren |
| `delete_memory` | Einen Memory-Eintrag und seinen Verlauf endgültig löschen |
| `create_task_graph` | Einen vollständigen Aufgabenplan mit Teilaufgaben erstellen |
| `update_task_status` | Aufgabenstatus aktualisieren (schließt das Elternelement automatisch ab) |
| `consolidate_memories` | Zusammengehörige Memory-Einträge in einem Elternelement zusammenführen |
| `promote_memory` | Auf eine höhere Ebene verschieben oder die Priorität erhöhen |
| `get_memory_context` | Kontextoptimierte Ansicht über alle Ebenen |
| `archive_memories` | Memory-Einträge aus der normalen Suche/dem Kontext ausblenden und auf die Ebene longterm verschieben |
| `get_memory_tree` | Hierarchische Struktur visualisieren |

## Memory-Felder

| Feld | Typ | Standard | Beschreibung |
|-------|------|---------|-------------|
| `key` | string | erforderlich | Eindeutiger Bezeichner |
| `value` | JSON | erforderlich | Gespeicherte Daten |
| `memory_at` | ISO-Zeitstempel mit Zeitzone | Speicherzeitpunkt | Der von diesem Memory-Eintrag repräsentierte Zeitpunkt; wird zurückgegeben und ist durchsuchbar |
| `is_archived` | boolean | false | In Standardsuchen und im Kontext verborgen; für explizite Lesezugriffe aufbewahrt |
| `tags` | string[] | `[]` | Tags zur Kategorisierung |
| `description` | string | null | Menschenlesbare Beschreibung |
| `tier` | working/contextual/longterm | contextual | Ebene in der Memory-Hierarchie |
| `priority` | 1-100 | 50 | Wichtigkeitsrang |
| `parent_key` | string | null | Eltern-Memory-Eintrag für die Hierarchie |
| `summary` | string | null | Kompakte Textzusammenfassung |
| `memory_type` | flat/hierarchical | flat | Strukturtyp des Memory-Eintrags |
| `status` | pending/running/completed/failed/blocked | null | Aufgabenstatus |
| `metadata` | JSON | `{}` | Freiform. Zwei Schlüssel haben eine definierte Form — siehe unten |

### Episodische Memory-Einträge

`metadata` ist Freiform, mit zwei Konventionen, die die Werkzeuge verstehen:

- **`metadata.episode`** — `{ location, task, outcome }`: wo eine Episode stattfand und was daraus wurde. *Wann* ist das `memory_at` des Memory-Eintrags. `get_memory_context` filtert nach `location` und `task` sowie nach `after` und `before` für `memory_at` — so ruft ein Agent ab, was er an einem Ort getan hat.
- **`metadata.recording`** — eine Aufzeichnung der Episode in derselben Form, die die `demonstrations` eines Skills verwenden. Wird mit aufgelösten Links zurückgegeben.

```json
{
  "key": "2026-08-20-fire-door-B2",
  "summary": "Opened the B2 fire door on the second attempt.",
  "memory_at": "2026-08-20T14:32:00Z",
  "metadata": {
    "episode": {
      "location": "building-B/floor-2",
      "task": "open-fire-door",
      "outcome": "completed"
    },
    "recording": [{ "provider": "youtube", "ref": "dQw4w9WgXcQ", "role": "reference" }]
  }
}
```

Behalten Sie in jedem Fall die schriftliche Zusammenfassung bei. Sie ist das, was der Volltextindex durchsucht und was ein reiner Text-Agent liest; die Aufzeichnung ist ein Verweis daneben, niemals ein Ersatz. Siehe [Demonstrationen](./demonstrations.md).

## Best Practices

1. **Ebenen bewusst einsetzen** — `working` für aktive Aufgaben, `longterm` für dauerhaftes Wissen; der Archivstatus steuert die Sichtbarkeit
2. **Schlüssel aussagekräftig halten** — `user_profile` statt `data1`
3. **Tags für übergreifende Suchen verwenden** — `["auth", "security"]`
4. **Konsolidieren, wenn der Kontext wächst** — Verwenden Sie `consolidate_memories` zum Zusammenführen
5. **Zusammenfassungen setzen** — Ermöglicht effiziente `get_memory_context`-Ansichten
6. **Aufgabengraphen für komplexe Arbeit verwenden** — `create_task_graph` verwaltet die Struktur
7. **Einträge knapp und umsetzbar halten** — Speichern Sie dauerhafte Fakten, Entscheidungen und nützliche nächste Schritte mit einer kurzen Zusammenfassung. Verlinken Sie auf ausführliche Quellen, statt Transkripte zu kopieren oder bereits gespeicherte Informationen zu wiederholen.
8. **Veraltete Fakten während der Arbeit auffrischen** — Wenn aktuelle Belege einen Memory-Eintrag korrigieren, auf den Sie stoßen, aktualisieren Sie seinen bestehenden Schlüssel mit `write_memory` und frischen Sie seine Zusammenfassung auf. Vermeiden Sie es, ein widersprüchliches Duplikat hinzuzufügen; der vorherige Inhalt bleibt im Verlauf erhalten.
9. **Obsolete Einträge archivieren** — Wenn ein Eintrag nachweislich obsolet oder überholt ist, archivieren Sie seinen konkreten Schlüssel mit `archive_memories`, um ihn aus dem normalen Kontext herauszuhalten und den Verlauf dennoch zu bewahren. Ziehen Sie dies bei routinemäßiger Bereinigung dem endgültigen Löschen vor. Alter allein macht einen Memory-Eintrag nicht obsolet: Bewahren Sie weiterhin gültiges Wissen auf, und kennzeichnen Sie Unsicherheit, wenn Sie einen Fakt nicht verifizieren können. Beschränken Sie diese Pflege auf Memory-Einträge, die für die aktuelle Arbeit relevant sind.

## Sicherheit

- Memory ist bei öffentlichen Playbooks standardmäßig **öffentlich lesbar**
- Memory ist bei nicht öffentlichen Playbooks **privat**
- **Schreiboperationen erfordern immer einen API-Key**
- API-Keys werden vor dem Speichern gehasht
- Keys können granulare Berechtigungen haben
