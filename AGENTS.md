# AGENTS.md

Anleitung für KI-Assistenten, die an diesem Repo arbeiten. Ausführlicher:

- [docs/rezeptformat.md](docs/rezeptformat.md): Aufbau einer Rezeptdatei
- [docs/webseite.md](docs/webseite.md): wie die Webseite funktioniert
- [docs/ideen.md](docs/ideen.md): offene Ideen, noch nicht umgesetzt

## Worum es geht

Vegetarische Ofen-One-Pot-Rezepte als Markdown in `rezepte/`. Daraus baut GitHub Actions bei jedem Push auf `main` eine statische Webseite: https://tobi2895.github.io/Ofen-Rezepte/

Sprache überall Deutsch: Rezepte, Webseite, Kommentare im Code, Commits. Kurz und handyfreundlich.

## Regeln für Rezepte

- Alles kommt ungekocht in eine große, flache Auflaufform. Kein Vorkochen, kein Anbraten, keine Pfanne.
- Erlaubt sind Wasserkocher, Soßen 2–3 Min. in der Mikrowelle anwärmen (Sahne nicht kochen lassen) und TK-Zutaten in der Mikrowelle auftauen.
- Ofen: Umluft, 200 °C, zuerst vorheizen. **Ohne Deckel und ohne Alufolie.**
- Mengen immer für 2 Portionen. Möglichst ganze Packungen aufbrauchen.
- Bisher sind alle Rezepte vegetarisch. Fleisch oder Fisch nur, wenn danach gefragt wird.
- Passendes TK-Gemüse bevorzugen, gefroren in die Form. Pro 300 g etwa 100 ml weniger Flüssigkeit.
- Getrocknete Pasta: ca. 900 ml Flüssigkeit pro 250 g, nach 15 Min. umrühren, 30–35 Min. backen.
- Frische Tortellini: ca. 400 ml pro 250 g, 15–20 Min. backen.
- Bei viel Wasser eine Schnell-Variante mit kochendem Wasser angeben: 100–150 ml weniger, kürzer backen. Hinweis „nicht in eine kalte Glasform gießen“ nicht vergessen.
- Schnelle Küche: Gesamtzeit inkl. Vorheizen und Vorbereitung angeben.
- Nicht ausprobierte Zeiten und Mengen als geschätzt kennzeichnen.

## Neues Rezept hinzufügen

1. `rezepte/gericht-hauptzutat.md` anlegen (klein, ohne Umlaute). Format wie in `docs/rezeptformat.md`, am besten ein vorhandenes Rezept als Vorlage nehmen.
2. Zeile in die Tabelle in `README.md` eintragen, sortiert nach Gesamtzeit.
3. `cd website && npm ci && npm run build`. **Warnungen beheben:**
   - „Nährwert fehlt“: Zutat in `website/naehrwerte.js` ergänzen
   - „Kein Regal“: Suchmuster in `website/logik.js` (`SHELVES`) ergänzen
   - „nicht erkannt“: Aufbau der Rezeptdatei prüfen
4. Soll die Zutat im Bild der Auflaufform auftauchen, eine Zeile in `website/form.mjs` (`FOOD`) ergänzen.
5. Umgerechnete Mengen und Einkaufsliste für 3 und 4 Portionen auf der gebauten Seite kurz ansehen.
6. Tests laufen lassen, committen, auf `main` pushen und den Lauf unter Actions abwarten.

Die Rezepte liegen zusätzlich im Claude-Projekt „Essen One Pot“ im Ordner `claude/`. **Beide Stände gleich halten**, wenn du Zugriff darauf hast.

## Befehle

```bash
cd website
npm ci
npx playwright install chromium webkit   # einmalig
npm run build                            # baut nach website/dist/
npm test                                 # alle Geräte
npm test -- --project=PC --project=Handy # nur Chrome
```

`iPhone` und `iPhone klein` brauchen WebKit. Lässt es sich lokal nicht installieren, reichen PC und Handy, die iPhone-Tests laufen dann auf GitHub.

## Regeln für die Webseite

- Direkt auf `main` arbeiten ist in Ordnung. Veröffentlicht wird nur, wenn alle Tests bestehen.
- Neue Funktionen bekommen einen Test in `website/tests/webseite.spec.mjs`. Tests nicht abschwächen, damit sie durchlaufen.
- Änderungen am Aussehen immer als Screenshot ansehen: PC, 390 px und 320 px breit, dunkel und hell.
- Der Dunkelmodus hat einen rein schwarzen Hintergrund (`#000`) und ist Standard. Text muss auch ohne Unschärfe-Effekt lesbar sein.
- Animationen nur ohne „Bewegung reduzieren“.
- Keine Frameworks, keine externen Schriften, kein Tracking. Alles wird mit der Seite ausgeliefert.
- Rechenlogik gehört in `logik.js` oder `naehrwerte.js`, nicht in die Oberfläche.

## Vorsicht

- **Repo und Webseite sind öffentlich.** Keine E-Mail-Adressen, Zugangsschlüssel oder private Angaben in Dateien, Issues oder Commits. Für Commits nur anonyme GitHub-Adressen verwenden.
- Die Schlüssel im Browser-Speicher (siehe `docs/webseite.md`) nicht umbenennen, sonst verschwinden gespeicherte Listen und Pläne.
- Dateinamen von Rezepten nicht ohne Grund ändern: Sie stecken in Links, Einkaufsliste und Wochenplan.
