# ReDo — Verlauf und Bonusstatistik

## Status und Ziel

**Bestätigter Wunsch:** Eine kleine Statistik zeigt je Tag die Anzahl erledigter Aufgaben und die Summe ihrer geschätzten Dauern, einschließlich einmaliger Aufgaben. Sie ist eine Bonusfunktion, nachrangig zur Aufgabenverwaltung und Planung.

**Bestätigte Darstellung (8. Dezember 2026):** Ein kleines Balkendiagramm. X-Achse: die einzelnen Tage. Y-Achse: die Gesamtzeit des Tages (Summe der festgehaltenen geschätzten Minuten aller tatsächlichen Erledigungen, einschließlich einmaliger Aufgaben ohne Budget). Jeder Balken, der die Sollzeit des Tages erreicht oder überschreitet, ist grün. Sollzeit ist das Tagesbudget dieses Tages. Umsetzungsdetails (Zeitraum, Sollzeit vergangener Tage, Markierung) stehen in IMPLEMENTIERUNGSANNAHMEN.md (A16, A47–A49).

## Abgrenzung zur Vorschau

Die Statistik beschreibt tatsächliche Erledigungen. Annahmen der Zukunftsvorschau dürfen niemals als echte Erledigungen gezählt werden.

Eine heute erledigte Aufgabe aus dem morgigen Plan zählt heute. Der ursprüngliche Plan- oder Fälligkeitstag ist nicht der Erledigungstag. Aufgaben, die nur wegen der Erledigungsannahme aus späteren Vorschautagen verschwinden, zählen nicht zur Statistik.

## Bestätigte Kennzahlen

- Je Tag die Anzahl erledigter Aufgaben anzeigen.
- Je Tag die Summe ihrer geschätzten Dauern anzeigen, ausdrücklich als geschätzte Minuten und nicht als gemessene Arbeitszeit.
- Einmalige Aufgaben mitzählen, auch wenn sie das Tagesbudget nicht reduzieren (ob sie es tun, ist seit F39 je Aufgabe wählbar).

Beispiel: 40 Minuten Routine plus 25 Minuten einmalige Aufgaben ergeben 65 geschätzte erledigte Minuten; das Budget wurde trotzdem nur mit 40 Minuten belastet.

**Darstellungsvorschläge, noch nicht beschlossen:** Wiederkehrende und einmalige Minuten unterscheidbar halten; eine einfache Tagesliste oder ein kleines Balkendiagramm verwenden. Darstellungsform und Zeitraum sind offen.

Ein Timer oder das Stoppen tatsächlicher Arbeitszeit ist dafür nicht erforderlich und bislang nicht beschlossen.

## Datengrundlage

Ein lokaler Erledigungsverlauf wird bereits benötigt, um heute erledigte budgetrelevante Aufgaben bei Neuberechnungen genau einmal anzurechnen. Die Bonusstatistik kann auf dieser Datengrundlage aufbauen.

**Technischer Vorschlag:** Pro tatsächlicher Erledigung einen eigenen Datensatz mit Aufgabenbezug und tatsächlichem Erledigungszeitpunkt führen. Wiederholtes Anzeigen oder Neuberechnen erzeugt keine neuen Erledigungen.

**Bestätigte historische Stabilität der Dauer:** Die geschätzte Dauer wird bei jeder tatsächlichen Erledigung festgehalten. Statistik und verbrauchtes Tagesbudget verwenden diesen historischen Wert. Beispiel: Eine mit 15 Minuten erfasste Erledigung bleibt bei 15 Minuten, auch wenn die Aufgabe künftig 20 Minuten dauert. Neue Erledigungen verwenden die dann hinterlegte Dauer.

**Ergänzender technischer Vorschlag:** Auch Name, Raum und Budgetrelevanz zum Erledigungszeitpunkt als Momentaufnahme erhalten, damit spätere Änderungen oder Löschungen keine unbeabsichtigten Auswirkungen auf den Verlauf haben. Diese zusätzlichen Momentaufnahmen sind noch nicht ausdrücklich bestätigt. Beim Löschen eines Bereichs müssen die aktuellen Aufgaben erhalten und ohne Zuordnung weitergeführt werden; das ist bestätigt.

Die Regel „jede Aufgabe höchstens einmal offen“ verhindert keine Historie mehrerer tatsächlicher Erledigungen derselben wiederkehrenden Aufgabe an verschiedenen Terminen. Bei stapelnden Aufgaben (F37) ist jeder abgehakte Durchgang eine eigene Erledigung, auch mehrere am selben Tag.

**Bestätigt (F38):** Weggeklickte Aufgaben sind keine Erledigungen. Sie zählen weder in der Statistik noch im Budget.

## Rückgängig und Korrekturen

**Bestätigt:** Eine Erledigung lässt sich rückgängig machen. Sie zählt danach nicht mehr in der Statistik und nicht mehr zum Budgetverbrauch ihres tatsächlichen Erledigungstags. Fälligkeit und Überfälligkeitsbonus der Aufgabe werden konsistent wiederhergestellt. Bei einer einmaligen Aufgabe entfällt allein der Statistikbeitrag, da sie das Budget vorher nicht belastet hat.

**Bestätigte Reichweite:** Rückgängig wird nur unmittelbar nach dem Abhaken benötigt, nicht später über den Verlauf. Die Rücknahme muss gezielt die betroffene Erledigung korrigieren. Wiederholte Neuberechnung darf sie nicht erneut mitzählen. Genaue Darstellung und Angebotsdauer bleiben offen; siehe PLANUNGSREGELN.md, Abschnitt 11.

## Verlauf gelöschter Aufgaben

**Bestätigt:** Löschen einer Aufgabe entfernt nicht ihre tatsächlichen Erledigungen. Bereits gezählte Aufgaben und geschätzte Minuten bleiben in der Tagesstatistik erhalten; bereits verbrauchtes Budget bleibt verbraucht. Dies gilt auch nach Neustart und Wiederherstellung aus einer Sicherungsdatei.

Die aktive Aufgabe wird nach dem Löschen nicht weiter eingeplant. Verlauf und Auswertung dürfen deshalb nicht voraussetzen, dass jede frühere Erledigung noch eine vorhandene aktive Aufgabe referenziert. Wie die Historie bezeichnet wird, ist ein Darstellungsdetail; das Erhalten historischer Namen ist oben als Umsetzungsvorschlag beschrieben.

## Offene Fragen

- Wie lange wird der Verlauf aufbewahrt und welche Tage sind sichtbar?
- Genaue Darstellung und Dauer der unmittelbaren Rückgängig-Funktion; kein späteres Rückgängigmachen über den Verlauf erforderlich.
- Sollen historische Bezeichnungen und Bereichsnamen bei späteren Änderungen erhalten bleiben? Historische Dauerwerte bleiben bereits aufgrund einer bestätigten Regel unverändert.
- Wie werden historische Tage bei Zeitzonenwechsel behandelt? Dazu ist eine einheitliche Datumsregel für Planung und Statistik erforderlich.

Diese Fragen stehen auch in OFFENE-FRAGEN.md. Das Vorhandensein dieses Dokuments macht die Empfehlungen nicht zu bestätigten Anforderungen.
