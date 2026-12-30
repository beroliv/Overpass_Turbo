# Overlay Studio

Eine mobile Webanwendung für weltweite OpenStreetMap-Abfragen und GPX-Overlays, beispielsweise für Kurviger. Statisches HTML/CSS/JavaScript, ohne Build-Schritt, Backend oder API-Schlüssel.

## Verwenden

1. Land, Bundesland, Kanton, Region oder Gemeinde suchen und einen passenden Treffer auswählen. Die Suche ist weltweit offen. Alternativ Kartenausschnitt oder Standortumkreis verwenden.
2. Ein deutsches/englisches Thema wählen oder eigene OSM-Tags als UND-Filter hinzufügen. Taginfo liefert häufige Werte zu einem Schlüssel.
3. Ergebnisse laden, prüfen und auswählen. GPX herunterladen und in Kurviger **als Kartenoverlay** importieren.

Gebietssuche: Photon. Relationen werden vor der Abfrage auf eine vorhandene Overpass-Fläche geprüft. Ortsknoten werden ausdrücklich als Umkreis angeboten. Der gestrichelte Rahmen auf der Karte dient bei Regionen nur der Orientierung; abgefragt wird deren OSM-Fläche. Es gibt keine Beschränkung auf die Schweiz.

## Lokal starten

```bash
python3 -m http.server 8080 --directory docs
```

Danach http://localhost:8080 öffnen. Nicht direkt als `file://` öffnen, da ES-Module und Service Worker einen Webserver benötigen.

## Auf GitHub Pages bereitstellen

Das Repository enthält alle statischen Dateien unter `docs/`.

In GitHub: **Settings → Pages → Deploy from a branch → main → /docs → Save**.

Alternativ mit angemeldeter GitHub-CLI:

```bash
gh api --method POST repos/beroliv/Overpass_Turbo/pages -f 'source[branch]=main' -f 'source[path]=/docs'
```

Alle Asset-Pfade sind relativ; die App funktioniert auch unter `/Overpass_Turbo/`. Keine Zugangsdaten in die Webseite eintragen.

## Tests

Die reinen Funktionen für Abfragen, Geometrie und GPX werden mit Node.js oder GJS getestet:

```bash
node tests/core.test.js
# alternativ auf Linux:
gjs -m tests/core.test.js
```

## Daten und Grenzen

- Deutsche Themen und häufige Werte sind lokal übersetzt. Beliebige OSM-Schlüssel und Werte bleiben frei eingebbar; nicht jeder Tag besitzt eine deutsche Übersetzung.
- Große Gebiete können öffentliche Overpass-Server überlasten oder deren Zeitlimit erreichen. Keine parallelen Massenabfragen oder automatischen Wiederholungsschleifen. Bei Fehlern werden keine unvollständigen Antworten als vollständige Ergebnisse angezeigt.
- OSM-Wege werden geometrisch vollständig exportiert und nicht an der Regionsgrenze abgeschnitten. Fehlende Geometrie wird nicht durch gerade Verbindungslinien ergänzt. Getrennte Wege bleiben getrennte GPX-Tracks; getrennte Relationsmitglieder bleiben getrennte Segmente.
- POIs aus Flächen verwenden den von Overpass gelieferten Mittelpunkt, nicht zwingend einen Eingang. GPX enthält Wegpunkte und Tracks, keine berechnete Route.
- Filter wie `motorcycle=no` erfassen nur explizit passende Tags. Zeitabhängige Verbote, allgemeine Zugangsbeschränkungen, gesetzliche Regeln und Befahrbarkeit werden nicht automatisch interpretiert.
- Favoriten und das letzte erfolgreiche Ergebnis werden lokal im Browser gespeichert. Nach dem ersten Online-Aufruf können zwischengespeicherte Ergebnisse offline erneut als GPX exportiert werden. Neue Suchanfragen und Karten brauchen Internet. Der Service Worker speichert keine Kartenkacheln oder externen API-Antworten.
- Öffentliche Dienste: OpenStreetMap-Karten, Photon-Gebietssuche, Taginfo, Overpass. Keine Nutzung von Nominatim. Photon ist für gelegentliche Abfragen vorgesehen; für mehr Nutzer einen eigenen/geeigneten Dienst konfigurieren. Die Server für Photon und Overpass sind in der Oberfläche einstellbar.
- Jede Karte und jede GPX-Datei enthält OpenStreetMap-Quellen- und Lizenzhinweise. OSM-Daten: ODbL. Leaflet: BSD-2-Clause, Lizenz unter `docs/vendor/LEAFLET-LICENSE.txt`.

## Dateien

- `docs/app.js`: Oberfläche, Dienste, Karte, lokaler Speicher und Export.
- `docs/core.js`: Abfrageaufbau, Geometrieverarbeitung, GPX 1.1.
- `docs/catalog.js`: Deutsche/englische Themen und Tag-Erklärungen.
- `docs/sw.js`: Offline-App-Grundgerüst.
- `tests/core.test.js`: Funktionale Tests.

Inspiration und unabhängiges Werkzeug für OSM/Overpass; keine offizielle Anwendung von Kurviger oder OpenStreetMap.
