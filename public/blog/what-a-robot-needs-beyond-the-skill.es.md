---
title: "Los skills vienen de bibliotecas. Un robot necesita un hogar."
description: Unitree y OpenSauce están creando bibliotecas compartidas de skills para robots. AgentPlaybooks guarda al propio agente físico, y de esas bibliotecas proceden algunos de sus skills.
date: 2026-12-31
author: Mate Benyovszky
---

# Los skills vienen de bibliotecas. Un robot necesita un hogar.

AgentPlaybooks no es una tienda de skills para robots. Es el lugar donde se guarda un
agente físico: quién es, qué reglas sigue, qué ha aprendido en tu edificio, qué puede
abrir y qué skills usa. Algunos de esos skills serán propios. Muchos vendrán de
bibliotecas compartidas.

Esas bibliotecas ya existen. En octubre, Unitree publicó
[RobotSkills](https://github.com/unitreerobotics/unitree_robotskills), que contiene
16 skills para sus propios robots. En diciembre, el artículo de
[OpenSauce](https://arxiv.org/abs/2612.17072) presentó una plataforma para compartir
skills de robots y mostró que un agente de programación puede adaptar un skill de un
robot a otro sin nuevo entrenamiento.

Nos parece una buena noticia, y no queremos construir una tercera biblioteca.

## Un skill es algo que un agente usa

Imagina dos brazos idénticos, en dos talleres, que ordenan rotuladores con el mismo
skill publicado. El skill es el mismo. Casi todo lo demás cambia: la calibración de la
cámara, la mesa, las personas que hay cerca, las puertas y los servicios que puede
usar cada brazo, y lo que salió mal el martes pasado.

Nada de eso corresponde al skill compartido. Corresponde al agente. Si está repartido
entre un portátil, un historial de chat y la memoria de alguien, se pierde cuando
cambia el portátil, el modelo o la persona.

Un playbook lo mantiene en un solo lugar:

```text
Playbook: el brazo del taller B
├── persona y reglas          cómo se comporta, cuándo no debe moverse
├── skills
│   ├── ordenar rotuladores   de la biblioteca de Unitree, fijado a una versión
│   └── puesta a punto local  propio
├── memoria                   notas de calibración, ejecuciones, qué falló y dónde
├── credenciales              se usan en su nombre, sin que las tenga en su poder
├── conexiones                las herramientas y los servicios que puede llamar
└── historial                 quién cambió qué y qué credencial se usó
```

## Qué va en cada sitio

| Lo que necesita un agente físico | Biblioteca de skills compartida | El playbook del agente |
| --- | --- | --- |
| Cómo hacer una tarea | El skill publicado y su código | Qué skills usa este agente y en qué versión |
| Pruebas de que un skill funciona | Vídeos de demostración (Unitree), transferencia medida y registros de reproducción (OpenSauce) | Qué pasó cuando este robot lo probó aquí |
| Encaje con el robot | Un robot por skill (Unitree), adaptación a otro nuevo (OpenSauce) | La versión adaptada que elegiste |
| Calibración | Un punto de partida | Notas para este robot en este lugar |
| Memoria | Dentro de un solo skill, si la hay | Compartida por todos sus skills, con búsqueda por lugar, tarea y momento |
| Reglas y persona | Límites de seguridad de la tarea | Reglas permanentes para todas las tareas |
| Credenciales | A cargo de tu configuración local, o sin describir | Un vault cifrado; el servidor puede hacer la llamada sin mostrar el valor |
| Rendición de cuentas | Registros de ejecución en algunos skills | Un registro del uso de credenciales, las llamadas a herramientas y los cambios, que permite detectar manipulaciones |

La columna de las bibliotecas se basa en el repositorio de Unitree y en el artículo de
OpenSauce tal como los leímos el 31 de diciembre de 2026. El skill de navegación de
Unitree, por ejemplo, ya mantiene un buen mapa local de lugares. Un playbook sirve
para lo que también deberían saber los demás skills del agente.

## Incorporar un skill de una biblioteca

Un skill de un playbook puede indicar el repositorio Git donde está su código, hasta
el commit exacto:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

Las instrucciones están en el playbook y el código se queda con quienes lo mantienen.
El commit es fijo porque este código puede mover un brazo: lo que revisaste debe ser
lo que se ejecute.

Hay tres formas de incorporar el código de un skill:

- **Desde Git**, en un commit fijo, como arriba.
- **Desde una descarga pública**, como archivo ZIP o tar.gz con su SHA-256, para skills
  que se comparten como paquetes.
- **Desde tu propio servidor.** Si [alojas tú mismo](/docs/self-hosting)
  AgentPlaybooks, puedes guardar allí el paquete completo.

En ninguna de las tres limitamos el número de archivos, su tamaño ni la profundidad de
las carpetas. Es importante, porque los skills para robots son grandes: el mayor de la
biblioteca de Unitree tiene más de 500 archivos. Comprobamos los 16 mediante referencia
a Git, y guardamos y recuperamos los 16 en un sistema de prueba autoalojado. Los
archivos volvieron idénticos. En el servicio que alojamos nosotros, el código siempre
se referencia y nunca lo guardamos.

Eso es lo que queremos ser: la plataforma que hay debajo, donde los skills de cualquier
biblioteca se encuentran con el agente que los usa. Todavía no hemos probado ningún
paquete de OpenSauce.

AgentPlaybooks no ejecuta ni revisa el código. Lo descarga quien ejecuta el skill, que
debería leerlo antes. Nuestro
[ejemplo para el R1-7a](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort)
está completo: incluye el skill de Unitree, un skill propio de puesta a punto y reglas
sobre cuándo debe quedarse quieto el brazo.

## Por qué el agente debe durar más que sus piezas

**El modelo cambiará.** Unitree ya indica tres modelos distintos para su skill de
ordenar rotuladores. La memoria, las reglas y los permisos del agente deberían
sobrevivir al cambio.

**Los skills cambiarán.** Se publicará uno mejor. Deberías poder incorporarlo sin
perder lo que sabes de tu propio lugar.

**El hardware cambiará.** Habrá que repetir la calibración, pero el edificio, las
personas y lo aprendido seguirán siendo los mismos.

**Alguien preguntará qué pasó.** El [registro de auditoría](/docs/audit-logs) muestra
qué credencial se usó y quién cambió la configuración. No registra el movimiento, que
sigue correspondiendo a los registros del propio robot.

## Lo que todavía no podemos hacer

- **Mostrar un robot haciendo un trabajo real desde un playbook.** Aún no hemos
  ejecutado ninguno de principio a fin, ni en simulación ni en hardware. Del ejemplo
  solo se han comprobado la carga y la estructura.
- **Mover o detener un robot.** Un playbook puede declarar que las acciones físicas
  necesitan aprobación y que se exige una parada de emergencia. Nada en él lo impone
  en la máquina. Eso sigue en manos del controlador del robot y de una persona a su
  lado.
- **Decirte qué skill encaja con qué robot.** El playbook todavía no tiene un perfil
  del robot, así que nada te avisa de que un skill se escribió para otro brazo.
- **Adaptar un skill a otro robot.** En eso trabaja OpenSauce.

## Hacia dónde va esto

Los robots forman parte de nuestro plan desde la primera semana del proyecto, en enero
de 2026. En octubre añadimos los
[skills que un robot puede ver](/blog/skills-a-robot-can-watch). Con la llegada de las
bibliotecas compartidas queda más claro lo que más nos importa: los skills pueden ser
de todos, pero cada agente físico necesita un lugar propio.

Si tienes un robot, en un laboratorio o en casa, y quieres darle ese lugar,
[abre un issue](https://github.com/matebenyovszky/agentplaybooks/issues). La primera
ejecución real nos enseñará más que otra tabla.

*AgentPlaybooks no está afiliado a Unitree ni a OpenSauce.*
