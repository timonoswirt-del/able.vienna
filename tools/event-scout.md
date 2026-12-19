# able. Event-Scout – Anleitung

Du suchst im Web nach **neuen Events in Wien** und trägst sie in `data/events.json` der App *able.* ein.
Projektordner: `C:\Users\TimonOswirttbwresear\projects_TO\wien-nachhaltig`

## 1. Welche Events?

Nur Events, die **in Wien** stattfinden (Stadtgebiet, PLZ 1010–1230) und **heute bis in 60 Tagen** liegen.
Online-only-Events nur, wenn eine Wiener Organisation sie veranstaltet (dann `address: "Online"`, `lat`/`lon`: `null`).

Themen:
- Nachhaltigkeit: Flohmärkte, Tauschmärkte, Kleidertausch, Repair Cafés, Upcycling, Zero Waste, Bauernmärkte, Foodsharing, Gemeinschaftsgärten, Fahrrad
- Klima und Umwelt: Klimademos, Aktionen, Vorträge, Exkursionen
- Gender und Gleichstellung: Vorträge, Diskussionen, Workshops, Demos, z. B. rund um den 8. März
- Innovation und Soziales: Social-Impact-Events, Hackathons, Meetups mit Nachhaltigkeitsbezug
- Vereine und Nachbarschaft: Vereinstreffen, Nachbarschaftstreffen, Grätzlfeste, Stadtteilarbeit
- Formate: Demos, Vorträge, Lesungen, Diskussionsabende, Workshops, Filmabende, Märkte

**Nicht** aufnehmen:
- rein kommerzielle Verkaufsveranstaltungen ohne Nachhaltigkeitsbezug
- Parteiwahlkampf-Veranstaltungen
- private Kleinanzeigen und Inserate von Privatpersonen
- Events ohne klares Datum
- Events, deren Seite sich nicht öffnen lässt

## 2. Quellen

**Arbeite zuerst die Kalender direkt ab.** Die Websuche liefert für künftige Termine meist Treffer aus dem Vorjahr und dient nur zur Ergänzung.

### Getestet und ergiebig (Stand 14.12.2026)

| Quelle | URL | Hinweis |
|---|---|---|
| flohmarkt.at | `https://www.flohmarkt.at/flohmaerkte/wien` – weitere Seiten `/15`, `/30`, `/45` … | Detailseiten vollständig. Nur Flohmärkte von Organisationen, Vereinen, Pfarren und Märkte, keine Privatpersonen |
| Repair Team Wien | `https://repairteam-wien.at/?post_type=tribe_events` | Repair Cafés |
| Reparaturnetzwerk Wien | `https://www.reparaturnetzwerk.at/veranstaltungen/` | Übersicht mit Links, auf der Originalseite prüfen |
| die umweltberatung | `https://www.umweltberatung.at/` → Veranstaltungen | |
| GB* Gebietsbetreuung | `https://www.gbstern.at/termine/monat/JJJJMM/` (z. B. `202701`) | Nachbarschaft, Workshops, Beratung |
| Stadt Wien | `https://www.wien.gv.at/veranstaltungen/` | Detailseiten gut, Übersicht ohne Filter – Treffer über Websuche mit `site:wien.gv.at/veranstaltungen` |
| Wiener Vorlesungen | `https://vorlesungen.wien.gv.at/` | Vorträge, Diskussionen |
| zeit.diebin.at | `https://zeit.diebin.at/upcoming` | Wiener Terminkalender (Demos, Diskussionen, Soli-Events) mit Veranstalterangabe |
| Frauenhetz | `https://frauenhetz.jetzt/` | Gender, feministische Vorträge |
| Brunnenpassage | `https://www.brunnenpassage.at/` | Kultur, Lesungen, Soziales |
| Wiener Wäsch | `https://wienerwaesch.info/` | Kleidertausch |
| Werkimpuls | `https://werkimpuls.at/` | Werkcafé, DIY |
| Lokale Agenda 21 | einzelne Termine unter `https://la21.wien/termin/…` | Die Terminliste ist JavaScript, Termine findest du über die Startseite oder Websuche |

### Nicht abrufbar – nicht versuchen, nur über die Websuche oder Spiegelseiten

- **403 blockiert:** vhs.at, buechereien.wien.gv.at, wienfuerfrauen.at. Repair Cafés in Volkshochschulen findest du oft über das Repair Team.
- **Nur per JavaScript geladen:** la21.wien/termine, radfahreninwien.at/termine
- **404 bzw. leer:** suedwind.at/veranstaltungen, global2000.at/termine, repaircafes.at

### Täglich ergänzen

Probiere 2–3 neue Quellen oder Suchanfragen aus, z. B.:
- „Klimademo Wien“, „Fridays for Future Wien Termine“, „Critical Mass Wien“
- „Lesung Wien Klima“, „Diskussionsabend Wien“, „Frauen*tag Wien“
- WUK, Impact Hub Vienna, Meetup oder Eventbrite mit dem jeweiligen Thema

Neue Quellen, die funktionieren, notierst du im Log mit URL. Diese Anleitung selbst änderst du nicht, die Tabelle wird von Hand gepflegt.

### Regeln für das Abrufen

- `robots.txt` respektieren.
- Pro Website höchstens etwa 30 Seiten abrufen (flohmarkt.at: Liste plus Detailseiten).
- Keine Logins, keine Formulare, keine Cookie-Banner akzeptieren.
- Nur öffentlich sichtbare Informationen verwenden.

## 3. Prüfen, bevor du einträgst

- Jedes Event **auf der Originalseite prüfen**: Datum, Uhrzeit und Ort müssen dort stehen. **Nichts erfinden.** Fehlt die Uhrzeit, `"allDay": true` setzen und für `start` `T00:00` verwenden.
- **Duplikate vermeiden:** Gleicher Titel (sinngemäß), gleiches Datum und gleicher Ort bedeuten dasselbe Event. Ist es schon drin, nur aktualisieren.
- **Beschreibung selbst schreiben:** 2–4 Sätze auf Deutsch, eigene Worte, kein Kopieren von Texten.
- **Kontakt:** nur öffentliche Kontaktdaten des Veranstalters: Organisation, allgemeine E-Mail wie `office@…` oder `info@…`, Telefonnummer und Website. **Keine** Namen, persönlichen E-Mail-Adressen (`vorname.nachname@…`) oder Handynummern von Einzelpersonen. Gibt es nur solche, trägst du nur den Organisationsnamen ein. Ist der einzige Kontakt eine Privatperson ohne Organisation, nimmst du das Event nicht auf.
- **Daten aus zwei Seiten:** Nennt die Eventseite nur den Bezirk und die genaue Adresse steht auf einer anderen Seite desselben Veranstalters (z. B. Kontaktseite), darfst du beide zusammen verwenden. `source.url` ist dann die Eventseite.
- **Widersprüche:** Stimmen Angaben nicht überein (z. B. Uhrzeit auf Liste und Detailseite verschieden), nimmst du das Event nicht auf.
- **Wiederkehrende Termine und Serien** (wöchentliche Treffen, Kursreihen, Flohmarkt jeden Sonntag): Jeden Termin im 60-Tage-Fenster trägst du als **eigenes Event** mit eigener `id` ein, höchstens 4 pro Serie (die nächsten). Weitere Termine erwähnst du in der Beschreibung.
- **Mehrtägige Events** (z. B. Markt Di–Do): ein Event mit `start` am ersten und `end` am letzten Tag. Öffnungszeiten pro Tag kommen in die Beschreibung. Die App zeigt es an jedem Tag.
- **Ausstellungen und andere Langläufer** (länger als 7 Tage): ein Event mit `"allDay": true` sowie `start` und `end` am ersten bzw. letzten Tag. Nur aufnehmen, wenn das Thema passt (Umwelt, Klima, Gender, Soziales). Die App zeigt sie gesammelt unter „läuft gerade“.

## 4. Format in `data/events.json`

```json
{
  "updated": "2026-12-15T08:05:00+01:00",
  "events": [
    {
      "id": "2026-12-19-repair-cafe-neubau",
      "title": "Repair Café Neubau",
      "title_en": "Repair Café Neubau",
      "type": "Repair Café",
      "type_en": "Repair Café",
      "category": "reparaturen",
      "tags": ["reparieren", "elektronik", "gratis", "community"],
      "start": "2026-12-19T15:00",
      "end": "2026-12-19T18:00",
      "allDay": false,
      "place": "Name des Veranstaltungsorts",
      "address": "Straße Nr, 1070 Wien",
      "lat": 48.2,
      "lon": 16.35,
      "description": "Eigene Zusammenfassung in 2–4 Sätzen.",
      "description_en": "The same summary in English.",
      "price": "gratis",
      "price_en": "free",
      "registration": { "url": "https://…" },
      "contact": { "name": "Veranstalter", "email": "…", "phone": "…", "website": "https://…" },
      "source": { "name": "Name der Quelle", "url": "https://direkter-link-zum-event" },
      "found": "2026-12-15"
    }
  ]
}
```

Feldregeln:
- `id`: `JJJJ-MM-TT-kurzer-titel` (Kleinbuchstaben, Bindestriche, ohne Umlaute), eindeutig.
- `type`: eins von Flohmarkt, Tauschmarkt, Markt, Repair Café, Workshop, Vortrag, Lesung, Diskussion, Demo, Nachbarschaftstreffen, Vereinstreffen, Fest, Film, Führung, Meetup, Sonstiges.
- `category`: genau eine dieser IDs:
  - `einkaufen` (Märkte, Bioläden, Lebensmittel-Events), `restaurants` (z. B. vegane Kochabende, Food-Festivals), `fahrrad`, `secondhand`, `haushalt`, `fairtrade` (auch faire Mode), `upcycling`, `reparaturen`, `beratung`, `vereine`, `sonstiges`
  - Flohmärkte: `secondhand`. Kleidertausch: `mode`. Vereinstreffen, offene Abende von Initiativen/NGOs: `vereine`. Klima-, Gender- und Demo-Events, Vorträge, Lesungen, Diskussionen und Nachbarschaft: meist `sonstiges`, bei Beratungsangeboten `beratung`.
- `tags`: 3–6 Stichwörter, klein, ohne `#`, ohne Leerzeichen. Bevorzuge diese, damit der Filter übersichtlich bleibt:
  - Themen: `klima`, `umwelt`, `gender`, `feminismus`, `innovation`, `verein`, `nachbarschaft`, `demo`
  - Formate: `vortrag`, `lesung`, `diskussion`, `workshop`, `flohmarkt`, `tauschen`, `secondhand`, `reparieren`, `upcycling`, `zerowaste`, `regional`, `bio`, `fahrrad`, `garten`
  - Zielgruppen und Sonstiges: `familie`, `gratis`, `community`, `kunst`, `film`, `energie`, `mobilität`, `fairtrade`, `kleidung`, `bücher`
  - Neue Stichwörter nur, wenn keines passt.
- `end`: Ist kein Ende bekannt, `null`. Die App zeigt dann „ab 17:00 Uhr“.
- `lat`/`lon`: mit dem fertigen Skript ermitteln, das auch Umlaute und ß richtig überträgt und das Tempo-Limit einhält:
  `powershell -NoProfile -ExecutionPolicy Bypass -File tools\geocode.ps1 -Address "Straße Nr, 1070 Wien"`
  Mehrere Adressen: eine pro Zeile in eine UTF-8-Datei im Scratchpad schreiben und `-InFile <pfad>` übergeben. Keine eigenen Geocode-Skripte schreiben. Bei `null` bleibt das Event ohne Kartenpunkt.
- `registration`: nur angeben, wenn eine Anmeldung nötig oder möglich ist. Ist kein Link bekannt, `"url": ""` eintragen.
- `price`: z. B. `"gratis"`, `"€ 5"`, `"freie Spende"`. Weglassen, wenn unbekannt.
- **Englisch:** Jedes Event bekommt zusätzlich `title_en`, `description_en`, `type_en` und (wenn `price` gesetzt ist) `price_en` – jeweils direkt nach dem deutschen Feld. Natürliche, knappe Übersetzung, nichts dazuerfinden; Eigennamen (Orte, Organisationen, Marken, Straßen, Bezirke) bleiben unverändert. `type_en` z. B.: Flohmarkt → `Flea market`, Workshop → `Workshop`, Vortrag → `Talk`, Nachbarschaftstreffen → `Neighbourhood meetup`, Sonstiges → `Other`; `gratis` → `free`.
- **Neue Stichwörter:** Verwendest du ein Stichwort, das noch nicht in `data/en-tags.js` steht, trägst du es dort mit englischer Bezeichnung ein (klein, 1–3 Wörter, z. B. `"flohmarkt": "flea market"`).
- `source.url`: **Pflicht**. Direkter Link zur Seite, auf der du das Event geprüft hast.
- `found`: Datum, an dem du das Event zuerst gefunden hast. Bei Updates nicht ändern.

## 5. Pflege bei jedem Lauf

1. `data/events.json` lesen.
2. Events löschen, die vor mehr als 7 Tagen geendet haben.
3. Neue Events suchen und hinzufügen. Gute Ausbeute: 10–40 neue Events pro Lauf, Qualität vor Menge.
4. Hat sich bei bestehenden Events etwas geändert (verschoben, abgesagt), aktualisieren. Abgesagte Events entfernen.
5. `updated` auf die aktuelle Zeit setzen und nach `start` sortieren.
6. Datei als UTF-8 ohne BOM speichern, mit 2 Leerzeichen Einrückung.
7. Prüfen: `powershell -NoProfile -ExecutionPolicy Bypass -File tools\check-events.ps1`. Bei **Fehlern** korrigieren, bis es `OK` meldet. **Warnungen** möglichst auch beheben.
8. In `data/scout-log.md` einen neuen Eintrag **ganz oben** einfügen (neueste zuerst): Datum, Anzahl neu, aktualisiert, entfernt, genutzte Quellen, neue funktionierende Quellen und Probleme (z. B. Seite nicht erreichbar).

Ändere **keine anderen Dateien** der App (Ausnahme: neue Stichwörter in `data/en-tags.js`).
