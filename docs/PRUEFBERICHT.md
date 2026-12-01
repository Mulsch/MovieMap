# Prüfbericht – Drehorte / Filmkarte

Stand: 1. Dezember 2026 · geprüft wurde der Stand `f1cbd1e` („Add files via upload")

## Kurzfassung

- **Das Repository ist nicht vollständig.** Die Ordner `data/` (alle Drehorte, fiktive
  Welten, Poster, Letterboxd-Links) und `vendor/` (Three.js) fehlen. Aus dem Repository
  gestartet zeigt die App nur 12 Beispiel-Pins; „Fiktive Welten", die Weltraumkarte und
  die 3D-Ansicht laden nicht. Der Code selbst läuft fehlerfrei an.
- **27 Fehler behoben** (Abschnitt 3), darunter Datenverlust beim JSON-Import, klickbare
  `javascript:`-Links, drei falsch platzierte Objekte auf der Weltraumkarte und mehrere
  Stellen, an denen die Ansicht ungewollt zurücksprang.
- **Zoomen und Übergänge überarbeitet** (Abschnitt 4): weiches Zoomen bei Tasten, Mausrad
  und Doppelklick, gleichmäßiger Flug zu einem Ort, Nachgleiten nach dem Schwenken,
  Überblendung beim Wechsel zwischen Welt- und Stadtkarte.
- **Zeichenaufwand gesenkt** (Abschnitt 5): je nach Ansicht 7 bis 32 % weniger Zeit pro
  Bild, bei Flug-Animationen deutlich mehr, weil vorher doppelt gerechnet wurde.
- **Offen** bleiben vor allem Punkte, die echte Daten oder ein echtes iPhone brauchen
  (Abschnitt 6), dazu Vorschläge für weitere Optimierungen (7) und Erweiterungen (8).

Die Änderungen liegen in `index.html` und `sp3d.js` in diesem Repository. Die veröffentlichte Karte auf
claude.ai ändert sich dadurch nicht von selbst; dort wirkt der neue Stand erst, wenn die
Dateien neu veröffentlicht werden.

## 1 Umfang und Vorgehen

| Was | Wie |
|---|---|
| `index.html` (ca. 3.500 Zeilen) und `sp3d.js` (849 Zeilen) | vollständig gelesen; Weltraumkarte und 3D-Ansicht in zwei getrennten Durchgängen |
| Statische Prüfung | Syntaxprüfung und ESLint (undefinierte Namen, doppelte Schlüssel, unerreichbarer Code): 0 Fehler |
| Daten der Weltraumkarte | per Skript abgeglichen: 30 Systeme, 549 Körper, alle Verweise aus den Text-, Stil- und Linktabellen treffen |
| Abläufe | Headless-Chromium mit künstlichen Testdaten (3.290 Pins in 11 Karten, 600 fiktive Welten): 38 Prüfschritte von Zoom über Stadtwechsel, Suche, Anlegen, Bearbeiten, Löschen, Import bis Weltraum; dazu Touch-Gesten (Pinch, Wischen), Desktop und „Bewegung reduzieren" |
| Messungen | Zeit pro Bild für Clustering, Basiskarte und Pins in 9 Ansichten, vorher und nachher |

Grenzen der Prüfung:

- **Kein iPhone, kein Safari.** Alles lief in Chromium mit Software-Darstellung. Die
  Messwerte zeigen Verhältnisse, keine Bildraten eines echten Geräts.
- **Keine echten Daten.** Aussagen über Inhalte von `data/*.json` (Titel, IDs, Felder)
  sind nicht prüfbar und entsprechend gekennzeichnet.
- **Kein Three.js im Repository.** Die 3D-Ansicht wurde mit Three.js aus npm getestet
  (r128 bis r160, hauptsächlich r151). Welche Version die veröffentlichte Karte nutzt,
  ist unbekannt.

## 2 Kritisch: fehlende Dateien

| Fehlt | Wird gebraucht für | Verhalten ohne die Datei |
|---|---|---|
| `data/locations.json`, `la.json`, `london.json`, `paris.json`, `boston.json`, `chicago.json`, `sf.json`, `berlin.json`, `tokyo.json`, `toronto.json`, `world.json` | Drehorte je Karte | 404 beim Start, nur die 12 eingebetteten Beispiele |
| `data/fiction.json` | Fiktive Welten, Weltraumkarte, Suche nach Welten | „Konnte die Liste nicht laden." – auch beim Herauszoomen aus der Weltkarte |
| `data/posters.json`, `data/pc/*.json`, `data/lb.json` | Poster, Letterboxd-Links | fehlen stillschweigend |
| `vendor/three.min.js` | 3D-Ansicht | „3D konnte nicht geladen werden." |

Vermutlich hat der Upload über die GitHub-Weboberfläche nur die Dateien der obersten
Ebene erfasst. Empfehlung: beide Ordner nachreichen (Ordner per Drag-and-drop hochladen
oder mit `git add data vendor`).

## 3 Behobene Fehler

### Karte, Daten, Bedienung

| Nr. | Fehler | Auswirkung vorher | Korrektur |
|---|---|---|---|
| 1 | **JSON-Import verwirft Felder** (`kind`, `syear`, `sapprox`, `sub`, `real`, `example`, `added`) | Export und Wieder-Import machte aus Serien und Spielen Filme, Handlungsjahre und Unter-Epochen gingen verloren | Import übernimmt alle Felder des Exports |
| 2 | Import akzeptiert `lat`/`lon` = `null` oder leer | Pin landete bei 0°/0° im Atlantik | Koordinaten müssen Zahlen im gültigen Bereich sein |
| 3 | **Links ohne Prüfung des Protokolls** | Ein importierter Eintrag mit `javascript:…` als Link wurde zum klickbaren Skript | Nur `http`/`https` werden zu Links (`safeUrl`), auch für Letterboxd-Links |
| 4 | Bearbeiten: neues Jahrzehnt behält altes Handlungsjahr und alte Unter-Epoche | Detail zeigte z. B. „Handlung: 1985" unter „1990er" | Beides bleibt nur, wenn es zum neuen Jahrzehnt passt |
| 5 | Zwei Flug-Animationen gleichzeitig (Detail öffnen und Aufrufer) | Karte und Pins wurden pro Bild doppelt bis vierfach berechnet, Ruckeln beim Anspringen eines Orts | Es läuft immer nur eine Animation |
| 6 | Flug-Animation nicht abbrechbar | Finger auf der Karte kämpfte gegen die laufende Bewegung | Jede Berührung, jedes Mausrad stoppt sie |
| 7 | Liste auf der Weltkarte: Wischen-zum-Löschen bei Pins aus Stadtkarten | Bestätigung erschien nie, Zeile blieb aufgeschoben | Wischen nur noch bei Pins der geöffneten Karte (wie im Detail, das dort auf die Stadtkarte verweist) |
| 8 | Ein gemeinsamer Speicher-Timer für alle Städte | Änderung, Stadtwechsel und weitere Änderung binnen 0,5 s verschluckte den ersten Schreibvorgang (blieb nur lokal) | Ein Timer je Stadt |
| 9 | „Ansicht zurücksetzen" setzt den Modus nicht zurück, wenn dabei zur Weltkarte gewechselt wird | Blieb u. U. auf „Erscheinungsjahr" | Modus wird nach dem Wechsel gesetzt |
| 10 | Sprung zu einem Ort aus „Weitere Orte" / „Zuletzt hinzugefügt" ändert den Kartenmodus ohne Aktualisierung | Zähler und Zeitleiste zeigten alte Werte | Zeitleiste wird aktualisiert |
| 11 | Statistik merkt sich „Wasser", wenn sie vor dem Laden der Umrisse geöffnet wird | Alle Pins blieben dauerhaft unter „Wasser & Inseln" | Zwischenspeicher wird beim Laden der Umrisse geleert |
| 12 | Abgebrochene Berührung (`pointercancel`) während Pinch | Verbleibender Finger konnte nicht weiter schwenken | Wird wie ein normales Loslassen behandelt, aber nie als Tippen |
| 13 | Rechte und mittlere Maustaste starten Schwenken | Karte bewegte sich beim Öffnen des Kontextmenüs | Nur die Haupttaste schwenkt (Karte und Weltraumkarte) |
| 14 | Straßennetz: zweiter Download ohne Fehlerbehandlung | Unbehandelter Fehler in der Konsole, wenn die erste Datei scheitert | Abgefangen |
| 15 | Histogramm der Zeitleiste: Übergänge wirkungslos | Balken wurden bei jeder Änderung neu erzeugt, eine spätere CSS-Regel überschrieb die Animation | Balken werden wiederverwendet, Regel korrigiert |

### Weltraumkarte und 3D-Lader

| Nr. | Fehler | Auswirkung vorher | Korrektur |
|---|---|---|---|
| 16 | **Drei Erdorbit-Objekte 1.300–1.600 Einheiten neben den anderen 41** (`ISS`, `Drax’s Space Station`, `It’s Arrival (Meteor)`) | Zone „Erdorbit" spannte sich über Gargantua, Pandora und Futurama; „Erdorbit · 44 Objekte ›" zoomte ins Leere (0 von 44 im Bild) | Neue Positionen in freien Lücken der Zone: `ISS` (500, −54), `It’s Arrival` (497, 0), `Drax’s Space Station` (215, 111). Jetzt 39 von 44 im Bild. **Bitte ansehen und bei Bedarf anders platzieren.** |
| 17 | Ebenen umschalten baut die Karte neu und passt sie neu ein | Ansicht sprang beim Ein-/Ausblenden von Spielen auf die Gesamtansicht zurück | Ansicht bleibt erhalten |
| 18 | „Alles zeigen" und Sternenhimmel mit festen, veralteten Grenzen | Bei 1440 × 800 lagen 11 Körper außerhalb, Borderlands und Mass Effect ohne Sterne | Grenzen werden aus den Daten berechnet |
| 19 | Jede Größenänderung des Fensters passt die Karte neu ein | Zoom ging schon bei 40 px Höhenänderung verloren (Adressleiste, Tastatur) | Nur noch bei mehr als 80 px Breitenänderung, wie auf der Hauptkarte |
| 20 | Rückkehr zur Erde lässt das offene Blatt stehen | Weltkarte erschien mit „Mars"-Blatt darüber | Blatt wird geschlossen |
| 21 | Zwei Spiele als Filme gezählt (`Destroy All Humans!`, `Saints Row IV`) | Falsche Zählung, blieben bei ausgeblendeten Spielen sichtbar | In die Spieleliste aufgenommen |
| 22 | 3D-Lader: Fehlermeldung bleibt beim nächsten Versuch stehen | Während des erneuten Ladens stand „konnte nicht geladen werden" | Text wird zurückgesetzt |
| 23 | Ebenenwechsel auf der Hauptkarte baut die 3D-Szene neu | Mehrere Sekunden Rechenzeit bei geschlossener Weltraum-Seite | Nur noch bei geöffneter Seite |

### 3D-Ansicht (`sp3d.js`)

| Nr. | Fehler | Auswirkung vorher | Korrektur |
|---|---|---|---|
| 24 | Fehlermeldung wird gesetzt, nachdem ihr Behälter wieder versteckt wurde | Ohne WebGL blieb die 3D-Ansicht einfach dunkel | Meldung ist sichtbar |
| 25 | **Tastatur-Steuerung bleibt nach Verlassen der 3D-Ansicht aktiv** | Leertaste und Pfeiltasten wurden auf der normalen Karte verschluckt und schalteten im Hintergrund den Flugmodus ein; Kürzel wie Strg+A/S/D wurden abgefangen; eine beim Fensterwechsel gehaltene Taste ließ die Kamera weiterfliegen | Tasten gelten nur bei sichtbarer 3D-Ansicht, nicht mit Strg/Cmd/Alt, und werden beim Verlust des Fokus gelöscht |
| 26 | Eingabetaste im leeren Suchfeld | Flug zum Treffer der vorigen Suche | Alte Treffer werden verworfen |
| 27 | Sichtweite der Kamera kleiner als Himmelskugel plus größter Abstand | Ab Abstand 50.000 erschien ein schwarzes Loch in der Bildmitte | Sichtweite von 200.000 auf 260.000 erhöht |

## 4 Übergänge, Zoom und Animationen

### Befund

| Stelle | Vorher |
|---|---|
| Tasten + / − und „Ganze Karte" | Sprung ohne Übergang |
| Mausrad | Jede Raste ein Sprung |
| Doppelklick | Sprung auf doppelte Größe |
| Flug zu einem Ort | Maßstab linear verändert: bei großem Zoomsprung war nach der Hälfte der Zeit schon fast alles vorbei, der Anfang wirkte gehetzt; nicht abbrechbar |
| Schwenken | Karte stoppte beim Loslassen sofort |
| Welt ↔ Stadt | Harter Schnitt, wenn beim Zoomen die Karte wechselt |
| Karte → Weltraum | Seite erschien schlagartig |
| Menüs (Stadt, Suche, Ebenen) | Erschienen ohne Übergang |
| Histogramm | Animation vorgesehen, aber wirkungslos (Fehler 15) |
| Blatt, Abdunkelung, Hinweis-Blase, Pin-Erscheinen | Bereits animiert, unverändert |

### Geändert

- **Weiches Zoomen** (`zoomSmooth`): Tasten, Doppelklick und grobe Mausrad-Schritte
  gleiten zum Ziel; mehrere Schritte hintereinander verlängern dieselbe Bewegung. Feine
  Schritte (Trackpad, Pinch) wirken weiter unmittelbar, damit nichts nachzieht.
- **Flug zu einem Ort** (`animView`): Maßstab ändert sich gleichmäßig (logarithmisch),
  Dauer richtet sich nach Zoomsprung und Weg (0,32 bis 0,9 s), weiches Anfahren und
  Abbremsen. „Ganze Karte" nutzt dieselbe Bewegung.
- **Nachgleiten** (`glide`): Nach schnellem Wischen läuft die Karte kurz aus. Bleibt der
  Finger vor dem Loslassen stehen, bleibt auch die Karte stehen; nach einem Pinch gibt
  es kein Nachgleiten.
- **Überblendung** (`crossfade`): Beim Wechsel der Karte blendet das alte Bild in 0,3 s
  über dem neuen aus.
- **Kleine Übergänge:** Menüs und die Seite „Fiktive Welten" blenden ein, Histogramm-Balken
  wachsen und wechseln die Farbe.
- **„Bewegung reduzieren"** (Systemeinstellung) schaltet alle diese Animationen ab.
- Das Verhalten an den Grenzen ist unverändert: weiter herauszoomen verlässt die Stadt
  bzw. führt ins Weltall, tiefes Hineinzoomen auf der Weltkarte öffnet die Stadtkarte.

### Nicht geändert

- Zurück vom Weltraum zur Karte und das Schließen der Menüs bleiben ein Schnitt.
- Die Weltraumkarte hat weiterhin eigenen Gesten-Code ohne weiches Zoomen und ohne
  Nachgleiten (siehe 7.2).

## 5 Performance

### Messung

Zeit je Aufruf in Millisekunden, Headless-Chromium mit Software-Darstellung, 390 × 844
bei dreifacher Pixeldichte, 3.290 Test-Pins. Bester von drei Läufen. „Karte" und „Pins"
enthalten bei dieser Messart jeweils noch eine eigene Cluster-Berechnung.

| Ansicht | Clustering vorher → nachher | Karte | Pins | Karte + Pins |
|---|---|---|---|---|
| Welt, ganze Karte | 18,4 → 6,5 | 46,0 → 36,2 | 19,7 → 8,5 | −32 % |
| Welt, Europa (Maßstab 8) | 2,8 → 2,0 | 26,0 → 25,1 | 4,6 → 3,4 | −7 % |
| Welt, Europa (30) | 2,4 → 1,3 | 14,6 → 13,6 | 4,6 → 3,8 | −9 % |
| Welt, Europa (120) | 0,4 → 0,4 | 7,2 → 7,7 | 0,9 → 0,9 | +6 % (Messrauschen) |
| New York, ganze Stadt | 3,6 → 2,3 | 44,1 → 35,2 | 3,6 → 2,3 | −21 % |
| New York, Midtown (3) | 1,3 → 1,3 | 91,9 → 68,0 | 4,2 → 4,2 | −25 % |
| New York, Midtown (8) | 1,6 → 2,1 | 37,5 → 33,7 | 7,2 → 6,4 | −10 % |
| New York, Midtown (20) | 0,2 → 0,2 | 17,8 → 15,6 | 4,2 → 2,9 | −16 % |
| New York, Midtown (60) | 0,1 → 0,0 | 6,6 → 6,1 | 0,9 → 0,6 | −11 % |

Wo die Zeit hingeht:

- **Weltkarte:** 219 Länder werden jedes Bild gefüllt und umrandet (rund 25 ms), dazu das
  Clustering aller Pins, weil Städte auf einen Punkt zusammenfallen.
- **Stadtkarten:** fast alles steckt im Straßennetz. In New York bei Maßstab 3 kosten
  allein die Nebenstraßen rund 75 ms.
- **Pins:** Das SVG wird jedes Bild als Text neu aufgebaut; bei 100 bis 200 sichtbaren
  Pins 4 bis 10 ms.

### Geändert

| Änderung | Wirkung |
|---|---|
| Cluster-Berechnung: innere Schleife ohne Hilfslisten, mit typisierten Feldern | Auf der Weltkarte rund ein Drittel der Zeit. Ergebnis an 11 Ansichten mit dem alten Code verglichen: identisch |
| Ein Clustering je Bild für Karte und Pins, auch in Animationen | Flug-Animationen rechneten vorher zweimal, bei doppelter Animation viermal |
| Länder außerhalb des Bildes werden übersprungen | Wirkt auf der Weltkarte beim Hineinzoomen |
| Haarfeine Straßen (bis 1,6 px) ohne runde Enden und Ecken | 20 bis 25 % weniger Zeit fürs Straßennetz; im Bildvergleich kein Unterschied |
| Nebenstraßen, die noch fast durchsichtig sind (unter 12 %), werden nicht gezeichnet | Spart den vollen Preis dieser Ebene kurz nach ihrem Einblenden |
| Weltkarte: doppeltes Füllen des Hintergrunds entfernt | klein |

## 6 Offene Punkte (nicht behoben)

### 6.1 Karte und Bedienung

| Priorität | Punkt | Bemerkung |
|---|---|---|
| mittel | **Karte lässt sich unbegrenzt wegschieben** | Es gibt keine Grenzen fürs Schwenken; nur „Ganze Karte" holt sie zurück. Mit dem Nachgleiten etwas leichter zu erreichen. Vorschlag: Bildmitte muss innerhalb der Kartengrenzen (mit Rand) bleiben. Nicht eingebaut, weil der automatische Stadtwechsel die Ansicht bewusst auch außerhalb der Stadtgrenzen platziert |
| mittel | **Abspiel-Knopf der Zeitleiste ist per CSS versteckt** (`#btn-play{display:none!important}`) | Der Code für das Durchlaufen der Jahrzehnte ist vollständig vorhanden, aber unerreichbar. Entweder wieder einblenden oder Code entfernen |
| mittel | Flug auf der Weltkarte kann über die Schwelle für den Stadtwechsel führen (z. B. Hotspot in der Statistik) | Die Stadtkarte öffnet sich dann erst bei der nächsten Berührung. Bewusst so gelassen: ein sofortiger Wechsel würde das gerade geöffnete Blatt schließen |
| niedrig | Escape bei offenem Bestätigungsdialog schließt das Blatt dahinter | Dialog hat keine eigene Tastaturbehandlung |
| niedrig | Drei Finger auf der Karte | Hauptkarte: Geste ruht, bis nur noch zwei Finger aufliegen. Weltraumkarte: Maßstab kann springen (im Test von 1,02 auf 3,28) |
| niedrig | Hervorhebung von Suchtreffern kann bei bereits zerlegten Sonderzeichen um eine Stelle verrutschen | Rein optisch |

### 6.2 Daten und Speichern

| Priorität | Punkt | Bemerkung |
|---|---|---|
| mittel | **Gleichzeitiges Bearbeiten überschreibt** | Gespeichert wird die ganze Karte einer Stadt, der spätere Stand gewinnt. Zwei Geräte gleichzeitig verlieren Änderungen |
| mittel | **Einstellungen werden gespeichert, aber nie gelesen** | Acht `localStorage`-Schlüssel (`filmkarte-city`, `-page`, `-films`, `-games`, `-series`, `-bld`, `-cluster`, `nyc-mapmode`) werden nur geschrieben. Laut Kommentar startet die App absichtlich „mit allen Ebenen" – dann sind die Schreibzugriffe überflüssig |
| mittel, ungeprüft | Franchise-Zeilen der Statistik suchen deutsche Titel („Phantastische Tierwesen", „Fantastischen Vier") | Die Kult-Drehorte verwenden englische Originaltitel. Wenn die Daten das auch tun, erscheinen diese Zeilen nie |
| niedrig, ungeprüft | Gleiche IDs in verschiedenen Städten | Auf der Weltkarte wird nach ID gesucht und der erste Treffer genommen. Nur ein Problem, falls IDs (z. B. `ex0`) mehrfach vorkommen |
| niedrig | Modus „Handlungszeit / Erscheinungsjahr" liegt in den gemeinsamen Daten | Er wird nur beim Speichern einer Änderung festgehalten und gilt dann für alle Betrachter |

### 6.3 Weltraumkarte

| Priorität | Punkt | Bemerkung |
|---|---|---|
| mittel | **Filter Filme / Serien / Spiele ordnet Körper falsch ein** | Die Art wird aus dem Notiztext erraten (`/Spiel/`, `/Serie/`). 37 Körper aus Spielereihen bleiben bei ausgeblendeten Spielen sichtbar (Mass Effect 22, Dead Space 8, `Titan (Saturn)`, Metroid 3, Kirby 1, `Gehenna`). Serien-Einträge zählen als Filme. Sauber wäre ein eigenes Feld je Körper oder die Art aus `fiction.json` |
| niedrig | Zähler im Verzeichnis und in der Orbit-Liste schreiben immer „Film(e)" | Toril zeigt „1 Film", obwohl es ein Spiel ist; an anderer Stelle (`spCnt`) ist es richtig |
| niedrig | „Weitere Orte dieses Titels (N)" zählt aus der Weltraumkarte heraus den aktuellen Ort mit | Beispiel Kaitain: 6 statt 4 |
| niedrig | Erd-Intro (0,8 s) lässt sich nicht unterbrechen | Schwenken in dieser Zeit wird überschrieben |
| niedrig | Planeten-Stil per Wortsuche trifft Wortteile | „Meister" enthält „Eis" (Tleilax, Zeffo als Eiswelt), „Vulkanier" → Lava (Vulcan), „verwüstet" → Wüste (Mandalore) |
| niedrig, iOS ungeprüft | Hervorhebung eines Körpers aus dem Verzeichnis | CSS-Filter auf einem inneren SVG-Element; Safari wendet das möglicherweise nicht an. Sonnen werden nie hervorgehoben |
| niedrig | Suche im Verzeichnis baut das Eingabefeld bei jedem Tastendruck neu | In Chromium unauffällig; kann Autokorrektur und zusammengesetzte Zeichen auf iOS stören |
| Inhalt | Beschreibungen | 214 Körper ohne Kurzbeschreibung, davon 56 ganz ohne Text (z. B. Caladan, Arrakis, LV-426, Hoth, Bespin, Endor); 26 mit Text nur für einen Teil ihrer Filme |

### 6.4 Barrierefreiheit

- `maximum-scale=1` verhindert das Vergrößern der Seite für Menschen mit Sehschwäche.
- Pins sind nur mit Zeiger erreichbar, nicht per Tastatur; Hinweis-Blasen werden
  Screenreadern nicht angesagt (`aria-live` fehlt).
- Blatt und Dialog halten den Fokus nicht fest.

### 6.5 Rechtliches und Betrieb

- **Google Fonts werden von Google-Servern geladen.** In Deutschland ist das ohne
  Einwilligung datenschutzrechtlich angreifbar; außerdem funktioniert es offline nicht.
  Schriften selbst ausliefern.
- **Quellenangabe der Kartendaten fehlt.** Falls Straßennetz und Umrisse aus
  OpenStreetMap stammen, ist „© OpenStreetMap-Mitwirkende" Pflicht; Natural Earth
  verlangt keine, eine Nennung ist üblich. Der TMDB-Hinweis ist vorhanden.
- **Kein Service Worker.** Die App ist installierbar, aber nicht offline nutzbar.
- `backdrop-filter` steht bei den Elementen der Hauptkarte ohne `-webkit-`-Präfix
  (wirkt erst ab iOS 18); in der 3D-Ansicht ist das Präfix vorhanden.

### 6.6 3D-Ansicht

Siehe Abschnitt 9.

## 7 Empfohlene Optimierungen

### 7.1 Hauptkarte

1. **Bild während der Geste weiterverwenden.** Größter Hebel. Während Pinch, Zoom und
   Schwenken das zuletzt gezeichnete Kartenbild nur verschieben und skalieren
   (CSS-Transform auf dem Canvas) und höchstens alle 150 bis 200 ms sowie am Ende
   scharf neu zeichnen. Damit hängt die Bildrate nicht mehr vom Straßennetz ab.
   Nicht eingebaut, weil Beschriftungen währenddessen mitskalieren und sich das nur auf
   einem echten Gerät beurteilen lässt.
2. **Straßenkacheln als fertige Bilder** je Zoomstufe zwischenspeichern (statt Tausende
   Linien pro Bild neu zu ziehen).
3. **Pins nicht jedes Bild neu aufbauen:** vorhandene SVG-Gruppen verschieben statt
   `innerHTML` neu zu setzen, oder Pins aufs Canvas zeichnen und Treffer rechnen.
4. **Clustering vorab je Zoomstufe** (hierarchisch) statt pro Bild.
5. **Unschärfe hinter fast deckenden Flächen entfernen.** Tasten und Zeitleiste haben
   93 % Deckkraft und zusätzlich `backdrop-filter`; der Effekt ist kaum sichtbar, kostet
   auf dem Gerät aber bei jedem Kartenbild. Ebenso die Körnung mit `mix-blend-mode`
   über dem ganzen Bildschirm. Beides auf dem iPhone ausprobieren.
6. **`index.html` entschlacken.** Rund 130 KB sind Texte der Weltraumkarte, dazu
   Kult-Orte, fiktive Orte und Icons. Als JSON nachladen, wenn die jeweilige Seite
   geöffnet wird; der erste Bildaufbau wird schneller.

### 7.2 Weltraumkarte

1. **Jedes Bild zeichnet das ganze SVG neu** (rund 9.500 Elemente, 582 Texte, 307
   Masken, 135 Verläufe). Im Test 130 bis 320 ms pro Bild. Abhilfe: Canvas mit
   vorgerenderten Planeten, oder mindestens Systeme außerhalb des Bildes ausblenden und
   Beschriftungen bei kleinem Maßstab weglassen.
2. Zeigerbewegungen werden nicht auf ein Bild pro Frame zusammengefasst; ein Pinch
   löst zwei Neuberechnungen je Bild aus.
3. Ab Maßstab 1,66 werden bei jedem Aufruf 44 Gruppen und 44 Beschriftungen der
   Erdorbit-Zone neu gesetzt, auch beim reinen Schwenken.
4. Ebenen per CSS-Klasse umschalten statt die Karte (724 KB HTML, alle Texturen) neu
   zu bauen.
5. **Treffergröße auf dem Handy:** In der Gesamtansicht sind Körper rund 5 px groß und
   praktisch nicht antippbar. Beim Tippen den nächsten Körper im Umkreis von etwa 24 px
   wählen.
6. Gesten-Code mit der Hauptkarte teilen (weiches Zoomen, Nachgleiten, Abbruch).

## 8 Ideen für Erweiterungen

### Naheliegend, wenig Aufwand

- **Einstellungen merken** (letzte Stadt, Ebenen, Kartenmodus) – die Schlüssel werden
  schon geschrieben, es fehlt nur das Lesen. Als Option „Ansicht merken".
- **Abspielen der Zeitleiste** wieder einblenden, mit Fortschrittsring (das CSS dafür
  ist schon da).
- **Löschen rückgängig machen** über die Hinweis-Blase statt Bestätigungsdialog.
- **Teilbare Links:** Stadt, Pin und Ausschnitt in der Adresse (`#nyc/pin/…`); damit
  funktioniert auch die Zurück-Taste des Browsers.
- **Zufälliger Drehort** als Knopf.

### Mehr Nutzen unterwegs

- **„In meiner Nähe":** Standort anzeigen, nächste Drehorte mit Entfernung, Route in
  der Karten-App (der Google-Maps-Link existiert schon).
- **Besucht-Status und eigene Notizen** je Pin, Statistik „x von y besucht".
- **Film-Ansicht:** alle Orte eines Titels hervorheben und verbinden, als Tour.
- **Offline-Modus** mit Service Worker (App, Umrisse, Straßennetz der zuletzt
  geöffneten Stadt).
- **Fotos:** eigenes Bild neben dem Szenenbild („damals / heute").

### Daten

- **Export als GeoJSON / KML / GPX** für Google My Maps und Navigationsgeräte.
- **Import aus Letterboxd-Listen oder CSV.**
- **Zusammenführen je Eintrag** beim Speichern statt ganzer Karte (löst 6.2).
- **Franchises, Regie, Genre** aus TMDB-IDs statt fest verdrahteter Titelmuster;
  Filter danach; Link „Wo streamen?".
- **Weitere Städte** über ein Skript, das Umrisse und Straßennetz im vorhandenen
  Format erzeugt.

### Darstellung

- **Dichtekarte** als Alternative zu Clustern.
- **Suche:** unscharfe Treffer, letzte Suchen, Filter Film / Serie / Spiel, Pfeiltasten.
- **Englische Oberfläche** (alle Texte sind fest auf Deutsch).
- **Weltraumkarte:** letzte Ansicht merken, Körper per Tastatur erreichbar.

## 9 3D-Ansicht (`sp3d.js`)

Getestet mit Three.js aus npm in Headless-Chromium (Software-WebGL). Der Code läuft ohne
Fehler mit r128 bis r160. Er setzt keinen Farbraum und rechnet mit der alten
Farbbehandlung; ab r152 dürften die Farben dunkler ausfallen (nicht bildlich verglichen).
Kantenglättung des Zwischenbilds gibt es erst ab r138. **Empfohlen: r138 bis r151.**
r160 ist die letzte Version, die `build/three.min.js` noch mitliefert.

### Offene Fehler

| Priorität | Punkt | Bemerkung |
|---|---|---|
| hoch | **Neuaufbau gibt nichts frei** | Jedes Umschalten von Filmen / Serien / Spielen baut die Szene neu, ohne die alte zu entsorgen: 406 → 772 → 1.167 → 1.533 → 1.928 Geometrien nach vier Wechseln. Verfolgtes Objekt, Auswahl und laufender Rundflug zeigen danach auf tote Objekte, alle Körper springen auf ihre Startposition |
| mittel | Systemfilter veraltet, wenn das gefilterte System durch einen Ebenenwechsel verschwindet | Anzeige nennt weiter z. B. „Halcyon", obwohl alle Systeme sichtbar sind |
| mittel | Suche und Verzeichnis ignorieren den Systemfilter | Kamera fliegt zu einem ausgeblendeten Körper und landet im Leeren |
| mittel | **Streifen der Gasriesen zerfließen mit der Laufzeit der Seite** | Die Verschiebung wächst mit der Zeit seit dem Laden; nach rund einer Stunde ist Jupiter nur noch feines Streifenmuster ohne Wirbel und roten Fleck. Zeit begrenzen oder umlaufen lassen |
| mittel | Sonne und Licht stehen still, der zugehörige Stern-Körper kreist | Bei Pandora (Alpha Centauri A), Ferne Welten (Tau Ceti) und Spielewelten (Atlas) wandern Leuchten und Beschriftung von der gezeichneten Sonne weg, bei Pandora rund 146 Einheiten pro Minute |
| mittel | Pinch beendet immer das Verfolgen eines Körpers | Auf dem iPhone: ISS antippen, hineinzoomen, der Körper wandert aus dem Bild. Das Mausrad behält das Verfolgen |
| niedrig | Zoomgrenze (15) liegt über dem Anflugabstand (8) | Bei 42 kleinen Körpern (Phobos, Deimos, Apollo 11 …) wirft die erste Zoomgeste die Kamera zurück |
| niedrig | Schwenken und Flugmodus haben keine Grenzen | Mit Turbo ist man in etwa 10 s außerhalb von Sternenhülle und Himmel |
| niedrig | Abgeschaltetes Leuchten (Bloom) kommt nie zurück | Die Messung der Bildzeit enthält auch die Texturberechnung; ein langsamer Moment kann den Effekt für die ganze Sitzung abschalten (nicht nachgestellt) |
| niedrig | Moduswechsel setzt Joystick und gehaltene Tasten nicht zurück | Mögliches Weiterdriften beim nächsten „Fliegen" (nicht nachgestellt) |
| niedrig, ungeprüft | Verlust des WebGL-Kontexts (iOS im Hintergrund) | Die Spiegelungen der Schiffe werden danach nicht neu erzeugt |
| niedrig | Kleinigkeiten | Schweif der Flugobjekte beginnt als langer gerader Strich; ein ruhender zweiter Finger nach einem Zug zählt als Tippen |

### Performance

- **Der Aufbau blockiert die Seite.** Im Test dauerte das erste Öffnen 24 s am Stück,
  jeder Neuaufbau 6 bis 8 s (auf einem Gerät mit Grafikchip kürzer, die Ursache bleibt):
  304 Texturen und 124 Schiffe werden in einem Rutsch erzeugt.
- **Keine Abstufung nach Entfernung.** Die Übersicht zeichnet rund 1.700 Aufrufe und
  3,1 Millionen Dreiecke pro Bild; auch Planeten, die kleiner als ein Pixel sind, mit
  voller Kugel, Atmosphäre und Wolken.
- **Texturspeicher wächst unbegrenzt.** Jeder angeflogene Planet bekommt eine Textur mit
  1024 × 512 oder 2048 × 1024 Punkten, die nie freigegeben wird; der Rundflug besucht
  alle. Auf dem iPhone droht die Speichergrenze für Canvas-Flächen (ungeprüft).
- **Kein Abbau** beim Verlassen der 3D-Ansicht; doppelte Kantenglättung (Canvas und
  Zwischenbild).

### Empfehlungen

1. Szene einmal bauen und Ebenen über Sichtbarkeit schalten. Das beseitigt den
   Speicherverlust, den veralteten Filter und die Wartezeit.
2. Texturen in Häppchen oder in einem Worker erzeugen, Schiffsgeometrie je Typ und
   Farbe wiederverwenden.
3. Nach Entfernung abstufen (nur Leuchtpunkt unter 1 px, einfache Kugel unter etwa
   20 px) und hochauflösende Texturen nach Gebrauch freigeben.
4. Nur zeichnen, wenn sich etwas ändert; bei verdecktem Tab pausieren.
5. Stern-Körper das Licht führen lassen oder von der Bewegung ausnehmen.

## 10 Geänderte Stellen


| Bereich | Funktionen |
|---|---|
| Ansicht und Animation | `fitTarget`, `fitView`, `fitSmooth`, `pushOut`, `zoomAt`, `render`, `apply`, `runAnim`, `stopAnim`, `zoomSmooth`, `animView`, `glide`, `flyTo`, `crossfade`, `leaveCity`, `setCity` |
| Zeiger | `pointerdown` / `pointermove` / `endPtr`, `fling`, Mausrad, Doppelklick, Tasten + / − / Einpassen |
| Zeichnen | `drawBase` (Länder-Auswahl, Linienenden, Nebenstraßen), `applyGeom`, `loadGeo`, `loadStreets`, `pinLayout` (Gradschleife), `refreshTimeline0` (Histogramm) |
| Daten | `safeUrl`, `openDetail`, `openFicFilm`, Formular (`openForm`), Import und Liste (`openList`), `save`, `goLoc`, Zurücksetzen |
| Weltraum | Positionen von drei Körpern, `SPGAME`, `buildSpace`, `fitSpace`, `goEarth`, `goSpace`, Zeiger und Größenänderung, `open3D`, `kindsChanged` |
| CSS | `#base-fade`, `menu-in`, `page-in`, Histogramm-Übergang, `prefers-reduced-motion` |
| `sp3d.js` | Fehlermeldung in `open3D`, Tastatur-Handler in `bind3D`, `search3D`, Sichtweite der Kamera |
