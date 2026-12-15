---
title: Introducción segura de secretos — Mantén las credenciales fuera del contexto del agente
---

# Añadir secretos sin mostrárselos a un agente

Cuando un agente necesita una credencial almacenada en el vault de un playbook, debe preparar
el destino y un asistente de entrada local, y luego dejar que el usuario introduzca el valor en
su **propio terminal**. El agente recibe solo el identificador del secreto y el
resultado. Nunca pidas el valor en el chat ni lo pases como argumento de una herramienta del agente,
incluido un argumento de `store_secret`, `rotate_secret` o de una herramienta de entrada de terminal.
Los argumentos de las herramientas pueden conservarse en las transcripciones de la sesión aunque el eco del terminal esté desactivado.

## Instrucciones para el agente

1. Acuerda el servidor, el GUID del playbook, el identificador del secreto, el tipo y si se trata
   de un secreto nuevo o de una rotación solicitada explícitamente. Esto son metadatos;
   las descripciones y los nombres no deben contener la credencial.
2. Reutiliza el [asistente de entrada en Python](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py)
   o el [asistente de entrada en PowerShell](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1) revisados,
   incluidos con la skill de la CLI en `scripts/`. Elige el entorno de ejecución disponible
   en el entorno del usuario. Si no hay ninguno
   disponible, prepara un programa breve equivalente con las salvaguardas que se indican más abajo.
   Deja que el usuario lo revise; el programa no contiene credenciales.
3. Dale al usuario un comando que contenga **solo metadatos**. Lo ejecuta él mismo
   en un terminal local de confianza, fuera del terminal controlado por el agente o grabado.
   No recojas la entrada mediante el chat, `write_stdin`, una consola remota compartida,
   capturas de pantalla ni un resultado de herramienta. Si la ejecución local no está disponible, usa
   en su lugar la interfaz web **Secrets** del playbook.
4. Comprueba que ha funcionado con los metadatos del vault o con `get_secret_status`; nunca reveles el
   valor para verificarlo. Un tiempo de espera agotado en la conexión puede dejar un resultado de escritura incierto;
   comprueba los metadatos antes de reintentar. Nunca sustituyas automáticamente un nombre existente.
5. Para las llamadas a la API posteriores, prefiere `use_secret` / `use_secret_write` del lado del servidor.
   No habilites la revelación solo para almacenar o verificar una credencial.

## Entrada oculta en el terminal

### Python

El asistente requiere Python 3.10+ y solo usa su biblioteca estándar. Desde una
copia revisada del repositorio, ejecuta esto tú mismo:

```sh
python packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py --playbook PLAYBOOK_GUID --name SERVICE_PASSWORD --category password
```

En Windows, `py -3` puede sustituir a `python`. Si usas una skill instalada, usa
la ruta real de su asistente incluido. Para autoalojamiento se añade
`--server https://vault.example.com`; este asistente acepta un origen HTTPS,
sin prefijo de ruta en la URL. Para sustituir un valor existente, añade explícitamente `--rotate`.
La línea de comandos no contiene ningún valor secreto ni clave de autenticación.

### PowerShell

Si Python no está disponible o no es adecuado, usa el asistente de PowerShell. Es compatible con
Windows PowerShell 5.1 y PowerShell 7+, sin módulos adicionales. Ejecútalo como un
proceso separado en tu propia consola:

```powershell
powershell.exe -NoProfile -File packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1 -Playbook PLAYBOOK_GUID -Name SERVICE_PASSWORD -Category password
```

Para PowerShell 7+, usa `pwsh -NoProfile -File` con el mismo script y los mismos argumentos.
Para autoalojamiento se añade `-Server https://vault.example.com`; la sustitución requiere
`-Rotate`. Usa `-Help` para ver la lista de argumentos, que solo contiene metadatos. Tu organización debe
permitir la ejecución de scripts; no rebajes su directiva de ejecución para ejecutar esto.
Usa la interfaz web del vault si la directiva o la consola no lo permiten.

El asistente requiere `ConsoleHost` con entrada/salida de consola no redirigida.
Usa [`Read-Host -AsSecureString`](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/read-host)
y nunca recurre a una entrada visible. No pasa texto plano a cmdlets
como `ConvertTo-Json` ni a través de parámetros de funciones de PowerShell o de la salida
de la canalización. La serialización y HTTP usan .NET directamente, con las redirecciones automáticas
desactivadas, la verificación de certificados predeterminada y un tiempo de espera de 30 segundos.
Los búferes de entrada temporales no administrados se ponen a cero y se liberan, y los búferes JSON mutables
se borran durante la limpieza. No se puede garantizar que las cadenas administradas se borren.

Ejecútalo sin transcripción, sin seguimiento de comandos, sin depurador ni herramientas que inspeccionen
valores en tiempo de ejecución. Si las directivas de registro administradas capturan valores en tiempo de ejecución o cuerpos
HTTP, usa una alternativa aprobada en lugar de desactivar esas directivas.
`SecureString` protege el paso de entrada; no es cifrado de extremo a extremo ni una
garantía frente a la inspección del proceso. Nunca cargues el asistente con dot-sourcing en
una sesión de trabajo de larga duración; cierra el proceso separado después de la subida.

### Comportamiento común

Ambos asistentes muestran el destino antes de pedir confirmación y luego leen
la API key del playbook y el secreto con entrada oculta. Usa una clave limitada al playbook
con `secrets:write`, no una clave de gestión de toda la cuenta. El valor se pide
dos veces para detectar errores de escritura, se mantiene en la memoria del proceso y se envía directamente al
vault en una única solicitud HTTPS. No hay argumento de valor ni entrada mediante
variable de entorno, ni archivo temporal en texto plano, paso por el portapapeles o comando hijo que contenga
el secreto. Las entradas nuevas tienen la revelación desactivada; la rotación envía solo el valor nuevo,
y conserva la política de acceso y la caducidad existentes.

Propiedades obligatorias de cualquier asistente sustituto:

- **Fallar de forma cerrada ante una entrada visible.** El `getpass` de Python puede recurrir a una entrada
  con eco; convierte `GetPassWarning` en una excepción y exige un terminal
  interactivo. PowerShell debe exigir una consola adecuada y `Read-Host -AsSecureString`.
  Nunca sustituyas la entrada oculta por `input()` o un `Read-Host` simple para credenciales.
- Mantén activadas las comprobaciones del certificado TLS y del nombre de host. Rechaza las redirecciones en lugar de
  reenviar la cabecera de autenticación o el cuerpo con el secreto a otra URL.
- Nunca imprimas valores, prefijos, hashes ni longitudes, cuerpos de solicitud, cabeceras
  de autenticación, cuerpos de respuesta del servidor ni mensajes de excepción sin procesar. Desactiva el registro de depuración
  HTTP, el seguimiento y la grabación de sesiones para este flujo de trabajo. Muestra solo un mensaje fijo
  de éxito/error o un código de estado seguro.
- Usa una elección explícita entre crear y rotar, un tiempo de espera de red finito y ningún reintento
  automático. Un nombre duplicado no autoriza la sustitución.
- No escribas el valor en `.env`, en el historial del shell, en archivos, entradas de memoria, canvas,
  contenido de skills ni en la configuración. No lances un shell con secretos interpolados.

Python documenta el recurso a la entrada con eco en su [referencia de getpass](https://docs.python.org/3/library/getpass.html).
La [guía de registro](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude) de OWASP
también excluye las contraseñas, los tokens de acceso y las claves de cifrado de los registros normales.

## Otras formas de introducir un secreto

| Método | Cuándo usarlo | Qué comprobar |
|---|---|---|
| Interfaz web del vault | Agentes que solo usan el navegador o sin entorno de ejecución local | Usa el servidor previsto mediante HTTPS; el usuario lo rellena directamente |
| Asistente de entrada oculta | Una persona escribe o pega una contraseña o una API key | Terminal propiedad del usuario; recurso al eco desactivado; salida saneada |
| Canalización desde un gestor de contraseñas a `apb secrets push` | El valor ya está en un gestor de contraseñas de confianza | Canalización directa, sin `echo`, sustitución de shell, `tee`, redirección a archivo ni terminal grabado |
| Credencial de servicio limitada y de corta duración | Aprovisionamiento automatizado o CI | Inyéctala mediante el mecanismo de secretos de la plataforma; evita pasar el valor a través del modelo |

Para una canalización desde un gestor de contraseñas, ejecuta la CLI instalada en tu propio terminal, especifica
el playbook de destino y usa `--yes` solo después de comprobar que este comando puede
rotar un secreto existente con el mismo nombre:

```sh
pass show deploy/api | apb secrets push DEPLOY_API_KEY --playbook=PLAYBOOK_GUID --yes
```

El comando que produce el valor debe emitir **únicamente** el valor previsto. `pass show`
puede incluir líneas adicionales en algunas entradas; no uses este ejemplo sin cambios para
esas entradas. Aprovisiona la clave del playbook de la CLI por separado con `apb secrets login`.
Algunos errores de la CLI incluyen diagnósticos del servidor; los asistentes anteriores usan deliberadamente
un tratamiento de la salida más estricto para la introducción manual.

Estos métodos mantienen los valores fuera de la transcripción normal del agente y del historial
de comandos. No protegen frente a un terminal, sistema operativo, depurador,
keylogger o servidor comprometido que esté configurado para registrar los cuerpos de las solicitudes. Los valores existen necesariamente
durante un breve tiempo en la memoria del cliente y del servidor; ningún entorno de ejecución puede garantizar que se borren todas las copias ni
que queden excluidas de la memoria de intercambio o de los volcados de memoria. Desactiva la captura de cuerpos de solicitud en la ruta
del vault y usa un dispositivo de confianza. Si una credencial ya ha aparecido en el chat o en
registros, rótala o revócala; borrar un mensaje no deshace la exposición.
