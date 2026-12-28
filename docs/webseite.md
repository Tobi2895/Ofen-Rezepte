# Wie die Webseite funktioniert

https://tobi2895.github.io/Ofen-Rezepte/

Eine statische Seite ohne Server und ohne Datenbank. `website/build.mjs` macht aus den Rezepten fertige HTML-Seiten, GitHub Pages liefert sie aus.

## Ablauf

1. Push auf `main` startet `.github/workflows/webseite.yml`.
2. Vier Rechner bauen und testen gleichzeitig: PC, Handy (Android), iPhone und iPhone klein (Safari-Technik).
3. Bestehen alle Tests, wird die Seite veröffentlicht. Sonst bleibt die alte online.
4. Dauer: etwa 3–4 Minuten.

Schlägt ein Test fehl, liegt unter Actions beim Lauf ein Testbericht mit Screenshots. Safari-Tests werden bei einem Fehler einmal wiederholt.

## Dateien in `website/`

| Datei | Aufgabe |
|---|---|
| `build.mjs` | liest die Rezepte, baut alle Seiten nach `dist/`, warnt bei Lücken |
| `form.mjs` | zeichnet die Auflaufform aus der Zutatenliste |
| `logik.js` | Mengen umrechnen, Einkaufsliste, Regale, Reste |
| `naehrwerte.js` | Tabelle und Schätzung für Nährwerte und Preis |
| `app.js` | Dunkelmodus, Suche, Rezept-Karten, Blättern, Speicher |
| `liste.js` | Seite „Einkaufsliste“ |
| `woche.js` | Seite „Wochenplan“ |
| `style.css` | Aussehen, Farben für dunkel und hell stehen ganz oben |
| `tests/` | automatische Tests |

`logik.js` läuft beim Bauen und im Browser.

## Funktionen

- **Suche „Was hast du da?“:** mehrere Zutaten mit Komma, die meisten Treffer zuerst. Dazu Zeitfilter und „Überrasch mich“.
- **Rezept-Karte:** öffnet sich über der Liste. Blättern mit Wischen, Pfeilen oder Pfeiltasten (auch dabei fallen die Zutaten in die Form), schließen mit X, Zurück, Escape oder am Handy durch Wegwischen nach unten (nur ganz oben im Rezept). Der Hintergrund schimmert in der Soßenfarbe (`SAUCE` in `form.mjs`). Jedes Rezept hat eine eigene Adresse zum Teilen.
- **Leiste im Rezept (nur Handy):** schaltet unten zwischen Zutaten, Schritten und Einkaufen um. Am PC stehen alle Abschnitte nebeneinander.
- **Schon gekocht?:** Sterne und Notiz im Abschnitt „Schritte“. Ein Knopf kopiert neue Rückmeldungen als Text für den Chat. Bewertung und Datum fließen in Wochenvorschläge und „Überrasch mich“ ein (`taste` in `logik.js`).
- **Portionen und Schnell-Variante:** stellen Zutaten, Schritte und Einkaufsliste um.
- **Gemeinsame Einkaufsliste:** zählt Rezepte zusammen, rundet auf ganze Packungen auf und sortiert nach Regalen.
- **Wochenplan:** ein Rezept pro Tag. Geplante Rezepte stehen automatisch auf der Einkaufsliste.
- **Freie Tage füllen:** schlägt Rezepte vor, die zusammen wenig frische Reste lassen (`fillWeek` in `logik.js`). Tage und Höchstdauer sind wählbar, die Schnell-Variante zählt mit. Ähnliche Gerichte liegen nicht nebeneinander (`KINDS` und `arrange` in `logik.js`). „Andere Vorschläge“ mischt neu, selbst Gewähltes bleibt.
- **Kosten:** geschätzter Einkauf mit ganzen Packungen im Wochenplan und auf der Einkaufsliste (`costText` in `naehrwerte.js`). Fehlt die Packungsgröße, gelten die Annahmen in `PACKS`.
- **Backen starten:** Restzeit bis zum nächsten Handgriff, der Rand glüht, die Form bräunt. Die Zeiten liest `bakeTimes` in `logik.js` aus den Schritten. Ab 3 Portionen 5–10 Min. länger. Klingelt nicht.
- **Reste verwerten:** zeigt, was von Packungen übrig bleibt und welches Rezept es braucht.
- **Nährwerte und Preis:** grobe Schätzung pro Portion.

## Was wo gespeichert wird

Nur im Browser des jeweiligen Geräts (`localStorage`). iPhone und PC haben getrennte Daten.

| Schlüssel | Inhalt |
|---|---|
| `modus` | `dark` oder `light` |
| `auswahl` | Rezepte auf der Einkaufsliste mit Portionen |
| `auswahl-haken` | abgehakte Posten der gemeinsamen Liste |
| `wochenplan` | Rezept und Portionen je Wochentag |
| `wochen-wunsch` | gewählte Tage, Höchstdauer und vorgeschlagene Tage |
| `gekocht` | je Rezept: Datum, Sterne, Notiz, Portionen, schon kopiert oder nicht |
| `backen` | laufende Backzeit: Rezept, Start, Handgriffe, Ende |
| `einkauf:<rezept>` | Haken in der Einkaufsliste eines Rezepts |

## Häufige Anpassungen

- **Andere Reihenfolge der Regale:** `ORDER` in `logik.js`
- **Zutat im falschen Regal:** `SHELVES` in `logik.js`, der erste Treffer gewinnt
- **Gleiche Zutat mit zwei Namen:** `SAME` in `logik.js`
- **Austauschbare Zutaten bei Resten:** `SWAP` in `logik.js`
- **Preise oder Nährwerte:** Tabelle in `naehrwerte.js`. Den Stand der Preise auch im Hinweistext in `build.mjs` ändern.
- **Farben:** Variablen am Anfang von `style.css`

## Gut zu wissen

- `style.css` und die Skripte bekommen beim Bauen eine Version in die Adresse (`?v=…`). So mischt der Browser nie eine neue Seite mit altem Design.
- Übergänge beim Öffnen nutzen die View Transitions der Browser. Fehlen sie oder starten sie zu langsam, öffnet sich das Rezept ohne Animation.
- Suchmaschinen werden per `noindex` gebeten, die Seite nicht aufzunehmen.
