# ReDo — Arbeitsregeln für Claude Code

## Zweck

Entwickle ReDo als offline nutzbare PWA für die Verwaltung und zeitbudgetbasierte Planung wiederkehrender und einmaliger Aufgaben. Primäres Ziel sind Android-Handys. Die App soll statisch auf GitHub Pages laufen. Der konkrete Arbeitsauftrag steht im jeweiligen Nutzerprompt; diese Datei ist kein Auftrag zum Veröffentlichen.

Kommuniziere auf Deutsch, knapp und verständlich. Oberfläche und Beschriftungen sind ebenfalls Deutsch. Der Markenname lautet immer **ReDo**.

## Projektunterlagen zuerst lesen

Die folgenden Pfade beziehen sich auf das Projektverzeichnis, in dem diese Datei liegt:

1. `docs/README.md` — Dokumentübersicht und Statusbegriffe.
2. `docs/FUNKTIONSUMFANG.md` — bestätigte Anforderungen F01–F40 und Prüffälle.
3. `docs/PLANUNGSREGELN.md` — maßgebliche Fachlogik.
4. `docs/VERLAUF-UND-STATISTIK.md` — echte Erledigungen und Bonusstatistik.
5. `docs/DATENSICHERUNG.md` — vollständige lokale Sicherung und Wiederherstellung.
6. `docs/TECHNISCHE-LEITPLANKEN.md` — Offline-Betrieb und Hosting.
7. `docs/OFFENE-FRAGEN.md` — dokumentierte Entscheidungen und Restfragen.
8. `BRANDING.md` — Farben, Logo und Gestaltungsregeln; Originaldateien in `branding/`.

Zusätzlich vorhandene Repository-Anweisungen und bestehende Projektkonventionen berücksichtigen. Fehlen die Unterlagen, zuerst im Repository nach ihnen suchen. Fehlende Fachregeln nicht als angeblich bestätigte Anforderungen ergänzen.

## Anforderungen und offene Entscheidungen

- Als **bestätigt** markierte Regeln sind verbindliche Produktvorgaben.
- **Vorschläge** und **offene Punkte** sind nicht automatisch freigegeben. Diese Datei erklärt sie nicht nachträglich zu beschlossenen Anforderungen.
- Technische Routineentscheidungen selbst treffen und kurz dokumentieren. Einen vorhandenen Stack beibehalten, sofern er die Anforderungen erfüllt.
- Wesentliche offene Produktentscheidungen konkret mit Beispiel und Empfehlung vorlegen. Insbesondere die numerische Prioritätsformel nicht stillschweigend erfinden.
- Während einer fachlichen Rückfrage mit unabhängig umsetzbaren Teilen weiterarbeiten. Keine lange Fragerunde über bereits geklärte Anforderungen beginnen.
- Nötige Annahmen ausdrücklich in `docs/IMPLEMENTIERUNGSANNAHMEN.md` dokumentieren, getrennt von bestätigten Entscheidungen. Offene Punkte nicht durch Umbenennen in „technisch“ umgehen.
- Fachliche Dokumente bei bestätigten Änderungen konsistent halten. Keine unbeauftragten Zusatzfunktionen entwickeln.

## Fachliche Regeln, die erhalten bleiben müssen

### Aufgaben und Bereiche

- Jede ausführbare Aufgabe hat eine geschätzte Dauer und eine Basis-Wichtigkeit: normal, wichtig oder sehr wichtig.
- Bereiche sind optional und selbst anlegbar. Aufgaben ohne Zuordnung sind gleichwertig nutzbar.
- Dieselbe Tätigkeit in Bad und Wohnzimmer besteht aus unabhängig erledigbaren Aufgaben mit eigener Dauer und Wiederholung.
- Standardfälligkeit ist heute, ein anderer erster Tag ist wählbar. Fälligkeit wird ohne Uhrzeit behandelt.
- Jede Aufgabe kann höchstens einmal offen sein. Verpasste Wiederholungen erzeugen niemals weitere offene Kopien. Einzige Ausnahme: Aufgaben mit der Option „Stapeln“ (F37, PLANUNGSREGELN.md §14), deren verpasste Termine als weitere Durchgänge berechnet werden.
- Wegklicken (F38, §15): Termin rückt weiter wie beim Abhaken, aber ohne Budget und Statistik.
- Bereich löschen: Aufgaben behalten, Zuordnung entfernen.
- Aufgabe löschen: nicht weiter einplanen, bisherigen echten Erledigungsverlauf und dessen Statistik- und Budgetbeiträge erhalten.
- Arbeitspakete (F36, PLANUNGSREGELN.md §13): Rhythmus, Fälligkeit und Wichtigkeit vom Paket; Aufgaben einzeln abhaken; neue Runde erst nach allen Aufgaben; im Budget ganz oder gar nicht; einmalige Pakete folgen den Regeln einmaliger Aufgaben.

### Wiederholung und Priorität

- Ohne Rhythmus: einmalige Aufgabe.
- Intervall ab tatsächlicher Erledigung: alle X Tage, Wochen oder Monate.
- Kalendergebunden: ein oder mehrere feste Wochentage.
- Intervall-Aufgaben beginnen nach tatsächlichem Erledigen ihren Rhythmus neu.
- Kalender-Aufgaben erfüllen bei früher Erledigung den vorgezogenen Termin. Beispiel: Freitagsaufgabe am Donnerstag erledigt → nächster Termin Freitag der Folgewoche. Nach verspäteter Erledigung am Sonntag → nächster regulärer Freitag.
- Wichtigkeit ist der Ausgangswert einer feineren dynamischen Priorität. Liegezeit und wiederholt verpasste Termine erhöhen sie.
- Nach Erledigung den Überfälligkeitsbonus zurücksetzen, die gewählte Wichtigkeit behalten.
- Berechnung abhängig vom betrachteten Datum und Aufgabenstand, nicht von App-Starts oder Anzahl der Neuberechnungen. Formel bestätigt: Basis normal 10 / wichtig 20 / sehr wichtig 30 + 1 je Überfälligkeitstag + 5 je verpasstem Termin (PLANUNGSREGELN.md §5).

### Zeitbudget

- Wochenprofil mit Budget je Wochentag und Ausnahmen je Kalenderdatum. Tagesausnahme hat Vorrang.
- Die automatische Auswahl wiederkehrender Aufgaben hält das verbleibende Budget ein. Nicht passende Aufgaben auslassen, passende kürzere suchen. Keine automatische Teilung.
- Bereits heute erledigte wiederkehrende Aufgaben verbrauchen heutiges Budget genau einmal. Für Restplanung keine negative verfügbare Zeit verwenden.
- Einmalige Aufgaben und einmalige Arbeitspakete: „Zählt zum Tagesbudget“ ist je Aufgabe bzw. Paket wählbar (F39, PLANUNGSREGELN.md §16), Standard für neue: zählt – dann Planung wie wiederkehrende. Ohne Budget erscheinen sie ab Fälligkeit zusätzlich, verbrauchen kein Budget (auch nicht bei vorzeitiger Erledigung) und bleiben bei null Restbudget sichtbar. Vorhandene einmalige Aufgaben und Pakete behalten „kein Budget“.
- Nicht mehr passende fällige wiederkehrende Aufgaben im aufklappbaren Bereich „Weitere fällige Aufgaben“ anzeigen. Dortiges Abhaken ist erlaubt.
- Bewusstes manuelles Erledigen darf das Budget überschreiten. Überschreitung als Lob (grün) anzeigen, nicht als Warnung, und nicht die tatsächliche Erledigung blockieren. Automatische Vorschläge überschreiten das Budget weiterhin nicht.
- Heute fällige Aufgaben lassen sich aus „Weitere fällige Aufgaben“ manuell vorziehen (F40, §17): vor der Automatik, belegt Budget, gilt gespeichert für heute.
- Zukünftige Aufgaben nicht automatisch vorziehen. Der Nutzer darf sie aus einer zukünftigen Tagesansicht bereits heute abhaken; Verbrauch zählt heute.

### Vorschau und Reihenfolge

- 14 Tage Vorschau; die exakte Zählweise ist in den Fachunterlagen noch als Vorschlag gekennzeichnet.
- Zwei Modi: Erledigung früherer Tagespläne annehmen oder keine Erledigung annehmen.
- Erledigungsannahme standardmäßig an, letzte Auswahl lokal speichern.
- Mit Annahme: ausgewählte Routineaufgaben und zusätzlich angezeigte einmalige Aufgaben für spätere Tage als erledigt simulieren. Bloße Anzeige unter „Weitere fällige Aufgaben“ ist keine angenommene Erledigung.
- Ohne Annahme: dieselbe offene Aufgabe kann in mehreren Tagesansichten vorkommen, aber höchstens einmal pro Tagesplan. Keine zusätzlichen Aufgabendatensätze erzeugen.
- Simulation niemals als echte Erledigung speichern, im Budget verbrauchen oder in der Statistik zählen.
- Tatsächliches Abhaken in einer zukünftigen Ansicht ist eine echte Erledigung heute; Zukunftspläne anschließend aktualisieren.
- Manuelles Umsortieren ändert nur die persönliche Ausführungsreihenfolge. Keine Prioritätsänderung. In Version 1 keine persistente Reihenfolge oder Erhaltung nach Neuberechnung erforderlich.

### Erledigung, Rückgängig und Statistik

- Geschätzte Minuten beim tatsächlichen Abhaken festhalten. Spätere Änderungen der Dauer verändern alte Erledigungen und deren Budgetbeiträge nicht.
- Rückgängig nur direkt nach dem Abhaken; keine spätere Rücknahme über den Verlauf erforderlich. Fälligkeit, Überfälligkeitsbonus, Budget und Statistik gemeinsam korrigieren.
- Bonusstatistik: erledigte Aufgaben und geschätzte Minuten pro Tag, inklusive einmaliger Aufgaben, als Balkendiagramm (X Tage, Y Gesamtzeit, Balken ab Erreichen der Sollzeit grün, F45). Kein Timer erforderlich.
- Heute erledigte Aufgaben bleiben in „Heute“ abgehakt und ausgegraut unter den offenen stehen (F43). Aufgabenliste nach Bereich gruppiert und sortiert (F42).
- Tatsächlicher Erledigungstag ist maßgeblich, nicht ursprünglicher Plan- oder Fälligkeitstag.

## Technische Umsetzung

- Kein eigener Anwendungsserver für die Kernfunktionen; statisch baubare Anwendung für GitHub Pages.
- Noch kein verbindlicher Stack. Bei leerem Repository einen kleinen, passenden Stack wählen und begründen. Abhängigkeiten sparsam einsetzen und ihre aktuelle Dokumentation prüfen.
- Lokale dauerhafte Speicherung für Aufgaben, Bereiche, Verlauf, Wochenbudget, Tagesausnahmen und Einstellungen. IndexedDB ist ein Umsetzungsvorschlag.
- Fachlogik für Datum, Fälligkeit, Priorität und Planung unabhängig von UI und Speicherung halten. Betrachteten Tag explizit übergeben, damit die Regeln gezielt testbar sind.
- Kalenderdaten ohne Uhrzeit nicht durch unbedachte UTC-Umrechnung um einen Tag verschieben. Offene Monatsend- und Zeitzonenregeln sichtbar dokumentieren.
- Datenstruktur versionieren. Optionaler Dropbox-Abgleich (F41, `docs/SYNCHRONISATION.md`): je Feld zusammenführen, spätere Änderung gewinnt, Löschen gewinnt, Erledigungen beider Geräte bleiben, gleiche Aufgabe am gleichen Tag zählt einmal (außer Stapeln); erste Verbindung mit Nutzerentscheidung; automatisch + Knopf; offline unverändert nutzbar.
- Service Worker, Manifest und lokale Ressourcen für Offline-Neustart nach erstem vollständigem Online-Laden vorsehen.
- Keine zwingenden Online-Aufrufe oder extern geladenen Schriften für Kernfunktionen.
- GitHub-Pages-Unterpfad bei Assets, Navigation, Service-Worker-Scope und Manifest beachten.
- App-Updates dürfen lokale Nutzerdaten nicht löschen.
- Vollständiger Export/Import: Aufgaben, Bereiche, echter Verlauf, Budgets, Einstellungen. Importdatei vor Änderungen prüfen, Ersetzen bestätigen lassen, dann vollständig ersetzen statt zusammenführen. Auch Verlauf gelöschter Aufgaben erhalten. Ungültige Dateien verändern den bisherigen Bestand nicht.
- Das konkrete Dateiformat ist noch ein Vorschlag; versioniertes JSON bietet sich an.

## Gestaltung und Bedienung

- Original-Branding aus `branding/` verwenden; keine Neugestaltung und kein Wischmop.
- Kobaltblau `#244BFF`, Limettengrün `#D7FF00`, Mitternachtsblau `#101728`, Weiß `#FFFFFF`.
- Glänzende Kachel- oder Glaswirkung gezielt für Markenflächen einsetzen. Texte auf ruhigen, gut lesbaren Flächen.
- Android-Handy und Touch-Bedienung priorisieren; Apple-Kompatibilität ist kein Ziel. PC-Nutzung im Browser über den Dropbox-Abgleich.
- Aktionen gut erreichbar, Status nicht ausschließlich über Farbe darstellen. Sichtbaren Fokus und verständliche Beschriftungen verwenden.
- Leere Zustände sinnvoll gestalten. Keine erfundenen Nutzerdaten automatisch speichern; eventuelle Demo-Daten nur ausdrücklich und getrennt anbieten.
- Logo, Browser-Favicon und installierbare App-Icons einbinden. Das mitgelieferte Manifest ist eine Vorlage; Pfade an das tatsächliche Hosting anpassen.

## Umsetzung und Prüfung

1. Repository und Unterlagen lesen, vorhandenen Stand prüfen, einen kurzen Umsetzungsplan nennen.
2. Zuerst eine benutzbare lokale Version der Kernabläufe herstellen, dann Offline-Lebenszyklus und Datensicherung vollständig prüfen. Die kleine Statistik bleibt nachrangig, gehört aber zum gewünschten Gesamtumfang.
3. Bei einem Implementierungsauftrag nach dem Plan mit der Umsetzung beginnen; nicht nur einen Plan oder eine statische Designvorschau abliefern.
4. Sinnvolle Tests für Fälligkeit, Prioritätsalterung, Auswahl, einmalige Aufgaben, beide Vorschaumodi, vorzeitige Erledigung, Rückgängig und Import schreiben. Die Prüffälle in FUNKTIONSUMFANG.md sind die Grundlage.
5. Datumskanten, Mehrfach-Neuberechnung, nur eine offene Aufgabe, historische Dauern, Löschverhalten und Importfehler berücksichtigen.
6. Produktionsbuild und Offline-Neustart prüfen. Android-Verhalten soweit möglich testen; nicht ausgeführte Geräteprüfungen ausdrücklich nennen.
7. Bedienung und Start-, Build- und Testbefehle dokumentieren. Platzhalter oder bekannte Einschränkungen offen nennen.
8. Keine Veröffentlichung und kein Push ohne separaten Auftrag. Die GitHub-Pages-Bereitstellung vorbereiten und dokumentieren; eine vorhandene Veröffentlichung nicht unbeauftragt auslösen.
   Ausnahme GitHub-Issues (`.github/workflows/claude.yml`): Ein Ticket mit Label `claude` oder `@claude` ist der Auftrag, die Änderung auf einem eigenen Branch zu committen, zu pushen, selbst den Pull Request anzulegen und Auto-Merge einzuschalten:
   - Vor dem Commit `npm run typecheck`, `npm run lint`, `npm test` und `npm run build`. Nicht grün → nicht committen, sondern im Issue sagen, was fehlt.
   - Nur Fertiges committen. Rückfragen, offene Produktentscheidungen und Vorschläge gehören als Kommentar ins Issue, nicht als Commit (ein Commit wird nach grüner CI automatisch veröffentlicht).
   - `gh pr create --base main --title "<Titel des Issues>" --body "Closes #<Nummer> …"` (Text: was sich für den Nutzer ändert, was auf dem Handy von Hand zu prüfen ist, am Ende „🤖 Generated with [Claude Code](https://claude.com/claude-code)“), danach `gh pr merge <Nummer> --auto --squash --delete-branch`.
   - Gibt es für den Branch schon einen offenen Pull Request (`gh pr list --head <Branch>`), nur weitere Commits pushen.
   - Niemals direkt auf `main` pushen und nie ohne `--auto` mergen. GitHub mergt erst, wenn die CI (`.github/workflows/ci.yml`) grün ist; der Merge veröffentlicht.
   - Im Abschlusskommentar im Issue kurz sagen, was sich ändert, was von Hand zu prüfen ist, und den Link zum Pull Request nennen.

## Fertig bedeutet

Eine bedienbare App mit echter lokaler Persistenz und funktionierender Planung statt einer reinen Oberfläche. Bestätigte Regeln sind umgesetzt, wichtige Prüfungen sind durchgeführt, offene Entscheidungen und verbleibende Einschränkungen sind sichtbar dokumentiert. Keine Fertigmeldung bei noch offenen Kernfunktionen.
