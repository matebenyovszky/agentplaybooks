---
title: Sichere Secret-Eingabe — Zugangsdaten aus dem Agent-Kontext heraushalten
---

# Secrets hinzufügen, ohne sie einem Agent zu zeigen

Wenn ein Agent Zugangsdaten benötigt, die in einem Playbook-Vault gespeichert sind, sollte er
das Ziel und ein lokales Eingabe-Hilfsprogramm vorbereiten und dann den Benutzer den Wert in
seinem **eigenen Terminal** eingeben lassen. Der Agent erhält nur den Secret-Bezeichner und das
Ergebnis. Fragen Sie den Wert niemals im Chat ab und übergeben Sie ihn niemals als Argument eines Agent-Werkzeugs,
auch nicht als Argument für `store_secret`, `rotate_secret` oder ein Terminal-Eingabe-Werkzeug.
Werkzeugargumente können in Sitzungsprotokollen erhalten bleiben, selbst wenn das Terminal-Echo ausgeschaltet ist.

## Anweisungen für Agents

1. Einigen Sie sich auf Server, Playbook-GUID, Secret-Bezeichner, Typ und darauf, ob es sich
   um ein neues Secret oder eine ausdrücklich angeforderte Rotation handelt. Dies sind Metadaten;
   Beschreibungen und Namen dürfen die Zugangsdaten nicht enthalten.
2. Verwenden Sie das geprüfte [Python-Eingabe-Hilfsprogramm](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py)
   oder das [PowerShell-Eingabe-Hilfsprogramm](https://github.com/matebenyovszky/agentplaybooks/blob/main/packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1)
   wieder, die mit dem CLI-Skill unter `scripts/` gebündelt sind. Wählen Sie die Laufzeitumgebung, die
   in der Umgebung des Benutzers verfügbar ist. Ist keine von beiden
   verfügbar, bereiten Sie ein gleichwertiges kurzes Programm mit den unten genannten Schutzmaßnahmen vor.
   Lassen Sie den Benutzer es prüfen; das Programm enthält keine Zugangsdaten.
3. Geben Sie dem Benutzer einen Befehl, der **nur Metadaten** enthält. Er führt ihn selbst
   in einem vertrauenswürdigen lokalen Terminal aus, außerhalb des vom Agent gesteuerten oder aufgezeichneten Terminals.
   Erfassen Sie die Eingabe nicht über den Chat, `write_stdin`, eine gemeinsam genutzte Remote-Konsole,
   Screenshots oder ein Werkzeugergebnis. Ist keine lokale Ausführung möglich, verwenden Sie stattdessen die
   **Secrets**-Weboberfläche des Playbooks.
4. Prüfen Sie den Erfolg anhand der Vault-Metadaten oder mit `get_secret_status`; legen Sie den
   Wert niemals offen, um ihn zu überprüfen. Ein Verbindungs-Timeout kann ein ungewisses Schreibergebnis hinterlassen;
   prüfen Sie die Metadaten, bevor Sie es erneut versuchen. Ersetzen Sie niemals automatisch einen vorhandenen Namen.
5. Bevorzugen Sie für spätere API-Aufrufe serverseitiges `use_secret` / `use_secret_write`.
   Aktivieren Sie Reveal nicht nur, um Zugangsdaten zu speichern oder zu überprüfen.

## Verdeckte Terminal-Eingabe

### Python

Das Hilfsprogramm erfordert Python 3.10+ und verwendet nur die Standardbibliothek. Führen Sie dies
aus einem geprüften Repository-Checkout selbst aus:

```sh
python packages/cli/skills/agentplaybooks/scripts/store-vault-secret.py --playbook PLAYBOOK_GUID --name SERVICE_PASSWORD --category password
```

Unter Windows kann `py -3` anstelle von `python` verwendet werden. Bei einem installierten Skill verwenden Sie
den tatsächlichen Pfad zu dessen gebündeltem Hilfsprogramm. Beim Self-Hosting kommt
`--server https://vault.example.com` hinzu; dieses Hilfsprogramm akzeptiert einen HTTPS-Origin
ohne URL-Pfadpräfix. Um einen vorhandenen Wert zu ersetzen, fügen Sie ausdrücklich `--rotate` hinzu.
Die Befehlszeile enthält weder einen Secret-Wert noch einen Authentifizierungsschlüssel.

### PowerShell

Ist Python nicht verfügbar oder ungeeignet, verwenden Sie das PowerShell-Hilfsprogramm. Es unterstützt
Windows PowerShell 5.1 und PowerShell 7+, ohne zusätzliche Module. Führen Sie es als
separaten Prozess in Ihrer eigenen Konsole aus:

```powershell
powershell.exe -NoProfile -File packages/cli/skills/agentplaybooks/scripts/store-vault-secret.ps1 -Playbook PLAYBOOK_GUID -Name SERVICE_PASSWORD -Category password
```

Für PowerShell 7+ verwenden Sie `pwsh -NoProfile -File` mit demselben Skript und denselben Argumenten.
Beim Self-Hosting kommt `-Server https://vault.example.com` hinzu; das Ersetzen erfordert
`-Rotate`. Mit `-Help` erhalten Sie die Argumentliste, die nur Metadaten umfasst. Die Skriptausführung muss
von Ihrer Organisation erlaubt sein; senken Sie dafür nicht die Ausführungsrichtlinie.
Verwenden Sie die Vault-Weboberfläche, wenn die Richtlinie oder die Konsole dies nicht zulässt.

Das Hilfsprogramm erfordert `ConsoleHost` mit nicht umgeleiteter Konsolenein- und -ausgabe.
Es verwendet [`Read-Host -AsSecureString`](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/read-host)
und greift niemals auf sichtbare Eingabe zurück. Es übergibt keinen Klartext an Cmdlets
wie `ConvertTo-Json` oder über PowerShell-Funktionsparameter/Pipeline-Ausgabe.
Serialisierung und HTTP verwenden direkt .NET, mit deaktivierten automatischen Weiterleitungen,
standardmäßiger Zertifikatsprüfung und einem Timeout von 30 Sekunden.
Temporäre nicht verwaltete Eingabepuffer werden genullt/freigegeben, und veränderbare JSON-Puffer
werden beim Aufräumen geleert. Bei verwalteten Strings kann das Löschen nicht garantiert werden.

Führen Sie es ohne Transkription, Befehlsverfolgung, Debugger oder Werkzeuge aus, die
Laufzeitwerte untersuchen. Wenn verwaltete Protokollierungsrichtlinien Laufzeitwerte oder HTTP-Bodys
erfassen, verwenden Sie eine genehmigte Alternative, statt diese Richtlinien zu deaktivieren.
`SecureString` schützt den Eingabeschritt; es ist keine Ende-zu-Ende-Verschlüsselung und keine
Garantie gegen die Untersuchung des Prozesses. Binden Sie das Hilfsprogramm niemals per Dot-Sourcing in
eine lang laufende Arbeitssitzung ein; beenden Sie den separaten Prozess nach dem Hochladen.

### Gemeinsames Verhalten

Beide Hilfsprogramme zeigen das Ziel an, bevor sie um Bestätigung bitten, und lesen dann
den Playbook-API-Key und das Secret mit verdeckter Eingabe ein. Verwenden Sie einen playbookbezogenen Key
mit `secrets:write`, keinen kontoweiten Verwaltungsschlüssel. Der Wert wird
zweimal abgefragt, um Tippfehler zu erkennen, im Prozessspeicher gehalten und in einer HTTPS-Anfrage direkt an den
Vault gesendet. Es gibt kein Wert-Argument und keine Eingabe über Umgebungsvariablen,
keine temporäre Klartextdatei, keinen Zwischenablageschritt und keinen Kindbefehl, der das
Secret enthält. Neue Einträge haben Reveal deaktiviert; eine Rotation sendet nur den neuen Wert
und behält die vorhandene Zugriffsrichtlinie und das Ablaufdatum bei.

Erforderliche Eigenschaften jedes Ersatz-Hilfsprogramms:

- **Bei sichtbarer Eingabe geschlossen fehlschlagen.** Pythons `getpass` kann auf eine Eingabe mit Echo
  zurückfallen; wandeln Sie `GetPassWarning` in eine Ausnahme um und verlangen Sie ein interaktives
  Terminal. PowerShell muss eine geeignete Konsole und `Read-Host -AsSecureString` voraussetzen.
  Ersetzen Sie verdeckte Eingabe für Zugangsdaten niemals durch `input()` oder einfaches `Read-Host`.
- Lassen Sie die Prüfung von TLS-Zertifikat und Hostname aktiviert. Weisen Sie Weiterleitungen zurück, statt
  den Authentifizierungs-Header oder den Secret-Body an eine andere URL weiterzugeben.
- Geben Sie niemals Werte, Präfixe, Hashes oder Längen, Anfrage-Bodys, Authentifizierungs-Header,
  Antwort-Bodys des Servers oder rohe Ausnahmemeldungen aus. Deaktivieren Sie für diesen Workflow
  HTTP-Debug-Protokollierung, Tracing und Sitzungsaufzeichnung. Geben Sie nur eine feste
  Erfolgs-/Fehlermeldung oder einen unbedenklichen Statuscode aus.
- Verwenden Sie eine ausdrückliche Wahl zwischen Erstellen und Rotieren, ein endliches Netzwerk-Timeout und keine automatischen
  Wiederholungen. Ein doppelter Name berechtigt nicht zum Ersetzen.
- Schreiben Sie den Wert nicht in `.env`, die Shell-Historie, Dateien, Memory-Einträge, den Canvas,
  Skill-Inhalte oder die Konfiguration. Starten Sie keine Shell mit interpolierten Secrets.

Python dokumentiert den Echo-Rückfall in seiner [getpass-Referenz](https://docs.python.org/3/library/getpass.html).
Auch die [Protokollierungsrichtlinien](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#data-to-exclude) von OWASP
schließen Passwörter, Zugriffstoken und Verschlüsselungsschlüssel aus normalen Logs aus.

## Weitere Möglichkeiten, ein Secret einzugeben

| Methode | Wann sie zu verwenden ist | Was zu prüfen ist |
|---|---|---|
| Vault-Weboberfläche | Reine Browser-Agents oder keine lokale Laufzeitumgebung | Den vorgesehenen Server über HTTPS verwenden; der Benutzer füllt sie direkt aus |
| Hilfsprogramm mit verdeckter Eingabe | Eine Person tippt oder fügt ein Passwort oder einen API-Key ein | Terminal des Benutzers; Echo-Rückfall deaktiviert; bereinigte Ausgabe |
| Passwortmanager-Pipe zu `apb secrets push` | Der Wert liegt bereits in einem vertrauenswürdigen Passwortmanager | Direkte Pipe, kein `echo`, keine Shell-Substitution, kein `tee`, keine Dateiumleitung und kein aufgezeichnetes Terminal |
| Eingeschränkte, kurzlebige Dienst-Zugangsdaten | Automatisierte Bereitstellung oder CI | Über den Secret-Mechanismus der Plattform einspeisen; den Wert nicht durch das Modell leiten |

Für eine Passwortmanager-Pipe führen Sie die installierte CLI in Ihrem eigenen Terminal aus, geben
das Ziel-Playbook an und verwenden `--yes` erst, nachdem Sie geprüft haben, dass dieser Befehl
ein vorhandenes Secret mit demselben Namen rotieren kann:

```sh
pass show deploy/api | apb secrets push DEPLOY_API_KEY --playbook=PLAYBOOK_GUID --yes
```

Der Befehl, der den Wert erzeugt, darf **nur** den vorgesehenen Wert ausgeben. `pass show`
kann bei manchen Einträgen zusätzliche Zeilen enthalten; verwenden Sie dieses Beispiel für
solche Einträge nicht unverändert. Stellen Sie den Playbook-Key der CLI separat mit `apb secrets login` bereit.
Manche CLI-Fehler enthalten Serverdiagnosen; die oben genannten Hilfsprogramme verwenden
bei manueller Eingabe bewusst eine strengere Ausgabebehandlung.

Diese Methoden halten Werte aus dem normalen Agent-Protokoll und der Befehlshistorie
heraus. Sie schützen nicht vor einem kompromittierten Terminal, Betriebssystem, Debugger,
Keylogger oder einem Server, der so konfiguriert ist, dass er Anfrage-Bodys protokolliert. Werte existieren zwangsläufig
kurzzeitig im Speicher von Client und Server; keine der beiden Laufzeitumgebungen kann garantieren, alle Kopien zu löschen oder
sie aus Swap/Crash-Dumps herauszuhalten. Deaktivieren Sie die Erfassung von Anfrage-Bodys auf der Vault-Route
und verwenden Sie ein vertrauenswürdiges Gerät. Sind Zugangsdaten bereits im Chat oder in
Logs aufgetaucht, rotieren oder widerrufen Sie sie; das Löschen einer Nachricht macht die Offenlegung nicht rückgängig.
