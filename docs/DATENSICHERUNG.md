# ReDo — Lokale Datensicherung

## Bestätigter Umfang

Die erste Version bietet Datei-Export und -Import zur lokalen Sicherung und Wiederherstellung. Dies funktioniert ohne Dropbox und muss zur Offline-Nutzung passen. Die Bedienung ist zuerst auf Android-Handys ausgerichtet.

Eine Sicherungsdatei ist keine automatische Synchronisation. Der optionale Dropbox-Abgleich (F41) ist in SYNCHRONISATION.md beschrieben; er verwendet dasselbe Dateiformat. Ein Import auf einem verbundenen Gerät wird anschließend abgeglichen.

## Vollständiger Sicherungsumfang

**Bestätigt:** Eine vollständige Sicherung enthält

- Aufgaben mit Namen, Dauer, Fälligkeit, Wiederholungsart, Basis-Wichtigkeit, Stapel-Einstellung (F37) und Budgetbezug einmaliger Aufgaben (F39);
- eigene Räume oder Bereiche und ihre Aufgaben-Zuordnungen;
- Arbeitspakete mit Name, Fälligkeit, Wiederholung, Wichtigkeit, Abschlussstatus und den Zuordnungen ihrer Aufgaben samt Erledigungsstand der laufenden Runde (Folge aus F30 und F36);
- den tatsächlichen Erledigungsverlauf als Grundlage von Budget und Statistik, einschließlich der als weggeklickt gekennzeichneten Einträge (F38), die nicht zählen;
- Wochenbudget und Ausnahmen für einzelne Kalendertage;
- gespeicherte Einstellungen, darunter der Vorschaumodus und die für den jeweiligen Tag vorgezogenen Aufgaben (F40);

**Bestätigte Vereinfachung:** Die erste Version muss persönliche Reihenfolgen nicht speichern; sie gehören deshalb nicht zum erforderlichen Sicherungsumfang. Die bestätigten historischen Dauerwerte der tatsächlichen Erledigungen gehören zum Verlauf und müssen beim Sichern und Wiederherstellen erhalten bleiben.

Simulierte Erledigungen aus der Vorschau sind keine echten Verlaufseinträge. Tagesvorschläge und dynamische Prioritätswerte lassen sich aus den gesicherten Ausgangsdaten neu berechnen; sie müssen nicht als eigenständige Wahrheit importiert werden.

## Importverhalten

**Bestätigt:** Ein Import ersetzt nach Prüfung und ausdrücklicher Bestätigung den vorhandenen Bestand vollständig. Es wird nicht zusammengeführt. Aufgaben, Bereiche, Verlauf, Budgets und Einstellungen stammen anschließend aus der Sicherung.

Die Dateiprüfung muss vor der Bestätigung und vor Änderungen stattfinden. Ungültige Dateien verändern den bisherigen Bestand nicht. Die Bestätigung im tatsächlichen App-Ablauf ist erforderlich, weil der Import vorhandene lokale Daten ersetzt; die Zustimmung zur Spezifikation ist keine Vorab-Bestätigung beliebiger späterer Importe.

## Technische Umsetzungsvorschläge

- Eine versionierte JSON-Datei als vollständige lokale Sicherung verwenden.
- Beim Export den Datenbestand nur lesen, nicht verändern.
- Eine gewählte Importdatei vor Änderungen vollständig auf Format und innere Konsistenz prüfen.
- Vor dem bestätigten Ersetzen zusätzlich eine Sicherung des bisherigen Bestands anbieten.
- Ungültige Dateien ablehnen, ohne den bisherigen Bestand teilweise zu überschreiben.
- Nach erfolgreichem Import Pläne, Restbudgets und Statistik konsistent aus dem wiederhergestellten Stand berechnen.

Das Dateiformat JSON und die zusätzlichen technischen Maßnahmen sind Umsetzungsvorschläge; vollständiger Sicherungsumfang und Ersetzen nach Prüfung und Bestätigung sind beschlossen. Die Konfliktregeln des Dropbox-Abgleichs gelten nicht für den Import: Ein Import ersetzt immer vollständig.

## Prüfkriterien

- Auf Android offline exportieren und eine Datei für den Import auswählen.
- Eine gültige Sicherung mit Raumaufgaben, Aufgaben ohne Raum, einmaligen und wiederkehrenden Aufgaben wiederherstellen.
- Wochenprofil, Tagesausnahmen, tatsächlichen Verlauf und Vorschaueinstellung erhalten.
- Ungültige oder nicht unterstützte Sicherungsdateien ohne Datenverlust ablehnen.
- Sicherstellen, dass ein Import keine angenommenen Erledigungen als echte Erledigungen speichert.
- Bei Abbruch der Bestätigung den bisherigen Datenbestand erhalten; bei bestätigtem Import ersetzen statt zusammenführen.
- Erledigungen inzwischen gelöschter Aufgaben mit ihren historischen Dauerwerten erhalten, damit Statistik und verbrauchtes Budget nach Wiederherstellung unverändert bleiben.
