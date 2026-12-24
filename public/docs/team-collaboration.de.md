# Zusammenarbeit im Team

Playbook-Eigentümer können andere angemeldete Benutzer einladen, ein Playbook zu bearbeiten, ohne einen API-Key zu teilen.

Das Berechtigungsmodell ist bewusst klein gehalten: ein primärer Eigentümer, Miteigentümer und zwei
Rollen für Mitwirkende, **Editor** und **Auditor**. Editoren ändern Inhalte.
Auditoren lesen und exportieren den Audit-Trail sowie gerade so viele Playbook-Metadaten, dass sie
es benennen können. Editoren dürfen außerdem Secrets verwalten und API-Key-Metadaten einsehen; Auditoren
können weder Secrets lesen noch Playbook-Inhalte kopieren. Miteigentümer haben jedes Eigentümerrecht:
API-Keys, Mitwirkende, Sichtbarkeit, Audit und Löschen. Das Erstellen, Rotieren und
Widerrufen von API-Keys, das Teilen, die Sichtbarkeit und das Löschen bleiben den Eigentümern vorbehalten.
Jeder Eigentümer kann einen angenommenen Miteigentümer zum primären Eigentümer machen. Eine Übertragung
der Eigentümerschaft schreibt ein `playbook.transfer`-Audit-Ereignis.

## Ein Playbook teilen

1. Öffnen Sie das Playbook im Dashboard.
2. Öffnen Sie **Sharing**.
3. Erstellen Sie einen Einladungslink und kopieren Sie ihn sofort.
4. Senden Sie den Link über einen vertrauenswürdigen Kanal an die vorgesehene mitwirkende Person.
5. Die mitwirkende Person öffnet den Link, meldet sich bei Bedarf an, prüft die Zugriffsübersicht und nimmt an.

Das geteilte Playbook erscheint danach im Dashboard des Editors mit einem **Shared**-Badge.

Der Link läuft nach 72 Stunden ab, kann einmal angenommen werden und wird nur als SHA-256-Hash gespeichert. Der Eigentümer kann einen ausstehenden Link jederzeit widerrufen oder einen Editor entfernen.

Jedes Playbook kann insgesamt höchstens 25 aktive Editoren und ausstehende Einladungen haben. Abgelaufene ausstehende Einladungen werden bereinigt, wenn der Eigentümer einen neuen Link erstellt.

## Zugriffsgrenzen

| Fähigkeit | Eigentümer | Editor | Auditor |
| --- | --- | --- | --- |
| Playbook-Inhalte ansehen und bearbeiten | Ja | Ja | Nur Metadaten |
| Skills, MCP-Server, Persona, Anhänge, Canvas und Memory bearbeiten | Ja | Ja | Nein |
| Auditlogs lesen / exportieren / verifizieren | Ja | Nein | Ja |
| Sichtbarkeit ändern | Ja | Nein | Nein |
| Mitwirkende verwalten | Ja | Nein | Nein |
| Metadaten der Playbook-API-Keys einsehen | Ja | Ja | Nein |
| Playbook-API-Keys erstellen, rotieren oder widerrufen | Ja | Nein | Nein |
| Secrets ansehen oder verwalten | Ja | Ja | Nein |
| Das Playbook löschen | Ja | Nein | Nein |

Miteigentümer haben jedes Eigentümerrecht. Jeder Eigentümer kann einen angenommenen Miteigentümer zum primären Eigentümer machen. Die Übertragung schreibt ein `playbook.transfer`-Audit-Ereignis.

Ein Editor kann außerdem seinen eigenen User API Key auf Kontoebene verwenden, um die Inhaltsoperationen zu automatisieren, die seinem Konto erlaubt sind. Dieselben Grenzen, die nur für den Eigentümer gelten, bleiben bestehen. Ein auf das Playbook beschränkter API-Key bleibt eine separate Maschinen-Zugangsberechtigung und begründet keine Mitgliedschaft als mitwirkende Person.

## Mit Gruppen teilen

Ein Eigentümer kann ein Playbook mit einer Gruppe teilen, statt Personen einzeln einzuladen. Öffnen Sie **Sharing** und wählen Sie **Share with a group**. Es gibt keine Einladung anzunehmen: Die Freigabe ist sofort aktiv. Zugriff entlang bestehender Teams hilft, Anforderungen an die Zugriffskontrolle zu erfüllen.

- **Lokale Gruppen** werden unter **Dashboard → Groups** verwaltet. Wer die Gruppe erstellt, ist ihr erster Manager; Manager fügen Personen über deren Anmeldeadresse hinzu. Lokale Mitgliedschaften laufen nicht ab.
- **Microsoft-Entra-ID-Gruppen** werden über ihre Objekt-ID registriert. Ihre Mitglieder werden in Entra ID verwaltet, nicht in AgentPlaybooks.

Eine Gruppenfreigabe kann nur **Editor** oder **Auditor** gewähren, niemals Eigentümer oder Miteigentümer. Ist eine Person auch einzeln eingeladen oder Mitglied mehrerer Gruppen, gilt die stärkste Rolle. Eine Gruppenfreigabe zählt zum Limit von 25 je Playbook.

### Entra-ID-Mitgliedschaft

Die Mitgliedschaft wird aus dem `groups`-Claim des ID-Tokens übernommen: bei der Anmeldung am Desktop (`agentplaybooks login --entra`) und bei jeder Erneuerung dieser Sitzung. Eine Anmeldung im Web-Dashboard aktualisiert sie nicht. Führt der `groups`-Claim einer Anmeldung die Gruppe nicht mehr auf, endet die Mitgliedschaft.

Fehlt der `groups`-Claim im Token oder meldet das Token ein Gruppen-Overage (`_claim_names` / `_claim_sources` oder `hasgroups` — typischerweise mehr als etwa 200 Gruppen), gelten die Entra-abgeleiteten Mitgliedschaften dieser Person als veraltet und werden sofort entfernt. Lokale Gruppen bleiben unberührt. Mandanten, die das Limit erreichen, sollten Gruppenfilterung, App-Rollen oder **Groups assigned to the application** verwenden, damit der Claim unter dem Limit bleibt.

Eine Mitgliedschaft läuft 168 Stunden nach der letzten Anmeldung ab, die sie bestätigt hat. Auf einer selbst gehosteten Instanz lässt sich das mit `ENTRA_GROUP_MAX_AGE_HOURS` ändern (mindestens 1).

### Audit und Entfernen

Jede Änderung an einer Gruppenfreigabe wird in das Audit-Log des Playbooks geschrieben: `collaborator.invite` beim Erstellen und `collaborator.remove` beim Entfernen, auch wenn die Gruppe gelöscht wird. Um die Rolle zu ändern, entfernen Sie die Freigabe und legen Sie sie neu an. Das Ziel ist `collaborator:group:<group id>`. Beitritte zu einer Gruppe und Austritte werden nicht im Audit-Log des Playbooks erfasst, außer wenn Entra-abgeleitete Mitgliedschaften entfallen, weil das Token sie nicht bestätigen kann: dann wird `entra.groups_unverified` mit dem Grund (`missing_claim` oder `overage`) und der Zahl der entfernten Mitgliedschaften geschrieben.

## Warum API-Keys nicht für Personen verwendet werden

Playbook-API-Keys sind Bearer-Zugangsdaten, die für Agents und Integrationen gedacht sind. Sie sind nicht an eine menschliche Identität gebunden und können kopiert oder weitergeleitet werden. Einladungen zur Zusammenarbeit binden den Zugriff stattdessen an das angemeldete Konto, das den einmaligen Link annimmt, sodass der Zugriff zurechenbar und unabhängig widerrufbar ist.

## Sicherheitseigenschaften

- Einladungstokens enthalten 256 Bit kryptografischer Zufälligkeit und werden nur bei der Erstellung zurückgegeben.
- In der Datenbank wird nur ein SHA-256-Digest gespeichert; der ursprüngliche Link lässt sich später nicht wiederherstellen.
- Die Annahme erfolgt atomar, sodass gleichzeitige Versuche dieselbe Einladung nicht wiederverwenden können.
- Ausstehende Links laufen nach 72 Stunden ab und können vor der Annahme widerrufen werden.
- Ein Eigentümer kann seine eigene Einladung nicht annehmen.
- Das Entfernen eines Editors entzieht sofort den mitgliedschaftsbasierten Zugriff, ohne dass Agent-API-Keys rotiert werden müssen.
- Editoren dürfen Secrets verwalten und API-Key-Metadaten einsehen. Änderungen an API-Keys, Sichtbarkeit, Teilen, Eigentümerschaft und Löschen bleiben dem Eigentümer vorbehalten. Auditoren können weder auf Secret-Werte zugreifen noch Inhalte forken.

Behandeln Sie einen nicht abgelaufenen Einladungslink als temporäre Zugangsberechtigung. Senden Sie ihn privat, widerrufen Sie ihn, falls er die falsche Person erreicht, und erstellen Sie einen Ersatz.

## Collaboration-API

Das Dashboard verwendet sitzungsauthentifizierte Endpunkte. Die Verwaltung der Zusammenarbeit wird niemals mit einem Playbook-API-Key autorisiert.

| Methode | Endpunkt | Wer | Zweck |
| --- | --- | --- | --- |
| `GET` | `/api/playbooks/:id/collaborators` | Eigentümer | Editoren sowie ausstehende oder abgelaufene Einladungen auflisten |
| `POST` | `/api/playbooks/:id/collaborators` | Eigentümer | Eine einmalige Einladung erstellen |
| `DELETE` | `/api/playbooks/:id/collaborators/:collaboratorId` | Eigentümer | Einen Editor entfernen oder eine Einladung widerrufen |
| `POST` | `/api/playbooks/:id/ownership` | Eigentümer | Einen angenommenen Miteigentümer zum primären Eigentümer machen |
| `GET` | `/api/collaboration-invites/:token` | Jeder mit dem Link | Vorschau einer gültigen Einladung |
| `POST` | `/api/collaboration-invites/:token` | Angemeldete empfangende Person | Die Einladung annehmen |

Die Antwort auf die Erstellung enthält `invite_path` genau einmal. Bilden Sie die vollständige URL mit dem Origin Ihres Deployments und protokollieren oder speichern Sie sie nicht als gewöhnliche Analysedaten.

## Zugriff widerrufen

Öffnen Sie **Sharing**, suchen Sie den Editor oder die Einladung und wählen Sie Entfernen. Das Entfernen eines aktiven Editors löscht weder dessen Konto noch Inhalte, die er zuvor beigetragen hat; es beendet nur den künftigen mitgliedschaftsbasierten Zugriff. Wenn eine Person zusätzlich einen separaten Playbook- oder User API Key erhalten hat, widerrufen Sie diese Zugangsberechtigung separat.

## Fehlerbehebung

- **Einladung nicht verfügbar:** Der Link ist ungültig, abgelaufen, widerrufen oder bereits angenommen. Bitten Sie den Eigentümer um einen neuen Link.
- **Der Eigentümer hat seinen eigenen Link geöffnet:** Eigentümer können ihrem eigenen Playbook nicht als Editoren beitreten.
- **Ein entfernter Editor hat weiterhin Agent-Zugriff:** Prüfen Sie, ob er einen separaten API-Key besitzt; das Entfernen einer mitwirkenden Person widerruft keine davon unabhängigen Zugangsdaten.
- **Ein geteiltes Playbook fehlt:** Vergewissern Sie sich, dass die Einladung mit dem vorgesehenen Konto angenommen wurde, und aktualisieren Sie dann das Dashboard.
