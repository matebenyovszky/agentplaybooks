---
title: "Skills que un robot puede ver: playbooks para agentes con cuerpo"
description: Un skill puede ahora apuntar a grabaciones de sí mismo en ejecución. Para los modelos de robots que aprenden una tarea a partir de una sola demostración, esa grabación es el skill — y un playbook es lo que las mantiene en orden.
date: 2026-10-13
author: Mate Benyovszky
---

# Skills que un robot puede ver

AgentPlaybooks no es otra tienda de skills, ni otro registro MCP. Los skills y
las conexiones MCP son partes de un playbook. El playbook es el trabajo
completo: los procedimientos, la persona, la memoria, las conexiones y las
credenciales que un agente usa sin verlas nunca — en un solo lugar que no
pertenece a ningún proveedor.

Ese enfoque siempre ha tratado de agentes de software que se mueven entre
Claude Code, Cursor, Codex, Hermes y lo que venga después. Resulta que importa
todavía más para los agentes con cuerpo.

## Por qué ahora

Los modelos fundacionales para robots han convergido en una misma forma: un
gran modelo de visión y lenguaje planifica, y una política pequeña y rápida
se mueve. Todos los modelos serios se dirigen mediante lenguaje. Eso ya hace
que un playbook de texto sea útil hoy para la capa de planificación de un
robot.

El cambio más reciente tiene que ver con las demostraciones.
[GEN-1.5](https://generalistai.com/blog/gen-1.5) de Generalist AI aprende una
tarea de destreza a partir de una sola demostración colocada en su ventana de
contexto, sin ningún entrenamiento. Varias demostraciones pueden encadenarse
en un único comportamiento continuo, y una grabación hecha con la propia mano
de una persona puede trasladarse al robot.

Si lo lees desde el punto de vista del almacenamiento, se deducen dos cosas:

- **Una demostración no es documentación junto a un skill. Es el skill.** El
  modelo la carga en tiempo de ejecución.
- **El orden de las demostraciones es el programa.** Algo tiene que guardar
  ese orden, versionarlo y entregarlo al robot que esté ejecutando el trabajo.

Ese algo es un playbook.

## Lo que lleva ahora un skill

Un skill puede apuntar a grabaciones de sí mismo en ejecución. Viven en el
frontmatter de `SKILL.md`, junto al procedimiento que demuestran:

```yaml
---
name: open-fire-door
description: Opening a fire door by its handle, two-handed
demonstrations:
  - provider: youtube
    ref: dQw4w9WgXcQ
    title: Two-handed open
    segments:
      - { start: 134, end: 158, label: grip the handle, comment: from below }
      - { start: 158, end: 171, label: shift your weight, comment: the door is heavy }
  - provider: url
    ref: https://example.org/recordings/fire-door-push.mp4
    sha256: 9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08
  - provider: hf_dataset
    ref: example-lab/fire-door-push@a1b2c3d
---

## Procedure

1. Stand 60 cm from the hinge.
```

La lista está ordenada, porque el orden es el orden de ejecución. Cada entrada
indica dónde está la grabación y, opcionalmente, los momentos importantes
dentro de ella.

- **Dos niveles de fidelidad, un solo bloque.** Una referencia `video` lleva
  píxeles. Una referencia `sensorimotor` — normalmente un episodio de
  LeRobotDataset — lleva además acciones y propiocepción. Son lo mismo a dos
  resoluciones.
- **Una grabación de lo que no hay que hacer.** `role: warning` marca un modo
  de fallo. Un modelo que aprende de una sola demostración aprende de
  *cualquier* demostración que se le muestre, así que las exportaciones dicen
  claramente que esta no debe repetirse.
- **Bytes fijados.** Una URL indica dónde está una grabación, no qué es.
  `sha256` fija el archivo, de modo que una grabación sustituida después de
  publicarse es detectable.

Ninguna tabla nueva, ningún endpoint nuevo, ninguna herramienta MCP nueva. Las
demostraciones están en el mismo documento que el procedimiento, así que ambos
se revisan en un mismo diff, se versionan juntos y se revierten juntos.

## Cada lector recibe lo que puede usar

Nada de esto es un segundo producto para robots. Cada consumidor lee el mismo
skill:

- `get_skill` por MCP devuelve las demostraciones ya resueltas, con un enlace
  por grabación y por segmento con marca de tiempo.
- La exportación en markdown las presenta como una lista con marcas de tiempo
  encima del documento, para que un agente que solo lee texto sepa igualmente
  que las grabaciones existen y en qué orden.
- `apb doctor` señala un bloque mal formado antes de que lo subas. El editor de
  skills del dashboard muestra en qué se ha resuelto el bloque mientras
  escribes, usando el mismo parser que el servidor.
- `apb sync` lista las grabaciones de cada skill en el manifiesto del playbook,
  para que un playbook diga a qué hosts debe poder llegar un agente antes de
  que nadie lo ejecute.
- Un cliente que ignore la clave no pierde nada: la prosa sigue siendo el skill.

## Memoria que sabe dónde ocurrió

La memoria de un robot es episódica: qué hizo, dónde y cómo le fue. Un
recuerdo puede ahora llevar una grabación del episodio con la misma forma que
usa un skill, en `metadata.recording`, e indicar dónde ocurrió en
`metadata.episode`. El cuándo es el propio `memory_at` del recuerdo.

Esa forma compartida es deliberada. Una ejecución exitosa, grabada y
recordada, puede promoverse a las demostraciones de un skill. El recuerdo se
convierte en el skill.

El resumen escrito sigue siendo el formato de intercambio. Es lo que encuentra
la búsqueda y lo que lee un agente que solo lee texto. La grabación es un
puntero a su lado, nunca un sustituto.

## Credenciales para un edificio, no solo para una API

Un robot desplegado necesita credenciales en las que los agentes de software
nunca piensan: APIs de ascensores y puertas, acceso al edificio, tokens de la
flota, Wi-Fi. Se dividen en dos grupos, y el vault ya gestiona ambos.

- **La mayoría nunca debería llegar al robot.** Las APIs de ascensores y de
  control de acceso son HTTPS normal con OAuth, así que el robot las llama
  mediante `use_secret`, y el token se inyecta en el servidor. El robot nunca
  lo tiene.
- **Unas pocas deben revelarse**, como una contraseña de Wi-Fi que el robot
  tiene que introducir en su propia pila de red. Esas son la excepción
  estrecha y marcada de forma deliberada.

Un valor revelado no se puede recuperar, así que las protecciones que importan
son un permiso de revelación separado y explícito por secreto, un registro de
auditoría completo, la rotación — y una caducidad que se aplique de verdad.
Ahora, un secreto caducado es rechazado por todas las vías que lo usarían.

## Lo que deliberadamente no construimos

Estudiamos a fondo un puente MQTT para flotas VDA 5050 y decidimos no hacerlo.
AgentPlaybooks funciona con peticiones sin estado, y mantener conexiones con
un broker añadiría el único componente con estado del sistema, para servir a
un mundo que no es el público principal aquí.

El patrón, en cambio: **el robot mantiene la conexión; el vault guarda la
credencial.** La misma respuesta sirve para ROS 2 DDS y para streams gRPC.

## Antes de confiar en ello

- **No listado no es privado.** Un enlace de YouTube es visible para
  cualquiera que lo tenga. Las grabaciones de interiores de edificios, de
  personas o de puntos de acceso normalmente necesitan tu propio
  almacenamiento, tras `provider: url` y un `sha256`.
- **Un playbook puede mover una máquina.** El manifiesto ya incluye políticas
  para acciones físicas, aprobación humana y una parada de emergencia. Úsalas,
  y escribe las notas de seguridad en el skill, donde todos los lectores las
  ven.

## Lo que viene después

Un perfil de embodiment en el manifiesto, para que una exportación sepa qué
skills encajan con qué robot. Un permiso de revelación separado del acceso de
lectura. Y un robot — o un simulador — haciendo un trabajo real a partir de un
playbook de principio a fin.

La documentación tiene los detalles: [Demostraciones](/docs/demonstrations) y
[Memoria](/docs/memory).
