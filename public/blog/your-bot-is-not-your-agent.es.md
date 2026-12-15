---
title: "Tu bot no es tu agente: equipos portátiles para Grok Bot y Hermes Bot Mode"
description: Grok Bot y Hermes Bot Mode hacen realidad los equipos de agentes persistentes. AgentPlaybooks puede mantener portátiles la identidad, los skills, las herramientas y la memoria que hay detrás de esos bots, en lugar de que sean propiedad de la plataforma.
date: 2026-08-18
author: Mate Benyovszky
---

# Tu bot no es tu agente

Grok Bot y Hermes Bot Mode han llegado casi a la misma idea de producto desde
dos direcciones muy distintas: dejar de tratar a un agente como un chat
desechable, darle un nombre y un trabajo, dejar que recuerde y mantenerlo el
tiempo suficiente para que resulte útil.

Es un cambio real. Y también hace que la portabilidad de los agentes sea mucho
más urgente.

Si pasas semanas enseñando a un Bot de investigación cómo trabajas,
conectando herramientas, refinando skills y construyendo una memoria útil,
¿ese agente es ahora tuyo? ¿O es solo una configuración atrapada dentro del
entorno de ejecución donde lo creaste?

Nuestra postura es sencilla:

> Un bot es un lugar donde se ejecuta un agente. El agente en sí debería seguir siendo tuyo.

## Dos lanzamientos importantes

[Grok Bot](https://x.ai/news/introducing-grok-bot), anunciado en beta
temprana el 11 de agosto, da a cada Bot un ordenador en la nube. Puede iniciar
sesión en sitios web y apps, trabajar con interfaces que no tienen API ni
servidor MCP, seguir trabajando mientras no estás, aprender rutinas
observando y coordinarse con otros Bots en mensajes directos o chats de grupo.

[Hermes Bot Mode](https://github.com/NousResearch/hermes-agent/blob/main/website/docs/user-guide/bot-mode.md)
toma una vía abierta y basada en perfiles. Un Hermes Bot es un perfil de
Hermes con su propio modelo, `SOUL.md`, memoria, skills, credenciales,
configuración MCP, sesiones, rutinas cron y avatar. Los bots pueden enviarse
mensajes entre sí, deliberar en grupos y vivir en máquinas distintas mientras
aparecen en una única lista en el escritorio.

Los productos se solapan, pero sus puntos fuertes son distintos:

| | Grok Bot | Hermes Bot Mode |
|---|---|---|
| Entorno de ejecución | Ordenador gestionado en la nube | Entorno de código abierto local, remoto o en la nube |
| Acceso a herramientas | Trabaja a través de apps y sitios web, incluso sin APIs | Herramientas nativas, Agent Skills, MCP, backends de terminal |
| Persistencia | Conversaciones, preferencias aprendidas, rutinas demostradas | Archivos de perfil, memoria, sesiones, tareas cron, configuración |
| Equipos | Bots en paralelo, mensajes directos, chats de grupo | Perfiles, mensajes entre bots, chats de grupo, pares entre máquinas |
| Límite de portabilidad | Aún no documentado en el anuncio de la beta | Exportación de perfiles y distribuciones Git nativas de Hermes |

Ambos son útiles. Ninguno es una fuente de verdad neutral entre plataformas.

## La capa que falta no es otro entorno de ejecución de agentes

AgentPlaybooks no debería competir con el uso del ordenador de Grok Bot ni con
el entorno de ejecución de Hermes. Esos sistemas ejecutan el trabajo. La capa
que falta es el plano de control portátil que está por encima de ellos.

El modelo hacia el que trabajamos es:

- **Un playbook define un agente:** identidad, instrucciones, skills,
  conexiones MCP y OpenAPI, política de memoria y requisitos de secretos.
- **Un despliegue ejecuta ese playbook en algún sitio:** como perfil de
  Hermes, como Grok Bot o en otro entorno de ejecución de agentes.
- **Un manifiesto de equipo conecta varios playbooks:** roles, grupos,
  traspasos, recursos compartidos y rutinas programadas.

El despliegue puede cambiar sin obligar a cambiar la definición del agente.
Ejecuta el mismo investigador en Hermes en tu estación de trabajo, muévelo a
un Bot gestionado durante una semana o usa ambos a la vez. El entorno de
ejecución puede conservar el estado de ejecución local, pero la definición
canónica y el conocimiento duradero seleccionado siguen bajo tu control.

Es la misma promesa neutral respecto al proveedor con la que empezamos para
los agentes de codificación, ampliada de un agente a un equipo.

## Qué funciona hoy

AgentPlaybooks ya expone cada playbook tanto por MCP como por OpenAPI. Un
entorno de ejecución puede leer la persona y las instrucciones, descubrir
skills y herramientas conectadas, trabajar con memoria persistente y escribir
artefactos en un canvas con alcance de ejecución. El plano de control del
usuario también puede crear un playbook y aplicar de inmediato todas sus
operaciones.

La CLI sincroniza actualmente los Agent Skills estándar en el almacén de
skills de Hermes. Hermes también puede conectarse a un playbook alojado como
servidor MCP HTTP remoto. Esto es útil hoy, pero aún no es un despliegue
completo de Bot Mode: la CLI no crea actualmente un perfil de Hermes con
nombre ni traslada el playbook completo a su `SOUL.md`, a la configuración MCP
del perfil, a las tareas cron y a los metadatos.

Grok Bot está en una fase más temprana desde el punto de vista de la
integración. El anuncio del lanzamiento dice que los Bots pueden trabajar en
sitios web y apps sin una API limpia ni MCP, lo que significa que un Bot puede
usar AgentPlaybooks a través de su interfaz web o de las exportaciones de
playbooks públicos. Sin embargo, xAI no ha documentado en el material del
lanzamiento una API externa de configuración de Bots, un punto de conexión MCP
ni un formato de importación/exportación. No vamos a fingir que existe un
conector nativo antes de que exista.

## Qué deberíamos construir a continuación

El primer adaptador concreto debería ser el despliegue de perfiles de Hermes,
porque sus primitivas son abiertas y explícitas:

| Playbook | Perfil de Hermes |
|---|---|
| Persona | `SOUL.md` |
| Skills | `skills/<name>/SKILL.md` |
| Servidores MCP | `mcp.json` / `config.yaml` del perfil |
| Requisitos de secretos | Referencias en `.env.EXAMPLE`, nunca valores secretos |
| Rutinas | Tareas `cron/` del perfil |
| Metadatos de despliegue | Metadatos de distribución del perfil más el hash de sincronización |

El comando debería planificar antes de escribir y negarse a sobrescribir en
silencio, igual que la CLI existente:

```bash
apb deploy <playbook> --target=hermes --profile=researcher
apb deploy <playbook> --target=hermes --profile=researcher --apply
```

Después, necesitamos un registro de despliegues y un informe de divergencias:
qué versión del playbook se está ejecutando y dónde, qué ha cambiado el
entorno de ejecución en local, y si hay que hacer pull, push o mantener la
divergencia deliberadamente.

Para Grok Bot, el puente seguro a corto plazo es un enlace de acceso con
alcance limitado que permita a un Bot usar un playbook sin recibir una API key
para toda la cuenta. Un adaptador nativo debería llegar cuando xAI publique
una API de Bots compatible o una superficie de configuración portátil.

## La pregunta que queremos validar

La pregunta interesante ya no es si la gente usará compañeros de equipo de IA
persistentes. Grok y Hermes ya han apostado por ello.

La pregunta es si quieres que el agente detrás de ese compañero sobreviva a un
cambio de entorno de ejecución.

¿Usarías una definición neutral respecto al proveedor para el mismo Bot en
Hermes, Grok, los agentes de codificación y los entornos de ejecución futuros?
¿Debería un equipo ser una colección de playbooks independientes, o debería
toda la plantilla ser un paquete más grande? ¿Y qué partes de la memoria
deberían viajar y cuáles deberían quedarse como estado de ejecución privado?

Lo estamos construyendo en abierto. Lee el
[diseño de la integración](/docs/bot-platform-integrations), examina el
[repositorio de GitHub](https://github.com/matebenyovszky/agentplaybooks) y
cuéntanos dónde se rompe la abstracción.
