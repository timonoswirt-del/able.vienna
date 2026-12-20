# able – nachhaltiges Wien

Web-App (mobil-first) mit allen nachhaltigen Orten, Organisationen und Events in Wien, basierend auf OpenStreetMap.
Startanimation: **able** → sustain**able** → renew**able** → repair**able** → do**able**.

## Starten

```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```

Dann http://localhost:8080 öffnen. (Kein Build-Schritt, kein Node/Python nötig.)

## Reiter

1. **Karte** – OSM-Karte (Leaflet), Suche über Orte, Events und Adressen (Nominatim), Filter nach den 15 Kategorien, Events der nächsten 7 Tage als 📅-Marker.
2. **Kalender** – „Heute ist …“ mit den heutigen Events, Monatsansicht mit farbigen Punkten pro Kategorie, Tagesliste, Sprung auf die Karte.
3. **Profil** – Profil erstellen/bearbeiten (E-Mail, Name, optional Bild + Biografie), „Meine Orte“ (♥ Favoriten + eigene Listen), Sprache (Deutsch/Englisch).
   Profil und gespeicherte Daten liegen vorerst nur lokal im Browser (`js/account.js`); für einen echten Login wird nur diese Datei ausgetauscht.

## Kartenhintergrund

OpenFreeMap (kostenlos, ohne Schlüssel), Stil „Liberty“ über MapLibre GL, Farben in `googleish()` in `js/app.js` an Google Maps angelehnt.
Ohne WebGL oder wenn der Stil nicht lädt, nimmt die App die klassischen OSM-Kacheln.

## Als App installieren (PWA)

`manifest.webmanifest` + `icons/` + `sw.js` machen able. installierbar („Zum Home-Bildschirm“, startet im Vollbild).
Der Service Worker lädt eigene Dateien immer zuerst aus dem Netz und nutzt den Zwischenspeicher nur ohne Verbindung.
Neue Datendateien in `CORE` in `sw.js` ergänzen; Icons neu erzeugen geht mit System.Drawing (Farben `#1d1d1b` / `#d4f06a`).

## Sprachen

- Oberflächentexte: `js/i18n.js` (Deutsch + Englisch, `t('schlüssel')`).
- Inhalte: `data/en-places.js` (Beschreibungen kuratierter Orte), Felder `*_en` in `data/events.json`, `data/en-tags.js` (Stichwörter), `name_en` in `js/categories.js`. Eigennamen bleiben im Original.

## Daten

| Datei | Inhalt |
|---|---|
| `js/osm.js` | Live-Abfrage der Overpass-API + Zuordnung OSM-Tags → Kategorien (24 h Cache) |
| `data/osm-snapshot.js` | Mitgelieferte OSM-Kopie als Fallback, erzeugt mit `tools/osm-snapshot.ps1` |
| `data/orte.js` | Eigene, kuratierte Orte/Organisationen, die nicht (eindeutig) in OSM stehen |
| `data/vereine.js` | Recherchierte Vereine/NGOs/Initiativen, Adresse jeweils auf eigener Website geprüft (Feld `source`) |
| `data/restaurants.js` | Einzeln geprüfte vegane/vegetarische/Bio-Lokale (Feld `source` = Beleg). Lokale werden bewusst **nicht** live aus OSM übernommen |
| `data/stadt-wien.js` | Offene Daten der Stadt Wien (wie im Stadtplan): Radservice, Märkte, Gebietsbetreuungen, Sozialmärkte, Trinkbrunnen, WLAN. Neu erzeugen mit `tools/stadt-wien.ps1`. Lizenz CC BY 4.0 – Quellenangabe „Stadt Wien – data.wien.gv.at“ |

Rangfolge bei Doppelungen auf der Karte: selbst geprüft > Stadt Wien > OpenStreetMap.
| `data/events.json` | **Echte Events**, gepflegt vom täglichen Event-Scout. Solange sie leer ist, zeigt die App die Demo-Events |
| `data/events.js` | Demo-Events (relativ zu heute generiert) |
| `data/scout-log.md` | Protokoll der Event-Scout-Läufe |
| `js/categories.js` | Kategorien, Farben, Icons, Bezirke |

OSM-Kopie aktualisieren (wenn die Overpass-Server erreichbar sind):

```powershell
powershell -ExecutionPolicy Bypass -File tools\osm-snapshot.ps1
```

## Event-Scout (täglich 08:00)

Eine geplante Claude-Aufgabe („able. Event-Scout (Wien)“, in der Seitenleiste unter *Scheduled*) durchsucht jeden Morgen
flohmarkt.at und weitere Eventseiten nach neuen Events in Wien und pflegt `data/events.json`.

- Anleitung (Quellen, Themen, Format, Regeln): `tools/event-scout.md`. Hier anpassen, die Aufgabe liest sie bei jedem Lauf neu.
- Prüfskript: `powershell -ExecutionPolicy Bypass -File tools\check-events.ps1`
- Läuft nur, wenn die Claude-App offen und der Computer wach ist. Sonst holt sie den Lauf beim nächsten Start nach.

## Noch Prototyp

- Inserate und Vorschläge werden nur im Browser (localStorage) gespeichert – für echtes Teilen braucht es ein Backend mit Accounts und Nachrichten.
- Events sind Beispieldaten.
