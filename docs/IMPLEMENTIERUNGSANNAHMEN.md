# ReDo — Implementierungsannahmen

Stand: 8. Dezember 2026. Dieses Dokument trennt **Annahmen der Implementierung** von den bestätigten Entscheidungen in den übrigen Fachunterlagen. Nichts hier ist eine bestätigte Produktentscheidung. Jede Annahme ist so umgesetzt, dass sie an einer Stelle geändert werden kann.

## A. Fachliche Annahmen zu offenen Punkten

| Nr. | Offener Punkt (Quelle) | Umgesetzte Annahme | Ort im Code |
|---|---|---|---|
| A01 | Prioritätsformel | **Entfallen – am 8. Dezember 2026 bestätigt** und nach PLANUNGSREGELN.md §5 übernommen. | `src/domain/priority.ts` |
| A02 | Zählweise der 14 Tage (F11, §7) | Vorschlag übernommen: heute plus 13 weitere Tage. | `PREVIEW_DAYS` in `src/domain/planner.ts` |
| A03 | Monatsenden (§3, Q04) | Existiert der Tag im Zielmonat nicht, gilt der letzte Tag des Monats (31.01. + 1 Monat = 28./29.02.). Weitere Monate werden vom tatsächlichen Erledigungstag aus gerechnet, nicht vom ursprünglichen 31. | `addMonths` in `src/domain/dates.ts` |
| A04 | Zeitzonen und Datumsgrenze (§3, §7) | „Heute“ ist der lokale Kalendertag des Geräts zum Zeitpunkt der Aktion. Fälligkeiten und Erledigungstage werden als `YYYY-MM-DD` ohne Uhrzeit gespeichert und intern zeitzonenneutral (UTC-Mitternacht) gerechnet. Bei einem Zeitzonenwechsel gilt der neue lokale Kalendertag; gespeicherte Tage werden nicht umgerechnet. | `src/domain/dates.ts` |
| A05 | Kalenderregel bei früher/später Erledigung, Randfälle | Nächster Termin = erster regulärer Wochentag **strikt nach** dem späteren Datum von Erledigungstag und offener Fälligkeit. Erfüllt damit die bestätigten Beispiele (Do erledigt → Fr der Folgewoche; So erledigt → nächster Fr). Bei mehreren Wochentagen erfüllt eine Erledigung an einem Termintag auch diesen Termin. | `nextDueDate` in `src/domain/recurrence.ts` |
| A06 | Neue Kalenderaufgabe, deren erster Tag kein Regeltag ist | Bestätigte Standardregel unverändert: erste Fälligkeit heute bzw. gewähltes Datum, auch wenn es kein Regeltag ist. Nach der ersten Erledigung gilt die Wochentagsregel. | `TaskForm.tsx` |
| A07 | Erstes Wochenprofil (§6, Q07 „offen“) | Alle Wochentage mit 0 Minuten – keine erfundenen Werte. Die Heute-Ansicht weist auf das fehlende Budget hin. | `createEmptyData` in `src/domain/types.ts` |
| A08 | Tagesausnahme entfernen (§6 „offen“) | Eine Ausnahme kann entfernt werden; danach gilt wieder das Wochenprofil. Vergangene Ausnahmen bleiben gespeichert, werden aber nicht mehr aufgelistet. | `SettingsView.tsx` |
| A09 | Darstellung und Dauer des Rückgängig-Angebots (F28, §11) | Nach dem Abhaken erscheint 10 Sekunden lang eine Meldung „… erledigt · Rückgängig“. Jede weitere Datenänderung oder ein Tageswechsel beendet das Angebot. Rücknehmbar ist nur die jüngste Erledigung einer noch vorhandenen Aufgabe. | `UNDO_OFFER_MS` in `src/app/store.ts`, `undoCompletion` |
| A10 | Momentaufnahmen im Verlauf (Q24, Vorschlag) | Jede Erledigung speichert Minuten (bestätigt) sowie Name, Budgetrelevanz und den vorherigen Aufgabenstand (für Rückgängig). Bereichsnamen werden **nicht** als Momentaufnahme gespeichert. | `Completion` in `src/domain/types.ts` |
| A11 | Löschen einer Aufgabe (§12, Umsetzung frei) | Die Aufgabe wird entfernt; ihre Erledigungen bleiben als eigenständige Datensätze mit Minuten erhalten und zählen weiter für Budget und Statistik. | `deleteTask` |
| A12 | Bearbeiten einer Aufgabe (F04 „noch auszuarbeiten“) | Name, Bereich, Dauer, Wichtigkeit, Wiederholung und nächste Fälligkeit sind änderbar. Erledigte einmalige Aufgaben sind abgeschlossen und nur noch löschbar. Wiedereröffnen ist nicht umgesetzt. | `updateTask`, `TasksView.tsx` |
| A13 | Wo vorzeitig abgehakt werden kann (F14, F27) | In jeder Tagesansicht der Vorschau, einschließlich „Weitere fällige Aufgaben“. Hinweis „Abhaken zählt als echte Erledigung heute“. Eine Aktion erzeugt genau eine Erledigung. In der Aufgabenliste selbst gibt es kein Abhaken. | `DayPlanView.tsx` |
| A14 | Manuelle Reihenfolge (F17) | Nur in „Heute“ im Abschnitt „Im Zeitbudget“, über „Reihenfolge ändern“ mit Pfeiltasten (touch- und tastaturbedienbar). Nicht gespeichert; bei Neuberechnung gilt wieder die automatische Reihenfolge. | `DayPlanView.tsx` |
| A15 | Sortierung einmaliger Aufgaben (§5 „abstimmen“) | Nach derselben dynamischen Priorität wie wiederkehrende Aufgaben. | `planDay` |
| A16 | Statistik-Zeitraum (VERLAUF „offen“) | Die letzten 14 Tage einschließlich Tagen ohne Erledigung; ältere Tage mit Erledigungen aufklappbar. Verlauf wird unbegrenzt aufbewahrt. | `StatsView.tsx` |
| A17 | Bereichsnamen | Doppelte Namen (ohne Groß-/Kleinschreibung) werden abgelehnt. | `createArea`, `renameArea` |
| A18 | Wertebereiche | Dauer 1–1440 Minuten, Budget 0–1440 Minuten je Tag, Intervall 1–999. | `src/domain/types.ts` |
| A19 | Bereich bei Arbeitspaketen (§13) | Ein Paket hat keinen eigenen Bereich; jede Aufgabe behält ihren optionalen Bereich. Der Bereichsfilter in der Aufgabenliste zeigt Pakete mit passenden Aufgaben. | `WorkPackage`, `TasksView.tsx` |
| A20 | Paket auflösen (§13) | „Paket auflösen“ entfernt nur das Paket. Seine Aufgaben bleiben als einzelne Aufgaben mit Wichtigkeit und Wiederholung des Pakets. Offene Aufgaben übernehmen die Paketfälligkeit; in der laufenden Runde bereits erledigte Aufgaben eines wiederkehrenden Pakets werden ab ihrer letzten Erledigung neu terminiert, bei einmaligen Paketen bleiben sie erledigt. Verlauf bleibt unverändert. | `deletePackage` |
| A21 | Aufgabe aus Paket nehmen oder löschen (§13) | Beim Herausnehmen übernimmt das Formular Rhythmus, Fälligkeit und Wichtigkeit des Pakets als Vorschlag; die Aufgabe ist danach offen. Ist danach keine offene Aufgabe mehr im Paket, gilt die Runde am heutigen Tag als abgeschlossen (neue Fälligkeit bzw. einmaliges Paket abgeschlossen). Dasselbe gilt beim Löschen der letzten offenen Aufgabe. | `updateTask`, `deleteTask`, `settlePackageRound` |
| A22 | Leere Pakete | Ein Paket ohne (offene) Aufgaben wird nicht eingeplant. Nach dem Anlegen eines Pakets öffnet sich direkt „Aufgabe hinzufügen“ für dieses Paket. Neue Aufgaben lassen sich nur offenen Paketen zuordnen. | `availableUnits`, `TasksView.tsx` |
| A23 | Reihenfolge und Gleichstand | Aufgaben im Paket erscheinen in Anlagereihenfolge. Bei gleicher Priorität gelten Fälligkeit und Anlagezeit des Pakets wie bei einzelnen Aufgaben. | `packageMembers`, `compareRanked` |
| A24 | Bearbeiten in Paketen | Dauer und Name einer Paketaufgabe sind jederzeit änderbar, auch wenn sie in der laufenden Runde schon erledigt ist. Abgeschlossene einmalige Pakete sind nur noch auflösbar oder löschbar wie erledigte einmalige Aufgaben (A12). | `updateTask`, `updatePackage` |
| A25 | Rückgängig in Paketen (§11, §13) | Rücknehmbar ist nur die jüngste Erledigung innerhalb eines Pakets. Nach Auflösen des Pakets oder Herausnehmen der Aufgabe ist die Rücknahme nicht mehr möglich. | `undoCompletion` |
| A26 | Berechnung der Durchgänge (§14) | Die Anzahl offener Durchgänge wird – wie die Priorität – nur aus offener Fälligkeit und betrachtetem Tag berechnet: offene Fälligkeit plus jeder weitere Wiederholungstermin bis zum Tag (Wochentage: reguläre Termine; Intervall: Fälligkeit + k × Intervall). Es entstehen keine zusätzlichen Datensätze. | `src/domain/stacking.ts` |
| A27 | Fälligkeit und Priorität je Durchgang (§14, §5) | Jeder Durchgang hat die Fälligkeit seines Termins. Die bestätigte Prioritätsformel gilt je Durchgang; der älteste Durchgang hat dadurch die höchste Priorität. Abhaken oder Wegklicken erledigt immer den ältesten offenen Durchgang; die Fälligkeit rückt auf den nächsten offenen Durchgang. Erst beim letzten gilt die normale Regel (Intervall ab Erledigungstag). | `openIterationDueDates`, `dueDateAfterIteration`, `planDay` |
| A28 | Höchstzahl (§14) | Werte 2–99. Sind mehr Durchgänge aufgelaufen, verfallen die ältesten; es zählen die jüngsten. Ohne eigene Höchstzahl gilt technisch eine Obergrenze von 99 offenen Durchgängen. | `MAX_STACK`, `stacking.ts` |
| A29 | Stapeln und Arbeitspakete | Stapeln ist nur für eigenständige wiederkehrende Aufgaben möglich, nicht für Pakete oder Paketaufgaben. Beim Wechsel zu einmalig oder in ein Paket wird die Option entfernt. | `stackingOf` in `operations.ts` |
| A30 | Speicherung des Wegklickens (§15) | Ein Wegklicken wird als Verlaufseintrag mit Kennzeichen `skipped` gespeichert (ohne Budget, ohne Statistik). Das ermöglicht dasselbe Rückgängig wie beim Abhaken. | `skipTask`, `Completion.skipped` |
| A31 | Bedienung des Wegklickens | Knopf „✕“ rechts an jeder Aufgabe in Heute und Vorschau, auch unter „Weitere fällige Aufgaben“, mit Beschriftung „… wegklicken (nicht nötig)“. Danach Meldung „… entfällt · Rückgängig“. In einer zukünftigen Tagesansicht gilt das Wegklicken wie das vorzeitige Abhaken ab heute. | `DayPlanView.tsx` |
| A32 | Wegklicken in Arbeitspaketen | Einzelne Paketaufgaben lassen sich wegklicken; sie zählen dann für den Abschluss der Runde. Ein ganzes Paket auf einmal wegzuklicken ist nicht umgesetzt. | `skipTask` |
| A33 | Anzeige weggeklickter einmaliger Aufgaben | In der Aufgabenliste unter „Erledigte einmalige Aufgaben“ mit dem Vermerk „Entfallen“ statt „Erledigt“. | `TasksView.tsx` |
| A34 | Statistik nach F39 (§16) | Die Tagesstatistik unterscheidet „im Budget“ und „zusätzlich“ statt „Routine“ und „einmalig“, weil einmalige Aufgaben jetzt auch zum Budget zählen können. Anzahl und Summe bleiben unverändert. | `dailyStatistics`, `StatsView.tsx` |
| A35 | Einmaliges Paket auflösen (§13, §16) | Die Aufgaben eines aufgelösten einmaligen Pakets zählen nicht zum Budget, wie zuvor im Paket. Bei wiederkehrenden Paketen zählen sie. | `deletePackage` |

## B. Technische Routineentscheidungen

- **Stack:** Vite 8, TypeScript 6 (strikt), Preact 11, Vitest 5. Begründung: kleines Bundle (~23 KB gzip JS), statischer Build für GitHub Pages, keine Laufzeit-Abhängigkeit außer Preact. TypeScript bleibt bei 6.0, weil `typescript-eslint` TypeScript 7 noch nicht unterstützt.
- **Speicherung:** IndexedDB (`redo`), getrennte Stores für Aufgaben, Arbeitspakete, Bereiche, Erledigungen und Meta (Budget, Einstellungen, Datenversion). Migrationen fortlaufend in `MIGRATIONS` (`src/storage/repository.ts`); Datenversion 2 ergänzt den Store für Arbeitspakete, Datenversion 3 die Felder für Stapeln und Wegklicken, Datenversion 4 den Budgetbezug je Aufgabe; ältere Aufgaben und Erledigungen erhalten die neuen Felder beim Laden. Jede Aktion wird in einer Transaktion geschrieben und erst danach im Zustand übernommen. Der Browser wird um dauerhaften Speicher gebeten (`navigator.storage.persist`).
- **Sicherungsformat:** JSON `{ format: "redo-backup", formatVersion: 4, app, exportedAt, data }`. Prüfung vollständig vor jeder Änderung; Import ersetzt alle Stores in **einer** Transaktion. Neuere Formatversionen werden abgelehnt; ältere laufen über `migrateBackupData` (Format 1 wird ohne Arbeitspakete, Format 2 ohne Stapeln und Wegklicken, Format 3 mit „einmalig = kein Budget“ übernommen).
- **Offline:** Eigener Service Worker (aus `src/sw/sw.template.js` beim Build erzeugt), der alle Build-Dateien vorab cacht. Updates warten, bis der Nutzer „Aktualisieren“ wählt; nur App-Caches (`redo-app-*`) werden ersetzt, nie IndexedDB.
- **Unterpfad:** `base: './'`, relative Pfade in Manifest und Service Worker, Hash-Routing (`#/heute`). Damit läuft die App unter jedem GitHub-Pages-Pfad, z. B. `/ReDo/`, ohne Server-Umleitungen. Das Manifest setzt bewusst **keine** `id`: Chrome löst eine relative `id` gegen den Ursprung (`https://<nutzer>.github.io/`) auf, sodass mehrere Apps unter demselben Konto dieselbe App-ID bekämen und sich gegenseitig „überschreiben“ wollten. Ohne `id` ergibt sich die ID aus `start_url` (`./` → `…/ReDo/`) und ist je Unterpfad eindeutig.
- **Icons:** Originaldateien aus `branding/` nach `public/icons/` kopiert. Manifest mit `purpose: "any"`, keine maskable-Deklaration (BRANDING §8).
- **Zusätzliche Zustandsfarben:** Warnung (Orange-Ton) und Fehler (Rot) sind nicht im Branding festgelegt; sie unterscheiden sich klar von Limettengrün und werden immer mit Symbol und Text kombiniert.
- **Hell-Modus:** Nur ein heller Modus mit dunkler Markenkopfzeile; Dark Mode ist nicht entschieden.
- **Dropbox-Vorbereitung:** Stabile UUIDs, Zeitstempel `createdAt`/`updatedAt`, versionierte Datenstruktur. Kein Login, kein Sync.

## C. Bekannte Einschränkungen

Am 8. Dezember 2026 als für Version 1 hinnehmbar bestätigt:

- Wird die App in mehreren Tabs gleichzeitig benutzt, sieht ein Tab Änderungen des anderen erst nach Neuladen.
- Erledigte einmalige Aufgaben lassen sich nicht wieder öffnen, nur löschen (siehe A12).
- Bereits angezeigte Formulare werden bei einem App-Update nicht gesichert; das Update wird erst nach Zustimmung aktiviert.

## D. Noch ausstehende Prüfung

- Auf einem echten Android-Gerät wurde noch nicht geprüft (Installation, Offline-Start, Datei speichern/auswählen, Touch). Geprüft wurde in Desktop-Chrome mit mobiler Bildschirmgröße und Touch-Emulation.
