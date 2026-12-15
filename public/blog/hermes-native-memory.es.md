---
title: Dale a Hermes una memoria que puedas inspeccionar y compartir
description: AgentPlaybooks es ahora un proveedor de memoria nativo de Hermes. Guarda datos duraderos en un playbook privado, corrígelos entre sesiones y conecta conocimiento compartido de forma explícita.
date: 2026-09-22
author: Mate Benyovszky
---

# Dale a Hermes una memoria que puedas inspeccionar y compartir

Un agente se vuelve más útil cuando puedes dejar de repetirte. El proyecto
usa húngaro. El destino de despliegue cambió la semana pasada. Una decisión de
la sesión anterior sigue importando hoy. Esos datos deberían sobrevivir a un
chat nuevo, y deberías poder ver lo que se guardó y corregirlo cuando deje de
ser cierto.

AgentPlaybooks incluye ahora un **proveedor de memoria nativo para Hermes Agent**.
Selecciónalo en los ajustes de memoria de Hermes y conecta un playbook privado.
Hermes puede guardar ahí datos duraderos, leerlos en sesiones posteriores y
exponer su historial. Puedes inspeccionar y corregir esos recuerdos en
AgentPlaybooks, usando la misma API de memoria disponible para tus otros
agentes autorizados.

Nuestra [integración anterior con Hermes](/blog/using-hermes-agent-with-playbooks)
lleva personas, skills y configuración MCP a un perfil de Hermes. Esta novedad
conecta la memoria continua del perfil con AgentPlaybooks.

## De un dato recordado a un registro editable

Supón que pides a Hermes que guarde el idioma preferido de tu proyecto bajo la
clave `project_language`. En una sesión posterior, puede leer esa clave sin
depender de la conversación anterior. Si el equipo cambia de idioma, edita la
memoria en AgentPlaybooks y pide a Hermes que la vuelva a leer. El valor
actual cambia mientras la versión anterior sigue disponible en el historial.

El proveedor añade herramientas para buscar, leer, escribir, consultar el
historial, archivar y borrar de forma permanente. También refleja las nuevas
adiciones, sustituciones y eliminaciones correctas hechas con la herramienta de
memoria integrada de Hermes. Sustituir un dato reflejado mantiene la misma
clave remota, así que su historial permanece unido.

Archivar quita un registro de la búsqueda normal pero conserva su contenido.
Borrar elimina la entrada remota y su historial. Los archivos locales
`MEMORY.md` y `USER.md` de Hermes siguen activos: si un dato existe en ambos
sitios, una edición remota no actualiza la copia local. Corrige o elimina
ambas copias cuando sea necesario.

## Memoria privada, conocimiento compartido de forma explícita

Empieza con **un playbook privado por perfil de Hermes** y una clave con
alcance de playbook que tenga permisos de lectura/escritura de memoria. El
proveedor rechaza las escrituras personales en playbooks públicos o no
listados. Mantén el playbook de memoria privado durante todo el uso.

Un perfil es también el límite de lo compartido. Todos los que pueden usarlo
comparten su memoria, incluidas las personas que hablan con él a través de una
pasarela de mensajería. Los metadatos registrados de autor y sesión ayudan a
explicar de dónde viene un recuerdo; los perfiles separados y los playbooks
privados proporcionan aislamiento entre usuarios.

Puedes añadir playbooks compartidos como fuentes de conocimiento de solo
lectura y seleccionarlos explícitamente con las herramientas de memoria. Las
fuentes compartidas privadas usan sus propias claves. Por ejemplo, un manual
de proyecto puede estar disponible para varios agentes mientras cada agente
guarda su memoria de trabajo personal en un playbook aparte.

## Pruébalo en Hermes

Con Hermes 0.21.4 o posterior, instala el plugin directamente desde nuestro repositorio:

```bash
hermes plugins install agentplaybooks
hermes memory setup
hermes memory status
```

Elige **agentplaybooks**, introduce el GUID de tu playbook privado y
proporciona su clave mediante la configuración de secretos de Hermes. Hermes
Desktop también ofrece campos de configuración nativos. La
[guía de configuración](/docs/hermes-memory) cubre la selección de perfil, las
fuentes compartidas, la instalación de la CLI compilada desde el código fuente
y una breve prueba de guardar/leer/corregir.

El 23 de septiembre, Hermes
[fusionó la entrada de AgentPlaybooks en el catálogo](https://github.com/NousResearch/hermes-agent/pull/119450).
El plugin tiene ya una [página en vivo en el catálogo](https://hermes-agent.nousresearch.com/docs/plugins/agentplaybooks)
con el nombre corto indicado arriba. También
puedes instalarlo directamente desde el
[repositorio](https://github.com/matebenyovszky/agentplaybooks/tree/main/packages/hermes-memory/agentplaybooks)
si tu instalación de Hermes aún no ha recogido el catálogo actualizado.

## Qué hace esta primera versión

La recuperación usa actualmente la búsqueda de texto literal de AgentPlaybooks.
Una pregunta completa puede no coincidir con una frase guardada, así que
funcionan mejor los términos de búsqueda cortos o una clave de memoria
conocida. La recuperación semántica y una mejor ordenación quedan fuera de
esta versión.

El proveedor no sube conversaciones enteras, no extrae datos automáticamente
ni importa en bloque los recuerdos locales existentes. La caché, los
reintentos y las colas sin conexión también quedan fuera de esta versión; las
operaciones fallidas se informan en lugar de guardarse para entregarlas más
tarde.

Verificamos el comportamiento REST del proveedor y probamos el cargador real
de Hermes, el esquema de ajustes de Desktop, el registro de herramientas, los
hooks de escritura de memoria y el cambio entre perfiles contra un servidor
HTTP de pruebas local. Las comprobaciones se ejecutan en el
[workflow de compatibilidad con Hermes](https://github.com/matebenyovszky/agentplaybooks/blob/main/.github/workflows/hermes-memory.yml)
del repositorio. Son comprobaciones de integración automatizadas, no una
prueba de producción con una cuenta real.

## Ayúdanos a dar forma a la próxima versión

Pruébalo con un playbook privado pequeño y cuéntanos qué funcionó, qué te
sorprendió y qué querrías después. Las preguntas de configuración, las
preguntas sobre la política de memoria y los informes de errores son
bienvenidos. También puedes contactarnos en
[X](https://x.com/agent_playbooks) y
[LinkedIn](https://www.linkedin.com/company/agentplaybooksai/); las preguntas
y los comentarios son bienvenidos allí además de en GitHub.

La implementación y la documentación están abiertas en nuestro
[repositorio de GitHub](https://github.com/matebenyovszky/agentplaybooks). Para
un error reproducible, [abre una issue](https://github.com/matebenyovszky/agentplaybooks/issues)
con tu versión de Hermes y los pasos que lo provocaron, sin incluir API keys
ni el contenido de tu memoria privada.
