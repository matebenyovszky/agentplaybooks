---
title: "Skills kommen aus Bibliotheken. Ein Roboter braucht ein Zuhause."
description: Unitree und OpenSauce bauen gemeinsame Bibliotheken für Roboter-Skills auf. AgentPlaybooks speichert den physischen Agent selbst, und aus diesen Bibliotheken stammt ein Teil seiner Skills.
date: 2026-12-31
author: Mate Benyovszky
---

# Skills kommen aus Bibliotheken. Ein Roboter braucht ein Zuhause.

AgentPlaybooks ist kein Store für Roboter-Skills. Hier wird der physische Agent
selbst aufbewahrt: wer er ist, welche Regeln er befolgt, was er in Ihrem Gebäude
gelernt hat, was er öffnen darf und welche Skills er nutzt. Einige dieser Skills
werden seine eigenen sein. Viele werden aus gemeinsamen Bibliotheken kommen.

Diese Bibliotheken gibt es inzwischen. Im Oktober hat Unitree
[RobotSkills](https://github.com/unitreerobotics/unitree_robotskills)
veröffentlicht, das 16 Skills für die eigenen Roboter enthält. Im Dezember stellte
das Paper zu [OpenSauce](https://arxiv.org/abs/2612.17072) eine Plattform zum Teilen
von Roboter-Skills vor und zeigte, dass ein Coding-Agent einen Skill ohne neues
Training von einem Roboter auf einen anderen anpassen kann.

Wir halten das für eine gute Nachricht und wollen keine dritte Bibliothek bauen.

## Ein Skill ist etwas, das ein Agent benutzt

Stellen Sie sich zwei baugleiche Roboterarme in zwei Werkstätten vor, die mit
demselben veröffentlichten Skill Stifte sortieren. Der Skill ist derselbe. Fast
alles andere unterscheidet sich: die Kamerakalibrierung, der Tisch, die Menschen in
der Nähe, die Türen und Dienste, die jeder Arm nutzen darf, und was letzten Dienstag
schiefging.

Nichts davon gehört in den gemeinsamen Skill. Es gehört zum Agent. Ist es über einen
Laptop, einen Chatverlauf und das Gedächtnis einer Person verstreut, geht es
verloren, sobald Laptop, Modell oder Person wechseln.

Ein Playbook hält es an einem Ort zusammen:

```text
Playbook: der Arm in Werkstatt B
├── Persona und Regeln     wie er sich verhält, wann er sich nicht bewegen darf
├── Skills
│   ├── Stifte sortieren   aus der Bibliothek von Unitree, auf eine Version fixiert
│   └── Standort-Setup     Ihr eigener
├── Memory                 Kalibrierungsnotizen, frühere Läufe, was wo scheiterte
├── Zugangsdaten           für ihn verwendet, aber nicht in seiner Hand
├── Verbindungen           Tools und Dienste, die er aufrufen kann
└── Verlauf                wer was geändert hat, welche Zugangsdaten genutzt wurden
```

## Was wohin gehört

| Was ein physischer Agent braucht | Gemeinsame Skill-Bibliothek | Das Playbook des Agents |
| --- | --- | --- |
| Wie eine Aufgabe erledigt wird | Der veröffentlichte Skill und sein Code | Welche Skills dieser Agent nutzt und in welcher Version |
| Nachweis, dass ein Skill funktioniert | Demovideos (Unitree), gemessener Transfer und Reproduktionsberichte (OpenSauce) | Was geschah, als dieser Roboter ihn hier ausprobierte |
| Passung zum Roboter | Ein Roboter pro Skill (Unitree), Anpassung an einen neuen (OpenSauce) | Die angepasste Version, für die Sie sich entschieden haben |
| Kalibrierung | Ein Ausgangspunkt | Notizen für diesen Roboter an diesem Standort |
| Memory | Innerhalb eines einzelnen Skills, sofern vorhanden | Für alle seine Skills gemeinsam, durchsuchbar nach Ort, Aufgabe und Zeit |
| Regeln und Persona | Sicherheitsgrenzen für die Aufgabe | Dauerhafte Regeln für alle Aufgaben |
| Zugangsdaten | Der lokalen Einrichtung überlassen oder nicht beschrieben | Ein verschlüsselter Vault; der Server kann den Aufruf ausführen, ohne den Wert zu zeigen |
| Nachvollziehbarkeit | Laufprotokolle in einigen Skills | Ein Protokoll über Zugangsdaten, Tool-Aufrufe und Änderungen, an dem sich Manipulationen erkennen lassen |

Die Spalte zu den Bibliotheken beruht auf dem Repository von Unitree und dem
OpenSauce-Paper, wie wir sie am 31. Dezember 2026 gelesen haben. Der
Navigations-Skill von Unitree führt zum Beispiel bereits eine gute lokale Karte von
Orten. Ein Playbook ist für das da, was auch die anderen Skills des Agents wissen
sollten.

## Einen Skill aus einer Bibliothek übernehmen

Ein Skill in einem Playbook kann das Git-Repository benennen, in dem sein Code liegt,
bis hin zum genauen Commit:

```yaml
bundle:
  repository: https://github.com/unitreerobotics/unitree_robotskills
  commit: 30087851a2ef1548a9488719763083a18cd6e7c0
  path: skills/r17a-marker-sort
  license: Apache-2.0
```

Die Anleitung liegt im Playbook, der Code bleibt bei denen, die ihn pflegen. Der
Commit ist fixiert, weil dieser Code einen Arm bewegen kann: Es soll genau das
laufen, was Sie geprüft haben.

Der Code eines Skills lässt sich auf drei Wegen einbinden:

- **Aus Git**, mit festem Commit, wie oben.
- **Aus einem öffentlichen Download**, als ZIP- oder tar.gz-Datei mit SHA-256-Prüfsumme,
  für Skills, die als Paket geteilt werden.
- **Vom eigenen Server.** Wenn Sie AgentPlaybooks
  [selbst hosten](/docs/self-hosting), können Sie dort das ganze Paket speichern.

Bei keinem der drei Wege begrenzen wir die Anzahl der Dateien, ihre Größe oder die
Ordnertiefe. Das ist wichtig, denn Roboter-Skills sind groß: Der größte in der
Bibliothek von Unitree hat mehr als 500 Dateien. Wir haben alle 16 per Git-Verweis
geprüft und alle 16 auf einem selbst gehosteten Testsystem gespeichert und wieder
abgerufen. Die Dateien kamen identisch zurück. Im von uns gehosteten Dienst wird auf
den Code immer nur verwiesen, wir speichern ihn nie.

Genau das wollen wir sein: die Plattform darunter, auf der Skills aus jeder Bibliothek
mit dem Agent zusammenkommen, der sie nutzt. Ein Paket von OpenSauce haben wir noch
nicht ausprobiert.

AgentPlaybooks führt den Code nicht aus und prüft ihn nicht. Wer den Skill ausführt,
lädt ihn herunter und sollte ihn vorher lesen. Unser
[R1-7a-Starter](https://github.com/matebenyovszky/agentplaybooks/tree/main/examples/unitree-r17a-marker-sort)
ist ein vollständiges Beispiel: mit dem Skill von Unitree, einem eigenen Skill für
das Standort-Setup und Regeln, wann der Arm stillhalten muss.

## Warum der Agent seine Teile überdauern sollte

**Das Modell wird wechseln.** Unitree führt für den Skill zum Stiftesortieren schon
heute drei verschiedene Modelle auf. Memory, Regeln und Berechtigungen des Agents
sollten den Wechsel überstehen.

**Die Skills werden wechseln.** Es wird ein besserer erscheinen. Sie sollten ihn
einsetzen können, ohne zu verlieren, was Sie über Ihren eigenen Standort wissen.

**Die Hardware wird wechseln.** Die Kalibrierung muss dann neu gemacht werden, aber
das Gebäude, die Menschen und die Erfahrungen bleiben dieselben.

**Jemand wird fragen, was passiert ist.** Das [Audit-Protokoll](/docs/audit-logs)
zeigt, welche Zugangsdaten verwendet wurden und wer die Einrichtung geändert hat.
Bewegungen zeichnet es nicht auf. Die gehören weiterhin in die Protokolle des
Roboters.

## Was wir noch nicht können

- **Einen Roboter zeigen, der eine echte Aufgabe aus einem Playbook erledigt.** Wir
  haben noch keine von Anfang bis Ende ausgeführt, weder in der Simulation noch auf
  Hardware. Beim Starter wurden nur Laden und Struktur geprüft.
- **Einen Roboter bewegen oder stoppen.** Ein Playbook kann festlegen, dass physische
  Aktionen eine Freigabe brauchen und ein Not-Halt vorgeschrieben ist. Nichts darin
  setzt das an der Maschine durch. Das bleibt Aufgabe der Robotersteuerung und eines
  Menschen daneben.
- **Sagen, welcher Skill zu welchem Roboter passt.** Im Playbook gibt es noch kein
  Roboterprofil. Nichts warnt Sie also, wenn ein Skill für einen anderen Arm
  geschrieben wurde.
- **Einen Skill an einen anderen Roboter anpassen.** Daran arbeitet OpenSauce.

## Wohin das führt

Roboter gehören seit der ersten Woche dieses Projekts im Januar 2026 zu unserem Plan.
Im Oktober kamen
[Skills, die ein Roboter ansehen kann](/blog/skills-a-robot-can-watch), hinzu. Mit den
gemeinsamen Bibliotheken wird klarer, was uns am wichtigsten ist: Skills können
Gemeingut sein, aber jeder physische Agent braucht einen eigenen Ort.

Wenn Sie einen Roboter betreiben, im Labor oder zu Hause, und ihm einen solchen Ort
geben möchten,
[eröffnen Sie ein Issue](https://github.com/matebenyovszky/agentplaybooks/issues).
Aus dem ersten echten Lauf werden wir mehr lernen als aus einer weiteren Tabelle.

*AgentPlaybooks steht in keiner Verbindung zu Unitree oder OpenSauce.*
