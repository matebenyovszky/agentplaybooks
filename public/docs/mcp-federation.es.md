# Herramientas MCP y OpenAPI federadas

AgentPlaybooks puede guardar una conexión MCP u OpenAPI externa dentro de un playbook y exponerla a través del endpoint MCP en vivo del playbook. Un agente solo configura:

```text
https://agentplaybooks.ai/api/mcp/PLAYBOOK_GUID
```

El endpoint descubre las herramientas upstream, les asigna el espacio de nombres `SERVER_NAME__TOOL` (p. ej. `supabase__execute_sql`; si dos servidores tienen el mismo nombre, ambos reciben un fragmento corto de id) y reenvía las llamadas al upstream correcto. La grafía antigua `ext__SERVER_ID__TOOL` se sigue aceptando en las llamadas. Los recursos MCP usan URI reversibles `mcp-proxy://`.

## Conexiones compatibles

- MCP Streamable HTTP con respuestas JSON o SSE
- Especificaciones OpenAPI 3.x incrustadas en el playbook o cargadas desde `spec_url`
- Autenticación con bearer token y con API key
- OAuth 2.0 client credentials con caché de tokens
- Timeouts configurables de 100 ms a 60 segundos
- Control de acceso opcional con API key del playbook
- Almacenamiento de secretos cifrado con AES-GCM
- Registros de auditoría solo con metadatos (operación, destino, estado, latencia, código de error, request ID)

Se bloquean los destinos privados, loopback, link-local, `.local` e `.internal`. HTTPS es obligatorio salvo que se habilite explícitamente `allow_insecure_http` para desarrollo.

## Empezar desde una plantilla

`GET /api/connections` devuelve un catálogo curado de plantillas de conexión, de
modo que añadir un servicio conocido consiste en elegir un nombre en lugar de
escribir el JSON de transporte desde cero. Filtra con `?category=` u obtén una
sola con `?id=`.

Una plantilla no es una credencial. Cada entrada hace referencia a sus secretos
**por nombre** y espera esos nombres en la pestaña Secrets del playbook — la
misma resolución que usa una llamada federada en tiempo de ejecución. El
endpoint es público porque no contiene nada que proteger.

Cada entrada incluye:

| Campo | Significado |
|---|---|
| `transport_type`, `transport_config` | Listos para pegar, con los *nombres* de los secretos en el bloque de autenticación |
| `secrets[]` | Cada nombre al que hace referencia la configuración, con dónde obtener el valor |
| `placeholders[]` | Valores que debes rellenar primero, como la referencia de un proyecto |
| `requiresConsent` | True cuando la credencial necesita un consentimiento OAuth único |
| `source` | `live-config` si se tomó de un servidor que ya funciona en producción; `provider-docs` en caso contrario |

El catálogo se comprueba en CI contra el resolvedor real: una plantilla no puede
declarar un secreto que la federación nunca buscaría, ni hacer referencia a uno
que olvidó documentar. Eso es lo que evita que los datos se degraden en
silencio.

## Configuración MCP

Selecciona **MCP Servers → Connection → MCP Streamable HTTP**:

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

Guarda el valor sensible en la pestaña **Secrets** del playbook con el nombre al
que hace referencia la configuración — aquí `client_secret` — y se resolverá en
el momento de la llamada. El valor nunca aparece en la configuración de
transporte.

### APIs con ámbito de usuario: `oauth2_refresh_token`

`client_credentials` cubre las APIs de máquina a máquina. Los servicios que
actúan *como un usuario* — Gmail, LinkedIn, X, Facebook — necesitan un token
obtenido con el consentimiento de ese usuario, y el consentimiento requiere una
redirección del navegador y una URL de callback que un playbook no tiene dónde
alojar.

La salida es que el consentimiento es un paso **único**. Obtén un refresh token
por otra vía, guárdalo en el vault y, a partir de ahí, la renovación es un POST
normal que la federación hace por ti:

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

`refresh_token_secret` y `client_secret` son **nombres de secretos**, no
valores; guarda ambos en la pestaña Secrets. Un cliente público que usa PKCE no
tiene client secret — omite `client_secret` y solo se requiere el refresh token.

`client_id`, en cambio, es un **valor literal** y va aquí, no en el vault. No es
un secreto: viaja en la URL de autorización que se abre en el navegador del
usuario, y la especificación OAuth lo trata como público. Cifrarlo supondría
necesitar un `reveal` solo para construir una URL. Este campo es el único lugar
donde vive — la federación lo lee en el momento de la llamada, y
`agentplaybooks auth` lee el mismo campo, así que no hace falta pasarlo en cada
ejecución.

#### Obtener el primer refresh token

La federación renueva un refresh token indefinidamente, pero no puede obtener el
primero: eso requiere un navegador y un destino de redirección, y un Worker no
tiene ninguno de los dos. La CLI lo hace una vez:

```bash
agentplaybooks auth gmail
```

El client id procede del servidor MCP que configuraste más arriba. Pasa
`--client-id=…` (o define `AGENTPLAYBOOKS_OAUTH_CLIENT_ID`) para sobrescribirlo,
o cuando la configuración del servidor todavía lleva el marcador de posición del
catálogo.

Lee la plantilla de `/api/connections` y ejecuta authorization code + PKCE
contra una redirección de loopback en `127.0.0.1`. Lo que **no** hace es
intercambiar el código: envía el código y el verificador a
`POST /api/playbooks/:guid/secrets/oauth-exchange`, y el servidor completa el
intercambio.

Esa división es deliberada. En un intercambio pasan dos credenciales, y ambas
pertenecen al vault: el **client secret** sale con la petición y el **refresh
token** vuelve en la respuesta. Hacerlo en el lado del servidor significa que
ninguno de los dos toca la máquina del desarrollador — la CLI solo llega a tener
el código de autorización y el verificador, que son de un solo uso y de corta
duración.

Guarda primero el client secret en el vault:

```bash
agentplaybooks secrets push GOOGLE_CLIENT_SECRET
agentplaybooks auth gmail
```

Si ejecutas `auth` sin él, te lo indica y nombra el comando — antes de que se
abra el navegador, para que el viaje al proveedor no se desperdicie. Un cliente
PKCE público no tiene secreto y no necesita ninguno.

El refresh token se guarda con el nombre que declara la plantilla, fijado al
host del endpoint de tokens y marcado como no revelable — existe para gastarse
en el lado del servidor, así que nada necesita volver a leerlo. La respuesta del
endpoint incluye el nombre del secreto y si se creó o se rotó, y ningún token.

El endpoint de tokens se lee del catálogo por id de plantilla y **nunca** de la
petición. Una URL de tokens proporcionada por quien llama haría que ese endpoint
entregara el client secret a cualquier dirección que el llamante indicara.

Los access tokens se guardan en caché hasta poco antes de que caduquen. Como
algunos proveedores rotan el refresh token en cada uso, la clave de caché
incluye un digest del token en lugar del token en sí, de modo que un token
renovado no puede leer una entrada obsoleta. Si falta el secreto indicado, el
error lo nombra (`Missing secret:
GMAIL_REFRESH_TOKEN`) en lugar de fallar como un error upstream genérico.

Para autenticación bearer usa `{"type":"bearer","token_secret":"token"}` y guarda `{"token":"..."}`. Para una API key, configura `type`, `header`, `prefix` y `api_key_secret`.

### Cómo se resuelven los nombres de secretos

El nombre en `token_secret`, `api_key_secret` o `client_secret` es una **referencia**, no un valor. En el momento de la llamada se busca por coincidencia exacta de nombre en el vault de Secrets del playbook — el mismo almacén que usan la herramienta `use_secret` y la pestaña Secrets. No hay un segundo lugar donde buscar: existió un almacén por servidor y se eliminó, porque guardaba las credenciales más valiosas de robar con una criptografía más débil que la del vault, sin rotación, caducidad ni registro de auditoría.

Por tanto, una credencial solo necesita existir una vez. Guarda `SEARCH_TOKEN` en la pestaña Secrets, configura `"auth": {"type": "bearer", "token_secret": "SEARCH_TOKEN"}` en cualquier número de servidores, y todos lo resolverán desde el vault — el editor de servidores autocompleta los nombres del vault y muestra de dónde vendrá cada nombre referenciado.

La resolución desde el vault es un uso de tipo proxy: el valor descifrado se inyecta en la petición saliente en el lado del servidor y nunca se devuelve a quien llama, por lo que funciona con independencia del indicador de revelado del secreto — exactamente igual que `use_secret`. Si el secreto del vault declara `allowed_hosts`, esa lista se aplica a cada destino de la configuración de transporte del servidor (`url`, `spec_url`, `base_url`); un secreto fijado a otro lugar queda sin resolver y la llamada falla con `MISSING_SECRET` indicando su nombre, en lugar de enviar la credencial a un destino que su propietario excluyó.

## Configuración OpenAPI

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

Cada `operationId` de OpenAPI se convierte en una herramienta MCP con espacio de nombres. Los parámetros de ruta, de consulta y de cabecera se asignan a partir de los argumentos de la herramienta; los cuerpos de petición JSON usan el argumento `body`.

## Descubrimiento y llamadas

`tools/list` devuelve las herramientas integradas del playbook más las herramientas federadas en vivo. Los skills siguen siendo recursos de instrucciones y se leen con `list_skills` y `get_skill`; no se anuncian como falsas herramientas ejecutables.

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

La exportación OpenAPI generada expone la misma operación en `POST /api/mcp/PLAYBOOK_GUID/tools/TOOL_NAME`.

## Secretos y despliegue

Guarda la credencial en la pestaña **Secrets** del playbook y luego haz referencia a ella por nombre desde la configuración de transporte del servidor (`auth.token_secret`, `auth.api_key_secret`, `auth.client_secret`). No hay un almacén de secretos de MCP aparte ni una clave de cifrado aparte: el vault la guarda, cifrada con AES-256-GCM bajo una clave derivada por propietario, y nunca devuelve el texto en claro. La lista `allowed_hosts` de un secreto, si está definida, se aplica a cada destino que pueda alcanzar la configuración del servidor.

`access: "public"` permite que cualquiera que pueda acceder al playbook público genere llamadas upstream. Tanto si se omite el acceso como con `playbook_api_key`, se requiere una clave de playbook con permiso `tools:call` o `full`.

Los propietarios pueden consultar el historial de llamadas, solo con metadatos, en `GET /api/playbooks/PLAYBOOK_GUID/audit?limit=100` (el anterior `GET /api/mcp/audit/PLAYBOOK_GUID` sigue respondiendo igual) usando su sesión o una API key de usuario con `playbooks:read`.
