# ReDo — Dropbox-Abgleich

Stand: 8. Dezember 2026. Ergänzt F03/F41.

## Bestätigte Entscheidungen (8. Dezember 2026)

1. **Zusammenführen je Feld.** Haben zwei Geräte unterschiedliche Felder geändert (z. B. Gerät A den Namen, Gerät B die Dauer), bleiben beide Änderungen erhalten. Ändern beide dasselbe Feld, gewinnt die spätere Änderung. Löschen gewinnt gegen Bearbeiten. Erledigungen beider Geräte bleiben erhalten.
2. **Erste Verbindung.** Ist eine Seite leer, wird die andere automatisch übernommen. Haben Gerät und Dropbox unterschiedliche Daten, entscheidet der Nutzer: „Daten aus der Dropbox übernehmen“ (ersetzt dieses Gerät) oder „Dieses Gerät hochladen“ (ersetzt die Dropbox). Vorher wird angeboten, eine Sicherung zu exportieren.
3. **Automatisch und auf Knopfdruck.** Abgleich beim Öffnen der App, wenn sie wieder sichtbar oder online wird, wenige Sekunden nach jeder Änderung und über „Jetzt abgleichen“. Ohne Netz arbeitet die App unverändert offline und gleicht später ab.
4. **Doppelte Erledigung.** Wird dieselbe Aufgabe am selben Tag auf zwei Geräten offline abgehakt, zählt sie einmal. Ausnahme: stapelnde Aufgaben (F37); dort ist jede Erledigung ein eigener Durchgang.

## Ablauf

- ReDo speichert genau eine Datei im App-Ordner der Dropbox: `Apps/ReDo/daten.json`. Sie hat das Format der Datensicherung (DATENSICHERUNG.md) plus das Feld `changedAt` (letzte inhaltliche Änderung). Andere Dateien der Dropbox sind für ReDo nicht sichtbar.
- Jedes Gerät merkt sich den zuletzt gemeinsam abgeglichenen Stand („Basis“) und dessen Dropbox-Revision in einem eigenen Bereich der lokalen Datenbank. Dieser Stand ist kein Teil der Nutzerdaten und nicht in Sicherungen enthalten.
- Abgleich:
  1. Datei lesen und vollständig prüfen (wie beim Import). Ungültige Dateien oder Dateien einer neueren ReDo-Version werden abgelehnt; der lokale Bestand bleibt unverändert.
  2. Unveränderte Dropbox und lokale Änderungen → hochladen.
  3. Geänderte Dropbox → Dreiwege-Zusammenführung aus Basis, Gerät und Dropbox, lokal speichern und das Ergebnis hochladen.
  4. Geschrieben wird nur, wenn die Datei noch die gelesene Revision hat. Kam ein anderes Gerät dazwischen, wird neu gelesen und erneut zusammengeführt (bis zu drei Versuche).
- Nach der Zusammenführung werden fachliche Zusammenhänge wiederhergestellt: Verweise auf gelöschte Bereiche entfallen, Aufgaben eines gelöschten Pakets werden eigenständig und offen, eine Paketrunde, deren Aufgaben auf zwei Geräten zusammen erledigt wurden, wird abgeschlossen. Das Ergebnis wird wie ein Import geprüft.
- Importieren einer Sicherung auf einem verbundenen Gerät ersetzt den lokalen Bestand; der anschließende Abgleich überträgt das Ersetzen (gelöschte Datensätze verschwinden auch in der Dropbox, seit dem letzten Abgleich neu entstandene Daten anderer Geräte bleiben erhalten).
- Trennen der Verbindung lässt Daten auf Gerät und in der Dropbox unverändert und verwirft nur die Basis. Ein erneutes Verbinden behandelt das Gerät wie eine erste Verbindung.

## Anmeldung und Sicherheit

- Anmeldung über OAuth 2 mit PKCE direkt im Browser, ohne eigenen Server und ohne Client-Secret (übernommen aus dem Projekt Seedly). Berechtigungen: nur der App-Ordner (`files.content.read`, `files.content.write`).
- Das langlebige Refresh-Token liegt im `localStorage` des Browsers, das kurzlebige Zugriffs-Token nur im Arbeitsspeicher. Ein Browser ist kein sicherer Geheimnisspeicher; wer Zugriff auf das entsperrte Gerät hat, kann die ReDo-Datei lesen. Der Zugriff lässt sich jederzeit in den Dropbox-Kontoeinstellungen widerrufen.
- Der App-Key ist öffentlich (kein Geheimnis) und wird beim Build über `VITE_DROPBOX_APP_KEY` eingesetzt. Ohne App-Key zeigt die App den Abgleich als nicht verfügbar an.

## Einrichtung (einmalig)

1. Unter <https://www.dropbox.com/developers/apps> eine App anlegen: „Scoped access“, „App folder“, Name z. B. „ReDo“.
2. Unter „Permissions“ `files.content.read` und `files.content.write` aktivieren und speichern.
3. Unter „Settings → OAuth 2 → Redirect URIs“ eintragen:
   - `https://<github-name>.github.io/ReDo/` (Veröffentlichung),
   - `http://localhost:5173/` (Entwicklung, `npm run dev`),
   - optional `http://localhost:4173/ReDo/` (`npm run preview`).
   Die in der App angezeigte „Rücksprungadresse dieser Installation“ muss exakt eingetragen sein.
4. Den „App key“ als Repository-Variable `DROPBOX_APP_KEY` hinterlegen (GitHub → Settings → Secrets and variables → Actions → Variables). Der Workflow setzt ihn beim Build ein. Lokal: Datei `.env.local` mit `VITE_DROPBOX_APP_KEY=…`.
5. Solange die Dropbox-App im Entwicklungsstatus ist, können bis zu 500 Konten sie nutzen – für den Eigengebrauch ausreichend.

## Prüffälle

Siehe FUNKTIONSUMFANG.md, Prüffälle 49–54. Automatisiert in `tests/sync-merge.test.ts`, `tests/sync-engine.test.ts` und `tests/dropbox-*.test.ts` (simulierte Dropbox). Gegen die echte Dropbox kann erst nach Einrichtung eines App-Keys geprüft werden.
