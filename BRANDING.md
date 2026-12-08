# ReDo — Branding-Referenz für die Entwicklung

Diese Datei beschreibt das vereinbarte Branding von ReDo und dient als Gestaltungsreferenz für Claude Code. Sie legt keine Architektur und keinen Technologie-Stack fest.

## 1. Produkt und Markenidee

ReDo stellt wiederkehrende Aufgaben als Listen zum Abhaken bereit. Der erste Anwendungsfall sind Putzlisten. Der Markenname ist bewusst offen für weitere Routinen.

- **Name:** immer `ReDo`, mit großem R und D.
- **Kernidee:** Aufgaben erledigen und im passenden Rhythmus wiederholen.
- **Charakter:** klar, aktiv, freundlich, hochwertig und glänzend.
- **Bildsprache:** kräftige Farben, glasierte Kacheln, Glas und gezielte Lichtreflexe.
- Ein verbindlicher Claim ist noch nicht festgelegt. Keinen Claim als Bestandteil des Logos ergänzen.

## 2. Verbindliche Gestaltung

Behalte das ursprüngliche Zeichen aus **Kreispfeil und Haken** bei. Der Kreispfeil steht für Wiederholung, der Haken für Erledigung. Der zwischenzeitlich getestete Wischmop wurde verworfen.

Die Marke verwendet eine glänzende kobaltblaue Kachel mit weißem Kreispfeil und limettengrünem Haken. Keine Pastelltöne. Verwende Glanz und Glas gezielt an Markenflächen und hervorgehobenen Elementen; Aufgabentexte stehen auf ruhigen, gut lesbaren Flächen.

## 3. Farben und Rollen

| Farbe | Wert | Verwendung |
|---|---|---|
| Kobaltblau | `#244BFF` | Markenfarbe, primäre Aktionen, Icon-Kachel |
| Limettengrün | `#D7FF00` | Erledigt-Zustand, Haken, gezielte Fortschrittsakzente |
| Mitternachtsblau | `#101728` | Dunkle Markenflächen, Text auf hellen Flächen, Fugen |
| Weiß | `#FFFFFF` | Helle Aufgabenflächen, Wortmarke und Text auf dunklen Flächen |

Empfohlene Textpaare: Weiß auf Kobaltblau oder Mitternachtsblau; Mitternachtsblau auf Weiß oder Limettengrün. Keine weiße Schrift auf Limettengrün. Limettengrün nicht als Fließtextfarbe auf Weiß einsetzen.

```css
:root {
  --redo-blue: #244bff;
  --redo-lime: #d7ff00;
  --redo-ink: #101728;
  --redo-white: #ffffff;

  --color-brand: var(--redo-blue);
  --color-action: var(--redo-blue);
  --color-complete: var(--redo-lime);
  --color-text: var(--redo-ink);
  --color-text-on-brand: var(--redo-white);
  --color-text-on-complete: var(--redo-ink);
  --color-surface: var(--redo-white);
}
```

Diese Variablen sind eine Ausgangsbasis, kein vollständiges Theme. Zusätzliche Farben für Fehler, Warnungen und weitere Zustände sind noch nicht festgelegt. Sie müssen sich klar von der Erledigt-Farbe unterscheiden.

## 4. Logo und Wortmarke

Nutze die mitgelieferten Assets, statt das Logo mit Text, Emojis oder einer fremden Icon-Bibliothek nachzubauen.

| Datei | Verwendung |
|---|---|
| `redo-logo-dark.svg` / `.png` | Weißes ReDo mit Icon auf dunklem Hintergrund |
| `redo-logo-light.svg` / `.png` | Dunkles ReDo mit Icon auf weißem Hintergrund |
| `redo-logo-transparent.svg` / `.png` | Weiße Wortmarke mit Icon, transparenter Hintergrund; für dunkle Flächen |
| `app-icon.svg` | Skalierbares Zeichen ohne Wortmarke |

- Bevorzuge SVG für die Web-Oberfläche. Die Wortmarke ist in Pfade umgewandelt und benötigt keine Schriftinstallation.
- Proportionen erhalten; Logo nicht strecken, drehen, umfärben oder mit weiteren Effekten versehen.
- Als vorläufige Abstandsregel um die sichtbare Logoform mindestens ein Viertel der Icon-Höhe freihalten. Den bereits enthaltenen Rand der Logo-Dateien berücksichtigen.
- Bei kleinen Darstellungen das Zeichen ohne Wortmarke verwenden, sobald der Name nicht mehr klar lesbar ist.
- Im Logo keine Zusätze, keinen Mop und keine zusätzlichen Symbole ergänzen.
- Logo-Dateien bringen teils große Außenränder mit. Sichtbare Größe im Layout prüfen; bei Bedarf den Darstellungsrahmen anpassen, ohne das Zeichen zu beschneiden.

## 5. Typografie

Die Wortmarke basiert auf **Segoe UI Bold**. Für die Oberfläche zunächst eine Systemschrift verwenden:

```css
body {
  font-family: "Segoe UI", system-ui, -apple-system, BlinkMacSystemFont,
    sans-serif;
}
```

Überschriften kräftig und klar, Aufgabentexte ruhig und gut lesbar setzen. Die eingebundene Logo-Datei bleibt die maßgebliche Wortmarke; sie nicht mit normalem HTML-Text ersetzen.

## 6. Oberflächen und Komponenten

Die folgenden Regeln übersetzen das Branding in eine erste Oberfläche. Konkrete Screens, Abstände und Komponenten sind noch nicht als fertiges UI abgestimmt.

- **Markenflächen:** glänzende blaue Kacheln mit feiner heller Kante und dezentem Schatten. Glasierte Keramik ist die bevorzugte Materialanmutung.
- **Glas:** sparsam als dekorative Ebene einsetzen. Hinter Text eine ausreichend deckende Fläche vorsehen.
- **Aufgaben:** klare Zeilen oder Karten, sichtbarer Aufgabenname, gut erreichbarer Haken und verständliche Angabe zur Wiederkehr.
- **Erledigt:** limettengrüner Akzent plus sichtbarer Haken oder Text. Information nicht ausschließlich über Farbe vermitteln.
- **Primäre Aktion:** Kobaltblau mit weißer Beschriftung. Hover, Fokus und gedrückter Zustand müssen unterscheidbar bleiben.
- **Formen:** abgerundete Ecken passend zum Icon. Nicht jedes Element als stark glänzende Kachel gestalten.
- **Dekoration:** keine Pastelltöne, Regenbogenverläufe oder zufälligen Putzutensilien als Markenbestandteil.

Heller oder dunkler App-Modus ist noch nicht entschieden. Das dunkle Logo-Beispiel legt keinen verpflichtenden Dark Mode fest.

## 7. Sprache und Rückmeldung

Die erste Oberfläche spricht Deutsch und verwendet eine kurze, freundliche Du-Ansprache. Aufgaben und Zeitpunkte konkret benennen.

Geeignete Formulierungen:

- „Aufgabe hinzufügen“
- „Erledigt“
- „Wiederholen: alle 2 Wochen“
- „Als Nächstes: Freitag“

Keine täglichen Intervalle unterstellen: Aufgaben können auch wöchentlich, monatlich oder in anderen Abständen wiederkehren. Die genaue Terminlogik gehört zur Produktdefinition und wird durch dieses Branding-Dokument nicht festgelegt.

## 8. Icons, Favicon und Browser-Einbindung

| Datei | Format / Größe |
|---|---|
| `app-icon.svg` | Skalierbares glänzendes Zeichen |
| `app-icon-192.png` | 192 × 192 Pixel |
| `app-icon-512.png` | 512 × 512 Pixel |
| `apple-touch-icon.png` | 180 × 180 Pixel |
| `favicon.svg` | Reduzierte flache Browser-Variante |
| `favicon.ico` | Enthält 16, 32 und 48 Pixel |
| `favicon-16.png` | 16 × 16 Pixel |
| `favicon-32.png` | 32 × 32 Pixel |
| `favicon-48.png` | 48 × 48 Pixel |
| `site.webmanifest` | Beispiel mit `ReDo` als Name und Kurzname |

Die vereinfachte Favicon-Version ist beabsichtigt: Glanzdetails würden bei kleinen Größen verloren gehen. SVG und PNG des App-Icons stammen aus derselben Gestaltungsrichtung, unterscheiden sich aber leicht in Kontur und Glanz. Innerhalb einer Anwendung konsistent dieselbe Familie verwenden.

Beispiel für Dateien im öffentlichen Stammverzeichnis:

```html
<title>ReDo</title>
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />
<meta name="theme-color" content="#244BFF" />
```

Bei einer Bereitstellung unter einem Unterpfad Asset-URLs sowie `start_url` und Icon-Pfade im Manifest passend ändern. Die vorhandenen Icons sind als `purpose: "any"` vorgesehen; sie nicht ungeprüft als `maskable` deklarieren. Native Store- und Maskable-Varianten sind noch nicht erstellt.

## 9. Prüfung bei der Umsetzung

- App-Name überall korrekt als **ReDo** darstellen, auch in Seitentitel und Manifest.
- Ursprüngliches Kreispfeil-Haken-Zeichen verwenden.
- Favicon im echten Browser-Tab bei kleiner Größe prüfen.
- Wortmarke auf hellem und dunklem Hintergrund auf Lesbarkeit prüfen.
- Texte und Bedienelemente ohne störende Reflexe darstellen.
- Kontraste, sichtbaren Tastaturfokus und Touch-Bedienbarkeit prüfen. Fokus muss auch auf Limettengrün sichtbar sein.
- Animierte Rückmeldungen kurz und dezent halten; reduzierte Bewegung berücksichtigen.
- Ein verlinktes Logo braucht einen zugänglichen Namen, etwa „ReDo – Startseite“. Dekorative Wiederholungen erhalten keinen zusätzlichen Vorlesetext.

## 10. Offene Entscheidungen

Verbindlich sind Name, Farbwelt und ursprüngliches Logo-Motiv. Ein vollständiges Designsystem, ein Claim, endgültige UI-Screens und plattformspezifische Veröffentlichungsassets sind noch nicht beschlossen. Marken- und Domainverfügbarkeit wurden nicht geprüft.

## Arbeitsauftrag für Claude Code

> Verwende diese Datei als Branding-Referenz für ReDo. Übernimm die vorhandenen Logo-, Icon- und Favicon-Dateien. Halte Name, Farbwelt und Kreispfeil-Haken-Motiv ein. Setze den glänzenden Kachel-Look gezielt ein und sichere die Lesbarkeit der Aufgabenlisten. Nutze die bestehende Projektstruktur und ihren Technologie-Stack. Behandle als offen gekennzeichnete Punkte als Umsetzungsvorschläge, nicht als bereits beschlossene Produktanforderungen.
