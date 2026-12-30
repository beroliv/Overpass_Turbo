# Prüfung der ersten Version

Geprüft am 30. Dezember 2026.

- 12 automatisierte Tests für Gebietsauswahl, sichere Tag-Parameter, Geometrie-Unterbrechungen, Relationen, doppelte Objekte, große Geometrien, GPX-Escaping, Statistiken und Dateinamen: erfolgreich mit GJS.
- HTML-IDs, JavaScript-Verweise, lokale Assets und Manifest-Icons: vollständig.
- Echter Browserdurchlauf: weltweite Photon-Suche nach Innsbruck, Auswahl einer OSM-Region, 52 Aussichtspunkte über Overpass geladen, GPX-Download ausgelöst.
- Freie Tag-Suche: deutscher Schlüssel „Oberfläche“ wird als `surface` an Taginfo abgefragt; weltweit verwendete Werte und Häufigkeiten werden angezeigt.
- Schmale Ansicht (390 Pixel breiter Browser-Frame): responsive Anordnung, Bedienung der Themenauswahl, Ergebnisse und Karte geprüft. 561 Schotterwege als Tracks geladen.
- IndexedDB: letzte Ergebnisse und Abfragekonfiguration nach neuem Seitenaufruf wiederhergestellt.
- Separater Export mit echten OSM-Daten aus einem Kartenausschnitt bei Innsbruck: 28 Wegpunkte und 255 getrennte Tracks. GPX 1.1 mit XML-Parser gelesen; Namenselemente, Segmentlängen und Koordinatenbereiche geprüft.

Nicht auf einem physischen Android-/iOS-Gerät oder durch direkten Import in Kurviger getestet. Direkte Dateifreigabe hängt vom Browser und den installierten Apps ab. Die Offline-Nutzung ist implementiert, eine vollständige Offline-Geräteprüfung steht noch aus. Öffentliche Datendienste können später abweichende Ergebnisse liefern oder vorübergehend ausfallen.

## Erweiterung: Gebietsgrenzen und Camping-Unterkünfte

Ebenfalls am 30. Dezember 2026 geprüft:

- 18 Funktionstests erfolgreich, einschließlich Frankreich Europa/Übersee, Gebietsgrenze UND Kartenausschnitt, Zelt-Voreinstellung, getrennten Wohnwagen-/Wohnmobiltags, unbekannten Angaben und wiederherstellbaren Filtern.
- Beide Frankreich-Relationen direkt über Overpass geprüft: 1403916 (`France métropolitaine`, einschließlich Korsika) und 2202162 (`France`). Beide besitzen eine Overpass-Fläche.
- Die vom Programm erzeugte Kombination Europa-Frankreich + Ausschnitt im Alpenraum + `tourism=camp_site` + `tents=yes` lieferte 69 passende Objekte. Jeder Treffer auf beide Tags geprüft.
- Browser: Frankreich-Suche startet mit Europa einschließlich Korsika; Umschaltung auf ganz Frankreich verwendet die andere Relation. Wohnwagen und optionale unbekannte Angaben ergeben `caravans!=no`. Die zusätzliche Kartenausschnitt-Begrenzung wird mit der Regionsfläche kombiniert und lässt sich entfernen.
- Vollständiger Browserdurchlauf Europa-Frankreich + bestätigte Zeltmöglichkeiten: 3.819 Wegpunkte geladen, Camping-Eignung in der Ergebnisliste angezeigt und Auswahl samt Unterkategorie nach Neuladen wiederhergestellt.


## Erweiterung: Länderpriorität und Festlandgebiete

- 23 automatisierte Funktionstests (18 vorhandene, 5 neue) für exakte Ländernamen und Namensdoppler, separate Inselsuchen, Festland-/Gesamtgebiet-Umschaltung, Kartenausschnitte und die serverseitige Ausschlussabfrage.
- OSM-Relationen anhand der dokumentierten Verwaltungsgrenzen ausgewählt; fehlende Overpass-Flächen führen zum Abbruch statt zum ungefilterten Länderexport.
- Ein aktueller Live-Test mit Photon und Overpass war aus der Testumgebung nicht möglich (Netzwerk-Zeitlimit); die automatisierten Tests verwenden Beispieldaten.


## HTTP 400 Korrektur

- Mehrere Relations-IDs benötigen laut Overpass-QL-Dokumentation den Präfix `id:`. Die Vorabprüfung und die Ausschlussabfrage nutzen diesen nun konsistent.
- 24 Funktionstests einschliesslich Einzel- und Mehrfach-ID-Syntax; bei HTTP 400 wird die eigentliche Fehlermeldung des Overpass-Servers angezeigt.


## Gemeinsame Gebiets- und POI-Abfrage

- Die App sendet nur eine einzige Abfrage, identisch mit der im Editor angezeigten. Die Overpass-Antwort enthält Gebiets-IDs zur Validierung; diese werden nicht als POIs gezählt, angezeigt oder exportiert.
- 25 automatisierte Funktionstests einschliesslich vollständiger, unvollständiger und eigener Abfrageantworten.
- Versionsgebundene JavaScript-Dateien und Online-Revalidierung des App-Caches verhindern alte Modulversionen nach einem Update.
