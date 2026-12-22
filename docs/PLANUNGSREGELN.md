# ReDo — Planungsregeln

## 1. Drei getrennte Entscheidungen

Die Planung besteht aus drei Schritten: Welche Aufgaben sind am betrachteten Tag verfügbar? Welche haben Vorrang? Welche passen in das Zeitbudget? Eine hohe Priorität allein beantwortet noch nicht, ob eine Aufgabe in einen kurzen Zeitblock passt.

## 2. Fälligkeit

**Bestätigt:** Fällige und überfällige Aufgaben werden berücksichtigt. Aufgaben mit zukünftiger Fälligkeit werden vor ihrem Termin nicht automatisch aufgenommen. Unerledigte Aufgaben verlieren ihre Fälligkeit nicht durch einen Tageswechsel.

**Zusätzlich bestätigt:** Ein zukünftiger Termin verhindert nur die automatische heutige Auswahl. In einer zukünftigen Tagesansicht darf der Nutzer die Aufgabe bewusst bereits heute erledigen. Reale Erledigung und Budgetverbrauch werden dann heute erfasst. Siehe Abschnitt 10.

**Bestätigt:** Die erste Fälligkeit ist standardmäßig heute und kann auf ein anderes Datum gesetzt werden. Eine heute fällige wiederkehrende Aufgabe kann wegen des Zeitbudgets erst für morgen eingeplant werden. Ihre echte Fälligkeit bleibt dabei heute; ein späterer Plantermin verschiebt sie nicht.

**Bestätigt:** Die Fälligkeit gilt für einen Kalendertag, ohne Uhrzeit. **Offen:** Werden Aufgaben ganz ohne Fälligkeitsdatum unterstützt? Die vorhandene Standardregel ist heute bzw. ein bewusst gewähltes anderes Datum.

## 3. Wiederholung

**Bestätigt:** Es gibt zwei Wiederholungsarten:

1. **Intervall ab Erledigung:** Nach dem Abhaken beginnt der Rhythmus neu. Der nächste Termin richtet sich nach dem tatsächlichen Erledigen und dem hinterlegten Zeitraum.
2. **Feste Kalenderregel:** Beispielsweise „jeden Freitag“. Der Wochentag bleibt unabhängig von einer verspäteten Erledigung an den Kalender gebunden.

Beispiel für einen siebentägigen Rhythmus: Wird die Aufgabe zwei Tage später erledigt, verschiebt sich auch ihre nächste Fälligkeit entsprechend. Das ist keine Serie starrer Wochen-Termine.

**Bestätigt:** Intervalle unterstützen ganze X Tage, X Wochen oder X Monate. Feste Kalenderregeln unterstützen einen oder mehrere Wochentage, beispielsweise Montag und Donnerstag. Es werden keine Uhrzeiten geplant.

**Offen:** Behandlung von Monatsenden und Datumswechsel bei Zeitzonenwechsel. Tage und Wochen sind Kalendereinheiten; sie nicht pauschal als feste Stundenanzahl berechnen. Eine Uhrzeit für simulierte Erledigung ist für diese erste Version nicht erforderlich.

**Bestätigt:** Jede ausführbare Aufgabe existiert höchstens einmal als offen. Verpasste Kalendertermine erzeugen keine weiteren offenen Vorkommen. Diese Regel gilt generell für alle Wiederholungsarten. Wiederholt verpasste Termine dürfen als Eingang der Prioritätsberechnung berücksichtigt werden, ohne dafür zusätzliche Aufgaben zu erzeugen.

Nach verspäteter Erledigung einer Kalenderaufgabe folgt der nächste reguläre Termin, beispielsweise nach Erledigung am Sonntag der nächste Freitag. Das offene Fälligkeitsdatum wird nicht bei jedem verpassten Termin nach vorn gesetzt; der Rückstand muss erkennbar bleiben. Diese Datenanforderung folgt aus der bestätigten Alterung der Priorität.

**Bestätigt:** Vorzeitige Erledigung erfüllt den anvisierten nächsten Kalendertermin. Eine für Freitag vorgesehene Aufgabe, die am Donnerstag erledigt wird, ist damit für diesen Freitag erledigt und erst am nächsten regulären Freitag danach wieder fällig.

Für die erste Version sind feste Wochentage bestätigt; weitere Kalenderregeln wie „jeder erste Montag im Monat“ sind nicht beschlossen. Pro Aufgabe und Datum ist höchstens ein regulärer Termin vorgesehen. Auch der Verlauf darf historische Erledigungen enthalten; die Einmaligkeitsregel betrifft die aktuell offene Aufgabe, nicht das Löschen ihrer Historie.

## 4. Aufgaben ohne Rhythmus

**Bestätigt:** Aufgaben ohne Rhythmus sind einmalige Aufgaben. Sie sind standardmäßig heute fällig, ein anderer Termin kann gesetzt werden. Nach Erledigung bleiben sie im Verlauf und kehren nicht automatisch wieder.

Fällige einmalige Aufgaben werden zusätzlich zum budgetierten Plan angezeigt. Ihre Dauer zählt nicht zum täglichen Zeitbudget; sie bleiben bei ausgeschöpftem Budget und auch bei einem Budget von null sichtbar. Ihre Dauer bleibt als Aufgabeninformation erhalten. Ein zukünftiger Termin wird dadurch nicht vorgezogen.

**Geändert (8. Dezember 2026, §16):** Die Regeln dieses Abschnitts zum Budget gelten nur noch für einmalige Aufgaben, bei denen „Zählt zum Tagesbudget“ abgewählt ist. Neue einmalige Aufgaben zählen standardmäßig zum Budget.

**Vorschlag für die Darstellung:** Zwei erkennbare Bereiche „Im Zeitbudget“ und „Einmalige Aufgaben – zusätzlich“. Die Dauer der einmaligen Aufgaben separat ausweisen, damit ein Plan mit 60 Minuten Routineaufgaben plus 30 Minuten Einmalaufgaben nicht als insgesamt nur 60 Minuten dargestellt wird. Die konkrete Anordnung ist noch offen.

**Bestätigt:** Bei aktivierter Erledigungsannahme gilt die zusätzliche Anzeige einer fälligen einmaligen Aufgabe als angenommene Erledigung an diesem Tag. Sie fehlt dadurch in späteren Vorschautagen. Bei deaktivierter Annahme bleibt sie ab ihrer Fälligkeit in den späteren Tagesansichten sichtbar, bis sie tatsächlich abgehakt wird. Beide Modi lassen das Zeitbudget unberührt. Die Einzelheiten stehen in Abschnitt 7.

## 5. Priorität

**Bestätigt:** Der Nutzer wählt „normal“, „wichtig“ oder „sehr wichtig“ als Basis-Wichtigkeit. ReDo berechnet daraus eine feinere interne Priorität. Längere Überfälligkeit bzw. Liegezeit und wiederholt verpasste Kalendertermine steigern diese Priorität. Die gewählte Wichtigkeit ist somit ein Eingangswert, keine unveränderliche Sortierklasse. Die kleinteiligen Werte müssen dem Nutzer nicht angezeigt werden.

Beispiel: Eine weiterhin unerledigte Freitagsaufgabe ist am zweiten verpassten Freitag dieselbe offene Aufgabe, erhält aber wegen des größeren Rückstands eine höhere berechnete Priorität. Auch einmalige, lange überfällige Aufgaben können über ihre Liegezeit höher bewertet werden; sie bleiben außerhalb des Zeitbudgets.

**Vorschlag für das Modell:** Basis-Wichtigkeit und berechnete Priorität getrennt halten. Die Berechnung verwendet das ursprüngliche offene Fälligkeitsdatum und den betrachteten Planungstag, nicht die Anzahl von App-Starts oder Neuberechnungen. Derselbe Datenstand am selben Tag muss dieselbe Priorität liefern. Verpasste Termine dürfen nicht mehrfach wegen wiederholten Öffnens gezählt werden.

**Bestätigt:** Nach Erledigung wird der angesammelte Überfälligkeitsbonus zurückgesetzt. Die gewählte Basis-Wichtigkeit bleibt erhalten. Ein neuer Bonus gehört zur neuen offenen Fälligkeit und darf nicht aus dem Rückstand der erledigten Ausführung übernommen werden. In der Vorschau mit Erledigungsannahme muss dieser Neustart auch im simulierten Stand berücksichtigt werden, ohne echte Daten zu ändern.

**Bestätigt (8. Dezember 2026):** Priorität = Basiswert + Überfälligkeitstage × 1 + verpasste Termine × 5.

- Basiswerte: normal 10, wichtig 20, sehr wichtig 30.
- Überfälligkeitstage: Kalendertage von der offenen Fälligkeit bis zum betrachteten Tag; vor und am Fälligkeitstag 0.
- Verpasste Termine: bei festen Wochentagen die regulären Termine nach der offenen Fälligkeit bis einschließlich zum betrachteten Tag; bei Intervallen die Anzahl vollständig verstrichener Intervalle seit der offenen Fälligkeit; bei einmaligen Aufgaben 0 (ihre Liegezeit wirkt über die Überfälligkeitstage).
- Bei gleicher Priorität: früher fällig zuerst, dann früher angelegt.

Beispiel: Eine normale Wochenaufgabe, 21 Tage überfällig: 10 + 21 + 3 × 5 = 46. Sie steht vor einer heute fälligen sehr wichtigen Aufgabe (30). Nach 7 Tagen Verzug: 10 + 7 + 1 × 5 = 22, also noch dahinter. Damit bleiben lange liegende normale Aufgaben nicht dauerhaft hinter neu fälligen sehr wichtigen Aufgaben zurück.

**Weiterer Vorschlag:** Bei gleicher berechneter Priorität stabil sortieren. Sortierung einmaliger Aufgaben innerhalb ihres zusätzlichen Bereichs noch abstimmen.

## 6. Zeitbudget und Auswahl

### Wochenprofil und Tagesausnahmen

**Bestätigt:** Der Nutzer legt für jeden Wochentag ein Zeitbudget fest. Dieses Wochenprofil wiederholt sich. Für einzelne Kalendertage kann ein abweichendes Budget gesetzt werden. Bei der Auswahl gilt die Tagesausnahme vor dem Wochenprofil. Das Wochenprofil selbst wird durch eine Tagesausnahme nicht geändert.

Beispiel: Samstags gelten normalerweise 90 Minuten; an einem bestimmten Samstag stehen nur 30 Minuten zur Verfügung. Die Planung verwendet an diesem Datum 30 Minuten, an anderen Samstagen weiterhin 90 Minuten. Die genannten Werte sind keine festgelegten Standardbudgets.

Ein Budget von null lässt keine wiederkehrenden Aufgaben in die budgetierte Auswahl gelangen. Fällige einmalige Aufgaben bleiben zusätzlich sichtbar. Auch künftige Tagesvorschläge verwenden das für ihren jeweiligen Tag geltende Budget.

**Offen:** Vorbelegung des Wochenprofils, Eingabeoberfläche und Entfernen einer Tagesausnahme.

### Bereits erledigte Aufgaben und Restbudget

**Bestätigt:** Bereits heute erledigte wiederkehrende Aufgaben reduzieren das heutige verfügbare Budget. Dies gilt auch für heute vorzeitig erledigte Aufgaben aus einer zukünftigen Tagesansicht. Einmalige Aufgaben werden nicht angerechnet.

Beispiel: Tagesbudget 60 Minuten, davon 20 Minuten durch erledigte wiederkehrende Aufgaben verbraucht: Für die Neuberechnung bleiben 40 Minuten. Eine zusätzlich erledigte einmalige Aufgabe von 15 Minuten ändert diese 40 Minuten nicht.

Für die automatische Auswahl gilt eine nicht negative Restzeit: Nach vollständigem Verbrauch werden keine weiteren wiederkehrenden Aufgaben automatisch aufgenommen. Erledigung darf bei Neuberechnung oder Anzeige in mehreren Tagesansichten nicht mehrfach angerechnet werden.

**Bestätigt:** Bewusstes manuelles Erledigen, auch vorzeitig, ist bei ausgeschöpftem Budget erlaubt. Die App zeigt die Überschreitung an – als Lob, nicht als Warnung (bestätigt 8. Dezember 2026). Für weitere automatische Vorschläge ist die Restzeit dann null; es findet keine automatische Überschreitung statt. Einmalige Aufgaben erhöhen weiterhin nicht den Budgetverbrauch.

Beispiel: 60 Minuten Budget und 70 Minuten tatsächlich erledigte wiederkehrende Aufgaben ergeben null Minuten Restzeit und eine angezeigte Überschreitung von zehn Minuten.

**Bestätigt:** Für den Verbrauch zählen die beim tatsächlichen Erledigen festgehaltenen geschätzten Minuten. Eine spätere Änderung der Aufgabendauer verändert bereits erfassten Verbrauch nicht. Siehe VERLAUF-UND-STATISTIK.md.

### Auswahl innerhalb des Budgets

**Bestätigt:** Der Nutzer gibt eine verfügbare Zeit an; die App stellt dafür automatisch wiederkehrende Aufgaben zusammen. Diese budgetierte Auswahl hält das Budget ein. Passt eine Aufgabe nicht in die Restzeit, wird eine passende kürzere Aufgabe gesucht. Aufgaben werden nicht automatisch geteilt. Fällige einmalige Aufgaben werden unabhängig davon zusätzlich angezeigt und reduzieren die Restzeit nicht.

**Auswahlregel auf Grundlage der bestätigten Entscheidung:**

1. Nur für den betrachteten Tag verfügbare wiederkehrende Aufgaben in die budgetierte Auswahl aufnehmen. Fällige einmalige Aufgaben getrennt für die zusätzliche Anzeige ermitteln.
2. Nach dynamischer Priorität sortieren (Formel siehe Abschnitt 5).
3. Aufgaben in dieser Reihenfolge auswählen, wenn ihre gesamte Dauer in die Restzeit passt.
4. Nicht passende Aufgaben auslassen und mit der nächsten Aufgabe fortfahren.
5. Ein Budget muss nicht vollständig ausgefüllt werden. Die Anzeige von Gesamtzeit und Restzeit ist ein ergänzender UI-Vorschlag.

Die Auswahl bevorzugt dynamische Priorität und passende ganze Aufgaben. Eine mathematisch optimale Ausnutzung der Zeit ist nicht als Anforderung beschlossen. Auch eine sehr hohe Priorität hebt die Budgetgrenze für wiederkehrende Aufgaben nicht automatisch auf.

Beispiel: Bei 60 Minuten Budget und drei wiederkehrenden Aufgaben mit 40, 30 und 15 Minuten in absteigender Priorität ergibt der Vorschlag 40 + 15 = 55 Minuten. Die 30-Minuten-Aufgabe bleibt fällig. Eine zusätzlich fällige einmalige Aufgabe mit 25 Minuten wird ebenfalls angezeigt; sie verbraucht die verbleibenden fünf Minuten nicht und erhöht das angezeigte budgetierte Volumen nicht.

**Bestätigt:** Nicht mehr passende fällige wiederkehrende Aufgaben erscheinen in einem aufklappbaren Bereich „Weitere fällige Aufgaben“. Auch eine Aufgabe, deren Dauer das gesamte Tagesbudget übersteigt, bleibt dort erreichbar. Sie kann manuell abgehakt werden; die Dauer wird am tatsächlichen Tag verbraucht und eine Überschreitung gegebenenfalls angezeigt. Andere Aufgaben müssen dafür nicht automatisch ersetzt werden.

Die zusätzliche Anzeige gehört nicht zum budgetierten Plan. Unter Modus A wird ihre Erledigung nicht allein wegen der Anzeige angenommen: Nicht ins Budget ausgewählte Aufgaben bleiben für die spätere Vorschau offen, bis sie tatsächlich erledigt sind oder in einem späteren Vorschautag innerhalb des Budgets ausgewählt werden. Dies folgt aus der bestätigten Grenze zwischen budgetierten Aufgaben und zusätzlichen Angeboten. Einmalige Aufgaben haben ihre eigene bestätigte Sonderregel; deren Anzeige zählt unter Modus A als angenommene Erledigung.

**UI-Vorschlag:** Die zusätzlichen Aufgaben nach derselben dynamischen Priorität sortieren und ihre Dauer anzeigen. Der Bereich ergänzt die separate Anzeige einmaliger Aufgaben und ersetzt sie nicht.

## 7. Planung mehrerer Tage

**Bestätigt:** Vorschläge für heute und weitere Tage sind gewünscht.

**Bestätigt:** Die Vorschau bietet zwei umschaltbare Modi. Beide verändern keine echten Fälligkeiten, Erledigungsdaten oder offenen Aufgaben. Für einen Vorschautag ist die Priorität anhand dieses Tages und des jeweils angenommenen Aufgabenstands zu bewerten.

### Modus A — Erledigung annehmen

Für die zusammenhängende Prognose wird angenommen, dass frühere Tagespläne erledigt werden. Dies umfasst die ausgewählten wiederkehrenden Aufgaben und die zusätzlich angezeigten fälligen einmaligen Aufgaben. Die folgenden Tage werden mit diesem simulierten Stand berechnet. Tatsächliche Daten ändern sich erst beim Abhaken; bei Abweichungen wird die Vorschau neu berechnet.

Beispiel: Eine heute eingeplante Wochenaufgabe fehlt morgen, sofern ihre simulierte nächste Fälligkeit erst später liegt. Eine heute angezeigte einmalige Aufgabe fehlt in der morgigen Vorschau ebenfalls. Eine heute nicht ins Budget passende wiederkehrende Aufgabe bleibt in der Simulation offen.

### Modus B — Keine Erledigung annehmen

Jeder Vorschautag wird anhand des tatsächlichen Aufgabenstands und seines eigenen Datums berechnet. Bloße Anzeige oder Einplanung an einem früheren Vorschautag zählt nicht als Erledigung. Dieselbe offene Aufgabe kann dadurch heute und morgen erscheinen, jeweils höchstens einmal pro Tagesplan. Wiederkehrende Aufgaben unterliegen an jedem Tag dessen Budget; einmalige Aufgaben erscheinen zusätzlich. Erst tatsächlich abgehakte Aufgaben verändern die Datenbasis.

Dies erzeugt keine Rückstandskopien: Mehrere Tagesansichten zeigen dieselbe Aufgabe. Bei tatsächlich erledigten wiederkehrenden Aufgaben gilt die real berechnete nächste Fälligkeit auch in diesem Modus.

### Einstellung und offene Details

**Bestätigt:** Die appweite Einstellung für die Erledigungsannahme ist standardmäßig eingeschaltet. ReDo speichert die letzte Auswahl lokal und stellt sie beim erneuten Öffnen wieder her, auch offline. Der Standardwert gilt nur, solange noch keine Auswahl gespeichert ist. Umschalten berechnet die Vorschau neu und verändert keine echten Aufgabendaten.

**UI-Vorschlag:** Beschriftung „Erledigung für die Vorschau annehmen“. Position und konkrete Darstellung der Einstellung sind noch offen.

**Bestätigt:** Fälligkeit und Vorschau arbeiten auf Datumsebene, ohne Uhrzeit. **Offen:** Verbindliche Datumsregel bei einem Zeitzonenwechsel. Tatsächliche Erledigungszeitpunkte können intern für den Verlauf gespeichert werden, ohne daraus eine Uhrzeiten-Planung abzuleiten.

**Bestätigt:** Jeder Vorschautag verwendet sein Budget aus Wochenprofil oder Tagesausnahme. Siehe Abschnitt 6.

**Bestätigt:** Der Vorschauhorizont beträgt 14 Tage.

**Vorschlag:** Heute als ersten Tag zählen, also heute plus 13 weitere Tage. **Offen:** Exakte Zählweise, Anzeige aller Tage oder tageweise Navigation sowie Erhaltung manueller Änderungen bei Neuberechnung.

## 8. Manuelle Reihenfolge

**Bestätigt:** Im Tagesplan darf der Nutzer seine persönliche Ausführungsreihenfolge ändern. Dies beeinflusst weder Basis-Wichtigkeit noch berechnete Priorität oder automatische Aufgabenauswahl. Durch Verschieben allein wird eine zukünftige Aufgabe nicht heute fällig und nicht erledigt.

**Bestätigte Vereinfachung für die erste Version:** Die persönliche Reihenfolge muss nicht gespeichert und bei Neuberechnungen nicht erhalten werden. Die aktuelle Ansicht lässt sich umsortieren; nach Neuberechnung oder Neustart darf die automatisch berechnete Reihenfolge gelten. Dafür keine persistente Reihenfolge je Tag voraussetzen. Weitere Ansichten mit Umsortierung sind nicht beschlossen.

## 9. Sonderfälle vor der Implementierung klären

- Kein verfügbares Zeitbudget oder keine fällige Aufgabe.
- Eine wichtige Aufgabe passt nie in das übliche Budget.
- Dieselbe Tätigkeit in mehreren Räumen: Jede Raumaufgabe wird unabhängig erledigt und neu fällig (bestätigt).
- Rückgängigmachen direkt nach dem Abhaken ist bestätigt; eine spätere Rücknahme im Verlauf ist nicht erforderlich. Darstellung und kurze Angebotsdauer bleiben UI-Details.
- Änderung von Dauer oder Rhythmus bei bereits bestehendem Plan.
- App bleibt über Mitternacht geöffnet oder wird erst nach mehreren Tagen wieder gestartet.

## 10. Aufgaben vorzeitig erledigen

**Bestätigt:** Eine in der Zukunftsvorschau sichtbare Aufgabe kann bereits heute abgehakt werden. Das ist eine echte Erledigung heute, keine Simulation und keine rückwirkende Änderung des zukünftigen Plantags. Beide Vorschaumodi müssen den tatsächlichen neuen Stand berücksichtigen.

- Wiederkehrende Aufgaben belasten das Budget des tatsächlichen Erledigungstags, nicht zusätzlich das ursprüngliche geplante Datum.
- Einmalige Aufgaben bleiben auch bei vorzeitiger Erledigung außerhalb des Budgets.
- Bei Intervall ab Erledigung beginnt die nächste Wiederholung am tatsächlichen heutigen Erledigungstag.
- Bei festen Kalenderregeln gilt der vorgezogene Termin als erfüllt. Danach wird der darauffolgende reguläre Termin verwendet. Bestätigtes Beispiel: Freitagsaufgabe am Donnerstag erledigt, dann erst wieder am Freitag der nächsten Woche.
- Zukunftspläne und gegebenenfalls Tagesstatistik werden anhand der echten Erledigung aktualisiert.
- Die Einmaligkeitsregel bleibt erhalten. In mehreren Tagesansichten sichtbare Darstellungen sind keine getrennten offenen Aufgaben. Für mehrere simulierte Wiederholungen in der Vorschau muss die Bedienung klar machen, welche reale Aufgabe tatsächlich erledigt wird; nicht mehrere Erledigungen aus einer einzigen Aktion erzeugen.

## 11. Erledigung rückgängig machen

**Bestätigt:** Versehentliches Abhaken kann direkt danach zurückgenommen werden. Eine spätere Rücknahme über den Verlauf ist für die erste Version nicht erforderlich. Die betroffene Erledigung darf dann weder zum Budgetverbrauch noch zur Statistik zählen. Die zugehörige Aufgabe ist wieder offen; ihre Fälligkeit und der darauf beruhende Überfälligkeitsbonus werden konsistent wiederhergestellt. Die Priorität wird aus dem ursprünglichen offenen Termin und dem aktuellen Datum neu berechnet, nicht als veralteter Zahlenwert eingefroren. Die persönliche Basis-Wichtigkeit bleibt erhalten.

Anschließend die Tagesplanung und beide möglichen Vorschauansichten anhand der korrigierten echten Daten neu berechnen. Bei einmaligen Aufgaben ändert Rückgängig den Erledigt-Status und die Statistik, aber nicht das Budget.

**UI-Vorschlag:** Nach dem Abhaken eine kurz sichtbare Rückmeldung mit „Rückgängig“ anbieten. Genaue Darstellung und Angebotsdauer sind noch nicht festgelegt. Kein pauschales Zurückspielen des gesamten App-Zustands, das andere Änderungen verlieren würde.

## 12. Aufgabe löschen

**Bestätigt:** Beim Löschen einer Aufgabe bleibt ihr tatsächlicher Erledigungsverlauf erhalten. Die aktive Aufgabe und ihre Wiederholung werden nicht weiter geplant. Bereits erfasste Erledigungen bleiben jedoch mit ihren historischen Minuten in Statistik und verbrauchtem Budget enthalten, einschließlich des heutigen Tages.

Löschen ist keine Rücknahme früherer Erledigungen. Die Datenhaltung muss Statistik und Budget auch dann zuverlässig berechnen, wenn die zugehörige aktive Aufgabe nicht mehr vorhanden ist. Die konkrete technische Umsetzung, etwa ein Löschstatus oder unabhängige Verlaufseinträge, ist nicht vorgeschrieben.

## 13. Arbeitspakete

**Bestätigt (8. Dezember 2026):** Aufgaben, die nur gemeinsam sinnvoll sind, können zu einem Arbeitspaket zusammengefasst werden – etwa „Fenster putzen“, „Fensterbrett abwischen“ und „Fensterrahmen putzen“.

- **Gemeinsame Planung:** Fälligkeit, Basis-Wichtigkeit und Wiederholung gehören zum Paket. Die Aufgaben eines Pakets haben keinen eigenen Rhythmus. Die Priorität nach §5 wird für das Paket berechnet.
- **Einzeln abhaken:** Jede Aufgabe behält ihre eigene geschätzte Dauer und wird einzeln abgehakt. Erledigung, festgehaltene Minuten, Budgetverbrauch und Statistik entstehen je Aufgabe am tatsächlichen Erledigungstag.
- **Neue Runde erst nach allen Aufgaben:** Solange noch eine Aufgabe des Pakets offen ist, bleibt das Paket mit seiner bisherigen Fälligkeit offen; erledigte Aufgaben erscheinen bis dahin nicht erneut. Mit der letzten Aufgabe beginnt die nächste Runde – bei Intervallen ab dem Tag dieser letzten Erledigung, bei Wochentagsregeln nach §3 und §10 – und alle Aufgaben sind wieder offen. Auch für Pakete gibt es höchstens eine offene Runde; verpasste Termine erzeugen keine weiteren.
- **Zeitbudget ganz oder gar nicht:** Ein wiederkehrendes Paket wird mit der Summe seiner noch offenen Aufgaben eingeplant oder gar nicht. Passt es nicht, erscheint es unter „Weitere fällige Aufgaben“ und die Auswahl sucht passende kürzere Einheiten (§6). Eine automatische Teilung findet nicht statt.
- **Einmalige Pakete:** Ein Paket ohne Rhythmus ist abgeschlossen, wenn alle Aufgaben erledigt sind. Ob es zum Tagesbudget zählt, ist wie bei einmaligen Einzelaufgaben wählbar (§16, bestätigt 8. Dezember 2026). Mit Budget wird es wie ein wiederkehrendes Paket ganz oder gar nicht eingeplant und jede abgehakte Aufgabe verbraucht Budget. Ohne Budget folgt es §4: Es erscheint ab Fälligkeit zusätzlich und verbraucht kein Budget, auch nicht bei vorzeitiger Erledigung.
- **Vorschau:** Mit Erledigungsannahme gilt eine eingeplante Paketrunde am Tag ihrer Einplanung als vollständig erledigt (nur simuliert). Ohne Erledigungsannahme erscheint das offene Paket höchstens einmal je Tagesplan.
- **Rückgängig:** Wie §11, je Aufgabe. Wird die rundenabschließende Aufgabe zurückgenommen, gilt wieder die vorherige Paketfälligkeit; die anderen Aufgaben bleiben in der laufenden Runde erledigt.

Umsetzungsdetails, die nicht ausdrücklich bestätigt sind (Auflösen eines Pakets, Herausnehmen oder Löschen einzelner Aufgaben, leere Pakete), stehen in IMPLEMENTIERUNGSANNAHMEN.md (A19–A25).

## 14. Stapelnde Aufgaben

**Bestätigt (8. Dezember 2026):** Eine wiederkehrende Aufgabe kann optional stapeln. Das ist eine bewusste Ausnahme von der Regel „höchstens einmal offen“ (F23, Q14) und gilt nur für Aufgaben mit dieser Option.

- **Durchgänge:** Wird die Aufgabe nicht erledigt, verfällt der Termin nicht. Jeder weitere Wiederholungstermin bis zum betrachteten Tag bringt einen zusätzlichen offenen Durchgang. Beispiel: „Wäsche waschen“ jeden Dienstag, am 1.12. nicht erledigt → am 8.12. zwei Durchgänge.
- **Zeitbudget je Durchgang:** Jeder Durchgang ist eine eigene Einheit der Auswahl nach §6. Es werden so viele Durchgänge eingeplant, wie ins Budget passen; die übrigen stehen unter „Weitere fällige Aufgaben“. Eine Aufgabe kann dadurch mehrfach im selben Tagesplan erscheinen.
- **Höchstzahl:** Optional je Aufgabe. Ohne Angabe gibt es keine eigene Grenze.
- **Abhaken:** Jedes Abhaken erledigt einen Durchgang mit eigener Erledigung, festgehaltenen Minuten, Budgetverbrauch und Statistik. Nach dem letzten offenen Durchgang gilt die normale Wiederholungsregel nach §3.
- **Vorschau:** Mit Erledigungsannahme gelten nur eingeplante Durchgänge als erledigt; nicht eingeplante bleiben für die Folgetage offen. Ohne Erledigungsannahme wächst der Stapel mit jedem verpassten Termin.

Berechnungsdetails (Fälligkeit und Priorität je Durchgang, verfallende Durchgänge über der Höchstzahl, technische Obergrenze) stehen in IMPLEMENTIERUNGSANNAHMEN.md (A26–A29).

## 15. Aufgaben wegklicken

**Bestätigt (8. Dezember 2026):** Anstehende Aufgaben lassen sich wegklicken, wenn sie nicht nötig sind – etwa „Pappe wegbringen“, wenn keine Pappe da ist.

- Weggeklickt ist **nicht erledigt**: kein Budgetverbrauch, keine Erledigung in der Statistik.
- Der Termin rückt weiter **wie beim Abhaken** (§3, §10): bei Intervallen ab dem Tag des Wegklickens, bei Wochentagsregeln der nächste reguläre Termin. Eine einmalige Aufgabe ist danach abgeschlossen.
- Bei stapelnden Aufgaben entfernt ein Klick **einen** Durchgang.
- Unmittelbar danach lässt sich das Wegklicken wie eine Erledigung rückgängig machen (§11).

Umsetzungsdetails (Speicherung, Arbeitspakete, Bedienung) stehen in IMPLEMENTIERUNGSANNAHMEN.md (A30–A33).

## 16. Einmalige Aufgaben im Zeitbudget

**Bestätigt (8. Dezember 2026):** Bei einmaligen Einzelaufgaben und – ebenfalls bestätigt am 8. Dezember 2026 – bei einmaligen Arbeitspaketen ist wählbar, ob sie zum Tagesbudget zählen. Das ändert §4 und §10 für diese Aufgaben.

- **Standard:** Neue einmalige Aufgaben zählen zum Budget.
- **Mit Budget:** Die Aufgabe wird wie eine wiederkehrende nach §6 eingeplant: nach Priorität, nur wenn ihre ganze Dauer in die Restzeit passt, sonst unter „Weitere fällige Aufgaben“. Abhaken – auch vorzeitig aus einer zukünftigen Ansicht – verbraucht heutiges Budget. In der Vorschau mit Erledigungsannahme gilt sie nur als erledigt, wenn sie eingeplant war (§7).
- **Ohne Budget:** Unverändert nach §4: zusätzlich sichtbar, auch bei null Restbudget, ohne Budgetverbrauch.
- **Geltung:** Wiederkehrende Aufgaben und Pakete zählen immer. Einmalige Pakete: Standard für neue Pakete „zählt“; das Paket wird ganz oder gar nicht eingeplant (§13), seine Aufgaben verbrauchen beim Abhaken einzeln Budget.
- **Bestand:** Vor dieser Änderung angelegte einmalige Aufgaben und Pakete zählen weiterhin nicht zum Budget. Bereits erfasste Erledigungen ändern sich nicht.

Umsetzungsdetails stehen in IMPLEMENTIERUNGSANNAHMEN.md (A34–A35).

## 17. Aufgaben aus „Weitere fällige Aufgaben“ vorziehen

**Bestätigt (8. Dezember 2026):** Sind heute mehr Aufgaben fällig, als ins Budget passen, kann der Nutzer Aufgaben oder Arbeitspakete aus „Weitere fällige Aufgaben“ in den heutigen Plan vorziehen.

- **Reihenfolge:** Vorgezogenes steht vor den automatisch ausgewählten Einheiten, in der Reihenfolge des Vorziehens.
- **Budget:** Vorgezogenes belegt Zeitbudget. Die automatische Auswahl nach §6 füllt anschließend nur die verbleibende Restzeit auf. Dadurch verdrängte Aufgaben stehen unter „Weitere fällige Aufgaben“. Beispiel: 60 Minuten Budget, automatisch A (30) und B (25); C (40) vorgezogen → C, danach eine passende kürzere Aufgabe; A und B rutschen nach unten.
- **Dauer (geändert per Ticket #11):** Vorgezogenes bleibt nach Neustart und über Tageswechsel erhalten, bis es erledigt, weggeklickt oder manuell wieder zurückgelegt wird. Es steht also auch morgen noch im geplanten Teil.
- **Vorschau:** Mit Erledigungsannahme gilt Vorgezogenes wie Eingeplantes als heute erledigt (§7).
- **Abgrenzung:** Das ist weder ein Vorziehen künftiger Termine (§10 – zukünftige Aufgaben werden weiterhin nicht automatisch vorgezogen) noch eine Prioritätsänderung oder die persönliche Reihenfolge nach §8.

Umsetzungsdetails stehen in IMPLEMENTIERUNGSANNAHMEN.md (A36–A38).
