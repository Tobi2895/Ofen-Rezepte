# Aufbau einer Rezeptdatei

Die Webseite liest die Dateien in `rezepte/` automatisch. Damit alles erkannt wird, muss der Aufbau stimmen.

## Vorlage

```markdown
# Name des Gerichts (Ofen, 2 Portionen)

_vegetarisch · ca. 30 Min. im Ofen · Gesamtzeit ca. 40 Min., Schnell-Variante ca. 35 Min. (inkl. Vorheizen)_

## Rezept

**Zutaten**
- 250 g Penne (½ Packung)
- 400 ml Wasser + 1 TL Gemüsebrühe-Pulver
- 200 g Feta (1 Packung)
- 1 EL Olivenöl
- Pfeffer

**Schritte**
1. Ofen auf 200 °C Umluft vorheizen.
2. …

Tipp: …

## Schnell-Variante (Wasserkocher)

**Andere Zutaten**
- 300 ml Wasser, kochend aus dem Wasserkocher + 1 TL Gemüsebrühe-Pulver

**Schritte**
1. …

Hinweis: Zeiten geschätzt, beim ersten Mal beobachten.

## Einkaufsliste (normaler Supermarkt)
- Penne, 500 g (Rest für ein zweites Mal)
- Feta, 200 g

Falls nicht zu Hause:
- Olivenöl
- Gemüsebrühe-Pulver, Pfeffer
```

## Worauf es ankommt

**Kursive Zeile**
- `Gesamtzeit` ist Pflicht. Danach wird sortiert und gefiltert.
- `vegetarisch` oder `vegan` als eigenen Teil zwischen ` · ` schreiben.
- Ohne Schnell-Variante den Teil einfach weglassen.

**Zutaten**
- Menge zuerst, dann die Zutat: `250 g Penne`, `1 Zwiebel, fein gewürfelt`, `½ TL Pfeffer`.
- Mengen gelten für 2 Portionen. Die Seite rechnet sie für 3 und 4 um, auch in Klammern: `(½ Packung)` wird zu `(1 Packung)`.
- Zwei Dinge in einer Zeile mit ` + ` trennen.
- `Optional:` am Anfang oder `(optional)` am Ende: zählt nicht bei Nährwert und Preis.

**Schnell-Variante**
- Steht zwischen Tipps und Einkaufsliste.
- Unter **Andere Zutaten** nur, was sich ändert. Ersetzt wird die Zutat mit demselben Namen, hier „Wasser“.
- Steht in der kursiven Zeile eine Schnell-Variante, muss es auch den Abschnitt geben.

**Einkaufsliste**
- Schreibweise: `Name, Packungsgröße (Hinweis)`, z. B. `Schmand, 200 g` oder `Kidneybohnen, 1 Dose`.
- Der Name muss zu einer Zutat passen, daraus berechnet die Seite die gebrauchte Menge.
- Steht nur `1 Packung` da, zeigt die Seite bei Bedarf Gramm an und kann keinen Rest ausrechnen.
- Alles unter `Falls nicht zu Hause:` gilt als Vorrat und wird nicht mitgezählt.
- Den Laden in die Überschrift schreiben: `## Einkaufsliste Rewe` oder `(normaler Supermarkt)`.

**Schritte**
- Backzeiten als `15 Min. offen backen, dann umrühren` und `Weitere 15–20 Min. backen` schreiben. Daraus berechnet die Seite die Restzeit bei „Backen starten“.

**Tipps**
- Mengen in Tipps und Schritten werden nicht umgerechnet. In den Schritten deshalb möglichst keine Mengen nennen.
