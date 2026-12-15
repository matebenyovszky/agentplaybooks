# Föderierte MCP- und OpenAPI-Werkzeuge

AgentPlaybooks kann eine externe MCP- oder OpenAPI-Verbindung in einem Playbook speichern und sie über den Live-MCP-Endpunkt des Playbooks bereitstellen. Ein Agent konfiguriert lediglich:

```text
https://agentplaybooks.ai/api/mcp/PLAYBOOK_GUID
```

Der Endpunkt entdeckt Upstream-Werkzeuge, versieht sie mit dem Namensraum `SERVER_NAME__TOOL` (z. B. `supabase__execute_sql`; zwei gleichnamige Server erhalten beide ein kurzes Id-Fragment) und leitet Aufrufe an den richtigen Upstream weiter. Die ältere Schreibweise `ext__SERVER_ID__TOOL` wird bei Aufrufen weiterhin akzeptiert. MCP-Ressourcen verwenden reversible `mcp-proxy://`-URIs.

## Unterstützte Verbindungen

- MCP Streamable HTTP mit JSON- oder SSE-Antworten
- OpenAPI-3.x-Spezifikationen, im Playbook eingebettet oder über `spec_url` geladen
- Authentifizierung per Bearer-Token und API-Key
- OAuth 2.0 Client Credentials mit Token-Caching
- Konfigurierbare Timeouts von 100 ms bis 60 Sekunden
- Optionale Zugriffskontrolle per Playbook-API-Key
- AES-GCM-verschlüsselte Speicherung von Secrets
- Auditlogs nur mit Metadaten (Operation, Ziel, Status, Latenz, Fehlercode, Request-ID)

Private, Loopback-, Link-Local-, `.local`- und `.internal`-Ziele sind gesperrt. HTTPS ist erforderlich, sofern `allow_insecure_http` nicht ausdrücklich für die Entwicklung aktiviert ist.

## Mit einer Vorlage beginnen

`GET /api/connections` liefert einen kuratierten Katalog von Verbindungsvorlagen,
sodass Sie für einen bekannten Dienst nur einen Namen auswählen, statt
Transport-JSON von Grund auf zu schreiben. Filtern Sie mit `?category=` oder
rufen Sie mit `?id=` einen einzelnen Eintrag ab.

Eine Vorlage ist keine Zugangsberechtigung. Jeder Eintrag referenziert seine
Secrets **per Name** und erwartet diese Namen im Secrets-Tab des Playbooks —
dieselbe Auflösung, die ein föderierter Aufruf zur Laufzeit verwendet. Der
Endpunkt ist öffentlich, weil es darin nichts zu schützen gibt.

Jeder Eintrag enthält:

| Feld | Bedeutung |
|---|---|
| `transport_type`, `transport_config` | Direkt einfügbar, mit Secret-*Namen* im Auth-Block |
| `secrets[]` | Jeden Namen, den die Konfiguration referenziert, mit Angabe, woher der Wert stammt |
| `placeholders[]` | Werte, die Sie zuerst ausfüllen müssen, etwa eine Projektreferenz |
| `requiresConsent` | True, wenn die Zugangsdaten eine einmalige OAuth-Zustimmung erfordern |
| `source` | `live-config`, wenn von einem Server übernommen, der bereits in Produktion funktioniert, sonst `provider-docs` |

Der Katalog wird in der CI gegen den echten Resolver geprüft: Eine Vorlage kann
kein Secret deklarieren, das die Federation nie nachschlagen würde, und keines
referenzieren, das sie zu dokumentieren vergessen hat. Das verhindert, dass die
Daten unbemerkt veralten.

## MCP-Konfiguration

Wählen Sie **MCP Servers → Connection → MCP Streamable HTTP**:

```json
{
  "url": "https://research.example.com/mcp",
  "timeout_ms": 15000,
  "access": "playbook_api_key",
  "auth": {
    "type": "oauth2_client_credentials",
    "token_url": "https://research.example.com/oauth/token",
    "client_id": "agentplaybooks",
    "client_secret": "client_secret",
    "scopes": ["tools:read", "tools:call"]
  }
}
```

Speichern Sie den sensiblen Wert im **Secrets**-Tab des Playbooks unter dem
Namen, den die Konfiguration referenziert — hier `client_secret` —, dann wird er
zur Aufrufzeit aufgelöst. Der Wert erscheint nie in der Transportkonfiguration.

### Benutzerbezogene APIs: `oauth2_refresh_token`

`client_credentials` deckt Maschine-zu-Maschine-APIs ab. Dienste, die *als ein
Benutzer* handeln — Gmail, LinkedIn, X, Facebook —, benötigen ein Token, das mit
der Zustimmung dieses Benutzers beschafft wurde, und die Zustimmung erfordert
eine Browser-Weiterleitung und eine Callback-URL, für die ein Playbook keinen
Ort zum Hosten hat.

Der Ausweg besteht darin, dass die Zustimmung ein **einmaliger** Schritt ist.
Beschaffen Sie ein Refresh-Token auf anderem Weg, speichern Sie es im Vault, und
die Erneuerung ist von da an ein gewöhnlicher POST, den die Federation für Sie
ausführt:

```json
{
  "url": "https://gmail.example.com/mcp",
  "auth": {
    "type": "oauth2_refresh_token",
    "token_url": "https://oauth2.googleapis.com/token",
    "client_id": "your-app.apps.googleusercontent.com",
    "client_secret": "GOOGLE_CLIENT_SECRET",
    "refresh_token_secret": "GMAIL_REFRESH_TOKEN"
  }
}
```

`refresh_token_secret` und `client_secret` sind **Secret-Namen**, keine Werte;
speichern Sie beide im Secrets-Tab. Ein öffentlicher Client mit PKCE hat kein
Client-Secret — lassen Sie `client_secret` weg, dann ist nur das Refresh-Token
erforderlich.

`client_id` ist dagegen ein **literaler Wert** und gehört hierher statt in den
Vault. Sie ist kein Secret: Sie steht in der Authorize-URL, die sich im Browser
des Benutzers öffnet, und die OAuth-Spezifikation behandelt sie als öffentlich.
Sie zu verschlüsseln hieße, ein `reveal` zu brauchen, nur um eine URL zu bauen.
Dieses Feld ist der einzige Ort, an dem sie liegt — die Federation liest sie zur
Aufrufzeit, und `agentplaybooks auth` liest dasselbe Feld, sodass sie nicht bei
jedem Lauf übergeben werden muss.

#### Das erste Refresh-Token beschaffen

Die Federation erneuert ein Refresh-Token unbegrenzt, kann aber das erste nicht
beschaffen: Dafür braucht es einen Browser und ein Weiterleitungsziel, und ein
Worker hat keines von beiden. Die CLI erledigt das einmalig:

```bash
agentplaybooks auth gmail
```

Die Client-ID stammt aus dem oben konfigurierten MCP-Server. Übergeben Sie
`--client-id=…` (oder setzen Sie `AGENTPLAYBOOKS_OAUTH_CLIENT_ID`), um sie zu
überschreiben oder wenn die Serverkonfiguration noch den Platzhalter aus dem
Katalog enthält.

Der Befehl liest die Vorlage aus `/api/connections` und führt Authorization Code
+ PKCE gegen eine Loopback-Weiterleitung auf `127.0.0.1` aus. Was er **nicht**
tut, ist den Code einzutauschen: Er sendet den Code und den Verifier an
`POST /api/playbooks/:guid/secrets/oauth-exchange`, und der Server schließt den
Austausch ab.

Diese Aufteilung ist beabsichtigt. Bei einem Austausch laufen zwei Zugangsdaten
durch, und beide gehören in den Vault: Das **Client-Secret** geht mit der Anfrage
hinaus, und das **Refresh-Token** kommt mit der Antwort zurück. Geschieht das
serverseitig, berührt keines von beiden den Rechner des Entwicklers — die CLI hält
immer nur den Autorisierungscode und den Verifier, die einmalig verwendbar und
kurzlebig sind.

Speichern Sie zuerst das Client-Secret im Vault:

```bash
agentplaybooks secrets push GOOGLE_CLIENT_SECRET
agentplaybooks auth gmail
```

Wird `auth` ohne es ausgeführt, weist der Befehl darauf hin und nennt den
nötigen Befehl — bevor sich der Browser öffnet, damit der Weg zum Anbieter nicht
umsonst ist. Ein öffentlicher PKCE-Client hat kein Secret und braucht keines.

Das Refresh-Token wird unter dem Namen gespeichert, den die Vorlage deklariert,
auf den Host des Token-Endpunkts fixiert und als nicht offenlegbar markiert — es
existiert, um serverseitig verbraucht zu werden, daher muss es niemand
zurücklesen. Die Antwort des Endpunkts enthält den Namen des Secrets und die
Angabe, ob es angelegt oder rotiert wurde, aber kein Token.

Der Token-Endpunkt wird anhand der Vorlagen-ID aus dem Katalog gelesen und
**niemals** aus der Anfrage. Eine vom Aufrufer gelieferte Token-URL würde dazu
führen, dass dieser Endpunkt das Client-Secret an jede beliebige Adresse
übergibt, die der Aufrufer nennt.

Access-Tokens werden bis kurz vor ihrem Ablauf zwischengespeichert. Da manche
Anbieter das Refresh-Token bei jeder Verwendung rotieren, enthält der
Cache-Schlüssel einen Digest des Tokens statt des Tokens selbst, sodass ein
erneuertes Token keinen veralteten Eintrag lesen kann. Fehlt das benannte Secret,
nennt der Fehler es (`Missing secret:
GMAIL_REFRESH_TOKEN`), statt als generischer Upstream-Fehler zu scheitern.

Für Bearer-Authentifizierung verwenden Sie `{"type":"bearer","token_secret":"token"}` und speichern `{"token":"..."}`. Für einen API-Key konfigurieren Sie `type`, `header`, `prefix` und `api_key_secret`.

### Wie Secret-Namen aufgelöst werden

Der Name in `token_secret`, `api_key_secret` oder `client_secret` ist eine **Referenz**, kein Wert. Zur Aufrufzeit wird er über den exakten Namen mit dem Secrets-Vault des Playbooks abgeglichen — demselben Speicher, den auch das Werkzeug `use_secret` und der Secrets-Tab verwenden. Eine zweite Stelle zum Nachsehen gibt es nicht: Ein Speicher pro Server existierte einmal und wurde entfernt, weil er gerade die begehrtesten Zugangsdaten unter schwächerer Kryptografie als der Vault hielt, ohne Rotation, Ablauf oder Audit-Trail.

Zugangsdaten müssen daher nur einmal existieren. Speichern Sie `SEARCH_TOKEN` im Secrets-Tab, setzen Sie `"auth": {"type": "bearer", "token_secret": "SEARCH_TOKEN"}` auf beliebig vielen Servern, und alle lösen es aus dem Vault auf — der Server-Editor vervollständigt Vault-Namen automatisch und zeigt an, woher jeder referenzierte Name kommen wird.

Die Auflösung aus dem Vault ist eine Nutzung im Proxy-Stil: Der entschlüsselte Wert wird serverseitig in die ausgehende Anfrage injiziert und nie an den Aufrufer zurückgegeben; sie funktioniert daher unabhängig vom Reveal-Flag des Secrets — genau wie `use_secret`. Deklariert das Vault-Secret `allowed_hosts`, wird diese Liste gegen jedes Ziel in der Transportkonfiguration des Servers durchgesetzt (`url`, `spec_url`, `base_url`); ein anderswo fixiertes Secret bleibt unaufgelöst, und der Aufruf schlägt mit `MISSING_SECRET` unter Nennung des Namens fehl, statt die Zugangsdaten an ein Ziel zu senden, das ihr Eigentümer ausgeschlossen hat.

## OpenAPI-Konfiguration

```json
{
  "spec_url": "https://api.example.com/openapi.json",
  "base_url": "https://api.example.com/v1/",
  "timeout_ms": 10000,
  "access": "playbook_api_key",
  "auth": {
    "type": "api_key",
    "header": "X-API-Key",
    "api_key_secret": "api_key"
  }
}
```

Jede OpenAPI-`operationId` wird zu einem MCP-Werkzeug mit Namensraum. Path-, Query- und Header-Parameter werden aus den Werkzeugargumenten abgebildet; JSON-Request-Bodies verwenden das Argument `body`.

## Entdeckung und Aufrufe

`tools/list` liefert die eingebauten Playbook-Werkzeuge sowie die live föderierten Werkzeuge. Skills bleiben Anleitungsressourcen und werden mit `list_skills` und `get_skill` gelesen; sie werden nicht als unechte ausführbare Werkzeuge angeboten.

```json
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "SERVER_NAME__search",
    "arguments": { "query": "federated MCP" }
  }
}
```

Der generierte OpenAPI-Export stellt dieselbe Operation unter `POST /api/mcp/PLAYBOOK_GUID/tools/TOOL_NAME` bereit.

## Secrets und Bereitstellung

Speichern Sie die Zugangsdaten im **Secrets**-Tab des Playbooks und referenzieren Sie sie dann per Name in der Transportkonfiguration des Servers (`auth.token_secret`, `auth.api_key_secret`, `auth.client_secret`). Es gibt keinen separaten MCP-Secret-Speicher und keinen separaten Verschlüsselungsschlüssel: Der Vault hält den Wert, verschlüsselt mit AES-256-GCM unter einem pro Eigentümer abgeleiteten Schlüssel, und gibt den Klartext nie zurück. Ist für ein Secret eine `allowed_hosts`-Liste gesetzt, wird sie gegen jedes Ziel durchgesetzt, das die Serverkonfiguration erreichen kann.

`access: "public"` erlaubt jedem, der auf das öffentliche Playbook zugreifen kann, Upstream-Aufrufe auszulösen. Fehlt die Zugriffsangabe oder ist `playbook_api_key` gesetzt, ist in beiden Fällen ein Playbook-Key mit der Berechtigung `tools:call` oder `full` erforderlich.

Eigentümer können den Aufrufverlauf (nur Metadaten) unter `GET /api/playbooks/PLAYBOOK_GUID/audit?limit=100` einsehen (der frühere `GET /api/mcp/audit/PLAYBOOK_GUID` antwortet weiterhin gleich), und zwar mit ihrer Sitzung oder einem User-API-Key mit `playbooks:read`.
