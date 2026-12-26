# Colaboración en equipo

Los propietarios de un playbook pueden invitar a otros usuarios con sesión iniciada a editar un playbook sin compartir una API key.

El modelo de permisos es intencionadamente pequeño: un propietario principal, copropietarios y dos
roles de colaborador, **Editor** y **Auditor**. Los editores modifican el contenido.
Los auditores leen y exportan el registro de auditoría y los metadatos del playbook
suficientes para nombrarlo. Los editores también pueden gestionar secretos e inspeccionar los metadatos de las API keys; los auditores
no pueden leer secretos ni copiar el contenido del playbook. Los copropietarios tienen todos los derechos de propietario:
API keys, colaboradores, visibilidad, auditoría y eliminación. La creación, rotación y
revocación de API keys, el uso compartido, la visibilidad y la eliminación quedan en manos de los propietarios.
Cualquier propietario puede promover a un copropietario aceptado a propietario principal. Una transferencia
de propiedad escribe un evento de auditoría `playbook.transfer`.

## Compartir un playbook

1. Abre el playbook en el panel.
2. Abre **Sharing**.
3. Crea un enlace de invitación y cópialo de inmediato.
4. Envía el enlace al colaborador previsto a través de un canal de confianza.
5. El colaborador abre el enlace, inicia sesión si es necesario, revisa el resumen de acceso y acepta.

A partir de ese momento, el playbook compartido aparece en el panel del editor con una insignia **Shared**.

El enlace caduca a las 72 horas, solo puede aceptarse una vez y se almacena únicamente como hash SHA-256. El propietario puede revocar un enlace pendiente o quitar a un editor en cualquier momento.

Cada playbook puede tener como máximo 25 editores activos e invitaciones pendientes en total. Las invitaciones pendientes caducadas se eliminan cuando el propietario crea un nuevo enlace.

## Límites de acceso

| Capacidad | Propietario | Editor | Auditor |
| --- | --- | --- | --- |
| Ver y editar el contenido del playbook | Sí | Sí | Solo metadatos |
| Editar skills, servidores MCP, persona, adjuntos, canvas y memoria | Sí | Sí | No |
| Leer / exportar / verificar registros de auditoría | Sí | No | Sí |
| Cambiar la visibilidad | Sí | No | No |
| Gestionar colaboradores | Sí | No | No |
| Inspeccionar los metadatos de las API keys del playbook | Sí | Sí | No |
| Crear, rotar o revocar API keys del playbook | Sí | No | No |
| Ver o gestionar secretos | Sí | Sí | No |
| Eliminar el playbook | Sí | No | No |

Los copropietarios tienen todos los derechos de propietario. Cualquier propietario puede promover a un copropietario aceptado a propietario principal. La transferencia escribe un evento de auditoría `playbook.transfer`.

Un editor también puede usar su propia User API Key a nivel de cuenta para automatizar las operaciones de contenido que su cuenta tiene permitido realizar. Se siguen aplicando los mismos límites reservados al propietario. Una API key con ámbito de playbook sigue siendo una credencial de máquina independiente y no crea una membresía de colaborador.

## Compartir con grupos

Un propietario puede compartir un playbook con un grupo en lugar de invitar a las personas una por una. Abre **Sharing** y elige **Share with a group**. No hay ninguna invitación que aceptar: el acceso se activa de inmediato. Organizar el acceso según los equipos existentes ayuda a cumplir los requisitos de control de acceso.

- Los **grupos locales** se gestionan en **Dashboard → Groups**. Quien crea el grupo es su primer gestor; los gestores añaden personas mediante su dirección de inicio de sesión. Las pertenencias locales no caducan.
- Los **grupos de Microsoft Entra ID** se registran por su id de objeto. Sus miembros se gestionan en Entra ID, no en AgentPlaybooks.

Compartir con un grupo solo puede conceder **Editor** o **Auditor**, nunca propietario ni copropietario. Si una persona también tiene una invitación individual, o pertenece a varios grupos, se aplica el rol más amplio. Cada grupo con el que se comparte cuenta para el límite de 25 por playbook.

### Pertenencia en Entra ID

La pertenencia se copia del claim `groups` del ID token al iniciar sesión en el escritorio (`agentplaybooks login --entra`) y cada vez que se renueva esa sesión. Iniciar sesión en el panel web no la actualiza. Un inicio de sesión cuyo claim `groups` ya no incluye el grupo pone fin a la pertenencia.

Si el token no tiene el claim `groups`, o informa un overage de grupos (`_claim_names` / `_claim_sources`, o `hasgroups` — normalmente más de unos 200 grupos), las pertenencias derivadas de Entra de esa persona se tratan como caducadas y se eliminan de inmediato. Los grupos locales no se ven afectados. Los inquilinos que alcanzan el límite deben usar filtrado de grupos, roles de aplicación o **Groups assigned to the application**, para que el claim se mantenga por debajo del límite.

Una pertenencia caduca 168 horas después del último inicio de sesión que la confirmó. En una instancia autoalojada, se puede cambiar con `ENTRA_GROUP_MAX_AGE_HOURS` (mínimo 1).

### Auditoría y retirada

Cada cambio al compartir con un grupo se escribe en el registro de auditoría del playbook: `collaborator.invite` al crearlo y `collaborator.remove` al retirarlo, incluso cuando se elimina el grupo. Para cambiar el rol, retira el acceso y vuelve a añadirlo. El destino es `collaborator:group:<group id>`. Las altas y bajas de personas en un grupo no se registran en el registro de auditoría del playbook, salvo cuando se eliminan pertenencias derivadas de Entra porque el token no pudo verificarlas: eso escribe `entra.groups_unverified` con el motivo (`missing_claim` o `overage`) y el número de pertenencias eliminadas.

## Por qué no se usan API keys para personas

Las API keys de playbook son credenciales de portador pensadas para agentes e integraciones. No están vinculadas a una identidad humana y pueden copiarse o reenviarse. Las invitaciones de colaboración, en cambio, vinculan el acceso a la cuenta autenticada que acepta el enlace de un solo uso, lo que hace que el acceso sea atribuible y revocable de forma independiente.

## Propiedades de seguridad

- Los tokens de invitación contienen 256 bits de aleatoriedad criptográfica y solo se devuelven al crearse.
- En la base de datos solo se almacena un resumen SHA-256; el enlace original no puede recuperarse más tarde.
- La aceptación es atómica, por lo que los intentos simultáneos no pueden reutilizar la misma invitación.
- Los enlaces pendientes caducan a las 72 horas y pueden revocarse antes de ser aceptados.
- Un propietario no puede aceptar su propia invitación.
- Quitar a un editor elimina de inmediato el acceso basado en la membresía sin rotar las API keys de los agentes.
- Los editores pueden gestionar secretos e inspeccionar los metadatos de las API keys. La modificación de API keys, la visibilidad, el uso compartido, la propiedad y la eliminación siguen reservados al propietario. Los auditores no pueden acceder a los valores de los secretos ni bifurcar el contenido.

Trata un enlace de invitación no caducado como una credencial temporal. Envíalo de forma privada, revócalo si llega a la persona equivocada y crea uno de reemplazo.

## API de colaboración

El panel usa endpoints autenticados por sesión. La gestión de la colaboración nunca se autoriza con una API key de playbook.

| Método | Endpoint | Quién | Propósito |
| --- | --- | --- | --- |
| `GET` | `/api/playbooks/:id/collaborators` | Propietario | Listar editores e invitaciones pendientes o caducadas |
| `POST` | `/api/playbooks/:id/collaborators` | Propietario | Crear una invitación de un solo uso |
| `DELETE` | `/api/playbooks/:id/collaborators/:collaboratorId` | Propietario | Quitar a un editor o revocar una invitación |
| `POST` | `/api/playbooks/:id/ownership` | Propietario | Promover a un copropietario aceptado a propietario principal |
| `GET` | `/api/collaboration-invites/:token` | Cualquiera con el enlace | Previsualizar una invitación válida |
| `POST` | `/api/collaboration-invites/:token` | Destinatario con sesión iniciada | Aceptar la invitación |

La respuesta de creación contiene `invite_path` una sola vez. Construye la URL completa con el origen de tu despliegue y no la registres ni la conserves como dato de analítica ordinario.

## Revocar el acceso

Abre **Sharing**, busca al editor o la invitación y elige quitar. Quitar a un editor activo no elimina su cuenta ni ningún contenido que haya aportado anteriormente; solo pone fin al acceso futuro basado en la membresía. Si una persona también recibió una API key de playbook o una User API Key independiente, revoca esa credencial por separado.

## Solución de problemas

- **Invitación no disponible:** el enlace no es válido, ha caducado, se ha revocado o ya se ha aceptado. Pide al propietario un enlace nuevo.
- **El propietario abrió su propio enlace:** los propietarios no pueden unirse a su propio playbook como editores.
- **Un editor quitado sigue teniendo acceso como agente:** comprueba si tiene una API key independiente; quitar a un colaborador no revoca credenciales no relacionadas.
- **Falta un playbook compartido:** confirma que la invitación se aceptó con la cuenta prevista y luego actualiza el panel.
