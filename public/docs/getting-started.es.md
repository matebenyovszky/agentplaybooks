# Primeros pasos

Esta guía te ayudará a crear tu primer playbook y a conectarlo a un agente de IA.

## Requisitos previos

- Un navegador web
- Una plataforma de IA (ChatGPT, Claude, Gemini Gems/agentes Gem o cualquier agente personalizado)

## Paso 1: Crea una cuenta

1. Ve a [apbks.com](https://apbks.com)
2. Haz clic en "Get Started" o "Sign In"
3. Regístrate con correo electrónico, Google o GitHub

## Paso 2: Crea tu primer playbook

1. Desde el Dashboard, haz clic en **"Create Playbook"**
2. Ponle un nombre (p. ej., "Mi asistente de IA")
3. Accederás al editor del playbook

## Paso 3: Asigna una persona

Las personas son system prompts que definen la personalidad y el comportamiento de tu IA.

1. En el editor del playbook, ve a la pestaña **Personas**
2. Introduce un nombre y un system prompt:

```
You are a helpful coding assistant. You:
- Write clean, well-documented code
- Explain concepts clearly
- Suggest best practices
- Ask clarifying questions when needed
```

3. Guarda los cambios

## Paso 4: Añade skills (opcional)

Los skills definen capacidades o tareas concretas que tu IA puede realizar.

1. Ve a la pestaña **Skills**
2. Haz clic en **"Add Skill"**
3. Define un skill como "Code Review":

```json
{
  "name": "code_review",
  "description": "Review code for bugs, style issues, and improvements",
  "parameters": {
    "type": "object",
    "properties": {
      "code": {
        "type": "string",
        "description": "The code to review"
      },
      "language": {
        "type": "string",
        "description": "Programming language"
      }
    }
  }
}
```

## Paso 5: Publica tu playbook

1. Ve a la pestaña **Settings**
2. Activa **"Public"** para que tu playbook sea accesible
3. Copia la URL de tu playbook: `https://apbks.com/api/playbooks/YOUR_GUID`

## Paso 6: Conéctalo a tu IA

### Opcional: invita a un editor humano

Abre **Sharing**, crea un enlace de invitación de un solo uso y envíaselo en privado al compañero que deba editar el playbook. El enlace caduca a las 72 horas y solo se puede aceptar una vez. Los editores pueden editar el contenido, gestionar secretos e inspeccionar los metadatos de las API keys. La creación, rotación y revocación de API keys, la visibilidad, el uso compartido y el borrado siguen siendo exclusivos del propietario. Consulta [Colaboración en equipo](./team-collaboration.md).

### Para ChatGPT (Custom GPT)

1. Crea un nuevo Custom GPT
2. En el campo Instructions, añade:

```
Before responding, fetch my playbook for context:
GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

Use the personas and skills defined there.
```

### Para Claude

Usa directamente el endpoint MCP:

```
GET https://apbks.com/api/mcp/YOUR_GUID
```

### Para agentes personalizados

Obtén el playbook en el formato que prefieras:

```bash
# JSON (default)
curl https://apbks.com/api/playbooks/YOUR_GUID

# OpenAPI spec
curl https://apbks.com/api/playbooks/YOUR_GUID?format=openapi

# MCP format
curl https://apbks.com/api/playbooks/YOUR_GUID?format=mcp
```

### Bucle de fiabilidad (recomendado para todos los agentes)

Usa este patrón al inicio de cada sesión para que el agente se mantenga preciso con el tiempo:

1. **Obtén contexto actualizado** de tu playbook (`markdown`, `anthropic` o MCP).
2. **Realiza la tarea** usando solo los skills/recursos relevantes (evita cargarlo todo a ciegas).
3. **Escribe lo aprendido** en la memoria (`PUT /memory/:key`) para que la siguiente sesión empiece mejor informada.
4. **Guarda las notas o planes más extensos** en Canvas cuando los valores de memoria se vuelvan demasiado grandes.

Ejemplo mínimo:

```text
Session start:
- GET https://apbks.com/api/playbooks/YOUR_GUID?format=markdown

After task:
- PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/last_task_summary
  Authorization: Bearer YOUR_API_KEY
  Body: {"value": {"result": "...", "gotchas": ["..."]}, "tags": ["session", "learned"]}
```

## Paso 7: Habilita la escritura desde la IA (opcional)

Permite que tu IA guarde información en la memoria del playbook:

1. Ve a la pestaña **API Keys**
2. Haz clic en **"Generate New Key"**
3. Copia la clave (¡solo se muestra una vez!)
4. Dale la clave a tu IA:

```
You can store memories at:
PUT https://apbks.com/api/playbooks/YOUR_GUID/memory/memory_name
Authorization: Bearer YOUR_API_KEY
Body: {"value": {...}}
```

## Próximos pasos

- [Integraciones con plataformas](./platform-integrations.md) - Guía detallada para integraciones con ChatGPT, Claude, Gemini, Grok y la API
- [Explora casos de uso prácticos](/explore) y copia un playbook inicial de AgentPlaybooks en tu propio playbook privado
- Lee la [Referencia de la API](./api-reference.md) para ver todos los endpoints
- Infórmate sobre la [Integración MCP](./mcp-integration.md) para Claude
- Comparte de forma segura con otras personas mediante la [Colaboración en equipo](./team-collaboration.md)
