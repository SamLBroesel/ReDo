# ReDo — Offene Fragen und Entscheidungen

Q01 bis Q06 sowie Q14 bis Q16 wurden grundsätzlich beantwortet und in die betroffenen Dokumente übernommen. Bestätigt sind außerdem die Budgetausnahme einmaliger Aufgaben, dynamische Priorität, höchstens eine offene Ausführung je Aufgabe und zwei Vorschaumodi. Offene Details sind jeweils gekennzeichnet. Empfehlungen sind keine bestätigten Anforderungen.

## Erste Klärungsrunde

### Q01 — Räume und Aufgaben

Sind „Staub wischen im Bad“ und „Staub wischen im Wohnzimmer“ getrennte Aufgaben mit jeweils eigener Dauer, Fälligkeit und Erledigung? Oder sind die Räume Unterpunkte einer gemeinsamen Aufgabe?

**Bestätigte Entscheidung:** Getrennte ausführbare Aufgaben je Raum mit eigener Dauer, Fälligkeit, Erledigung und eigenem Rhythmus. Gemeinsame Tätigkeitsvorlagen und weitere Gliederungsebenen sind noch nicht beschlossen.

**Zusätzlich bestätigt:** Raum oder Bereich ist optional. Eigene Räume und Bereiche können angelegt werden; Aufgaben ohne Zuordnung sind zulässig. Siehe Q22.

### Q02 — Aufgabe passt nicht mehr ins Zeitbudget

Noch 10 Minuten frei, die nächste wichtige Aufgabe dauert 20 Minuten: auslassen und eine kürzere suchen, das Budget überschreiten oder die Aufgabe aufteilen?

**Bestätigte Entscheidung:** Ganze Aufgaben auswählen, die ins Budget passen. Passt eine Aufgabe nicht, eine passende kürzere suchen. Kein stilles Überschreiten und keine automatische Teilung.

**Zusätzlich bestätigt:** Nicht passende fällige wiederkehrende Aufgaben erscheinen bereits in der ersten Version im aufklappbaren Bereich „Weitere fällige Aufgaben“. Manuelles Abhaken ist dort auch mit sichtbarer Budgetüberschreitung möglich. Siehe Q13.

### Q03 — Beziehung zwischen Tagesplänen

Soll die Vorschau für morgen annehmen, dass der heutige Plan erledigt wird, jeden Tag unabhängig berechnen oder Aufgaben verbindlich auf Tage verteilen?

**Bestätigte Entscheidung, später erweitert:** Die vorläufige Vorschau ist umschaltbar: Erledigung früherer Pläne annehmen oder keine Erledigung annehmen. Im ersten Modus bei Abweichungen neu berechnen. Die Annahmen verändern keine echten Erledigungen. Siehe Q16 und Q17.

## Zweite Klärungsrunde

### Q04 — Arten von Wiederholung

Reicht „X Tage/Wochen/Monate nach Erledigung“ oder werden zusätzlich feste Regeln wie „jeden Freitag“ benötigt? Was soll passieren, wenn die Freitagsaufgabe erst am Sonntag erledigt wird?

**Bestätigte Entscheidung:** Beide Arten unterstützen: Intervalle ab Erledigung und feste Kalenderregeln. Keine mehrfachen Rückstände; Details siehe Q14.

**Zusätzlich bestätigt:** Alle X Tage, Wochen oder Monate sowie feste Wochentage, auch mehrere wie Montag und Donnerstag. Fälligkeit auf Datumsebene, keine Uhrzeit.

### Q05 — Erste Fälligkeit und Aufgaben ohne Rhythmus

Wird beim Anlegen ein erstes Fälligkeitsdatum gesetzt? Darf eine Aufgabe ohne Termin jederzeit vorgeschlagen werden? Was passiert nach Erledigung einer einmaligen Aufgabe?

**Bestätigte Entscheidung:** Neue Aufgaben sind standardmäßig heute fällig; ein anderer erster Termin kann gewählt werden. Eine wiederkehrende Aufgabe kann abhängig vom Zeitbudget erst morgen eingeplant werden, ohne ihre Fälligkeit zu verschieben. Einmalige Aufgaben bleiben nach Erledigung im Verlauf. Aufgaben ohne jegliches Datum sind noch nicht beschlossen.

**Zusätzliche bestätigte Regel:** Einmalige Aufgaben verbrauchen kein tägliches Zeitbudget und werden auch bei ausgeschöpftem Budget zusätzlich angezeigt. Künftige Fälligkeiten werden weiterhin respektiert.

### Q06 — Priorität

Reicht „am längsten überfällig zuerst“ oder wird zusätzlich eine manuelle Wichtigkeit benötigt? Soll beispielsweise eine täglich fällige Aufgabe mit zwei Tagen Verspätung vor einer monatlichen Aufgabe mit drei Tagen Verspätung stehen?

**Bestätigte Entscheidung:** Die Basis-Wichtigkeit ist einstellbar als „normal“, „wichtig“ oder „sehr wichtig“. Die intern berechnete Priorität steigt mit Liegezeit und verpassten Terminen; die Formel ist in Q15 bestätigt.

### Q07 — Zeitbudget und Vorschauhorizont

Ein Budget für alle Tage, ein Budget je Tag oder ein Wochenprofil? Wie viele Tage soll die Vorschau umfassen?

**Bestätigte Entscheidung:** Wochenprofil mit eigenem Budget je Wochentag und Anpassungen für einzelne Kalendertage. Die Ausnahme gilt nur für das jeweilige Datum und verändert das Wochenprofil nicht.

**Zusätzlich bestätigt:** Vorschauhorizont 14 Tage. Bereits heute erledigte wiederkehrende Aufgaben reduzieren das verfügbare heutige Budget; einmalige Aufgaben nicht. Vorgezogene Erledigungen werden dem tatsächlichen heutigen Tag zugerechnet.

**Offen:** Anfängliche Budgetwerte und exakte Zählweise der 14 Tage. Vorschlag: heute plus 13 weitere Tage.

### Q08 — Manuelles Umsortieren

In welcher Ansicht soll umsortiert werden? Ändert dies nur die Reihenfolge der Ausführung oder die Priorität für künftige Planvorschläge? Soll die Reihenfolge nach Neuberechnung erhalten bleiben?

**Bestätigte Entscheidung:** Im Tagesplan nur die persönliche Ausführungsreihenfolge ändern. Die automatische Priorität bleibt unverändert. In der ersten Version keine Speicherung oder Erhaltung nach Neuberechnung erforderlich; die automatisch berechnete Reihenfolge darf wieder gelten.

## Weitere Details für die erste Version

### Q09 — Plan bearbeiten

Darf man vorgeschlagene Aufgaben entfernen, austauschen oder manuell hinzufügen? Darf man bewusst eine noch nicht fällige Aufgabe vorziehen? Wie wirkt sich vorzeitige Erledigung auf den Rhythmus aus?

**Teilweise bestätigt:** Eine in der Zukunft sichtbare Aufgabe darf heute erledigt werden. Die Erledigung und ihr Budgetverbrauch gelten heute; einmalige Aufgaben bleiben budgetfrei. Bei Intervall ab Erledigung zählt der tatsächliche Tag. Die Kalenderregel bei vorzeitiger Erledigung ist Q18. Entfernen, Austauschen und sonstiges manuelles Hinzufügen sind weiterhin offen.

### Q10 — Abhaken und Verlauf

Soll Abhaken rückgängig gemacht werden können? Wird eine Erledigungshistorie benötigt? Genügt eine geschätzte Dauer oder wird tatsächliche Zeit erfasst?

**Bestätigt:** Tagesstatistik als Bonus mit Anzahl und geschätzten Minuten einschließlich einmaliger Aufgaben. Unmittelbares Rückgängigmachen ist bestätigt, eine spätere Rücknahme über den Verlauf nicht erforderlich. Tatsächliche Zeitmessung ist nicht beschlossen; Darstellungsdetails bleiben offen. Siehe Q19 und Q20.

### Q11 — Lokale Datensicherung

Soll bereits die erste Version einen Datei-Export und -Import enthalten, damit Daten ohne Dropbox gesichert oder übertragen werden können?

**Bestätigte Entscheidung:** Ja, vollständiger Datei-Export und -Import bereits in der ersten Version, ohne Dropbox. Import ersetzt nach Prüfung und Bestätigung Aufgaben, Bereiche, Verlauf, Budgets und Einstellungen vollständig. Kein Zusammenführen. Das Dateiformat ist noch ein technischer Vorschlag. Siehe Q23 und DATENSICHERUNG.md.

### Q12 — Geräte und Bedienung

Welche Geräte sind zuerst wichtig: Android, iPhone, Desktop? Wird ReDo zunächst allein benutzt? Für das Umsortieren neben Ziehen auch eine gut bedienbare Alternative vorsehen.

**Bestätigte Entscheidung:** Erste Version für Android-Handys. Später, zusammen mit Dropbox-Synchronisation, auch im Browser auf dem PC. Apple-Unterstützung ist nicht erforderlich. Konkrete Android-Versionen und Browser sind noch offen; eine Mehrbenutzerfunktion ist nicht beschlossen.

### Q13 — Optionale Aufgaben außerhalb des Budgets

Sollen nicht passende Aufgaben bereits in der ersten Version separat als optional erscheinen? Bei Übernahme: Budget sichtbar überschreiten oder andere Aufgaben ersetzen? Werden optionale, noch nicht übernommene Aufgaben in der Mehrtagesvorschau als unerledigt behandelt?

**Bestätigte Entscheidung:** Bereits in der ersten Version ein aufklappbarer Bereich „Weitere fällige Aufgaben“ für nicht ins Budget passende fällige wiederkehrende Aufgaben. Dort manuell abhakbar; Budgetüberschreitungen werden angezeigt. Bloße Anzeige nimmt sie nicht in den budgetierten Plan auf.

**Folgerung für die Vorschau:** Die bloße zusätzliche Anzeige gilt nicht als angenommene Erledigung unter Modus A. Diese Aufgaben bleiben für spätere Tage offen, bis sie tatsächlich erledigt oder in einem späteren Vorschautag budgetiert ausgewählt werden.

**Abgrenzung:** Diese Frage betrifft wiederkehrende Aufgaben. Fällige einmalige Aufgaben erscheinen bereits aufgrund einer bestätigten Regel zusätzlich zum Budget.

### Q14 — Verpasste feste Termine

Bei „jeden Freitag“ und späterer Erledigung: Soll nur eine offene Aufgabe weitergeführt werden und nach Erledigung der nächste reguläre Freitag gelten? Oder werden verpasste Termine einzeln nachgeholt?

**Bestätigte Entscheidung:** Nur eine offene Aufgabe, keine Ansammlung mehrfacher Rückstände. Dies gilt generell für alle Wiederholungsarten. **Ergänzung (8. Dezember 2026, Q27):** Ausnahme sind Aufgaben mit der Option „Stapeln“. Nach später Erledigung gilt der nächste reguläre Kalendertermin. Vorzeitige Erledigung ist in Q18 geklärt; zusätzliche Randfälle bleiben offen.

### Q15 — Wichtigkeit und Überfälligkeit kombinieren

Sind „normal“, „wichtig“ und „sehr wichtig“ passende Stufen? Hat Wichtigkeit immer Vorrang, oder sollen lange überfällige normale Aufgaben irgendwann vor frisch fälligen sehr wichtigen Aufgaben stehen?

**Bestätigte Entscheidung:** Die drei Stufen passen und sind nur der Ausgangswert. Eine feinere interne Priorität steigt automatisch mit Liegezeit und verpassten Wiederholungszeitpunkten. Dafür entstehen keine zusätzlichen Aufgaben. Zahlenwerte müssen in der Oberfläche nicht erscheinen.

**Zusätzlich bestätigt:** Nach Erledigung den angesammelten Überfälligkeitsbonus zurücksetzen; die Basis-Wichtigkeit bleibt unverändert. Dies gilt auch für simulierte Erledigungen innerhalb der Vorschau, dort ausschließlich im simulierten Stand.

**Bestätigt (8. Dezember 2026):** Priorität = Basis (normal 10, wichtig 20, sehr wichtig 30) + 1 je Überfälligkeitstag + 5 je verpasstem Termin. Details und Beispiel in PLANUNGSREGELN.md, Abschnitt 5.

### Q16 — Einmalige Aufgaben in der Vorschau

**Bestätigte Entscheidung:** Bei eingeschalteter Erledigungsannahme gilt auch eine angezeigte einmalige Aufgabe als für diesen Tag voraussichtlich erledigt und fehlt in späteren Vorschautagen. Die neu gewünschte Option ohne Erledigungsannahme lässt sie in späteren Vorschautagen sichtbar, bis sie tatsächlich erledigt wird. Beide Modi rechnen sie nicht auf das Zeitbudget an.

### Q17 — Einstellung für den Vorschaumodus

**Bestätigte Entscheidung:** Beide Vorschaumodi anbieten. „Erledigung annehmen“ ist standardmäßig eingeschaltet. Die letzte Auswahl wird lokal als appweite Einstellung gespeichert und beim erneuten Öffnen wiederhergestellt. Beim Umschalten nur die Vorschau neu berechnen, keine echten Aufgabendaten ändern. Die konkrete Beschriftung und Platzierung sind noch offen.

### Q18 — Vorzeitige Erledigung bei Kalenderregeln

Freitagsaufgabe bereits Donnerstag erledigt: Ist der morgige Termin damit erfüllt und die Aufgabe erst am Freitag der nächsten Woche wieder fällig?

**Bestätigte Entscheidung:** Ja. Kalendergebundene Wiederholung beibehalten, den bewusst vorgezogenen Termin als erfüllt behandeln. Eine Freitagsaufgabe, die Donnerstag erledigt wird, ist erst am Freitag der nächsten Woche wieder fällig.

### Q19 — Umfang der Bonusstatistik

Genügen pro Tag die Anzahl erledigter Aufgaben und die Summe ihrer geschätzten Dauern? Sollen dabei auch einmalige Aufgaben zählen? Eine tatsächliche Zeitmessung ist bislang nicht angefordert.

**Bestätigte Entscheidung:** Anzahl und geschätzte Minuten pro Tag, einschließlich einmaliger Aufgaben, ohne notwendige Stoppuhr. Routine- und einmalige Minuten unterscheidbar darzustellen bleibt ein UI-Vorschlag, da nur Routineaufgaben das Tagesbudget belasten.

### Q20 — Erledigung rückgängig machen

Soll versehentliches Abhaken rückgängig gemacht werden können, einschließlich Wiederherstellung der Fälligkeit, des Überfälligkeitsbonus, des Tagesbudgets und gegebenenfalls der Statistik?

**Bestätigte Entscheidung:** Ja, unmittelbar nach dem Abhaken einschließlich konsistenter Wiederherstellung von Fälligkeit, Überfälligkeitsbonus, Budget und Statistik. Keine spätere Rücknahme über den Verlauf in der ersten Version erforderlich. Konkrete Darstellung und Dauer des unmittelbaren Angebots bleiben UI-Details.

### Q21 — Vorzeitiges Erledigen bei ausgeschöpftem Budget

Darf eine zukünftige wiederkehrende Aufgabe heute auch abgehakt werden, wenn ihr Zeitbedarf das verbleibende Budget überschreitet?

**Bestätigte Entscheidung:** Tatsächliche Erledigung zulassen und Überschreitung sichtbar machen. Die automatische Planung überschreitet weiterhin nicht das Budget. Einmalige Aufgaben bleiben budgetfrei.

### Q22 — Optionale, eigene Räume und Bereiche

**Bestätigte Entscheidung:** Aufgaben ohne Raumzuordnung sind zulässig. Der Nutzer kann eigene Räume oder Bereiche anlegen und Aufgaben zuordnen. Beim Löschen eines Bereichs bleiben die Aufgaben erhalten und verlieren nur die Zuordnung. Weitere Hierarchieebenen sind noch nicht beschlossen.

### Q23 — Import einer Sicherungsdatei

Soll ein Import den vorhandenen Datenbestand nach Bestätigung vollständig ersetzen oder Daten zusammenführen? Wie werden Aufgaben, Bereiche, Verlauf und Einstellungen wiederhergestellt?

**Bestätigte Entscheidung:** Vollständige Sicherung mit Aufgaben, Bereichen, Verlauf, Budgets und Einstellungen. Import ersetzt den Bestand nach Prüfung und ausdrücklicher Bestätigung vollständig; kein Zusammenführen. Dateiformat und zusätzliche Komfortfunktionen bleiben technische Vorschläge.

### Q24 — Historische Dauerwerte

**Bestätigte Entscheidung:** Die geschätzten Minuten einer Erledigung bleiben so erhalten, wie sie beim Abhaken hinterlegt waren. Änderungen der Aufgabendauer gelten für zukünftige Erledigungen, nicht rückwirkend für Statistik oder bereits verbrauchtes Budget. Historische Bezeichnungen und Bereichsnamen sind als zusätzliche technische Momentaufnahmen vorgeschlagen, aber noch nicht ausdrücklich bestätigt.

### Q25 — Verlauf beim Löschen einer Aufgabe

**Bestätigte Entscheidung:** Der bisherige tatsächliche Erledigungsverlauf bleibt erhalten. Vergangene Statistiken und bereits verbrauchtes Budget verändern sich durch Löschen der aktiven Aufgabe nicht. Die gelöschte Aufgabe wird nicht mehr geplant. Sicherungen müssen auch diese weiterhin relevanten Erledigungen enthalten.

### Q26 — Arbeitspakete

**Bestätigte Entscheidung (8. Dezember 2026):** Aufgaben lassen sich zu Arbeitspaketen zusammenfassen, die immer gemeinsam aktiviert und einzeln abgehakt werden. Rhythmus, Fälligkeit und Wichtigkeit kommen vom Paket. Die nächste Runde beginnt erst, wenn alle Aufgaben erledigt sind. Im Zeitbudget wird das Paket ganz oder gar nicht eingeplant. Einmalige Pakete sind ebenfalls möglich. Siehe PLANUNGSREGELN.md §13 und F36.

### Q27 — Stapelnde Aufgaben

**Bestätigte Entscheidung (8. Dezember 2026):** Optional je wiederkehrender Aufgabe. Verpasste Termine kommen als weitere Durchgänge hinzu. Jeder Durchgang wird einzeln eingeplant, so viele wie ins Budget passen. Eine Höchstzahl ist optional je Aufgabe einstellbar. Siehe PLANUNGSREGELN.md §14 und F37.

### Q28 — Aufgaben wegklicken

**Bestätigte Entscheidung (8. Dezember 2026):** Nicht nötige Aufgaben lassen sich wegklicken. Der Termin rückt weiter wie beim Abhaken, ohne Budget und Statistik. Bei stapelnden Aufgaben entfernt ein Klick einen Durchgang. Siehe PLANUNGSREGELN.md §15 und F38.

### Q29 — Einmalige Aufgaben im Zeitbudget

**Bestätigte Entscheidung (8. Dezember 2026):** Bei einmaligen Einzelaufgaben ist wählbar, ob sie zum Tagesbudget zählen; Standard für neue Aufgaben: ja. Zählende Aufgaben werden wie wiederkehrende eingeplant. Vorhandene einmalige Aufgaben behalten das bisherige Verhalten. Ändert die Zusatzregel und Q09/Q16 für diese Aufgaben. Siehe PLANUNGSREGELN.md §16 und F39.

### Q30 — Aufgaben aus „Weitere fällige Aufgaben“ vorziehen

**Bestätigte Entscheidung (8. Dezember 2026):** Heute fällige Aufgaben lassen sich aus „Weitere fällige Aufgaben“ vorziehen. Sie stehen vor der automatischen Auswahl und verdrängen dort Aufgaben, das Budget wird von der Automatik eingehalten. Das Vorziehen gilt für den heutigen Tag und wird gespeichert. Siehe PLANUNGSREGELN.md §17 und F40.

### Q31 — Dropbox-Abgleich

**Bestätigte Entscheidung (8. Dezember 2026):** Zusammenführen je Feld (spätere Änderung gewinnt im selben Feld, Löschen gewinnt, Erledigungen beider Geräte bleiben); bei der ersten Verbindung mit Daten auf beiden Seiten entscheidet der Nutzer, welche Seite gilt; Abgleich automatisch und per Knopf; dieselbe Aufgabe am selben Tag auf zwei Geräten zählt einmal (außer Stapeln). Siehe SYNCHRONISATION.md und F41.

Hinweis zur Nummerierung: Diese Q-IDs sind stabile Dokument-Referenzen und entsprechen nicht durchgehend den fortlaufenden Gesprächsnummern. Die Gesprächsantworten 26–30 sind in Q08, Q22, Q24, Q20 und Q25 übernommen.

## Entscheidungsprotokoll

| Frage | Entscheidung | Status |
|---|---|---|
| Q01 | Separate Aufgaben je Raum mit eigener Dauer, Fälligkeit, Erledigung und eigenem Rhythmus | Bestätigt |
| Q02 | Budget einhalten, passende kürzere Aufgaben nachrücken lassen; keine automatische Teilung | Bestätigt |
| Q03 | Vorschau wahlweise mit oder ohne angenommene Erledigung; keine Veränderung echter Erledigungen | Bestätigt |
| Q04 | Intervalle in Tagen/Wochen/Monaten und feste Wochentage, auch mehrere; ohne Uhrzeit | Bestätigt; Monatsenden und Datumsdetails offen |
| Q05 | Standardfälligkeit heute, änderbar; Plantermin kann später sein; einmalige Aufgaben bleiben im Verlauf | Bestätigt |
| Q06 | Drei Basis-Wichtigkeiten und dynamische Alterung; Formel siehe Q15 | Bestätigt |
| Q07 | Wochenprofil und Tagesausnahmen; 14 Tage Vorschau; bereits erledigte Routinezeit heute anrechnen | Grundsatz bestätigt; Details offen |
| Q08 | Persönlich umsortieren ohne Prioritätsänderung; keine Speicherung oder Erhaltung bei Neuberechnung in Version 1 erforderlich | Bestätigt |
| Q09 | Zukünftige Aufgaben heute erledigen und heute anrechnen; einmalige Aufgaben budgetfrei | Teilweise bestätigt |
| Q10 | Tagesstatistik und Rückgängig bestätigt; Zeitmessung nicht beschlossen | Grundsatz bestätigt; Bedienungsdetails offen |
| Q11 | Vollständiger Datei-Export/-Import; geprüftes und bestätigtes Ersetzen | Bestätigt; Dateiformat als Vorschlag |
| Q12 | Android-Handy zuerst; PC-Browser später mit Sync; Apple unnötig | Bestätigt; konkrete Android-Browser offen |
| Q13 | Aufklappbarer Bereich „Weitere fällige Aufgaben“, manuell abhakbar, Budgetüberschreitung sichtbar | Bestätigt |
| Zusatzregel | Fällige einmalige Aufgaben außerhalb des Budgets anzeigen, auch wenn dieses ausgeschöpft ist | Bestätigt |
| Q14 | Generell nur eine offene Ausführung je Aufgabe, keine mehrfachen Rückstände; Ausnahme stapelnde Aufgaben (Q27) | Bestätigt |
| Q15 | Drei Basis-Wichtigkeiten; Priorität wächst mit Rückstand; Bonus nach Erledigung zurücksetzen, Basis behalten; Formel Basis 10/20/30 + 1 je Überfälligkeitstag + 5 je verpasstem Termin | Bestätigt |
| Q16 | Einmalige Aufgaben folgen dem gewählten Vorschaumodus und bleiben außerhalb des Budgets | Bestätigt |
| Q17 | Erledigungsannahme standardmäßig an; letzte Auswahl lokal appweit speichern und wiederherstellen | Bestätigt |
| Q18 | Vorgezogener Kalendertermin gilt als erfüllt, danach nächster regulärer Termin | Bestätigt |
| Q19 | Tagesstatistik: Anzahl und geschätzte Minuten einschließlich einmaliger Aufgaben | Bestätigt; Darstellung offen |
| Q20 | Unmittelbar nach Abhaken rückgängig; keine spätere Rücknahme über Verlauf; alle betroffenen Werte korrigieren | Bestätigt; Darstellung und Angebotsdauer offen |
| Q21 | Manuelle Erledigung über Budget zulassen und Überschreitung anzeigen | Bestätigt |
| Q22 | Eigene Bereiche optional; beim Löschen Aufgaben ohne Zuordnung erhalten | Bestätigt; weitere Hierarchie nicht beschlossen |
| Q23 | Vollständige Sicherung; Import ersetzt nach Prüfung und Bestätigung, kein Zusammenführen | Bestätigt |
| Q24 | Historische geschätzte Dauer je Erledigung erhalten; keine rückwirkende Änderung von Statistik oder Budget | Bestätigt |
| Q25 | Erledigungsverlauf bei Löschen einer Aufgabe erhalten; Statistik und verbrauchtes Budget unverändert lassen | Bestätigt |
| Q26 | Arbeitspakete: Rhythmus, Fälligkeit und Wichtigkeit vom Paket; einzeln abhaken; neue Runde nach allen Aufgaben; Budget ganz oder gar nicht; auch einmalig | Bestätigt; Verwaltungsdetails als Annahmen A19–A25 |
| Q27 | Stapeln optional je wiederkehrender Aufgabe; jeder Durchgang einzeln im Budget; optionale Höchstzahl | Bestätigt; Berechnungsdetails als Annahmen A26–A29 |
| Q28 | Wegklicken: Termin rückt weiter wie beim Abhaken, ohne Budget und Statistik; bei Stapel ein Durchgang je Klick | Bestätigt; Umsetzungsdetails als Annahmen A30–A33 |
| Q29 | Einmalige Einzelaufgaben: „Zählt zum Tagesbudget“ wählbar, Standard ja, dann Planung wie wiederkehrend; Bestand behält „kein Budget“ | Bestätigt; Details als Annahmen A34–A35 |
| Q30 | Vorziehen aus „Weitere fällige Aufgaben“: vor der Automatik, belegt Budget und verdrängt, gilt gespeichert für heute | Bestätigt; Details als Annahmen A36–A38 |
| Q31 | Dropbox-Abgleich: je Feld zusammenführen, erste Verbindung mit Nutzerentscheidung, automatisch + Knopf, doppelte Erledigung zählt einmal | Bestätigt; Details als Annahmen A39–A45 |
