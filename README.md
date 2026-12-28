# Ofen-Rezepte

Ofen-One-Pot-Gerichte: alles roh in die Auflaufform, umrühren, ab in den Ofen (200 °C Umluft, ohne Deckel). Alle Rezepte sind für 2 Portionen und haben eine Einkaufsliste.

Die Zeiten sind Gesamtzeiten inkl. Vorheizen und Vorbereitung.

| Rezept | Gesamtzeit | Schnell-Variante |
|---|---|---|
| [Gemüsemaultaschen in Tomate-Spinat](rezepte/gemuesemaultaschen-tomate-spinat.md) | 30 Min. | – |
| [Paprika-Rahm-Spätzle mit Räuchertofu](rezepte/paprika-rahm-spaetzle-raeuchertofu.md) | 30 Min. | 25 Min. |
| [Pilzrahm-Spätzle](rezepte/pilzrahm-spaetzle-champignons.md) | 30 Min. | – |
| [Tortellini mit Erbsen & Champignons](rezepte/tortellini-erbsen-champignons.md) | 30 Min. | 25 Min. |
| [Gemüsemaultaschen in Pilzrahm](rezepte/maultaschen-pilzrahm.md) | 30 Min. | – |
| [Gnocchi mit Spinat & Blauschimmelkäse](rezepte/gnocchi-spinat-blauschimmelkaese.md) | 30 Min. | – |
| [Käsespätzle mit Lauch](rezepte/kaesespaetzle-lauch.md) | 30 Min. | – |
| [Pesto-Gnocchi mit Brokkoli & Kirschtomaten](rezepte/gnocchi-pesto-brokkoli.md) | 30 Min. | – |
| [Tortellini in Tomatensahne mit Grillgemüse](rezepte/tortellini-tomatensahne-grillgemuese.md) | 30 Min. | – |
| [Burrito-Reis mit Bohnen & Mais](rezepte/burrito-reis-bohnen.md) | 35 Min. | 30 Min. |
| [Couscous mit Halloumi & Grillgemüse](rezepte/couscous-halloumi-grillgemuese.md) | 35 Min. | 30 Min. |
| [Gnocchi-Ratatouille mit Feta](rezepte/gnocchi-ratatouille-feta.md) | 35 Min. | 30 Min. |
| [Kartoffel-Brokkoli in Senfrahm](rezepte/kartoffel-brokkoli-senfrahm.md) | 35 Min. | 30 Min. |
| [Schupfnudeln mit Sauerkraut & Apfel](rezepte/schupfnudeln-sauerkraut-apfel.md) | 35 Min. | – |
| [Shakshuka mit Feta](rezepte/shakshuka-feta-ei.md) | 35 Min. | 30 Min. |
| [Griechische Kritharaki mit Feta](rezepte/kritharaki-griechisch-feta.md) | 40 Min. | 35 Min. |
| [Hoisin-Knoblauch-Nudeln](rezepte/hoisin-knoblauch-spaghetti.md) | 40–45 Min. | 30 Min. |
| [Brokkoli-Käse-Makkaroni](rezepte/brokkoli-kaese-makkaroni.md) | 45 Min. | 35 Min. |
| [Chili-Nudeln mit Bohnen & Mais](rezepte/chili-nudeln-bohnen.md) | 45 Min. | 40 Min. |
| [Tomaten-Mozzarella-Penne](rezepte/tomaten-mozzarella-penne.md) | 45 Min. | 35 Min. |
| [Rote-Linsen-Dal mit Blumenkohl](rezepte/linsen-dal-blumenkohl.md) | 50 Min. | 45 Min. |
| [Kokos-Kichererbsen-Curry mit Reis](rezepte/kokos-curry-kichererbsen.md) | 55 Min. | 50 Min. |

## Webseite

**https://tobi2895.github.io/Ofen-Rezepte/**

Mit Suche nach Zutaten, Portionen zum Umstellen, gemeinsamer Einkaufsliste, Wochenplan und Resteverwertung.

Bei jeder Änderung auf `main` wird die Seite automatisch gebaut, auf PC, Android und iPhone getestet und veröffentlicht. Das dauert etwa 3–4 Minuten. Schlägt ein Test fehl, bleibt die bisherige Seite online.

## Neues Rezept

1. Datei `rezepte/gericht-hauptzutat.md` anlegen, Aufbau siehe [Rezeptformat](docs/rezeptformat.md).
2. Zeile in die Tabelle oben eintragen.
3. Nach `main` hochladen, den Rest macht die Pipeline.

## Lokal ausprobieren

```bash
cd website
npm ci
npm run build
python3 -m http.server 8000 --directory dist   # dann http://localhost:8000 öffnen
```

Tests:

```bash
cd website
npx playwright install chromium webkit   # einmalig
npm test
```

Der Webserver läuft, bis du ihn mit Strg+C beendest. Für die Tests ein zweites Terminal nehmen, sie starten ihren eigenen Server.

## Doku

- [Rezeptformat](docs/rezeptformat.md): wie eine Rezeptdatei aufgebaut ist
- [Webseite](docs/webseite.md): Technik, Funktionen und häufige Anpassungen
- [Offene Ideen](docs/ideen.md): was noch kommen könnte
- [AGENTS.md](AGENTS.md): Anleitung für KI-Assistenten
