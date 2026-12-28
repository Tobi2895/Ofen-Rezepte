# Offene Ideen

Noch nicht umgesetzt. Erledigtes bitte hier streichen und in [webseite.md](webseite.md) beschreiben.

## Kommentare in Rezepten, auf allen Geräten gleich

**Wunsch:** Nach dem Kochen direkt im Rezept notieren, was besser werden soll („5 Min. länger“, „mehr Senf“). Später arbeitet Claude die Kommentare in die Rezepte ein.

**Stand:** zurückgestellt (26.12.2026). Die Seite bleibt bis auf Weiteres auf GitHub Pages.

**Bevorzugter Weg für später: Webseite auf dem eigenen NAS**

- GitHub bleibt zum Entwickeln und Testen und baut zusätzlich ein Docker-Image (ghcr.io).
- Auf dem NAS läuft ein Container mit Webseite, kleiner Schnittstelle und SQLite-Datenbank. Darin liegen Kommentare, Einkaufsliste und Wochenplan.
- Das NAS holt sich neue Versionen selbst, z. B. stündlich. GitHub braucht keinen Zugang zum Heimnetz.
- Zugriff von unterwegs nur per VPN, kein offener Port am Router.
- Kommentare werden regelmäßig in ein privates Repo kopiert, damit Claude sie lesen und einarbeiten kann.
- GitHub Pages bleibt als Reserve online und muss ohne Datenbank weiter funktionieren.
- Keinen selbst gehosteten Runner für dieses öffentliche Repo verwenden.
- Die Datenbank vor dem Backup sauber kopieren.

**Alternative mit weniger Aufwand: privates Repo als Datenspeicher**

GitHub Pages kann nichts speichern. Ein zweites, privates Repo (z. B. `Ofen-Daten`) kann aber als Speicher dienen. Die Webseite liest und schreibt dort über die GitHub-API eine Datei.

- Speichert Kommentare und zusätzlich Einkaufsliste und Wochenplan. Damit wären iPhone und PC endlich gleich.
- Die Daten bleiben privat und haben einen Verlauf. Claude kann sie direkt lesen, wenn das Repo freigegeben ist.

Einrichtung durch den Besitzer:
1. Privates Repo anlegen und für Claude freigeben.
2. Zugangsschlüssel erstellen (Fine-grained Token), nur für dieses Repo, nur „Contents: Read and write“.
3. Schlüssel auf jedem Gerät einmal auf der Webseite eintragen.

Beim Bauen beachten (Schlüssel nur bei dieser Alternative, der Rest gilt für beide Wege):
- Der Schlüssel darf nie in diesem Repo, in Logs oder im Chat landen. Er liegt nur im Browser. Es braucht einen Knopf zum Entfernen.
- Ohne Schlüssel und ohne Internet muss die Seite wie bisher funktionieren.
- Zwei Geräte können gleichzeitig ändern: vor dem Schreiben den neuesten Stand holen, bei Konflikt zusammenführen statt überschreiben.
- Vorhandene Listen und Pläne vom Gerät übernehmen.
- Verständliche Meldung, wenn der Schlüssel abgelaufen ist.
- Kommentare haben Rezept, Datum, Text und Status „offen“ oder „eingearbeitet“.

Weitere Möglichkeiten, nicht bevorzugt:
- **GitHub Issues:** am einfachsten, aber öffentlich, und zum Schreiben muss man GitHub öffnen. Liste und Wochenplan bleiben getrennt.
- **Firebase oder Supabase:** echte Datenbank, aber ein weiteres Konto und mehr Einrichtung. Claude kommt voraussichtlich nicht direkt an die Daten.
- **Nur auf dem Gerät:** nicht synchron, geht beim Löschen der Browserdaten verloren.

## Beim Kochen

- **Timer in den Schritten:** Tipp auf „15 Min.“ startet einen Countdown. Auf dem iPhone klingelt er nur, solange die Seite offen ist. „Backen starten“ zeigt die Backzeit schon an, aber ohne Klingeln.
- **Kochmodus:** große Schrift, ein Schritt nach dem anderen, Display bleibt an.
- **Bewertung und Notizen:** Sterne und eigene Anmerkungen. Am besten zusammen mit den Kommentaren bauen.
- **„Zuletzt gekocht“:** Gericht abhaken, „Überrasch mich“ schlägt dann bevorzugt etwas anderes vor.

## Beim Einkaufen und Aussuchen

- **Liste direkt teilen:** über das iPhone-Menü an Nachrichten, WhatsApp oder Notizen.
- **Liste aufs andere Gerät:** per Link oder QR-Code. Entfällt, wenn der gemeinsame Datenspeicher kommt.
- **Favoriten:** mit Herz markieren und danach filtern.
- **Mehr Filter:** vegetarisch oder vegan, Nudeln, mit Schnell-Variante. Dafür fehlende Angaben in einigen Rezepten ergänzen.

## Aussehen und App-Gefühl

- **Als App aufs iPhone:** eigenes Symbol, Vollbild, auch ohne Internet nutzbar.
- **Eigene Fotos:** Bild vom fertigen Gericht im Rezept, automatisch verkleinert. Die Fotos wären öffentlich.

## Rezepte

- **Neue ausprobieren:** Shakshuka, Kartoffel-Brokkoli, Burrito-Reis, Couscous, Linsen-Dal, Gnocchi mit Spinat, Tortellini in Tomatensahne, Käsespätzle, Pesto-Gnocchi und Maultaschen in Pilzrahm sind noch nicht gekocht, ebenso die sieben Schnell-Varianten mit aufgetautem Gemüse. Danach Zeiten und Mengen anpassen und den Hinweis „geschätzt“ entfernen.
