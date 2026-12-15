# Publicar AgentPlaybooks en el MCP Registry oficial

AgentPlaybooks expone un servidor MCP remoto con Streamable HTTP en:

```text
https://agentplaybooks.ai/api/mcp/manage
```

Los metadatos del registro se almacenan en la raíz del repositorio como `server.json`. La
entrada usa el espacio de nombres de dominio personalizado `ai.agentplaybooks/agentplaybooks` y
se autentica mediante un archivo de prueba público servido desde `agentplaybooks.ai`.

## Antes de publicar

Despliega la rama `main` actual y verifica el endpoint público:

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

La ejecución de herramientas requiere una user API key de AgentPlaybooks en la cabecera
`Authorization: Bearer apb_live_...`. El descubrimiento y la inicialización no
requieren clave.

## Publicar automáticamente

El flujo de trabajo de GitHub Actions **Publish MCP Registry** publica exactamente el
`server.json` de una etiqueta de CLI publicada después de que el flujo de trabajo **Publish CLI**
termine correctamente. Se ejecuta desde la rama protegida `main`; nunca ejecuta código de la
etiqueta de la versión. La etiqueta debe apuntar a un commit incluido en `main`, las versiones de la CLI y
del registro deben coincidir, y la versión de npm ya debe ser pública.

La semilla Ed25519 se almacena como `MCP_REGISTRY_PRIVATE_KEY` en el entorno de GitHub
`mcp-registry-publish`. Ese entorno solo permite ramas protegidas.
Nunca hagas commit de la clave privada, no la imprimas ni la adjuntes a artefactos de compilación.
Solo su prueba pública pertenece a la ruta `/.well-known/mcp-registry-auth`.

Para una versión existente, lanza el flujo desde `main`:

```sh
gh workflow run publish-mcp-registry.yml --ref main -f release_tag=cli-v0.8.0
```

Despliega la prueba pública correspondiente antes de ejecutar el flujo de trabajo. Al rotar la
clave del publicador, actualiza a la vez el secreto del entorno y la prueba pública;
la clave anterior deja de autenticar una vez desplegada la nueva prueba.

El flujo de trabajo comprueba el archivo oficial del publicador con una suma de comprobación fijada,
se autentica con la prueba de dominio, publica y verifica que la versión exacta
esté activa. Volver a ejecutar una versión que ya está activa no hace nada. Esto no
publica en Cursor, OpenAI ni en otros directorios de plugins con revisión manual.

Verifica el resultado:

```powershell
Invoke-RestMethod "https://registry.modelcontextprotocol.io/v0.1/servers?search=ai.agentplaybooks/agentplaybooks&version=latest"
```

No hagas commit de la clave privada. El archivo de prueba solo contiene la clave pública
correspondiente y es seguro desplegarlo.

## Reparar el registro histórico "latest" accidental

El registro inicial `1.0.0` se publicó por error. Marcarlo como obsoleto lo deja
elegible para la selección de la versión más alta del registro. Después de publicar y
verificar un reemplazo activo, el flujo de trabajo manual **Repair MCP Registry latest**
puede ocultar únicamente ese registro histórico y verificar el resultado:

```sh
gh workflow run repair-mcp-registry-latest.yml --ref main -f expected_version=0.8.0
```

El flujo de trabajo comprueba que el reemplazo esté activo y que `1.0.0` ya esté
marcado como obsoleto o eliminado. Usa el entorno protegido del publicador, no ejecuta código
de ramas de versión, conserva el registro histórico con `include_deleted=true`
y falla a menos que `latest` se resuelva en la versión activa esperada. No
elimina el espacio de nombres ni ninguna versión activa. La publicación normal sigue en el
flujo de trabajo automático independiente.
