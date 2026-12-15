# ReDo

Offline nutzbare PWA für wiederkehrende und einmalige Aufgaben mit zeitbudgetbasierter Tagesplanung. Primäres Ziel: Android-Handys. Statisch baubar für GitHub Pages, ohne eigenen Server. Optionaler Abgleich mehrerer Geräte über Dropbox.

Fachliche Grundlage: [`docs/`](docs/README.md) und [`BRANDING.md`](BRANDING.md). Annahmen der Umsetzung und bekannte Einschränkungen: [`docs/IMPLEMENTIERUNGSANNAHMEN.md`](docs/IMPLEMENTIERUNGSANNAHMEN.md).

## Befehle

Voraussetzung: Node.js 24.

| Befehl | Zweck |
|---|---|
| `npm install` | Abhängigkeiten installieren |
| `npm run dev` | Entwicklungsserver (ohne Service Worker) |
| `npm test` | Unit- und Speichertests (Vitest, fake-indexeddb) |
| `npm run typecheck` | TypeScript-Prüfung |
| `npm run lint` | ESLint |
| `npm run format` | Prettier |
| `npm run build` | Produktionsbuild nach `dist/` inkl. Service Worker |
| `npm run preview` | Build lokal unter `/ReDo/` ansehen |
| `npm run check:offline` | Ende-zu-Ende-Prüfung des Builds in installiertem Google Chrome: Unterpfad `/ReDo/`, Offline-Neustart, Persistenz, Rückgängig, Export/Import, App-Update. Optional Screenshot-Ordner als Argument. |
| `npm run verify` | Alles oben nacheinander |

## Aufbau

```
src/domain/    Fachlogik, rein und ohne UI/Speicher: Datum, Wiederholung, Priorität, Budget, Planung, Vorschau, Operationen, Statistik
src/storage/   IndexedDB mit Migrationen, Sicherungsformat und Importprüfung
src/sync/      Dropbox-Abgleich: Zusammenführung (rein), Abgleichsablauf, Steuerung, Dropbox-Anbindung
src/dropbox/   Dropbox-Anmeldung (OAuth/PKCE) und API-Zugriff, übernommen aus Seedly
src/app/       Zustand und Aktionen (verbindet Fachlogik und Speicher), Service-Worker-Registrierung
src/ui/        Preact-Oberfläche
src/sw/        Vorlage des Service Workers (wird beim Build mit Dateiliste und Version gefüllt)
tests/         Tests entlang der Prüffälle aus docs/FUNKTIONSUMFANG.md
scripts/       Ende-zu-Ende-Offline-Prüfung
public/        Manifest und Icons (aus branding/)
```

Die Fachlogik bekommt den betrachteten Tag immer explizit übergeben (`today`, `day`), ist dadurch deterministisch und unabhängig testbar. Die Vorschau simuliert Erledigungen nur in einer lokalen Tabelle und verändert nie den echten Datenstand.

## Bedienung

- **Heute:** Zeitbudget-Kachel (Budget, heute erledigt, eingeplant, frei, ggf. grünes Lob bei mehr als geplant), darunter „Im Zeitbudget“, „Einmalige Aufgaben – zusätzlich“ und aufklappbar „Weitere fällige Aufgaben“. Runder Haken = erledigen; danach 10 Sekunden „Rückgängig“. Heute Erledigtes bleibt abgehakt und ausgegraut unter den offenen Aufgaben stehen. „Reihenfolge ändern“ sortiert nur die aktuelle Ansicht. Unter „Weitere fällige Aufgaben“ zieht der Pfeil nach oben eine Aufgabe für heute vor (sie kommt vor die automatische Auswahl und belegt Budget; Pfeil nach unten legt sie zurück). „✕“ klickt eine nicht nötige Aufgabe weg (kein Budget, keine Statistik, ebenfalls mit „Rückgängig“).
- **Vorschau:** 14 Tage (heute + 13). Schalter „Erledigung für die Vorschau annehmen“ (Standard an, wird gespeichert). Abhaken in einem zukünftigen Tag ist eine echte Erledigung **heute**.
- **Aufgaben:** Anlegen, bearbeiten, löschen; Liste alphabetisch und nach Bereich gruppiert (Arbeitspakete reihen sich nach Namen ein, „Ohne Bereich“ zuletzt); Filter nach Bereich; „Bereiche“ zum Anlegen, Umbenennen und Löschen eigener Bereiche (Aufgaben bleiben beim Löschen erhalten).
- **Arbeitspakete:** „+ Arbeitspaket“ fasst Aufgaben zusammen, die nur gemeinsam sinnvoll sind (z. B. Fenster putzen, Fensterbrett, Rahmen). Fälligkeit, Wichtigkeit und Wiederholung legt das Paket fest; Nach „Speichern und Aufgaben hinzufügen“ bleibt das Paketfenster offen; „Aufgabe hinzufügen“ legt nacheinander alle Aufgaben an, „Fertig“ schließt. Später geht das auch über „Aufgabe zum Paket hinzufügen“ oder im Aufgabenformular. Einmalige Pakete zählen wahlweise zum Tagesbudget (Standard: ja). In „Heute“ erscheint das Paket als Einheit (ganz oder gar nicht im Budget), die Aufgaben werden einzeln abgehakt; die nächste Runde beginnt, wenn alle erledigt sind. „Auflösen“ macht die Aufgaben wieder zu einzelnen Aufgaben.
- **Einmalige Aufgaben und Budget:** Im Aufgabenformular „Zählt zum Tagesbudget“ (Standard an). An: Planung wie wiederkehrende Aufgaben. Aus: erscheint zusätzlich unter „Einmalige Aufgaben – zusätzlich“ und verbraucht keine Zeit.
- **Stapeln:** Im Aufgabenformular „Verpasste Wiederholungen stapeln“ (optional mit Höchstzahl). Nicht erledigte Termine kommen dann als weitere Durchgänge hinzu („Durchgang 1 von 2“); jeder Durchgang wird einzeln eingeplant und abgehakt.
- **Statistik:** Balkendiagramm der letzten 14 Tage – Gesamtzeit je tatsächlichem Erledigungstag; Balken, die die Sollzeit (Tagesbudget) erreichen, sind grün mit Häkchen. Tippen auf einen Balken zeigt Anzahl, Minuten und Sollzeit.
- **Einstellungen:** Wochenprofil, abweichende Tage, Vorschaumodus, Dropbox-Abgleich, Sicherung exportieren/importieren (Import prüft zuerst, zeigt eine Zusammenfassung und ersetzt erst nach Bestätigung vollständig).
- **Dropbox-Abgleich:** „Mit Dropbox verbinden“ in den Einstellungen. Danach gleicht ReDo automatisch ab (beim Öffnen, wenn die App wieder sichtbar oder online ist, wenige Sekunden nach Änderungen) oder über „Jetzt abgleichen“. Bei der ersten Verbindung mit Daten auf beiden Seiten fragt ReDo, welche Seite gelten soll. Regeln: [`docs/SYNCHRONISATION.md`](docs/SYNCHRONISATION.md).

## GitHub Pages

Die App nutzt relative Pfade (`base: './'`) und Hash-Routing; sie funktioniert unter `https://<nutzer>.github.io/ReDo/` ohne Anpassung.

Der Workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) baut und prüft die App (Typprüfung, Lint, Tests) und veröffentlicht sie **automatisch bei jedem Push auf `main`**. Zusätzlich lässt er sich manuell starten (Actions → „Deploy GitHub Pages“ → Run workflow). Voraussetzung: In den Repository-Einstellungen unter Pages ist die Quelle „GitHub Actions“ gewählt. Schlägt ein Test fehl, wird nichts veröffentlicht.

Änderungswünsche lassen sich als GitHub-Issue mit Label `claude` (oder `@claude` im Text) stellen. Claude setzt sie auf einem eigenen Branch um, legt den Pull Request an und schaltet Auto-Merge ein ([`.github/workflows/claude.yml`](.github/workflows/claude.yml)). Jeder Pull Request nach `main` durchläuft die CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml): Typprüfung, Lint, Tests, Build). Erst wenn sie grün ist, mergt GitHub automatisch, und der Merge veröffentlicht. Dafür nötig: „Allow auto-merge“ in den Repository-Einstellungen und eine Branch-Regel für `main`, die die Prüfung `check` verlangt.

**Mehrere PWAs unter einem GitHub-Konto:** Alle liegen auf demselben Ursprung `https://<nutzer>.github.io`. Eine Manifest-`id` wie `"./"` wird dort gegen den Ursprung aufgelöst und ist dann für alle Apps gleich – Chrome bietet statt „Installieren“ nur „In App öffnen“ an und will die andere App ersetzen. ReDo setzt deshalb keine `id`; andere Apps unter demselben Konto sollten ebenfalls keine `id` oder eine eindeutige wie `"/AppName/"` verwenden.

**Dropbox-App-Key:** Der Abgleich braucht eine eigene Dropbox-App (einmalig, Schritte in [`docs/SYNCHRONISATION.md`](docs/SYNCHRONISATION.md#einrichtung-einmalig)). Ihren App-Key als Repository-Variable `DROPBOX_APP_KEY` hinterlegen; der Workflow setzt ihn beim Build als `VITE_DROPBOX_APP_KEY` ein. Lokal genügt eine Datei `.env.local` mit `VITE_DROPBOX_APP_KEY=…`. Ohne Key ist der Abgleich ausgeblendet erklärt, alles andere funktioniert.

Alternativ kann der Inhalt von `dist/` nach `npm run build` auf einen beliebigen statischen HTTPS-Host kopiert werden. Service Worker funktionieren nur über HTTPS oder `localhost`.

## Offline und Updates

Nach dem ersten vollständigen Online-Aufruf liegt die App im Cache des Service Workers; Aufgaben, Verlauf und Einstellungen liegen in IndexedDB. Eine neue Version wird im Hintergrund geladen und per Hinweis „Aktualisieren“ aktiviert. Dabei wird nur der App-Cache ersetzt, Nutzerdaten bleiben unverändert.

## Prüfstand

- 210 Unit-/Speichertests zu den Prüffällen 1–5, 8–27, 29–33, 35–54, 59 (Paket-Budget und Statistik-Diagramm in `tests/package-budget-stats.test.ts`, Arbeitspakete in `tests/packages.test.ts`, Stapeln und Wegklicken in `tests/stacking-skip.test.ts`, Budget-Option in `tests/budget-option.test.ts`, Vorziehen in `tests/pull-forward.test.ts`, Dropbox-Abgleich mit simulierter Dropbox in `tests/sync-*.test.ts` und `tests/dropbox-*.test.ts`).
- `check:offline`: 27 Prüfungen in Chrome (mobiler Viewport, Touch-Emulation) bestanden, u. a. Prüffälle 7, 16, 28 (Desktop-Chrome), 29, ein Arbeitspaket-Ablauf (Paketfenster bleibt zum Hinzufügen offen), das Statistik-Diagramm, Wegklicken, die Stapel-Option, die Budget-Option einmaliger Aufgaben, das Vorziehen und der Zustand ohne Dropbox-App-Key.
- Manuelles Umsortieren (Prüffälle 6, 34) ist rein UI-seitig und nicht automatisiert getestet; es berührt keine Daten.
- **Nicht durchgeführt:** Abgleich mit der echten Dropbox (erst nach Einrichtung eines App-Keys möglich). Prüfung auf einem echten Android-Gerät (Installation als App, Offline-Start, Datei speichern/auswählen, Touch-Bedienung). Bitte vor dem Einsatz nachholen.
