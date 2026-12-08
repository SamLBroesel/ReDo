# ReDo — Funktionsumfang

## Ziel

**Bestätigt:** ReDo verwaltet Aufgaben und erstellt anhand eines verfügbaren Zeitbudgets Vorschläge für einen Tagesplan. Fälligkeit und Überfälligkeit beeinflussen die Priorität. Der erste Anwendungsfall sind Haushalts- und Putzaufgaben.

## Anforderungen der ersten Version

| ID | Bestätigte Anforderung |
|---|---|
| F01 | Die App wird als PWA über GitHub Pages bereitgestellt. Primäres Ziel der ersten Version sind Android-Handys. |
| F02 | Die App funktioniert offline. |
| F03 | Die erste Version benötigt keine Synchronisation. **Ergänzt (8. Dezember 2026):** Ein optionaler Dropbox-Abgleich ist hinzugekommen (F41); ohne Verbindung bleibt alles lokal. |
| F04 | Aufgaben lassen sich verwalten. Einzelne Bedienaktionen sind noch auszuarbeiten. |
| F05 | Jede Aufgabe besitzt eine geschätzte Dauer. |
| F06 | Aufgaben können einen Wiederholungsrhythmus haben. |
| F07 | Aufgaben ohne Wiederholungsrhythmus sind ebenfalls möglich. |
| F08 | Aufgaben können optional einem selbst angelegten Raum oder Bereich zugeordnet werden. Dieselbe Tätigkeit in verschiedenen Räumen wird als separate Aufgabe mit eigener Dauer, Fälligkeit, Erledigung und eigenem Rhythmus geführt. Aufgaben ohne Zuordnung sind möglich. Weitere Gliederungsebenen und gemeinsame Tätigkeitsvorlagen sind offen. |
| F09 | Der Nutzer kann ein Wochenprofil mit einem Zeitbudget je Wochentag festlegen und das Budget für einzelne Kalendertage abweichend anpassen. |
| F10 | Die App schlägt automatisch passende Aufgaben für heute vor. |
| F11 | Die Tagesvorschau umfasst 14 Tage. Als vorgeschlagene Zählweise gilt heute plus die folgenden 13 Tage; die Zählweise ist noch nicht ausdrücklich bestätigt. |
| F12 | Aufgaben besitzen die einstellbare Basis-Wichtigkeit „normal“, „wichtig“ oder „sehr wichtig“. ReDo berechnet daraus eine feinere interne Priorität, die bei zunehmender Überfälligkeit bzw. Liegezeit steigt. Formel bestätigt am 8. Dezember 2026, siehe PLANUNGSREGELN.md, Abschnitt 5. |
| F13 | Unerledigte Aufgaben bleiben fällig und werden am Folgetag erneut berücksichtigt. |
| F14 | Zukünftig fällige Aufgaben erscheinen vor ihrem Fälligkeitsdatum nicht automatisch im heutigen Ablauf. In der Vorschau sind sie sichtbar und können bewusst vorzeitig erledigt werden. |
| F15 | Aufgaben lassen sich abhaken. |
| F16 | Wiederkehrende Aufgaben unterstützen sowohl Intervalle ab tatsächlicher Erledigung als auch feste Kalenderregeln wie „jeden Freitag“. Bei Intervallen beginnt der Rhythmus nach dem Erledigen neu. Bei Kalenderregeln wird der erledigte Termin erfüllt und der nächste reguläre Termin verwendet, auch bei vorzeitiger Erledigung. Verpasste Termine erzeugen keine mehrfachen Rückstände. |
| F17 | Im Tagesplan kann der Nutzer die Ausführungsreihenfolge manuell ändern. Dies ist eine persönliche Reihenfolge und verändert weder Wichtigkeit noch die automatische Auswahlpriorität. Die erste Version muss diese Reihenfolge nicht speichern oder nach Neuberechnungen erhalten. Weitere Ansichten mit Umsortierung sind nicht beschlossen. |
| F18 | Die automatische Auswahl hält das Zeitbudget ein: Passt eine Aufgabe nicht mehr, wird nach einer passenden kürzeren Aufgabe gesucht. Automatische Teilung oder stilles Überschreiten sind nicht vorgesehen. |
| F19 | Die Mehrtagesvorschau bietet zwei Modi: Erledigung früherer Tagespläne annehmen oder keine Erledigung annehmen. Im ersten Modus wird bei Abweichungen neu berechnet. Die Modi gelten auch für einmalige Aufgaben. Einplanen und Umschalten verändern keine echten Erledigungen. |
| F20 | Neue Aufgaben sind standardmäßig heute fällig; ein anderes erstes Fälligkeitsdatum kann gewählt werden. Fälligkeit garantiert keinen Platz im heutigen budgetierten Plan. |
| F21 | Einmalige Aufgaben bleiben nach Erledigung im Verlauf erhalten und kehren nicht automatisch wieder. |
| F22 | Fällige einmalige Aufgaben werden zusätzlich zu den budgetierten Aufgaben angezeigt. Ihre Dauer wird nicht vom täglichen Zeitbudget abgezogen. Sie bleiben auch sichtbar, wenn das Budget ausgeschöpft ist. Die Regel schließt ein Budget von null ein. **Geändert durch F39:** Das gilt nur noch für einmalige Aufgaben, bei denen „Zählt zum Tagesbudget“ abgewählt ist. |
| F23 | Jede ausführbare Aufgabe kann höchstens einmal offen sein. Verpasste Wiederholungen erzeugen keine zusätzlichen offenen Kopien. Nach später Erledigung einer Kalenderaufgabe gilt der nächste reguläre Termin. **Ausnahme (F37):** Aufgaben mit der Option „Stapeln“. |
| F24 | Die gewählte Wichtigkeit ist ein Ausgangswert. Wiederholt verpasste Kalendertermine und lange überfällige Aufgaben erhöhen die berechnete Priorität, ohne dass der Nutzer kleinteilige Werte einstellen oder sehen muss. Nach Erledigung wird der angesammelte Überfälligkeitsbonus zurückgesetzt; die gewählte Basis-Wichtigkeit bleibt erhalten. |
| F25 | Die Erledigungsannahme für die Vorschau ist standardmäßig eingeschaltet. Die letzte Auswahl wird lokal als appweite Einstellung gespeichert und beim erneuten Öffnen wiederhergestellt. |
| F26 | Bereits heute erledigte wiederkehrende Aufgaben werden bei Neuberechnung vom heutigen Zeitbudget abgezogen. Bei 60 Minuten Budget und 20 Minuten erledigten Aufgaben verbleiben 40 Minuten für weitere Vorschläge. Einmalige Aufgaben bleiben ausgenommen. |
| F27 | Aufgaben aus zukünftigen Tagesansichten können bereits heute abgehakt werden. Als tatsächlicher Erledigungstag gilt heute, nicht der angezeigte zukünftige Plantag. Bei wiederkehrenden Aufgaben wird die Dauer heute angerechnet, bei einmaligen Aufgaben nicht. Die Zukunftsvorschau wird entsprechend neu berechnet. |
| F28 | Direkt nach dem Abhaken lässt sich eine Erledigung rückgängig machen. Fälligkeit, Überfälligkeitsbonus, Budget und Statistik müssen dabei konsistent korrigiert werden. Eine spätere Rücknahme über den Verlauf ist für die erste Version nicht erforderlich. Genaue Darstellung und Dauer des unmittelbaren Rückgängig-Angebots sind noch offen. |
| F29 | Bewusstes manuelles Erledigen über dem verbleibenden Tagesbudget ist zulässig. Die Überschreitung wird angezeigt – **als Lob in Grün, nicht als Warnung** (bestätigt 8. Dezember 2026: mehr geschafft ist etwas Gutes). Die automatische Auswahl hält weiterhin das Budget ein. |
| F30 | Bereits die erste Version bietet vollständigen Datei-Export und -Import ohne Dropbox. Die Sicherung enthält Aufgaben, Bereiche, Verlauf, Budgets und Einstellungen. Ein Import ersetzt nach Prüfung und Bestätigung den vorhandenen Datenbestand vollständig; kein Zusammenführen. Das Dateiformat ist noch ein technischer Umsetzungsvorschlag. |
| F31 | Der Nutzer kann eigene Räume oder Bereiche anlegen. Eine Aufgabe braucht keine Raumzuordnung, beispielsweise „Versicherung prüfen“. Beim Löschen eines Bereichs bleiben seine Aufgaben erhalten und werden ohne Zuordnung weitergeführt. Weitere Bearbeitungsdetails sind noch offen. |
| F32 | Wiederholungen unterstützen „alle X Tage“, „alle X Wochen“ und „alle X Monate“ ab Erledigung sowie feste Wochentage, auch mehrere wie Montag und Donnerstag. Die Fälligkeit besitzt in der ersten Version ein Datum, keine Uhrzeit. |
| F33 | Bereits die erste Version zeigt fällige wiederkehrende Aufgaben, die nicht mehr ins Budget passen, im aufklappbaren Bereich „Weitere fällige Aufgaben“. Sie können dort manuell abgehakt werden; dabei darf das Budget sichtbar überschritten werden. |
| F34 | Die geschätzte Dauer einer Erledigung wird zum Erledigungszeitpunkt festgehalten. Spätere Änderungen der Aufgabendauer verändern weder historische Statistikwerte noch bereits erfassten Budgetverbrauch. |
| F35 | Beim Löschen einer Aufgabe bleibt ihr tatsächlicher Erledigungsverlauf erhalten. Die gelöschte Aufgabe wird nicht mehr geplant; vergangene Statistikwerte und bereits verbrauchtes Tagesbudget bleiben unverändert. |
| F36 | Aufgaben, die nur gemeinsam sinnvoll sind, lassen sich zu einem **Arbeitspaket** zusammenfassen (Beispiel: Fenster putzen, Fensterbrett abwischen, Fensterrahmen putzen). Fälligkeit, Wichtigkeit und Wiederholung kommen vom Paket; jede Aufgabe behält Name, eigene Dauer und optionalen Bereich. Das Paket wird immer gemeinsam aktiviert und im Zeitbudget ganz oder gar nicht eingeplant, die Aufgaben werden einzeln abgehakt. Die nächste Runde beginnt erst, wenn alle Aufgaben des Pakets erledigt sind. Auch einmalige Pakete sind möglich; sie folgen den Regeln einmaliger Aufgaben, einschließlich der Wahl „Zählt zum Tagesbudget“ (F39). Beim Anlegen bleibt das Paketfenster nach dem Speichern offen und bietet „Aufgabe hinzufügen“, bis alle Aufgaben angelegt sind (F44). Details siehe PLANUNGSREGELN.md §13. |
| F37 | Eine wiederkehrende Aufgabe kann optional **stapeln**: Wird sie nicht erledigt, verfällt der Termin nicht, sondern mit jedem weiteren Wiederholungstermin kommt ein zusätzlicher offener Durchgang hinzu (Beispiel: Wäsche waschen). Jeder Durchgang wird einzeln im Zeitbudget eingeplant und einzeln abgehakt. Je Aufgabe kann optional eine Höchstzahl gleichzeitig offener Durchgänge festgelegt werden. Details siehe PLANUNGSREGELN.md §14. |
| F38 | Anstehende Aufgaben lassen sich **wegklicken**, wenn sie nicht nötig sind (Beispiel: Pappe wegbringen, aber es ist keine da). Der Termin gilt danach wie beim Abhaken als abgeschlossen, ist aber keine Erledigung: kein Budgetverbrauch, keine Statistik. Bei stapelnden Aufgaben entfernt ein Klick einen Durchgang. Details siehe PLANUNGSREGELN.md §15. |
| F39 | Bei einmaligen Einzelaufgaben und einmaligen Arbeitspaketen ist wählbar, ob sie **zum Tagesbudget zählen**. Standard für neue Aufgaben: zählt. Dann wird die Aufgabe wie eine wiederkehrende nach Priorität im Zeitbudget eingeplant (ganz oder gar nicht, sonst „Weitere fällige Aufgaben“) und verbraucht beim Abhaken Budget. Ohne Budget gilt F22 unverändert. Bereits vorhandene einmalige Aufgaben und Pakete behalten das bisherige Verhalten (kein Budget). Wiederkehrende Aufgaben und Pakete zählen immer; ein budgetiertes einmaliges Paket wird wie in F36 ganz oder gar nicht eingeplant. Details siehe PLANUNGSREGELN.md §16. |
| F40 | In der heutigen Tagesansicht lassen sich Aufgaben und Arbeitspakete aus „Weitere fällige Aufgaben“ **vorziehen**. Vorgezogenes steht vor der automatischen Auswahl und belegt Zeitbudget; die automatische Auswahl füllt nur das restliche Budget auf, verdrängte Aufgaben rutschen in „Weitere fällige Aufgaben“. Das Vorziehen gilt für den heutigen Tag, bleibt nach einem Neustart erhalten und verfällt am nächsten Tag. Es ist kein Vorziehen künftiger Termine (F14) und ändert keine Priorität. Details siehe PLANUNGSREGELN.md §17. |
| F41 | Optionaler **Abgleich über Dropbox** zwischen mehreren Geräten (Handy, PC-Browser). Zusammenführen je Feld; bei Konflikt im selben Feld gewinnt die spätere Änderung, Löschen gewinnt gegen Bearbeiten, Erledigungen beider Geräte bleiben erhalten; dieselbe Aufgabe am selben Tag auf zwei Geräten abgehakt zählt einmal (außer bei stapelnden Aufgaben). Bei der ersten Verbindung wird eine leere Seite übernommen, sonst entscheidet der Nutzer, welche Seite gilt. Abgleich automatisch (Start, sichtbar/online, kurz nach Änderungen) und auf Knopfdruck; offline unverändert nutzbar. Details siehe SYNCHRONISATION.md. |
| F42 | Die **Aufgabenliste** ist sortiert und nach Bereich gruppiert: Arbeitspakete als eigene Gruppe oben, darunter je Bereich eine Gruppe, Bereiche alphabetisch, „Ohne Bereich“ zuletzt; innerhalb der Gruppen alphabetisch nach Name. (Bestätigt 8. Dezember 2026; Sortierdetails siehe IMPLEMENTIERUNGSANNAHMEN.md A46.) |
| F43 | In der **heutigen Tagesansicht** bleiben heute erledigte Aufgaben stehen, abgehakt und ausgegraut. Noch offene Aufgaben stehen darüber, erledigte rutschen nach unten. So ist sichtbar, wie viel schon geschafft ist. (Bestätigt 8. Dezember 2026.) |
| F44 | Das Fenster eines neuen **Arbeitspakets** bleibt nach dem Speichern offen und enthält „Aufgabe hinzufügen“. Darüber lassen sich nacheinander alle Aufgaben anlegen; erst danach schließt der Nutzer das Fenster. (Bestätigt 8. Dezember 2026.) |
| F45 | Die **Statistik** ist ein kleines Balkendiagramm: X-Achse die einzelnen Tage, Y-Achse die Gesamtzeit (geschätzte Minuten aller Erledigungen des Tages). Jeder Balken, der die Sollzeit des Tages (Tagesbudget) überschreitet, ist grün. (Bestätigt 8. Dezember 2026; Details siehe VERLAUF-UND-STATISTIK.md.) |

**Ergänzung zu F18:** Nicht passende fällige wiederkehrende Aufgaben sind nach F33 separat erreichbar. Sie zählen erst bei tatsächlicher Erledigung zum verbrauchten Budget. Ihre zusätzliche Anzeige allein erweitert nicht den automatisch ausgewählten Plan innerhalb des Budgets.

**Abgrenzung:** F18 betrifft die budgetierte Auswahl wiederkehrender Aufgaben. Einmalige Aufgaben nach F22 werden unabhängig davon angezeigt und benötigen keine optionale Übernahme, um trotz ausgeschöpften Budgets sichtbar zu sein. Einmalige Aufgaben mit zukünftigem Termin bleiben nach F14 vor diesem Termin aus dem automatischen Tagesablauf ausgeschlossen.

## Beispiele aus dem Nutzungsszenario

- „Staub wischen“ kommt im Wohnzimmer und im Bad vor.
- „Müll rausbringen“ kommt nur in der Küche vor.
- Eine seit gestern fällige, unerledigte wiederkehrende Aufgabe wird heute erneut für die budgetierte Auswahl berücksichtigt. Ob sie tatsächlich hineinpasst, hängt von Priorität und Dauer ab. Eine fällige einmalige Aufgabe wird unabhängig vom Budget angezeigt.
- Eine erst am Freitag fällige Aufgabe erscheint bis dahin nicht im automatischen Tagesablauf.
- Bei einem Budget von einer Stunde wird ein entsprechender Aufgabenvorschlag erstellt. Nicht passende Aufgaben werden für die automatische Auswahl ausgelassen; passende kürzere Aufgaben können nachrücken.

## Späterer Ausbau

**Bestätigte Richtung:** Synchronisation verwendet Dropbox. **Umgesetzt (8. Dezember 2026):** F41, Konfliktregeln und Ablauf siehe SYNCHRONISATION.md. Damit ist auch die Nutzung im Browser auf dem PC vorgesehen. Eine Unterstützung von Apple-Geräten ist nicht erforderlich.

## Gewünschte Bonusfunktion: Tagesstatistik

**Bestätigter Wunsch, nachrangig zur Kernplanung:** Eine kleine Statistik zeigt, wie viel an welchem Tag erledigt wurde. Tatsächliche Erledigungen zählen am tatsächlichen Erledigungstag, nicht am ursprünglichen Plan- oder Fälligkeitstag. Simulierte Erledigungen aus der Vorschau zählen nicht.

**Bestätigt:** Anzahl erledigter Aufgaben und Summe ihrer geschätzten Dauern pro Tag anzeigen. Einmalige Aufgaben mitzählen, auch wenn sie nicht das Zeitbudget belasten. Die Minuten sind ausdrücklich geschätzt und nicht mit einer Stoppuhr gemessen. Darstellung als Balkendiagramm (F45). Details und offene Fragen stehen in [VERLAUF-UND-STATISTIK.md](VERLAUF-UND-STATISTIK.md).

## Noch nicht als Funktionsumfang beschlossen

Erinnerungen, Benachrichtigungen, Timer, tatsächliche Zeitmessung, gemeinsame Haushalte, Konten, Vorlagen und KI-Funktionen wurden bislang nicht angefordert. Lokale Sicherung und Wiederherstellung sind bestätigt. Die Tagesstatistik ist ausdrücklich als Bonus gewünscht.

## Prüffälle aus den bestätigten Anforderungen

1. Eine Aufgabe kann mit Dauer und mit oder ohne Rhythmus geführt werden.
2. „Staub wischen im Wohnzimmer“ und „Staub wischen im Bad“ haben eigene Dauer, Fälligkeit, Erledigung und eigenen Rhythmus. Das Abhaken im Wohnzimmer erledigt die Aufgabe im Bad nicht. „Müll rausbringen“ kann allein in der Küche existieren.
3. Eine zukünftig fällige Aufgabe gelangt vor ihrem Termin nicht automatisch in den Tagesplan.
4. Eine nicht erledigte fällige Aufgabe bleibt nach dem Tageswechsel für die Auswahl verfügbar.
5. Bei einem Intervall ab Erledigung wird die nächste Fälligkeit nach dem Abhaken vom tatsächlichen Erledigungszeitpunkt aus bestimmt. Bei „jeden Freitag“ bleibt die Regel freitagsbezogen. Eine am Sonntag nachgeholte Freitagsaufgabe ist am nächsten Freitag wieder fällig; eine für morgen angezeigte Freitagsaufgabe, die schon Donnerstag erledigt wird, erst am Freitag der folgenden Woche.
6. Manuelles Umsortieren im Tagesplan ändert nur die persönliche Ausführungsreihenfolge. Die Basis-Wichtigkeit und berechnete Priorität der Aufgaben bleiben unverändert.
7. Nach einmaligem vollständigem Laden können die Kernfunktionen ohne Verbindung genutzt werden. Der Offline-Lebenszyklus ist in den technischen Leitplanken beschrieben.
8. Bei 60 Minuten Budget und drei fälligen Aufgaben mit 40, 30 und 15 Minuten in absteigender Priorität passen die Aufgaben mit 40 und 15 Minuten in den Vorschlag. Die 30-Minuten-Aufgabe bleibt unerledigt und fällig.
9. Bei eingeschalteter Erledigungsannahme erscheint eine heute eingeplante Aufgabe morgen nicht nochmals als unerledigt, sofern ihre nächste angenommene Fälligkeit erst später liegt. Wird sie tatsächlich nicht erledigt, berücksichtigt die neu berechnete Vorschau sie erneut als fällig. Bei ausgeschalteter Erledigungsannahme bleibt dieselbe offene Aufgabe auch in späteren Tagesvorschlägen verfügbar. Keine simulierte Erledigung wird als echte Erledigung gespeichert.
10. Bei 60 Minuten Budget können 60 Minuten wiederkehrende Aufgaben und zusätzlich eine fällige einmalige Aufgabe mit 30 Minuten angezeigt werden. Das budgetierte Volumen bleibt 60 Minuten; die zusätzliche Aufgabe hat weiterhin eine eigene Dauer von 30 Minuten.
11. Bei null Minuten Budget bleibt eine fällige einmalige Aufgabe sichtbar. Eine erst künftig fällige einmalige Aufgabe wird nicht vorzeitig im automatischen Tagesablauf angezeigt.
12. Eine neu angelegte wiederkehrende Aufgabe ist standardmäßig heute fällig. Passt sie nicht in die heutige budgetierte Auswahl, bleibt sie fällig und kann in der morgigen Vorschau berücksichtigt werden.
13. Eine Freitagsaufgabe bleibt auch nach zwei verpassten Freitagen genau eine offene Aufgabe. Ihre berechnete Priorität steigt mit dem Rückstand. Die Version je Raum ist dabei eine eigenständige Aufgabe, keine Rückstandskopie.
14. Bei eingeschalteter Erledigungsannahme wird eine heute zusätzlich angezeigte einmalige Aufgabe für die Vorschau als heute erledigt angenommen und morgen nicht nochmals angezeigt. Bei ausgeschalteter Annahme bleibt sie in den Tagesvorschauen ab ihrer Fälligkeit sichtbar, bis sie tatsächlich erledigt wird. Sie zählt in keinem Modus zum Zeitbudget.
15. Das Umschalten der Vorschau verändert weder die gewählte Basis-Wichtigkeit noch reale Fälligkeiten, Erledigungen oder die Anzahl offener Aufgaben.
16. Ohne bisher gespeicherte Auswahl ist die Erledigungsannahme eingeschaltet. Nach Ausschalten, Schließen und erneutem Öffnen bleibt sie ausgeschaltet; dies funktioniert auch offline.
17. Eine überfällige wiederkehrende Aufgabe verliert beim tatsächlichen Erledigen ihren angesammelten Überfälligkeitsbonus. Ihre Basis-Wichtigkeit bleibt gleich; bei erneutem Rückstand kann für die neue Fälligkeit wieder ein Bonus entstehen.
18. Ein Samstag mit 90 Minuten im Wochenprofil verwendet dieses Budget. Wird für einen konkreten Samstag eine Ausnahme von 30 Minuten gesetzt, gelten an diesem Datum 30 Minuten; die anderen Samstage behalten 90 Minuten. Diese Zahlen sind nur Beispieldaten, keine vorbelegten Standardwerte.
19. Nach Erledigung einer wiederkehrenden 20-Minuten-Aufgabe verbleiben bei 60 Minuten Tagesbudget 40 Minuten. Wiederholte Neuberechnung zieht dieselbe Erledigung nicht mehrfach ab.
20. Eine für morgen angezeigte wiederkehrende Aufgabe mit 15 Minuten wird heute abgehakt. Ihre 15 Minuten werden heute angerechnet und später nicht nochmals allein wegen des ursprünglichen morgigen Plans. Bei Intervall ab Erledigung beginnt die Wiederholung heute. Bei Kalenderregeln gilt der vorgezogene Termin als erfüllt; danach folgt der nächste reguläre Termin.
21. Eine für morgen angezeigte einmalige Aufgabe kann heute abgehakt werden. Sie ist dann tatsächlich erledigt und bleibt außerhalb des heutigen Zeitbudgets. In der morgigen Vorschau verschwindet sie in beiden Vorschaumodi.
22. Die Bonusstatistik berücksichtigt nur tatsächliche Erledigungen und ordnet eine vorgezogene Erledigung dem tatsächlichen Tag zu.
23. Nach Rückgängigmachen einer Erledigung ist die entsprechende Aufgabe wieder offen. Die ursprüngliche Fälligkeit gilt wieder; der Überfälligkeitsbonus wird anhand dieser Fälligkeit und des aktuellen Datums berechnet. Die zurückgenommene Erledigung belastet das Tagesbudget und die Statistik nicht mehr.
24. Bei 60 Minuten Budget und 50 bereits verbrauchten Minuten darf eine weitere 20-Minuten-Aufgabe manuell erledigt werden. Die App zeigt 70 verbrauchte Minuten und 10 Minuten Überschreitung; sie plant keine weiteren wiederkehrenden Aufgaben automatisch ein.
25. Zwei tatsächlich erledigte Aufgaben mit 20 Minuten Routine und 15 Minuten einmaliger Aufgabe ergeben in der Statistik zwei Aufgaben und 35 geschätzte Minuten. Das Tagesbudget wird nur mit 20 Minuten belastet.
26. Eine Aufgabe ohne Raumzuordnung lässt sich mit Dauer, Fälligkeit und gegebenenfalls Rhythmus verwalten und wie andere Aufgaben planen und abhaken.
27. Eigene Räume oder Bereiche lassen sich anlegen und Aufgaben zuweisen, ohne eine feste Liste vorgegebener Räume verwenden zu müssen.
28. Daten können auf dem Android-Handy als lokale Sicherungsdatei exportiert und später importiert werden, ohne Dropbox oder eine Internetverbindung vorauszusetzen. Der genaue Importablauf wird noch festgelegt.
29. Nach Prüfung einer gültigen Sicherung und Bestätigung ersetzt ein Import Aufgaben, Bereiche, Verlauf, Budgets und Einstellungen vollständig. Vorhandene Daten werden nicht mit den importierten Aufgaben zusammengeführt. Eine ungültige Datei darf den aktuellen Bestand nicht verändern.
30. Eine Aufgabe kann für Montag und Donnerstag konfiguriert werden. Verpasste Wochentage erzeugen trotzdem keine mehrfachen offenen Kopien. Uhrzeit-Eingaben sind in der ersten Version nicht erforderlich.
31. Bei 60 Minuten Budget und einer 75-Minuten-Aufgabe wird diese nicht automatisch eingeplant, ist aber unter „Weitere fällige Aufgaben“ erreichbar. Manuelles Erledigen zählt ihre 75 Minuten heute und zeigt bei zuvor unverbrauchtem Budget eine Überschreitung von 15 Minuten an.
32. Nach Löschen des Bereichs „Bad“ bleiben dessen Aufgaben mit unveränderter Dauer, Fälligkeit, Wichtigkeit und Wiederholung erhalten; lediglich die Bereichszuordnung entfällt.
33. Eine mit 15 Minuten erledigte Aufgabe zählt weiterhin mit 15 Minuten in Statistik und Budget, auch wenn ihre Dauer anschließend auf 20 Minuten geändert wird. Eine spätere neue Erledigung verwendet die dann hinterlegten 20 Minuten.
34. Aufgaben können für die aktuelle Ansicht umsortiert werden. Nach Neuberechnung oder Neustart darf die erste Version wieder die automatisch berechnete Reihenfolge anzeigen; eine persistente Speicherung ist nicht erforderlich.
35. Eine Aufgabe mit früheren Erledigungen wird gelöscht. Sie erscheint nicht mehr in neuen Tagesplänen; ihre bisherigen Erledigungen zählen weiterhin mit ihren historischen Dauerwerten in Statistik und Budget. Auch ein erneuter App-Start oder Export/Import darf diese Werte nicht verlieren.
36. Unmittelbares Rückgängigmachen korrigiert die betroffene Erledigung konsistent. Die erste Version bietet keine nachträgliche Rücknahme von Erledigungen über den Verlauf an.
37. Ein wiederkehrendes Paket „Fenster“ mit 20 + 15 + 10 Minuten wird bei 60 Minuten Budget als Einheit mit 45 Minuten eingeplant. Bei 40 Minuten Budget passt es nicht und erscheint unter „Weitere fällige Aufgaben“; eine passende kürzere Aufgabe rückt nach. Das Paket wird nie automatisch geteilt.
38. Wird eine Paketaufgabe abgehakt, zählen ihre Minuten heute zum Budget; die übrigen Aufgaben bleiben im Paket offen und das Paket behält seine Fälligkeit. Erst mit der letzten Aufgabe beginnt die nächste Runde: Intervall ab dem Tag dieser letzten Erledigung, Wochentagsregel wie bei einzelnen Aufgaben (vorzeitig am Donnerstag erledigtes Freitagspaket → Freitag der Folgewoche). Rückgängig der letzten Aufgabe öffnet die Runde wieder mit dem alten Termin.
39. Ein einmaliges Paket ohne Budget erscheint ab Fälligkeit zusätzlich zum Budget, verbraucht kein Budget und ist abgeschlossen, wenn alle Aufgaben erledigt sind. Ein neues einmaliges Paket zählt standardmäßig zum Budget: „Umzugskartons“ (20 + 15 Minuten) wird bei 60 Minuten Budget eingeplant, bei 30 Minuten steht es unter „Weitere fällige Aufgaben“; jede abgehakte Aufgabe verbraucht ihre Minuten.
40. Mit Erledigungsannahme simuliert die Vorschau die ganze Paketrunde am Tag ihrer Einplanung; ohne Annahme erscheint das offene Paket höchstens einmal je Tagesplan. Export und Import enthalten Pakete und ihre Zuordnungen.
41. „Wäsche waschen“ (60 Minuten, dienstags, stapelnd) wurde am Dienstag, 1.12., nicht erledigt. Am 8.12. sind zwei Durchgänge offen. Bei 90 Minuten Budget wird ein Durchgang eingeplant, der zweite steht unter „Weitere fällige Aufgaben“. Nach zweimaligem Abhaken sind 120 Minuten verbraucht und der nächste Termin ist der 15.12.
42. Mit Höchstzahl 2 und drei verpassten Dienstagen sind nur die zwei jüngsten Durchgänge offen; ältere sind verfallen.
43. „Pappe wegbringen“ (alle 14 Tage, fällig Montag) wird am Dienstag weggeklickt: nächster Termin 14 Tage ab Dienstag, kein Budgetverbrauch, kein Statistikeintrag. Eine weggeklickte einmalige Aufgabe erscheint nicht mehr. Unmittelbares Rückgängig stellt den vorherigen Stand her.
44. Eine weggeklickte Paketaufgabe zählt für den Abschluss der Paketrunde, aber nicht für Budget und Statistik.
45. Eine neue einmalige Aufgabe „Versicherung prüfen“ (30 Minuten) zählt standardmäßig zum Budget: Bei 60 Minuten Budget wird sie eingeplant, bei 20 freien Minuten steht sie unter „Weitere fällige Aufgaben“. Abgehakt verbraucht sie 30 Minuten. Mit abgewählter Option erscheint sie zusätzlich und verbraucht nichts (Prüffälle 10, 11, 14, 21 und 25 beziehen sich auf diesen Fall).
46. Nach dem Update zählen vorhandene einmalige Aufgaben weiterhin nicht zum Budget; Sicherungen älterer Formate werden ebenso übernommen.
47. 60 Minuten Budget, automatisch eingeplant A (30) und B (25), unter „Weitere fällige Aufgaben“ C (40) und D (15). Wird C vorgezogen, zeigt der Plan C vorn, danach D; A und B stehen unter „Weitere fällige Aufgaben“. Nach einem Neustart am selben Tag gilt das weiterhin, am Folgetag nicht mehr.
48. Mit Erledigungsannahme gilt in der Vorschau eine vorgezogene Aufgabe als heute erledigt; die dadurch verdrängten Aufgaben erscheinen an den Folgetagen.
49. Handy ändert offline den Namen von „Bad putzen“, der PC die Dauer. Nach dem Abgleich haben beide Geräte den neuen Namen und die neue Dauer. Ändern beide den Namen, gilt der zuletzt geänderte.
50. Der PC löscht eine Aufgabe, das Handy bearbeitet sie gleichzeitig offline: Nach dem Abgleich ist sie auf beiden Geräten gelöscht; ihr Erledigungsverlauf bleibt erhalten.
51. „Müll rausbringen“ wird am selben Tag auf Handy und PC offline abgehakt: Nach dem Abgleich gibt es eine Erledigung (Budget und Statistik einmal). Bei „Wäsche waschen“ (stapelnd) bleiben beide Durchgänge erhalten. An verschiedenen Tagen bleiben beide Erledigungen.
52. Erste Verbindung eines neuen, leeren Geräts übernimmt die Dropbox ohne Rückfrage; ein Gerät mit eigenen Daten bei gefüllter Dropbox fragt nach und ändert bis zur Entscheidung nichts.
53. Eine ungültige Datei oder eine Datei einer neueren ReDo-Version in der Dropbox verändert den lokalen Bestand nicht; es erscheint ein Hinweis.
54. Ohne Netz bleiben alle Funktionen nutzbar; die Änderungen werden beim nächsten Abgleich übertragen. Wiederholtes Abgleichen ohne Änderungen schreibt nichts.
55. Bei 60 Minuten Budget und 70 erledigten Minuten zeigt „Heute“ grün „Stark! 10 Min. mehr geschafft als geplant.“ statt einer Warnung.
56. Aufgaben „Staub wischen“ und „Boden saugen“ (Wohnzimmer), „Bad putzen“ und „Waschbecken“ (Bad) und „Pflanzen gießen“ (ohne Bereich) erscheinen in der Aufgabenliste als Gruppen „Bad“ (Bad putzen, Waschbecken), „Wohnzimmer“ (Boden saugen, Staub wischen), „Ohne Bereich“ (Pflanzen gießen).
57. Nach dem Abhaken von „Müll rausbringen“ bleibt die Aufgabe heute ausgegraut und abgehakt unten in „Im Zeitbudget“ stehen; offene Aufgaben stehen darüber. Eine erledigte einmalige Aufgabe ohne Budget bleibt entsprechend unten bei „Einmalige Aufgaben – zusätzlich“.
58. Neues Paket „Fenster“ speichern: Das Fenster bleibt offen; dreimal „Aufgabe hinzufügen“ legt drei Aufgaben an, die im Paketfenster mit Summe aufgelistet werden. „Fertig“ schließt es.
59. Statistik bei 60 Minuten Sollzeit: Ein Tag mit 80 Minuten (auch einschließlich einmaliger Aufgaben ohne Budget) hat einen grünen Balken, ein Tag mit genau 60 oder 50 Minuten einen blauen.
