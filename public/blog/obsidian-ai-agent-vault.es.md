---
title: Tu vault de Obsidian puede ser la biblioteca de tu agente, no su entorno de ejecución
description: Obsidian está optimizado para personas, AgentPlaybooks para máquinas. Dónde se solapan, qué hace mejor Obsidian y cómo publicar skills desde un vault en Claude Code, Cursor y Codex mientras tus notas se quedan en Obsidian.
date: 2026-08-03
author: Mate Benyovszky
---

# Tu vault de Obsidian puede ser la biblioteca de tu agente, no su entorno de ejecución

Si tomas notas en Obsidian, probablemente ya has intentado que el vault haga
trabajo de agente. Una carpeta `Prompts/`. Una nota por skill. Quizá un servidor
MCP de sistema de archivos apuntando al vault para que Claude pueda leerlo.
Funciona a medias, y cuesta decir exactamente por qué.

Esta es la línea divisoria, dicha sin rodeos: **Obsidian está optimizado para
personas. AgentPlaybooks está optimizado para máquinas.** Un vault es una
biblioteca magnífica. No es un entorno de ejecución. Todo lo que parece casi
correcto en una configuración de vault como cerebro del agente se remonta a esa
única frase.

Nada de lo que sigue te pide que muevas tus notas.

## El solapamiento es real

Ambos lados tratan el markdown con frontmatter como la primitiva — una nota de
Obsidian y un `SKILL.md` son físicamente el mismo tipo de archivo. Ambos hacen
la misma promesa sobre la dependencia: en un lado, tus archivos, tu carpeta,
para siempre; en el otro, tus agentes siguen siendo tuyos en cualquier
plataforma. Ambos acaban siendo el lugar donde se acumula el conocimiento de
procesos reutilizable de un equipo.

Ese solapamiento es la razón por la que ambos se combinan casi gratis, y también
la razón por la que la gente sigue esperando que uno sustituya al otro.

## En qué es mejor Obsidian

Conviene decirlo primero, porque es verdad:

- **Escribir y leer.** El editor, los backlinks, la vista de grafo, la app
  móvil.
- **Conocimiento no estructurado.** Nunca necesitas saber qué es una nota antes
  de empezar a escribirla. Un skill es un contrato, así que en ese caso sí.
- **Cero infraestructura.** Sin cuenta, sin base de datos, sin red. Para
  algunas personas eso es el requisito, no una comodidad.
- **Un ecosistema de plugins mucho mayor** y una comunidad mucho más grande.
- **Años de notas personales.** La memoria de agente no está hecha para esto y
  no debería estarlo.

Si trabajas solo, en una máquina, con una plataforma de agentes y sin ninguna
API key de por medio, un vault más un servidor MCP de sistema de archivos es una
configuración realmente suficiente. Añadir una plataforma sería una carga extra.
Es una recomendación honesta, y se mantiene hasta que aparece tu segunda
máquina, tu primer compañero de equipo o tu primera credencial.

## Lo que un vault no puede hacer por su estructura

No son funciones que falten. Se derivan de lo que *es* una carpeta de notas:

**Desplegar en más de una plataforma de agentes.** El mismo skill tiene que
llegar a `.claude/skills/`, `.cursor/skills/`, `.codex/skills/` más un
`config.toml`, `.agents/skills/` y `~/.hermes/config.yaml` — cada uno con la
estructura correcta, y detectando de verdad las divergencias entre las copias.
Un vault no tiene el concepto de destino de despliegue. Para eso está
`apb sync`.

**Guardar una credencial de forma segura.** Este es el punto crítico. En cuanto
una configuración de IA basada en un vault necesita una API key, esa clave va
en texto plano a `.obsidian/plugins/<name>/data.json`. De ahí a Sync. Y al
historial de git si el vault está versionado. AgentPlaybooks guarda el valor
cifrado y lo inyecta en el servidor, así que el texto plano nunca llega al disco
ni al contexto del agente.

**Dejar que dos agentes escriban a la vez.** Un documento de Canvas recibe un
`expectedVersion` y devuelve HTTP `409` ante una escritura obsoleta, así que el
agente que pierde *sabe* que ha perdido. Dos agentes que editan una nota a
través de un servicio de sincronización de archivos ven sus escrituras
fusionadas o guardadas una al lado de la otra, según el servicio — y a ninguno
se le dice que el otro estaba ahí.

**Expresar permisos.** Compartir un vault lo comparte entero. En una carpeta no
existe «este compañero puede editar skills pero no rotar secretos».

## Usar ambos, hoy, sin plugin

`apb push` lee skills de cualquier carpeta con la forma `<name>/SKILL.md`. Una
carpeta de un vault puede tener exactamente esa forma:

```text
MyVault/
  Skills/
    code-review/SKILL.md
    release-notes/SKILL.md
```

```bash
cd MyVault
apb login
apb push --apply
```

Tú escribes en Obsidian; el playbook lleva los skills a los proyectos de tus
compañeros (ver la última sección). La otra dirección también funciona:
`apb pull` descarga los skills compartidos como markdown simple en
`.agents/skills/` — una carpeta oculta que Obsidian no muestra — así que copia
los que quieras a `Skills/` para leerlos y enlazarlos como cualquier otra nota,
y la nota del proyecto puede enlazar al skill que automatiza el proyecto.

Y cuando un agente termina una tarea larga, su documento de Canvas también es
markdown. El agente escribe donde escribir es seguro y está versionado; tú lees
donde leer es agradable.

## Una regla mantiene ambos limpios

**El vault para el conocimiento humano duradero. La memoria del playbook para el
estado de la máquina.**

Decisiones, notas de reuniones, investigación, ideas a medio formar: vault.
Estado temporal de trabajo, grafos de tareas, estado de ejecuciones, datos
estructurados que un agente vuelve a leer en la siguiente sesión: memoria del
playbook.

Rompe esta regla en una dirección y obtendrás un grafo contaminado y un flujo de
conflictos de sincronización. Rómpela en la otra y obtendrás un almacén
clave-valor en el que no se puede pensar.

## Pruébalo con un vault que ya tengas

Solo lectura, no se escribe nada:

```bash
apb doctor /path/to/MyVault
```

Informa de las infracciones de la especificación Agent Skills, de las
credenciales probablemente incrustadas (solo números de línea, nunca valores) y
de las definiciones que han divergido entre copias. Lee skills, instrucciones
de agentes y configuraciones MCP — no los ajustes de otros plugins — así que una
clave que esté en el `data.json` de algún plugin es algo que hay que buscar a
mano.

El vault es donde se escriben los skills; las herramientas de agentes los leen
desde tus proyectos. Una vez subidos los skills, ejecuta esto en cada proyecto:

```bash
apb pull <guid> --apply
apb sync --target=claude,codex --apply
```

`pull` pone los skills en `.agents/skills/`, y `sync` los escribe en las
herramientas que indiques — aquí `.claude/skills/` y `.codex/skills/`. Solo
cuenta como skill un `SKILL.md` con `name` y `description` en su frontmatter,
dentro de una carpeta con el nombre del skill; el resto de una carpeta
`Prompts/` se deja tal cual.

Tus notas nunca se mueven. Quédate con Obsidian.
