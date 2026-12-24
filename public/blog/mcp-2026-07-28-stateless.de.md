---
title: AgentPlaybooks spricht jetzt MCP 2026-07-28 — zustandslos, auf jedem Endpunkt
description: Beide MCP-Endpunkte, die lokale Brücke des Claude-Plugins, das stdio-Relay der CLI und die MCP-Föderation sprechen jetzt die zustandslose Revision 2026-07-28, und ältere Clients funktionieren weiter unter derselben URL.
date: 2026-12-15
author: Mate Benyovszky
---

# AgentPlaybooks spricht jetzt MCP 2026-07-28 — zustandslos, auf jedem Endpunkt

Die Revision **2026-07-28** des Model Context Protocol, oft „MCP 2.0“ genannt,
obwohl die Spezifikation selbst keinen solchen Namen verwendet, ist die größte
Änderung an MCP seit seiner Einführung. Sie entfernt den `initialize`-Handshake und die
Sitzungen auf Protokollebene. Jede Anfrage trägt jetzt ihre Protokollversion,
die Identität des Clients und seine Fähigkeiten in `_meta`, und die HTTP-Header
wiederholen sie, damit ein Load Balancer eine Anfrage weiterleiten kann, ohne
ihren Body zu lesen. Ein Client, der wissen will, was ein Server anbietet, ruft
`server/discover` auf.

AgentPlaybooks unterstützt die neue Revision überall, wo es MCP spricht. Clients
für die älteren Revisionen funktionieren unter denselben URLs weiter. Du musst
nichts ändern.

## Was „zwei Epochen“ hier bedeutet

Die Spezifikation nennt die beiden Welten *modern* (2026-07-28) und *legacy*
(2025-11-25 und früher). Ein Server darf beide auf einem Endpunkt bedienen und
wählt danach, wie der Client das Gespräch eröffnet. Genau das tun wir:

- Eine Anfrage mit `_meta["io.modelcontextprotocol/protocolVersion"]` oder eine,
  die mit `server/discover` beginnt, wird zustandslos bedient: keine Sitzung, und
  die Header werden mit dem Body abgeglichen.
- Ein Client, der mit `initialize` beginnt, bekommt den erwarteten Handshake mit
  der neuesten Legacy-Revision, die er angefragt hat.

Die Handler für Tools, Ressourcen und Skills sind für beide gleich. Nur der
Umschlag unterscheidet sich, und eine einzige Stelle im Code ergänzt jede
Antwort um das, was die moderne Revision verlangt.

## Was sich geändert hat, Endpunkt für Endpunkt

**Playbook-Endpunkt (`/api/mcp/<guid>`) und Konto-Endpunkt
(`/api/mcp/manage`).** Beide beantworten `server/discover` mit den unterstützten
Versionen, Fähigkeiten und Anweisungen. In einem modernen Austausch:

- trägt jedes Ergebnis `resultType`;
- tragen Discovery-, List- und Read-Ergebnisse die Cache-Hinweise `ttlMs` und
  `cacheScope`. Als `public` markiert werden Ergebnisse nur bei einem
  öffentlichen Playbook, das ganz ohne Zugangsdaten abgefragt wurde;
- wird eine unbekannte Ressource mit `-32602` gemeldet, wie es die Revision
  verlangt;
- führt eine Abweichung zwischen Headern und Body zu `400` mit `-32020`, und eine
  nicht unterstützte Version zu `400` mit `-32022` samt der Liste der Versionen
  für einen neuen Versuch;
- bekommen `ping`, `initialize` und andere von der Revision entfernte Methoden `404` mit
  `-32601`.

Der Konto-Endpunkt verlangt die Authentifizierung weiterhin vor der Discovery,
denn er ist eine per OAuth geschützte Ressource, und an einem `401` erkennt ein
OAuth-Client, dass er sich anmelden muss. Ein privates Playbook beantwortet die
Discovery weiterhin ohne Schlüssel, denn sein Handshake darf keinen
OAuth-Ablauf starten, der nirgendwohin führt.

**Origin-Prüfung.** Beide Endpunkte lehnen jetzt eine Browser-Anfrage von einer
anderen Website mit `403` ab, in beiden Epochen. Das ist der Schutz des
Transports gegen DNS-Rebinding. Am wichtigsten ist er für eine selbst gehostete
Instanz in einem privaten Netz, die eine Seite im Internet sonst über den
Browser eines Besuchers erreichen könnte. Connectoren, die CLI und Gateways
senden keinen `Origin`-Header und sind nicht betroffen. Eine selbst gehostete
Instanz trägt ihre eigenen Web-Origins in `ALLOWED_ORIGINS` ein.

**MCP-Föderation.** Bindet ein Playbook einen externen MCP-Server an, eröffnet
AgentPlaybooks jetzt in der modernen Epoche. Auf den Handshake fällt es nur
zurück, wenn der Server die Anfrage nicht erkennt, und es merkt sich die Antwort
pro Server. Der Verbindungstest zeigt, welche Epoche geantwortet hat.

**Die lokale Brücke des Claude-Plugins.** In Claude Code bedient die Verbindung
`agentplaybooks-servers` des Plugins jeden AgentPlaybooks-Server, bei dem du
dich mit der CLI angemeldet hast. Sie nimmt jetzt moderne Anfragen von Claude
an. Zu den Servern hin spricht sie mit jedem in dessen eigener Epoche:
zustandslos mit einem aktuellen Server, mit Handshake und Sitzung mit einer
älteren selbst gehosteten Instanz.

**Das stdio-Relay der CLI (`apb mcp stdio`).** Das Relay, das Hermes und andere
stdio-Clients nutzen, übernimmt jetzt die Header für Version, Methode und Name
aus einer modernen Anfrage. Es reicht auch die modernen Ablehnungen mit ihrem
Fehlercode weiter, sodass der Client es erneut versuchen oder zurückfallen kann,
statt einen allgemeinen Fehler zu sehen.

## Was wir eingebaut haben, und was wir weiterhin weglassen

Die Revision bringt außerdem `subscriptions/listen` für Änderungsbenachrichtigungen
und mehrstufige Anfragen, um mitten in einem Aufruf beim Nutzer nachzufragen.
Beides bedienen wir jetzt in der modernen Epoche. Clients der Handshake-Epoche
bleiben unverändert.

Ein modernes `tools/call` mit einem fehlenden Pflichtargument liefert
`resultType: "input_required"` und einen signierten `requestState`, den der
Client beim nächsten Versuch zurückschickt.

`subscriptions/listen` ist ein POST, der einen SSE-Stream öffnet. Der Server
prüft innerhalb des Zeitbudgets der Anfrage auf Änderungen und schließt dann;
Durable Objects gibt es nicht. Gesteuert wird das über `MCP_LISTEN=on|entitled|off`.
Auf dem gehosteten Dienst bleibt listen aus, bis das Konto die
`live_notifications`-Berechtigung hat.

Was wir weiterhin weglassen: es gibt keinen Push über Isolate hinweg — ein
Listen auf Workers sieht nur, was diese Anfrage prüfen kann — und wir öffnen
kein `subscriptions/listen` zu föderierten Upstream-Servern.

## Ausprobieren

```bash
curl -s https://agentplaybooks.ai/api/mcp/YOUR_GUID \
  -H 'Content-Type: application/json' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: server/discover' \
  -d '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{
        "io.modelcontextprotocol/protocolVersion":"2026-07-28",
        "io.modelcontextprotocol/clientCapabilities":{}}}}'
```

Die Details stehen in der [MCP-Integrationsanleitung](/docs/mcp-integration)
unter *Protocol versions*.
