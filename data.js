// Gemeinsame Daten-Logik für App (js/app.js) und Admin-Bereich (js/admin.js):
// Grunddaten-Orte zusammenführen (ohne Doppelungen) und Events vereinheitlichen.
(function () {
  // Rangfolge bei Doppelungen: selbst geprüft (CURATED) > Stadt Wien (OFFICIAL, Stadtplan-Daten) > OpenStreetMap
  const normName = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
  const distM = (a, b) => Math.hypot((a.lat - b.lat) * 111320, (a.lon - b.lon) * 74400);
  const sameKind = (a, b) => a.category === b.category && (a.sub || '') === (b.sub || '');
  const namesMatch = (a, b) => { const x = normName(a.name), y = normName(b.name); return x && y && (x.includes(y) || y.includes(x)); };
  // ohne Namensgleichheit nur bei Dingen zusammenfassen, die an einem Punkt praktisch nur einmal vorkommen
  const PROX_M = { 'fahrrad-station': 40, 'einkaufen-markt': 150 };
  const isDupOf = (lo, hi) => sameKind(lo, hi) && (namesMatch(lo, hi) ? distM(lo, hi) < 200 : distM(lo, hi) < (PROX_M[lo.sub] || 0));
  function dedupe(lower, higher) {
    const byKind = {};
    higher.forEach(h => { const k = h.category + '/' + (h.sub || ''); (byKind[k] = byKind[k] || []).push(h); });
    return lower.filter(o => !(byKind[o.category + '/' + (o.sub || '')] || []).some(h => isDupOf(o, h)));
  }

  // extra = Orte, die wie selbst geprüfte zählen (neue Orte aus der Datenbank)
  function mergePlaces(osm, extra = []) {
    const cur = [...extra, ...(window.CURATED_PLACES || [])];
    const official = dedupe(window.OFFICIAL_PLACES || [], cur);
    return [...cur, ...official, ...dedupe(osm || [], [...cur, ...official])];
  }

  // Herkunft eines Ortes/Events (für Admin-Tabellen)
  function sourceOf(x) {
    const id = String(x.id || '');
    if (id.startsWith('db-')) return 'db';
    if (id.startsWith('osm-')) return 'osm';
    if (x.official || id.startsWith('wien-')) return 'wien';
    return 'kuratiert';
  }

  // Prüft und vereinheitlicht ein Event (data/events.json oder Datenbank); ungültige → null
  function normalizeEvent(e) {
    if (!e || !e.id || !e.title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(e.start || '')) return null;
    const start = e.start.slice(0, 16);
    let end = (e.end || '').slice(0, 16);
    const noEnd = !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(end) || end < start;
    if (noEnd) end = start.slice(0, 11) + (e.allDay ? '23:59' : start.slice(11));
    return {
      ...e, start, end, noEnd,
      category: window.CAT_BY_ID[e.category] ? e.category : 'sonstiges',
      tags: Array.isArray(e.tags) ? e.tags.map(x => String(x).replace(/^#/, '').toLowerCase()).filter(Boolean) : [],
      lat: Number.isFinite(+e.lat) && e.lat !== null && e.lat !== '' ? +e.lat : null,
      lon: Number.isFinite(+e.lon) && e.lon !== null && e.lon !== '' ? +e.lon : null,
      place: e.place || e.address || '',
      demo: false,
    };
  }

  // Events vom Event-Scout (data/events.json); [] wenn keine da
  async function loadScoutEvents() {
    try {
      const res = await fetch('data/events.json', { cache: 'no-cache' });
      if (!res.ok) return [];
      const json = await res.json();
      return (json.events || []).map(normalizeEvent).filter(Boolean);
    } catch (err) { console.warn('events.json', err); return []; }
  }

  window.AbleData = { mergePlaces, sourceOf, normalizeEvent, loadScoutEvents };
})();
