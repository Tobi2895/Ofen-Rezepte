# Ofen-Rezepte

Ofen-One-Pot-Gerichte: alles roh in die Auflaufform, umrühren, ab in den Ofen (200 °C Umluft, ohne Deckel). Alle Rezepte sind für 2 Portionen und haben eine Einkaufsliste.

Die Zeiten sind Gesamtzeiten inkl. Vorheizen und Vorbereitung.

| Rezept | Gesamtzeit | Schnell-Variante |
|---|---|---|
| [Gemüsemaultaschen in Tomate-Spinat](rezepte/gemuesemaultaschen-tomate-spinat.md) | 30 Min. | – |
| [Paprika-Rahm-Spätzle mit Räuchertofu](rezepte/paprika-rahm-spaetzle-raeuchertofu.md) | 30 Min. | – |
| [Pilzrahm-Spätzle](rezepte/pilzrahm-spaetzle-champignons.md) | 30 Min. | – |
| [Tortellini mit Erbsen & Champignons](rezepte/tortellini-erbsen-champignons.md) | 30 Min. | – |
| [Burrito-Reis mit Bohnen & Mais](rezepte/burrito-reis-bohnen.md) | 35 Min. | – |
| [Couscous mit Halloumi & Grillgemüse](rezepte/couscous-halloumi-grillgemuese.md) | 35 Min. | – |
| [Gnocchi-Ratatouille mit Feta](rezepte/gnocchi-ratatouille-feta.md) | 35 Min. | – |
| [Kartoffel-Brokkoli in Senfrahm](rezepte/kartoffel-brokkoli-senfrahm.md) | 35 Min. | – |
| [Schupfnudeln mit Sauerkraut & Apfel](rezepte/schupfnudeln-sauerkraut-apfel.md) | 35 Min. | – |
| [Shakshuka mit Feta](rezepte/shakshuka-feta-ei.md) | 35 Min. | – |
| [Griechische Kritharaki mit Feta](rezepte/kritharaki-griechisch-feta.md) | 40 Min. | 35 Min. |
| [Hoisin-Knoblauch-Nudeln](rezepte/hoisin-knoblauch-spaghetti.md) | 40–45 Min. | 30 Min. |
| [Brokkoli-Käse-Makkaroni](rezepte/brokkoli-kaese-makkaroni.md) | 45 Min. | 35 Min. |
| [Chili-Nudeln mit Bohnen & Mais](rezepte/chili-nudeln-bohnen.md) | 45 Min. | 40 Min. |
| [Tomaten-Mozzarella-Penne](rezepte/tomaten-mozzarella-penne.md) | 45 Min. | 35 Min. |
| [Rote-Linsen-Dal mit Blumenkohl](rezepte/linsen-dal-blumenkohl.md) | 50 Min. | 45 Min. |
| [Kokos-Kichererbsen-Curry mit Reis](rezepte/kokos-curry-kichererbsen.md) | 55 Min. | 50 Min. |

## Webseite

Bei jeder Änderung auf `main` baut GitHub Actions aus allen Dateien in `rezepte/` automatisch die Webseite neu (`.github/workflows/webseite.yml`). Ein neues Rezept muss dafür nur als MD-Datei im Ordner `rezepte/` liegen.

Aufbau einer Rezeptdatei: Titel, kursive Zeile mit Gesamtzeit, **Zutaten**, **Schritte**, Tipps und „## Einkaufsliste“. Mengen immer für 2 Portionen, die Seite rechnet sie um. Gibt es eine Schnell-Variante, steht sie vor der Einkaufsliste als eigener Abschnitt „## Schnell-Variante (Wasserkocher)“ mit **Andere Zutaten** (nur was sich ändert) und **Schritte**.

Kommt eine neue Zutat dazu, die in keines der Regale passt, meldet der Lauf eine Warnung. Die Zuordnung steht in `website/logik.js`.

Nährwerte und Preis pro Portion sind Schätzungen aus der Tabelle in `website/naehrwerte.js`. Fehlt dort eine neue Zutat, schlägt ein Test fehl.

Vorher laufen automatische Tests für PC, Android und iPhone (Safari): Sind alle Rezepte vollständig und in der Übersicht oben verlinkt? Funktionieren Suche, Zeitfilter und Einkaufsliste? Schlägt ein Test fehl, wird nichts veröffentlicht und die bisherige Seite bleibt online.

Lokal testen: `cd website && npm ci && npx playwright install chromium webkit && npm run build && npm test`

Lokal ansehen: `cd website && npm ci && npm run build`, dann `website/dist/index.html` öffnen.
