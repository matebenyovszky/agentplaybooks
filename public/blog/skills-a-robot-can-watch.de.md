---
title: "Skills, die ein Roboter ansehen kann: Playbooks für Agents mit einem Körper"
description: Ein Skill kann jetzt auf Aufnahmen verweisen, in denen er ausgeführt wird. Für Robotermodelle, die eine Aufgabe aus einer einzigen Demonstration lernen, ist diese Aufnahme der Skill — und ein Playbook ist das, was sie in Ordnung hält.
date: 2026-10-13
author: Mate Benyovszky
---

# Skills, die ein Roboter ansehen kann

AgentPlaybooks ist kein weiterer Skill-Store und keine weitere MCP-Registry.
Skills und MCP-Verbindungen sind Teile eines Playbooks. Das Playbook ist die gesamte
Aufgabe: die Abläufe, die Persona, die Memory, die Verbindungen und die
Zugangsdaten, die ein Agent verwendet, ohne sie je zu sehen — an einem Ort, der keinem
einzelnen Anbieter gehört.

Bei dieser Sichtweise ging es immer um Software-Agents, die zwischen Claude Code,
Cursor, Codex, Hermes und allem, was als Nächstes kommt, wechseln. Wie sich zeigt, ist sie für
Agents mit einem Körper sogar noch wichtiger.

## Warum gerade jetzt

Robotik-Foundation-Models haben sich auf eine Form eingependelt: Ein großes
Vision-Language-Model plant, und eine kleine, schnelle Policy bewegt. Jedes ernstzunehmende Modell wird über
Sprache gesteuert. Schon das macht ein Text-Playbook heute für die Planungsebene eines Roboters
nützlich.

Die neuere Verschiebung betrifft Demonstrationen. [GEN-1.5](https://generalistai.com/blog/gen-1.5)
von Generalist AI lernt eine geschickte Handhabungsaufgabe aus einer
einzigen Demonstration, die in sein Kontextfenster gelegt wird, ganz ohne Trainingslauf. Mehrere
Demonstrationen lassen sich zu einem durchgehenden Verhalten verketten, und eine Aufnahme, die
mit der eigenen Hand eines Menschen gemacht wurde, lässt sich auf den Roboter übertragen.

Liest man das aus der Perspektive der Speicherung, folgen zwei Dinge:

- **Eine Demonstration ist keine Dokumentation neben einem Skill. Sie ist der Skill.** Das
  Modell lädt sie zur Laufzeit.
- **Die Reihenfolge der Demonstrationen ist das Programm.** Etwas muss diese
  Reihenfolge festhalten, versionieren und an den Roboter übergeben, der die Aufgabe gerade ausführt.

Dieses Etwas ist ein Playbook.

## Was ein Skill jetzt mitbringt

Ein Skill kann auf Aufnahmen verweisen, in denen er ausgeführt wird. Sie stehen im
`SKILL.md`-Frontmatter, direkt neben dem Ablauf, den sie demonstrieren:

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

Die Liste ist geordnet, denn ihre Reihenfolge ist die Ausführungsreihenfolge. Jeder Eintrag
gibt an, wo die Aufnahme liegt, und optional die Momente darin, auf die es ankommt.

- **Zwei Detailstufen, ein Block.** Eine `video`-Referenz transportiert Pixel. Eine
  `sensorimotor`-Referenz — typischerweise eine LeRobotDataset-Episode — transportiert zusätzlich Aktionen
  und Propriozeption. Es ist dasselbe in zwei Auflösungen.
- **Eine Aufnahme dessen, was man nicht tun sollte.** `role: warning` kennzeichnet einen Fehlermodus. Ein Modell,
  das aus einer Demonstration lernt, lernt aus *jeder* Demonstration, die ihm gezeigt wird;
  deshalb sagen die Exporte unmissverständlich, dass diese nicht wiederholt werden soll.
- **Fixierte Bytes.** Eine URL benennt, wo eine Aufnahme liegt, nicht, was sie ist. `sha256`
  fixiert die Datei, sodass eine nach der Veröffentlichung ausgetauschte Aufnahme erkennbar ist.

Keine neue Tabelle, kein neuer Endpunkt, kein neues MCP-Werkzeug. Die Demonstrationen stehen im
selben Dokument wie der Ablauf, sodass beide in einem Diff geprüft, gemeinsam
versioniert und gemeinsam zurückgerollt werden.

## Jeder Leser bekommt, was er verwenden kann

Nichts davon ist ein zweites Produkt für Roboter. Jeder Konsument liest denselben Skill:

- `get_skill` über MCP liefert die Demonstrationen bereits aufgelöst zurück, mit einem Link
  pro Aufnahme und pro mit Zeitstempel versehenem Segment.
- Der Markdown-Export stellt sie als Liste mit Zeitstempeln über dem Dokument dar, sodass auch ein
  reiner Text-Agent erfährt, dass die Aufnahmen existieren und in welcher Reihenfolge.
- `apb doctor` meldet einen fehlerhaften Block, bevor Sie ihn pushen. Der Skill-Editor
  im Dashboard zeigt während der Eingabe, wozu der Block aufgelöst wurde, mit demselben Parser
  wie der Server.
- `apb sync` führt die Aufnahmen jedes Skills im Playbook-Manifest auf, sodass ein Playbook
  angibt, welche Hosts ein Agent erreichen muss, bevor es jemand ausführt.
- Ein Client, der den Schlüssel ignoriert, verliert nichts: Der Fließtext ist weiterhin der Skill.

## Memory, die weiß, wo etwas geschah

Die Memory eines Roboters ist episodisch: was er getan hat, wo und wie es lief. Eine Memory kann
jetzt eine Aufnahme der Episode in derselben Form mitführen, die ein Skill verwendet, unter
`metadata.recording`, und unter `metadata.episode` angeben, wo sie stattfand. Das Wann ist
das eigene `memory_at` der Memory.

Diese gemeinsame Form ist Absicht. Ein erfolgreicher Durchlauf, aufgezeichnet und gemerkt, kann
zu den Demonstrationen eines Skills befördert werden. Die Memory wird zum Skill.

Die schriftliche Zusammenfassung bleibt das Austauschformat. Sie ist das, was die Suche findet und
was ein reiner Text-Agent liest. Die Aufnahme ist ein Verweis daneben, niemals ein
Ersatz.

## Zugangsdaten für ein Gebäude, nicht nur für eine API

Ein eingesetzter Roboter braucht Zugangsdaten, an die Software-Agents nie denken: Aufzugs-
und Tür-APIs, Gebäudezugang, Flotten-Tokens, WLAN. Sie fallen in zwei Gruppen,
und der Vault deckt bereits beide ab.

- **Die meisten sollten den Roboter nie erreichen.** Aufzugs- und Zutrittskontroll-APIs sind
  gewöhnliches HTTPS mit OAuth, also ruft der Roboter sie über `use_secret` auf, und das
  Token wird auf dem Server eingesetzt. Der Roboter hält es nie.
- **Einige wenige müssen offengelegt werden**, etwa ein WLAN-Passwort, das der Roboter in
  seinen eigenen Netzwerkstack eingeben muss. Das ist die enge, bewusst gekennzeichnete Ausnahme.

Ein offengelegter Wert lässt sich nicht zurückholen. Die entscheidenden Schutzmaßnahmen sind daher eine
separate, explizite Offenlegungsberechtigung pro Secret, ein vollständiger Audit-Trail, Rotation —
und ein Ablaufdatum, das tatsächlich durchgesetzt wird. Ein abgelaufenes Secret wird jetzt von
jedem Pfad abgelehnt, der es verwenden würde.

## Was wir bewusst nicht gebaut haben

Wir haben eine MQTT-Brücke für VDA-5050-Flotten gründlich geprüft und uns dagegen entschieden.
AgentPlaybooks läuft als zustandslose Anfragen, und das Halten von Broker-Verbindungen würde
die einzige zustandsbehaftete Komponente im System hinzufügen, um eine Welt zu bedienen, die hier nicht das
primäre Publikum ist.

Stattdessen gilt das Muster: **Der Roboter hält die Verbindung; der Vault hält die
Zugangsdaten.** Dieselbe Antwort gilt für ROS 2 DDS und gRPC-Streams.

## Bevor Sie sich darauf verlassen

- **Nicht gelistet ist nicht privat.** Ein YouTube-Link ist für jeden sichtbar, der ihn hat.
  Aufnahmen von Gebäudeinnenräumen, Personen oder Zugangspunkten brauchen in der Regel Ihren eigenen
  Speicher, hinter `provider: url` und einem `sha256`.
- **Ein Playbook kann eine Maschine bewegen.** Das Manifest enthält bereits Richtlinien für
  physische Aktionen, menschliche Freigabe und einen Not-Halt. Nutzen Sie sie und schreiben Sie die
  Sicherheitshinweise in den Skill, wo jeder Leser sie sieht.

## Was als Nächstes kommt

Ein Embodiment-Profil im Manifest, damit ein Export weiß, welche Skills zu welchem
Roboter passen. Eine Offenlegungsberechtigung, getrennt vom Lesezugriff. Und ein Roboter — oder ein
Simulator —, der eine echte Aufgabe von Anfang bis Ende aus einem Playbook erledigt.

Die Dokumentation enthält die Details: [Demonstrationen](/docs/demonstrations) und
[Memory](/docs/memory).
