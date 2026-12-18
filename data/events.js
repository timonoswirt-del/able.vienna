// DEMO-Events, damit Kalender und Karte etwas zeigen.
// Sie werden relativ zum heutigen Datum erzeugt und sind als "Demo" markiert.
// Später durch echte Events ersetzen (z. B. aus einer Datenbank oder einem Redaktions-Backend).
//
// Format eines echten Events:
// {
//   id: 'eindeutig',
//   title: 'Name des Events',
//   category: 'reparaturen',                 // id aus js/categories.js
//   tags: ['reparieren', 'elektronik'],      // Stichwörter (ohne #), danach kann im Kalender gefiltert werden
//   start: '2026-12-11T18:00', end: '2026-12-11T21:00',
//   place: 'Ort', address: 'Straße 1, 1010 Wien', lat, lon,
//   description: 'Beschreibungstext …',
//   registration: { url: 'https://…' },      // weglassen, wenn keine Anmeldung nötig; url darf (noch) leer sein
//   contact: { name: 'Veranstalter', email: '…', phone: '…', website: 'https://…' },
//   demo: false
// }
(function () {
  const spots = [
    { place: 'Karlsplatz',            address: 'Karlsplatz, 1040 Wien',            lat: 48.2003, lon: 16.3697 },
    { place: 'Yppenplatz',            address: 'Yppenplatz, 1160 Wien',            lat: 48.2116, lon: 16.3376 },
    { place: 'Rathausplatz',          address: 'Rathausplatz, 1010 Wien',          lat: 48.2105, lon: 16.3580 },
    { place: 'Naschmarkt',            address: 'Naschmarkt, 1060 Wien',            lat: 48.1985, lon: 16.3625 },
    { place: 'Augarten',              address: 'Obere Augartenstraße 1, 1020 Wien', lat: 48.2240, lon: 16.3740 },
    { place: 'Praterstern',           address: 'Praterstern, 1020 Wien',           lat: 48.2185, lon: 16.3925 },
    { place: 'Reumannplatz',          address: 'Reumannplatz, 1100 Wien',          lat: 48.1745, lon: 16.3780 },
    { place: 'Am Spitz, Floridsdorf', address: 'Am Spitz, 1210 Wien',              lat: 48.2565, lon: 16.3995 },
    { place: 'Seestadt Aspern',       address: 'Maria-Tusch-Straße, 1220 Wien',    lat: 48.2245, lon: 16.5060 },
    { place: 'Schwedenplatz',         address: 'Schwedenplatz, 1010 Wien',         lat: 48.2118, lon: 16.3779 },
  ];
  const templates = [
    { title: 'Repair Café', category: 'reparaturen', time: '15:00', dur: 3, reg: false,
      tags: ['reparieren', 'elektronik', 'gratis', 'community'],
      desc: 'Kaputter Toaster, wackeliger Stuhl oder Loch in der Jacke? Ehrenamtliche Reparatur-Profis helfen dir, deine Sachen selbst wieder flott zu machen. Einfach vorbeikommen, Kaffee gibt’s auch.' },
    { title: 'Kleidertausch-Party', category: 'secondhand', time: '18:00', dur: 3, reg: false,
      tags: ['tauschen', 'kleidung', 'secondhand', 'party'],
      desc: 'Bring bis zu 10 gut erhaltene Kleidungsstücke mit und nimm mit, was dir gefällt. Mit DJ, Snacks und Upcycling-Ecke.' },
    { title: 'Bauernmarkt', category: 'einkaufen', time: '08:00', dur: 5, reg: false,
      tags: ['regional', 'bio', 'einkaufen', 'saisonal'],
      desc: 'Frisches Obst und Gemüse, Käse, Brot und Eier direkt von Höfen aus Wien und Umgebung. Nimm am besten eigene Taschen und Behälter mit.' },
    { title: 'Fahrrad-Selbsthilfe-Werkstatt', category: 'fahrrad', time: '16:00', dur: 3, reg: false,
      tags: ['fahrrad', 'reparieren', 'diy', 'gratis'],
      desc: 'Werkzeug, Ersatzteile und Tipps: Hier reparierst du dein Rad selbst – mit Unterstützung von erfahrenen Schrauber:innen.' },
    { title: 'Upcycling-Werkstatt', category: 'upcycling', time: '17:00', dur: 2, reg: true,
      tags: ['upcycling', 'diy', 'workshop', 'kreativ'],
      desc: 'Aus alten Planen, Stoffresten und Verpackungen entstehen Taschen, Deko und mehr. Material ist vorhanden, eigene Sachen dürfen gern mitgebracht werden. Begrenzte Plätze.' },
    { title: 'Kinder-Flohmarkt', category: 'secondhand', time: '10:00', dur: 4, reg: false,
      tags: ['kinder', 'secondhand', 'familie', 'flohmarkt'],
      desc: 'Spielzeug, Bücher und Kinderkleidung aus zweiter Hand. Kinder verkaufen selbst – Tische können vor Ort reserviert werden.' },
    { title: 'Energiespar-Beratung', category: 'beratung', time: '14:00', dur: 2, reg: true,
      tags: ['energie', 'beratung', 'wohnen', 'gratis'],
      desc: 'Wie spare ich Strom und Heizkosten in meiner Wohnung? Kostenlose Kurzberatung mit praktischen Tipps zum Mitnehmen. Bitte vorher anmelden.' },
    { title: 'Fair-Trade-Verkostung', category: 'fairtrade', time: '17:30', dur: 2, reg: false,
      tags: ['fairtrade', 'kaffee', 'schokolade', 'verkostung'],
      desc: 'Kaffee, Schokolade und Tee aus fairem Handel probieren und mehr über die Produzent:innen erfahren.' },
    { title: 'Zero-Waste-Kochkurs', category: 'einkaufen', time: '18:30', dur: 2, reg: true,
      tags: ['zerowaste', 'kochen', 'workshop', 'vegan'],
      desc: 'Wir kochen ein ganzes Menü aus Resten und krummem Gemüse und zeigen, wie du Lebensmittelverschwendung zu Hause vermeidest.' },
    { title: 'Saatgut-Tauschbörse', category: 'haushalt', time: '11:00', dur: 3, reg: false,
      tags: ['garten', 'tauschen', 'pflanzen', 'community'],
      desc: 'Samen, Ableger und Jungpflanzen tauschen – vom Balkon bis zum Gemeinschaftsgarten. Auch ohne eigenes Saatgut willkommen.' },
    { title: 'Naturkosmetik selber machen', category: 'sonstiges', time: '19:00', dur: 2, reg: true,
      tags: ['diy', 'kosmetik', 'zerowaste', 'workshop'],
      desc: 'Deo, Lippenbalsam und festes Shampoo aus wenigen natürlichen Zutaten – ohne Plastikverpackung. Alle Materialien inklusive.' },
    { title: 'Second-Hand-Bücherflohmarkt', category: 'secondhand', time: '13:00', dur: 4, reg: false,
      tags: ['secondhand', 'bücher', 'flohmarkt', 'tauschen'],
      desc: 'Stöbern, kaufen, tauschen: Tausende gebrauchte Bücher für kleines Geld. Eigene Bücher können abgegeben werden.' },
  ];

  const pad = n => String(n).padStart(2, '0');
  const iso = (d, hhmm) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${hhmm}`;
  const addHours = (hhmm, h) => { const [H, M] = hhmm.split(':').map(Number); return `${pad(Math.min(23, H + h))}:${pad(M)}`; };

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const events = [];
  let n = 0;
  // Deterministisch verteilt: ca. 1–2 Events pro Tag, von vor 14 Tagen bis in 45 Tagen
  for (let offset = -14; offset <= 45; offset++) {
    const count = offset === 0 ? 3 : (offset * 7 + 3) % 3 === 0 ? 2 : (offset % 4 === 0 ? 0 : 1);
    for (let i = 0; i < count; i++) {
      const t = templates[(n * 5 + offset + 20) % templates.length];
      const s = spots[(n * 3 + i) % spots.length];
      const d = new Date(today); d.setDate(d.getDate() + offset);
      events.push({
        id: 'demo-' + n,
        title: t.title,
        category: t.category,
        tags: t.tags,
        start: iso(d, t.time),
        end: iso(d, addHours(t.time, t.dur)),
        place: s.place,
        address: s.address,
        lat: s.lat + ((n % 5) - 2) * 0.0008,
        lon: s.lon + ((n % 7) - 3) * 0.0008,
        description: t.desc,
        registration: t.reg ? { url: '' } : null, // Anmelde-Link folgt
        contact: { name: 'Demo-Veranstalter:in', email: 'hallo@example.org', phone: '+43 1 000 00 00' },
        demo: true,
      });
      n++;
    }
  }
  window.EVENTS = events;
})();
