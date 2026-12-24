---
title: AgentPlaybooks ya habla MCP 2026-07-28 — sin estado, en todos los endpoints
description: Los dos endpoints MCP, el puente local del plugin de Claude, el relay stdio de la CLI y la federación MCP ya hablan la revisión sin estado 2026-07-28, y los clientes anteriores siguen funcionando en la misma URL.
date: 2026-12-15
author: Mate Benyovszky
---

# AgentPlaybooks ya habla MCP 2026-07-28 — sin estado, en todos los endpoints

La revisión **2026-07-28** del Model Context Protocol, a menudo llamada «MCP 2.0»
aunque la especificación no usa ese nombre, es el mayor cambio en MCP desde su
lanzamiento. Elimina el handshake `initialize` y las sesiones a nivel
de protocolo. Cada petición lleva ahora su versión de protocolo, la identidad
del cliente y sus capacidades en `_meta`, y las cabeceras HTTP las repiten para
que un balanceador de carga pueda enrutar una petición sin leer su cuerpo. Un
cliente que quiere saber qué ofrece un servidor llama a `server/discover`.

AgentPlaybooks admite la nueva revisión en todos los lugares donde habla MCP.
Los clientes creados para las revisiones anteriores siguen funcionando en las
mismas URL. No tienes que cambiar nada.

## Qué significa aquí «dos eras»

La especificación llama a los dos mundos *moderno* (2026-07-28) y *legacy*
(2025-11-25 y anteriores). Un servidor puede atender ambos en un mismo endpoint
y elige según cómo abre el cliente la conversación. Eso es exactamente lo que
hacemos:

- Una petición con `_meta["io.modelcontextprotocol/protocolVersion"]`, o una que
  empieza con `server/discover`, se atiende sin estado: sin sesión, y las
  cabeceras se comprueban contra el cuerpo.
- Un cliente que empieza con `initialize` recibe el handshake que espera, con la
  revisión legacy más reciente que haya pedido.

Los manejadores de herramientas, recursos y skills son los mismos para ambos.
Solo cambia el sobre, y un único punto del código añade a cada respuesta lo que
exige la revisión moderna.

## Qué ha cambiado, endpoint por endpoint

**Endpoint de playbook (`/api/mcp/<guid>`) y endpoint de cuenta
(`/api/mcp/manage`).** Ambos responden a `server/discover` con las versiones
admitidas, las capacidades y las instrucciones. En un intercambio moderno:

- cada resultado lleva `resultType`;
- los resultados de discovery, listado y lectura llevan las pistas de caché
  `ttlMs` y `cacheScope`. Solo se marcan como `public` los resultados de un
  playbook público consultado sin ninguna credencial;
- un recurso desconocido se notifica con `-32602`, como exige la revisión;
- una discrepancia entre cabeceras y cuerpo da `400` con `-32020`, y una versión
  no admitida da `400` con `-32022` junto con la lista de versiones para
  reintentar;
- `ping`, `initialize` y otros métodos que la revisión eliminó reciben `404` con `-32601`.

El endpoint de cuenta sigue pidiendo autenticación antes del discovery, porque
es un recurso protegido por OAuth y un `401` es la forma en que un cliente OAuth
sabe que debe iniciar sesión. Un playbook privado sigue respondiendo al
discovery sin clave, porque su handshake no debe iniciar un flujo OAuth que no
lleva a ninguna parte.

**Validación de Origin.** Ambos endpoints rechazan ahora con `403` una petición
de navegador procedente de otro sitio, en las dos eras. Es la defensa del
transporte contra el DNS rebinding. Importa sobre todo en una instancia
autoalojada dentro de una red privada, a la que una página de internet podría
llegar de otro modo a través del navegador de un visitante. Los conectores, la
CLI y las pasarelas no envían cabecera `Origin` y no se ven afectados. Una
instancia autoalojada indica sus propios orígenes web en `ALLOWED_ORIGINS`.

**Federación MCP.** Cuando un playbook conecta un servidor MCP externo,
AgentPlaybooks abre ahora en la era moderna. Solo recurre al handshake cuando el
servidor no reconoce la petición, y recuerda la respuesta por servidor. La
prueba de conexión muestra qué era respondió.

**El puente local del plugin de Claude.** En Claude Code, la conexión
`agentplaybooks-servers` del plugin atiende todos los servidores de
AgentPlaybooks en los que has iniciado sesión con la CLI. Ahora acepta
peticiones modernas de Claude. Hacia los servidores, habla con cada uno en su
propia era: sin estado con un servidor actual, y con handshake y sesión con una
instancia autoalojada más antigua.

**El relay stdio de la CLI (`apb mcp stdio`).** El relay que usan Hermes y otros
clientes stdio copia ahora de una petición moderna las cabeceras de versión,
método y nombre. También transmite los rechazos modernos con su código de error,
para que el cliente pueda reintentar o retroceder en lugar de ver un error
genérico.

## Lo que hemos añadido, y lo que seguimos omitiendo

La revisión añade también `subscriptions/listen` para notificaciones de cambios
y peticiones de varias rondas para preguntar algo al usuario en mitad de una
llamada. Ahora servimos ambas en la era moderna. Los clientes de la era del
handshake no cambian.

Un `tools/call` moderno con un argumento obligatorio ausente devuelve
`resultType: "input_required"` y un `requestState` firmado que el cliente
repite en el reintento.

`subscriptions/listen` es un POST que abre un flujo SSE. El servidor sondea
los cambios dentro del presupuesto de tiempo de la petición y luego cierra;
no hay Durable Objects. Lo controla `MCP_LISTEN=on|entitled|off`. En el
servicio alojado, listen permanece desactivado hasta que la cuenta tenga el
derecho `live_notifications`.

Lo que seguimos omitiendo: no hay push entre isolates — un listen en Workers
solo ve lo que esta petición puede sondear — y no abrimos
`subscriptions/listen` hacia servidores upstream federados.

## Pruébalo

```bash
curl -s https://agentplaybooks.ai/api/mcp/YOUR_GUID \
  -H 'Content-Type: application/json' \
  -H 'MCP-Protocol-Version: 2026-07-28' \
  -H 'Mcp-Method: server/discover' \
  -d '{"jsonrpc":"2.0","id":1,"method":"server/discover","params":{"_meta":{
        "io.modelcontextprotocol/protocolVersion":"2026-07-28",
        "io.modelcontextprotocol/clientCapabilities":{}}}}'
```

Los detalles están en la [guía de integración MCP](/docs/mcp-integration), en
*Protocol versions*.
