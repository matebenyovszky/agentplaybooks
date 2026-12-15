---
title: Integración MCP profunda — AgentPlaybooks se une a Clawdbot
description: Cómo conectar tus AgentPlaybooks con Clawdbot, el popular asistente de IA de código abierto y autoalojado compatible con WhatsApp, Telegram y el protocolo MCP completo.
date: 2026-01-27
author: Mate Benyovszky
---

# Integración MCP profunda: AgentPlaybooks se une a Clawdbot

El panorama de los asistentes de IA acaba de dar un gran vuelco. **Clawdbot**, el asistente personal de IA de código abierto y autoalojado creado por Peter Steinberger, es tendencia en las comunidades de desarrolladores — y con razón. Combina la potencia de Claude, ChatGPT y Gemini con soporte completo del **Model Context Protocol (MCP)**, integración con WhatsApp/Telegram/Discord y control local total.

Hoy nos complace anunciar soporte de primera clase para Clawdbot en **AgentPlaybooks**. Esto significa que ahora puedes impulsar tu Clawdbot con playbooks portátiles y compartibles — con skills, personas y memoria persistente incluidos.

## ¿Qué es Clawdbot?

Clawdbot es un **AI Gateway** que actúa como puente entre las plataformas de mensajería populares y las APIs de grandes modelos de lenguaje. Sus funciones clave incluyen:

- 🔐 **Privacidad autoalojada** — Funciona en tu propio hardware (normalmente un Mac Mini)
- 📱 **Mensajería multiplataforma** — WhatsApp, Telegram, Discord y más
- 🧠 **Memoria persistente** — Recuerda el contexto entre conversaciones
- 🤖 **Mensajería proactiva** — Puede iniciar conversaciones a partir de disparadores
- 🔧 **Soporte MCP completo** — Amplía sus capacidades mediante el Model Context Protocol
- 🌐 **Backend multi-LLM** — Elige Claude, ChatGPT, Gemini o modelos locales

A diferencia de los asistentes de IA en la nube, Clawdbot mantiene tus datos en local y te da control total sobre el comportamiento de la IA.

## Por qué MCP lo cambia todo

El **Model Context Protocol** es un estándar abierto (desarrollado por Anthropic) que permite a los agentes de IA conectarse a herramientas y fuentes de datos externas. Piensa en él como un sistema universal de plugins para la IA.

Con MCP, tu Clawdbot puede:
- Acceder a datos en tiempo real de APIs externas
- Ejecutar herramientas y funciones
- Leer de almacenes de memoria persistente
- Seguir definiciones estructuradas de skills

AgentPlaybooks ofrece un endpoint de servidor MCP totalmente conforme para cada playbook — lo que hace que la integración sea fluida.

## Configurar AgentPlaybooks con Clawdbot

### Paso 1: Crea tu playbook

Primero, crea un playbook en [apbks.com/dashboard](/dashboard) con:

- **Personas** — Define cómo debe comportarse tu asistente
- **Skills** — Qué capacidades debe tener
- **Memoria** — El contexto persistente que debe recordar

### Paso 2: Obtén tu endpoint MCP

Cada playbook público obtiene un endpoint MCP:

```
https://apbks.com/api/mcp/YOUR_GUID
```

### Paso 3: Configura Clawdbot

Añade tu servidor MCP de AgentPlaybooks a la configuración de Clawdbot. En tu `config.yaml`:

```yaml
# Clawdbot config.yaml
llm:
  provider: anthropic  # or openai, google
  model: claude-sonnet-4-20250514

mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    description: My custom AI playbook with skills and memory

messaging:
  whatsapp:
    enabled: true
    phone_number: "+1234567890"
  telegram:
    enabled: true
    bot_token: "your_bot_token"
```

### Paso 4: Verifica la conexión

Inicia Clawdbot y verifica la conexión MCP:

```bash
clawdbot status

# Output should show:
# MCP Servers:
#   ✓ agent-playbook (connected)
#     - Tools: 5 available
#     - Resources: 3 available
```

## Qué obtiene tu Clawdbot

Una vez conectado, Clawdbot hereda todo de tu playbook:

### Herramientas (a partir de skills)

Tus skills se convierten en herramientas invocables. Por ejemplo:

| Skill del playbook | Herramienta de Clawdbot |
|---------------|---------------|
| `search_web` | `search_web(query)` |
| `summarize_text` | `summarize_text(text, length)` |
| `translate_document` | `translate_document(text, target_lang)` |

### Recursos

Clawdbot puede leer los recursos de tu playbook:

```
playbook://YOUR_GUID/personas  → AI personalities
playbook://YOUR_GUID/memory    → Persistent storage
playbook://YOUR_GUID/skills    → Capability definitions
```

### Memoria persistente

La función estrella: **memoria compartida entre plataformas**. Actualiza una entrada de memoria a través de Clawdbot en WhatsApp y estará disponible de inmediato cuando chatees en Telegram o Discord.

```javascript
// Clawdbot automatically syncs memory
await mcp.writeResource("playbook://GUID/memory/user_preferences", {
  timezone: "Europe/Budapest",
  language: "hu",
  notification_style: "brief"
});
```

## Casos de uso reales

### 🏠 Asistente para el hogar inteligente

Usa Clawdbot + AgentPlaybooks para crear un asistente personal para tu casa:

**Skills del playbook:**
- `control_lights` — Interactuar con Home Assistant
- `set_thermostat` — Ajustar la temperatura
- `check_calendar` — Leer los eventos de hoy
- `send_reminder` — Notificaciones push

**Plataformas de mensajería:**
- WhatsApp para los miembros de la familia
- Telegram para comandos rápidos
- Discord para los registros de domótica

### 📊 Bot de inteligencia de negocio

**Skills del playbook:**
- `query_database` — Ejecutar consultas SQL de forma segura
- `generate_chart` — Crear visualizaciones
- `summarize_report` — Condensar documentos largos
- `schedule_meeting` — Reservar huecos en el calendario

**Memoria del playbook:**
- Consultas y resultados recientes
- Preferencias del usuario
- Métricas de uso frecuente

### 🌍 Agente de soporte multilingüe

**Personas del playbook:**
- Persona de soporte en húngaro
- Persona de soporte en inglés
- Persona de soporte en alemán

**Skills:**
- `detect_language` — Detectar automáticamente el idioma del usuario
- `translate_response` — Traducir antes de enviar
- `log_ticket` — Crear tickets de soporte

## Avanzado: sincronización bidireccional de memoria

AgentPlaybooks admite escritura de vuelta mediante API. Configura Clawdbot para que persista recuerdos:

```yaml
mcp_servers:
  - name: agent-playbook
    transport: http
    url: https://apbks.com/api/mcp/YOUR_GUID
    auth:
      type: bearer
      token: apb_live_xxx  # Your AgentPlaybooks API key
    write_enabled: true
```

Ahora Clawdbot puede actualizar la memoria de tu playbook:

```python
# Inside Clawdbot tool execution
def remember_user_preference(key: str, value: any):
    requests.put(
        f"https://apbks.com/api/playbooks/{GUID}/memory/{key}",
        headers={"Authorization": f"Bearer {API_KEY}"},
        json={"value": value}
    )
```

## Playbook de ejemplo listo para Clawdbot

Aquí tienes un JSON de playbook completo que puedes importar:

```json
{
  "name": "Clawdbot Personal Assistant",
  "description": "Multi-platform AI assistant with MCP integration",
  "personas": [
    {
      "name": "Assistant",
      "system_prompt": "You are a helpful personal assistant. You can search the web, manage tasks, and remember user preferences. Always be concise in messaging contexts."
    }
  ],
  "skills": [
    {
      "name": "quick_search",
      "description": "Search the web and return a brief summary suitable for messaging",
      "input_schema": {
        "type": "object",
        "properties": {
          "query": {"type": "string"},
          "max_results": {"type": "integer", "default": 3}
        },
        "required": ["query"]
      }
    },
    {
      "name": "set_reminder",
      "description": "Create a reminder that will be sent via the current messaging platform",
      "input_schema": {
        "type": "object",
        "properties": {
          "message": {"type": "string"},
          "when": {"type": "string", "description": "Natural language time like 'in 2 hours' or 'tomorrow at 9am'"}
        },
        "required": ["message", "when"]
      }
    },
    {
      "name": "manage_task",
      "description": "Add, complete, or list tasks from the personal task list",
      "input_schema": {
        "type": "object",
        "properties": {
          "action": {"type": "string", "enum": ["add", "complete", "list"]},
          "task": {"type": "string"},
          "priority": {"type": "string", "enum": ["low", "medium", "high"]}
        },
        "required": ["action"]
      }
    }
  ],
  "memory": {
    "user_name": "Friend",
    "preferred_language": "en",
    "notification_hours": "09:00-22:00"
  }
}
```

## La ventaja de la privacidad

A diferencia de las soluciones solo en la nube, la combinación Clawdbot + AgentPlaybooks ofrece:

| Característica | IA en la nube | Clawdbot + AgentPlaybooks |
|---------|----------|--------------------------|
| Ubicación de los datos | Servidores del proveedor | Tu máquina local |
| Privacidad de los mensajes | Registrados por el proveedor | Se quedan en el dispositivo |
| Personalización | Limitada | Ilimitada |
| Funcionamiento sin conexión | Ninguno | Completo (con un LLM local) |
| Coste | Tarifas por mensaje | Infraestructura fija |

## Empieza hoy

1. **Instala Clawdbot** — Sigue la [documentación de Clawdbot](https://github.com/steipete/clawdbot)
2. **Crea un playbook** — Diseña tu IA en [apbks.com/dashboard](/dashboard)
3. **Conecta mediante MCP** — Añade el endpoint de tu playbook a la configuración de Clawdbot
4. **Empieza a chatear** — Tu asistente de IA está listo en WhatsApp, Telegram y Discord

---

La combinación de la infraestructura autoalojada de Clawdbot y los playbooks portátiles de AgentPlaybooks crea el stack de asistente de IA definitivo — privado, potente y completamente bajo tu control.

¿Listo para construir el tuyo? [Crea tu playbook →](/dashboard)
