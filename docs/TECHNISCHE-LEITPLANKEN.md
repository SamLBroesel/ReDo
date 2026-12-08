# ReDo — Technische Leitplanken

## Bestätigte Rahmenbedingungen

- PWA, Bereitstellung über GitHub Pages.
- Offline nutzbar.
- Optionaler Abgleich mit Dropbox (F41, SYNCHRONISATION.md); ohne Verbindung bleibt alles lokal.
- Erste Version vorrangig für Android-Handys, mit für Touch geeigneter Bedienung.
- Browser-Nutzung auf dem PC ist später gemeinsam mit der Synchronisation vorgesehen.
- Apple-Geräte sind kein erforderliches Unterstützungsziel.
- Lokaler Datei-Export und -Import sind bereits Teil der ersten Version.

## Abgeleitete technische Konsequenzen

GitHub Pages stellt statische Dateien bereit. Die erste Version muss deshalb im Browser funktionieren und darf für ihre Kernfunktionen keinen eigenen Anwendungsserver voraussetzen. Quelle: [GitHub Pages Dokumentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

Für Offline-Nutzung müssen Anwendung und benötigte Ressourcen lokal verfügbar sein. Service Worker können Ressourcen zwischenspeichern und benötigen einen sicheren Kontext, üblicherweise HTTPS. Quelle: [MDN: Using Service Workers](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

## Umsetzungsvorschläge, noch keine Stack-Entscheidung

- Aufgaben und Erledigungen lokal in einer strukturierten Datenbank wie IndexedDB speichern.
- Anwendungshülle, Logo, Icons und Schriften offline bereitstellen. Keine zwingend benötigten externen Schrift- oder Skriptaufrufe.
- Fachliche Planung unabhängig von Darstellung und Speicherung halten, damit Regeln gezielt geprüft werden können.
- Stabile IDs und eine versionierte Datenstruktur vorsehen.
- Dropbox-Anmeldung per OAuth/PKCE direkt aus dem Browser, ohne eigenen Server; einzige Online-Aufrufe sind die optionalen Dropbox-Anfragen (siehe SYNCHRONISATION.md).
- Bei GitHub-Projektseiten den Repository-Unterpfad für Assets, Navigation, Service-Worker-Bereich und Manifest berücksichtigen.
- Updates der Anwendung von Nutzerdaten trennen: Ein Austausch des Offline-Caches darf keine Aufgaben löschen.

## Bedeutung von „offline“

**Technisch notwendige Einschränkung:** Vor der ersten Offline-Nutzung muss die App einmal online geladen und ausreichend zwischengespeichert worden sein. Eine Erstinstallation ohne vorherige Übertragung ist nicht vorausgesetzt.

**Vorgesehene Kernfunktionen offline:** Aufgabenverwaltung einschließlich eigener Bereiche, Planerstellung, Abhaken, Rückgängig, Umsortieren, Einstellungen und lokaler Datei-Export/-Import. Auch die Bonusstatistik soll mit den lokalen Daten offline funktionieren.

Die Daten liegen auf dem jeweiligen Gerät bzw. im jeweiligen Browser und – nur bei verbundener Dropbox – zusätzlich in einer Datei im Dropbox-App-Ordner. Eine lokale Sicherung per Datei-Export/-Import ist bestätigt und ersetzt keine automatische Synchronisation. Details und offene Entscheidungen stehen in [DATENSICHERUNG.md](DATENSICHERUNG.md).

## Vor Umsetzung konkretisieren

- Mindestversion von Android und konkret unterstützte Android-Browser. Keine gesonderte Apple-Kompatibilität erforderlich.
- Verhalten bei App-Updates, offenem Formular und bereits geöffneten Tabs.
- Speicherdauer und Wiederherstellung bei gelöschten Browserdaten.
- Kein Login erforderlich erscheint für eine lokale Einzelbenutzer-Version sinnvoll, ist aber noch nicht ausdrücklich bestätigt.

## Prüfkriterien

- Nach vorbereitendem Online-Aufruf offline neu starten und Kernfunktionen benutzen.
- Änderungen offline speichern und nach Schließen und erneutem Öffnen wiederfinden.
- Fälligkeiten nach mehreren Tagen ohne Verbindung neu bewerten.
- Deployment unter einem GitHub-Pages-Unterpfad prüfen.
- App-Update durchführen und vorhandene Aufgaben erhalten.
- Manifest und Favicon verwenden den Namen ReDo und die bereitgestellten Branding-Dateien.
- Auf einem Android-Handy Installation, Offline-Neustart, Touch-Bedienung sowie Speichern und Auswählen einer Sicherungsdatei prüfen.
