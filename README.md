# Drehorte – Filmkarte (MovieMap)

Interaktive Karte von Drehorten und Schauplätzen aus Filmen, Serien und Videospielen:
eine Weltkarte, zehn Stadtkarten mit Straßennetz, eine Liste fiktiver Welten und eine
Weltraumkarte fiktiver Planeten (2D und 3D). Die App ist eine einzelne HTML-Seite ohne
Build-Schritt und ohne Framework, ausgelegt auf das iPhone (als Web-App zum Homescreen
hinzufügbar), funktioniert aber auch am Desktop.

Der Stand der letzten Prüfung (Fehler, Optimierungen, Ideen) steht in
[`docs/PRUEFBERICHT.md`](docs/PRUEFBERICHT.md).

## Funktionen

- **Karten:** Welt (Mercator) sowie New York, Los Angeles, London, Paris, Boston, Chicago,
  San Francisco, Berlin, Tokio und Toronto. Weit genug in eine Stadt hineinzoomen öffnet
  deren Detailkarte, herauszoomen führt zurück zur Welt und von dort ins Weltall.
- **Pins:** Filme (Kreis), Serien (Achteck), Spiele (Dreieck); eingefärbt nach Jahrzehnt,
  bei Überlappung zu Clustern zusammengefasst. Dazu „Kult-Drehorte" (goldene Rauten) und
  fiktive Orte (violette Rauten).
- **Zeitleiste:** Filter nach Jahrzehnt, wahlweise nach Handlungszeit oder Erscheinungsjahr,
  mit Unter-Epochen für „vor 1900" und „ab 2027".
- **Ansichten:** Real / Fiktiv / Alle, Ebenen für Filme, Serien, Spiele, Orte und Cluster.
- **Suche** über alle Städte, fiktive Welten und Planeten; **Liste**, **Statistik**,
  **Zuletzt hinzugefügt**.
- **Bearbeiten:** Pins anlegen (Position auf der Karte tippen), bearbeiten, löschen,
  JSON-Export und -Import.
- **Fiktive Welten:** Liste nach Kategorien, 2D-Weltraumkarte, 3D-Ansicht (Three.js).

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | Die gesamte App: CSS, Markup-Vorlage und JavaScript (ca. 460 KB) |
| `sp3d.js` | 3D-Weltraumansicht, wird erst beim Öffnen der 3D-Ansicht nachgeladen |
| `world-geo.json` | Länderumrisse, Städte-, Staaten- und Meeresbeschriftungen |
| `<stadt>-geo.json` | Umrisse und Gebietsnamen einer Stadt (New York ist in `index.html` eingebettet) |
| `<stadt>-streets-a.json`, `-b.json` | Straßennetz einer Stadt in zwei Teilen (Hauptstraßen zuerst), für New York `streets-a.json` / `streets-b.json` |
| `manifest.json`, `icon-*.png` | Web-App-Manifest und Icons |

### Nicht im Repository enthalten

Die App lädt zur Laufzeit weitere Dateien, die **in diesem Repository fehlen**:

| Pfad | Inhalt | Folge, wenn die Datei fehlt |
|---|---|---|
| `data/locations.json`, `data/la.json`, `data/london.json`, … `data/world.json` | Die Drehorte je Karte: `{savedAt, mode, locations:[…]}` | Es erscheinen nur die 12 eingebetteten Beispiel-Pins |
| `data/fiction.json` | Fiktive Welten: `{items:[…]}` | Seite „Fiktive Welten" und die Weltraumkarte zeigen „Konnte die Liste nicht laden." |
| `data/posters.json`, `data/pc/0.json` … `data/pc/127.json` | Zuordnung Film → Poster und die Poster selbst (Base64, in 128 Paketen) | Keine Poster |
| `data/lb.json` | Letterboxd-Links je Film | Kein Letterboxd-Link |
| `vendor/three.min.js` | Three.js für die 3D-Ansicht (globaler Build; empfohlen r138 bis r151) | „3D konnte nicht geladen werden." |

Wer die App aus diesem Repository heraus betreiben will (z. B. über GitHub Pages), muss
die Ordner `data/` und `vendor/` ergänzen.

## Lokal starten

Die Seite braucht einen HTTP-Server, weil sie ihre JSON-Dateien per `fetch` lädt
(ein Doppelklick auf `index.html` genügt nicht):

```bash
python3 -m http.server 8000
```

Danach `http://localhost:8000/` öffnen. Ohne die Laufzeitumgebung von claude.ai ist
alles bearbeitbar; Änderungen landen dann nur im `localStorage` des Browsers.

## Speichern und Rechte

Die App ist als Claude-Artifact gebaut und nutzt, wenn vorhanden, dessen Laufzeit
(`window.claude.use(...)`):

1. **`user`** – nur der Besitzer der Karte darf schreiben (`isOwner()`); alle anderen
   sehen die Karte schreibgeschützt.
2. **`db`** – je Karte ein Dokument (`map/state`, `map/la`, `map/london`, …) mit
   Live-Aktualisierung über `onSnapshot`.
3. **`artifact`** – Rückfall: die geänderte `data/<stadt>.json` wird neu veröffentlicht.
4. **`localStorage`** – immer zusätzlich als Sicherung (`<stadt>-filmkarte-v1`); beim
   Start gewinnt der Stand mit dem neueren `savedAt`.

Gespeichert wird immer die ganze Karte einer Stadt („wer zuletzt speichert, gewinnt").

## Datenformat eines Drehorts

```json
{
  "id": "l…",            "film": "Taxi Driver",   "year": 1976,
  "era": "1970",         "place": "…",            "scene": "…",   "link": "https://…",
  "lat": 40.7411,        "lon": -73.9912,
  "real": true,          "fictional": true,
  "kind": "series",      "sub": "antike",         "syear": 1973,  "sapprox": true,
  "added": "2026-11-30T10:00",                    "example": true
}
```

- `era`: Jahrzehnt der Handlung (`pre1900`, `1900` … `2020`, `post2030`).
- `real` / `fictional`: realer Ort oder Ort der fiktiven Karte.
- `kind`: fehlt bei Filmen, sonst `series` oder `game`.
- `sub`: Unter-Epoche (`antike`, `mittelalter`, `neuzeit`, `19jh`, `nah`, `fern`, `unbestimmt`).
- `syear` / `sapprox`: Handlungsjahr (negativ = v. Chr.) und „ca."-Kennzeichen.
- `added`: Zeitstempel für „Zuletzt hinzugefügt".

Export und Import in der Liste übernehmen alle diese Felder.

## Aufbau von `index.html`

Das Skript ist eine einzige Funktion; die Abschnitte sind mit `/* ---------- … ---------- */`
markiert (Zeilenangaben ungefähr):

| ab Zeile | Abschnitt |
|---|---|
| 16 | CSS |
| 406 | Eingebettete Daten (New-York-Umrisse, Beispiel-Pins) |
| 431 | Zustand je Stadt, `localStorage`, Jahrzehnte |
| 451 | Projektion, fiktive Orte, Wahrzeichen-Icons, Stadt-Konfiguration `CITIES` |
| 1022 | Markup |
| 1111 | Ansicht: Einpassen, Zoomen, Stadtwechsel beim Zoomen |
| 1164 | Animationen der Ansicht: weiches Zoomen, Flug zu einem Ort, Nachgleiten |
| 1260 | Zeichnen der Basiskarte (Canvas), Straßennetz, Beschriftungen |
| 1554 | Pins: Sichtbarkeit, Clustering (`pinLayout`), SVG-Ausgabe (`drawPins`) |
| 1698 | Zeiger: Schwenken, Pinch, Tippen |
| 1774 | Blatt (Sheet), Poster, Kult- und fiktive Orte, Cluster |
| 1981 | Suche, Statistik, Verknüpfungen, Detail, Formular, Liste, Import/Export |
| 2347 | Speichern und Laden |
| 2427 | Stadtwechsel, „Zuletzt hinzugefügt" |
| 2511 | Seite „Fiktive Welten" |
| 2609 | Bedienelemente |
| 2685 | Weltraumkarte: Daten (`SPACE`), Texte, Planeten-Texturen, Gesten |
| 3513 | Nachladen der 3D-Ansicht (`sp3d.js`) |

Die Basiskarte wird auf ein Canvas gezeichnet, die Pins liegen als SVG darüber. Jede
Änderung der Ansicht läuft über `apply()` bzw. `render()`, die Karte und Pins gemeinsam
neu zeichnen.

### Eine Stadt hinzufügen

1. `<stadt>-geo.json` und `<stadt>-streets-a.json` / `-b.json` im vorhandenen Format ablegen.
2. In `index.html` ergänzen: Eintrag in `STORE`, `CITY_KEYS`, `LSK` und `CITIES`
   (Mittelpunkt `lat0`/`lon0`, `bounds`, Dateinamen, `db`-Pfad), dazu die Listen
   `FICTION_<X>` und `LANDMARKS_<X>` (dürfen leer sein).
3. Optional Kult-Drehorte unter `KULT.<stadt>` eintragen.
