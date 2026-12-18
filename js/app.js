(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('able.' + k)) ?? d; } catch (_) { return d; } },
    set: (k, v) => { try { localStorage.setItem('able.' + k, JSON.stringify(v)); } catch (_) {} },
  };

  const LOCALE = 'de-AT';
  const fmtLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtMonth = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const timeOf = iso => iso.slice(11, 16);
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; }, 2600);
  }

  async function share(title, text, url) {
    url = url || location.href.split('#')[0];
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); } catch (_) { /* abgebrochen */ }
    } else {
      try { await navigator.clipboard.writeText(`${title}\n${text}\n${url}`); toast('In die Zwischenablage kopiert'); }
      catch (_) { toast('Teilen wird hier nicht unterstützt'); }
    }
  }

  /* =========================================================
     Startanimation: able → sustainable, renewable, repairable, doable
     ========================================================= */
  function runSplash() {
    const splash = $('#splash');
    const prefix = $('#splash-prefix');
    const words = ['sustain', 'renew', 'repair', 'do'];
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let finished = false;
    const finish = () => {
      if (finished) return; finished = true;
      splash.classList.add('done');
      setTimeout(() => splash.remove(), 700);
    };
    splash.addEventListener('click', finish);
    if (reduce) { prefix.textContent = ''; setTimeout(finish, 1200); return; }

    const STEP = 750;
    let t = 900; // erst nur "able"
    words.forEach((w, i) => {
      setTimeout(() => {
        if (finished) return;
        if (i === 0) { prefix.classList.add('in'); prefix.textContent = w; requestAnimationFrame(() => prefix.classList.remove('in')); return; }
        prefix.classList.add('out');
        setTimeout(() => {
          prefix.textContent = w;
          prefix.classList.remove('out'); prefix.classList.add('in');
          requestAnimationFrame(() => requestAnimationFrame(() => prefix.classList.remove('in')));
        }, 250);
      }, t);
      t += STEP;
    });
    // nach "doable" Vorsilbe ausblenden → nur "able" bleibt, dann App öffnen
    setTimeout(() => { if (!finished) prefix.classList.add('out'); }, t + 300);
    setTimeout(() => { prefix.textContent = ''; }, t + 550);
    setTimeout(finish, t + 1500);
  }
  runSplash();

  /* =========================================================
     Header / Reiter
     ========================================================= */
  $('#today-label').textContent = fmtShort.format(new Date());

  function showTab(name) {
    $$('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + name));
    $$('.tabbtn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    if (name === 'karte') setTimeout(() => map.invalidateSize(), 0);
    if (name === 'kalender') renderCalendar();
    if (name === 'teilen') renderBoard();
    history.replaceState(null, '', '#' + name);
  }
  $$('.tabbtn').forEach(b => b.addEventListener('click', () => showTab(b.dataset.tab)));

  /* =========================================================
     Daten & Filter
     ========================================================= */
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
  function withCurated(osm) {
    const cur = window.CURATED_PLACES || [];
    const official = dedupe(window.OFFICIAL_PLACES || [], cur);
    return [...cur, ...official, ...dedupe(osm, [...cur, ...official])];
  }
  let places = withCurated([]);
  // Startet mit den Demo-Events; sobald data/events.json echte Events enthält, werden nur diese gezeigt.
  const sortEvents = list => list.slice().sort((a, b) => a.start.localeCompare(b.start));
  let events = sortEvents(window.EVENTS || []);
  let eventsMeta = { real: false, updated: null };

  // Prüft und vereinheitlicht ein Event aus data/events.json; ungültige werden verworfen
  function normalizeEvent(e) {
    if (!e || !e.id || !e.title || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(e.start || '')) return null;
    const start = e.start.slice(0, 16);
    let end = (e.end || '').slice(0, 16);
    const noEnd = !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(end) || end < start;
    if (noEnd) end = start.slice(0, 11) + (e.allDay ? '23:59' : start.slice(11));
    return {
      ...e, start, end, noEnd,
      category: CAT_BY_ID[e.category] ? e.category : 'sonstiges',
      tags: Array.isArray(e.tags) ? e.tags.map(t => String(t).replace(/^#/, '').toLowerCase()).filter(Boolean) : [],
      lat: Number.isFinite(+e.lat) && e.lat !== null && e.lat !== '' ? +e.lat : null,
      lon: Number.isFinite(+e.lon) && e.lon !== null && e.lon !== '' ? +e.lon : null,
      place: e.place || e.address || '',
      demo: false,
    };
  }

  async function loadRealEvents() {
    try {
      const res = await fetch('data/events.json', { cache: 'no-cache' });
      if (!res.ok) return false;
      const json = await res.json();
      const list = (json.events || []).map(normalizeEvent).filter(Boolean);
      if (!list.length) return false;
      events = sortEvents(list);
      eventsMeta = { real: true, updated: json.updated || null };
      return true;
    } catch (err) { console.warn('events.json', err); return false; }
  }
  const allCatIds = CATEGORIES.map(c => c.id);
  // Extras (optIn, z. B. Trinkbrunnen, WLAN) sind standardmäßig aus; "Alle" = alle normalen Kategorien
  const optInIds = CATEGORIES.filter(c => c.optIn).map(c => c.id);
  const baseIds = allCatIds.filter(id => !optInIds.includes(id));
  const activeCats = new Set(store.get('cats', baseIds).filter(id => CAT_BY_ID[id])); // entfernte Kategorien ignorieren
  if (!store.get('optInV1', false)) { optInIds.forEach(id => activeCats.delete(id)); store.set('optInV1', true); } // einmalig: Extras aus
  const isAllBase = () => baseIds.every(id => activeCats.has(id));
  // Neu hinzugekommene Kategorien (z. B. „Vereine“) bei bestehenden Nutzer:innen automatisch einschalten
  const knownCats = store.get('catsKnown', allCatIds.filter(id => id !== 'vereine'));
  baseIds.filter(id => !knownCats.includes(id)).forEach(id => activeCats.add(id));
  store.set('catsKnown', allCatIds);
  const allSubIds = Object.keys(SUB_BY_ID);
  const activeSubs = new Set(store.get('subs', allSubIds).filter(id => SUB_BY_ID[id]));
  // neue Unterkategorien automatisch einschalten
  const knownSubs = store.get('subsKnown', ['fahrrad-station', 'fahrrad-werkstatt', 'fahrrad-handel']);
  allSubIds.filter(id => !knownSubs.includes(id)).forEach(id => activeSubs.add(id));
  store.set('subsKnown', allSubIds);
  if (!activeSubs.size) allSubIds.forEach(id => activeSubs.add(id));
  let showEvents = store.get('showEvents', true);

  // Ort sichtbar? Kategorie aktiv und – falls der Ort eine Unterkategorie hat – auch diese
  const placeVisible = p => activeCats.has(p.category) && (!p.sub || activeSubs.has(p.sub));
  const subsOf = catId => CAT_BY_ID[catId]?.subs || [];
  function resetSubs(catId) { (catId ? subsOf(catId) : Object.values(SUB_BY_ID)).forEach(s => activeSubs.add(s.id)); }
  function toggleSub(id) {
    activeSubs.has(id) ? activeSubs.delete(id) : activeSubs.add(id);
    const parent = SUB_BY_ID[id].parent;
    if (!subsOf(parent).some(s => activeSubs.has(s.id))) resetSubs(parent); // nie alle aus
  }

  function saveFilter() {
    store.set('cats', [...activeCats]);
    store.set('subs', [...activeSubs]);
    store.set('showEvents', showEvents);
    const changed = !isAllBase() || allSubIds.length !== activeSubs.size || optInIds.some(id => activeCats.has(id));
    $('#filter-badge').hidden = !changed;
    $('#filter-badge').textContent = activeCats.size;
  }

  function renderFilterList() {
    const counts = {};
    places.forEach(p => {
      counts[p.category] = (counts[p.category] || 0) + 1;
      if (p.sub) counts[p.sub] = (counts[p.sub] || 0) + 1;
    });
    $('#filter-list').innerHTML = CATEGORIES.map((c, i) => `
      ${c.optIn && !CATEGORIES[i - 1]?.optIn ? '<li class="filter-sep">Extras <small>– viele Punkte, standardmäßig aus</small></li>' : ''}
      <li><label>
        <input type="checkbox" value="${c.id}" ${activeCats.has(c.id) ? 'checked' : ''}>
        <span class="dot" style="background:${c.color}"></span>
        <span class="name">${esc(c.name).replace('/', '/<wbr>')}</span>
        <span class="count">${counts[c.id] || 0}</span>
      </label></li>
      ${c.subs && activeCats.has(c.id) ? `<li class="sub-row">${c.subs.map(s => `
        <label class="sub-check">
          <input type="checkbox" data-sub="${s.id}" ${activeSubs.has(s.id) ? 'checked' : ''}>
          <span class="name">${subIcon(s)} ${esc(s.name)}</span>
          <span class="count">${counts[s.id] || 0}</span>
        </label>`).join('')}</li>` : ''}`).join('');
    renderChips();
  }

  // Pills über der Karte: "Alle" + Events + Kategorien; ist eine Kategorie mit Unterkategorien gewählt, folgen deren Pills
  function renderChips() {
    const all = isAllBase();
    $('#chips').innerHTML =
      `<button class="chip all ${all ? 'on' : ''}" data-chip="all">Alle</button>` +
      `<button class="chip ${showEvents ? 'on' : ''}" data-chip="events">📅 Events</button>` +
      CATEGORIES.map(c => {
        const on = (c.optIn || !all) && activeCats.has(c.id);
        const subChips = on && c.subs
          ? c.subs.map(s => `<button class="chip sub ${activeSubs.has(s.id) && subsOf(c.id).some(x => !activeSubs.has(x.id)) ? 'on' : ''}" data-subchip="${s.id}">${subIcon(s)} ${esc(s.name)}</button>`).join('')
          : '';
        return `<button class="chip ${on ? 'on' : ''}" data-chip="${c.id}">${c.icon} ${esc(c.name)}</button>${subChips}`;
      }).join('');
    // Hat die gewählte Kategorie Unterkategorien, die Pill-Leiste dorthin scrollen, damit man sie sieht
    const withSubs = $('#chips .chip.sub');
    if (withSubs) {
      const parentChip = withSubs.previousElementSibling;
      $('#chips').scrollTo({ left: parentChip.offsetLeft - 12, behavior: 'smooth' });
    }
  }
  $('#chips').addEventListener('click', e => {
    const sb = e.target.closest('[data-subchip]');
    if (sb) {
      const id = sb.dataset.subchip, parent = SUB_BY_ID[id].parent;
      // Sind noch alle Unterkategorien an, zeigt ein Tipp nur diese eine; sonst umschalten
      if (subsOf(parent).every(s => activeSubs.has(s.id))) { subsOf(parent).forEach(s => activeSubs.delete(s.id)); activeSubs.add(id); }
      else toggleSub(id);
      renderFilterList(); applyFilter();
      return;
    }
    const b = e.target.closest('[data-chip]'); if (!b) return;
    const id = b.dataset.chip;
    if (id === 'all') { baseIds.forEach(x => activeCats.add(x)); resetSubs(); }
    else if (id === 'events') { showEvents = !showEvents; $('#show-events').checked = showEvents; }
    else if (optInIds.includes(id)) { activeCats.has(id) ? activeCats.delete(id) : activeCats.add(id); } // Extras: einfach an/aus
    else if (isAllBase()) { baseIds.forEach(x => activeCats.delete(x)); activeCats.add(id); } // aus "Alle" heraus: nur diese
    else {
      activeCats.has(id) ? activeCats.delete(id) : activeCats.add(id);
      if (!baseIds.some(x => activeCats.has(x))) baseIds.forEach(x => activeCats.add(x));
    }
    renderFilterList(); applyFilter();
  });
  $('#filter-list').addEventListener('change', e => {
    if (!e.target.matches('input')) return;
    if (e.target.dataset.sub) toggleSub(e.target.dataset.sub);
    else e.target.checked ? activeCats.add(e.target.value) : activeCats.delete(e.target.value);
    renderFilterList(); applyFilter();
  });
  $('[data-filter-all]').addEventListener('click', () => { baseIds.forEach(id => activeCats.add(id)); resetSubs(); renderFilterList(); applyFilter(); });
  $('[data-filter-none]').addEventListener('click', () => { activeCats.clear(); renderFilterList(); applyFilter(); });
  $('#show-events').checked = showEvents;
  $('#show-events').addEventListener('change', e => { showEvents = e.target.checked; renderChips(); applyFilter(); });
  $('#filter-btn').addEventListener('click', () => {
    const p = $('#filter-panel'); p.hidden = !p.hidden;
    $('#filter-btn').setAttribute('aria-expanded', String(!p.hidden));
  });

  function applyFilter() {
    saveFilter();
    renderMarkers();
    if ($('#tab-kalender').classList.contains('active')) renderCalendar();
  }

  /* =========================================================
     1. KARTE
     ========================================================= */
  const map = L.map('map', { zoomControl: false }).setView([48.2085, 16.3721], 13);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  // Mein Standort (wie bei Google Maps): Start bleibt die Wien-Ansicht, erst ein Tipp auf den Button zoomt zum Standort
  let meDot = null, meRing = null, meWatch = null, meFollow = false;
  const LocateControl = L.Control.extend({
    options: { position: 'bottomright' },
    onAdd() {
      const b = L.DomUtil.create('button', 'locate-btn');
      b.type = 'button'; b.title = 'Mein Standort'; b.setAttribute('aria-label', 'Mein Standort');
      b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';
      L.DomEvent.disableClickPropagation(b);
      L.DomEvent.on(b, 'click', () => locateMe(b));
      return b;
    },
  });
  new LocateControl().addTo(map);

  function showMe(pos) {
    const ll = [pos.coords.latitude, pos.coords.longitude], acc = pos.coords.accuracy || 0;
    if (!meDot) {
      meRing = L.circle(ll, { radius: acc, color: '#1a73e8', weight: 1, fillColor: '#1a73e8', fillOpacity: .12, interactive: false }).addTo(map);
      meDot = L.marker(ll, { icon: L.divIcon({ className: 'me-dot', iconSize: [20, 20] }), interactive: false, zIndexOffset: 1000 }).addTo(map);
    } else { meDot.setLatLng(ll); meRing.setLatLng(ll).setRadius(acc); }
    if (meFollow) { map.setView(ll, Math.max(map.getZoom(), 16)); meFollow = false; }
  }
  function locateMe(btn) {
    if (!('geolocation' in navigator)) { toast('Dein Browser kann den Standort nicht bestimmen'); return; }
    if (meDot) { map.setView(meDot.getLatLng(), Math.max(map.getZoom(), 16)); return; } // schon bekannt → hinspringen
    btn.classList.add('busy'); meFollow = true;
    meWatch = navigator.geolocation.watchPosition(
      pos => { btn.classList.remove('busy'); btn.classList.add('on'); showMe(pos); },
      err => {
        btn.classList.remove('busy'); meFollow = false;
        if (meWatch != null) { navigator.geolocation.clearWatch(meWatch); meWatch = null; }
        toast(err.code === 1 ? 'Standort nicht freigegeben – bitte in den Browser-Einstellungen erlauben' : 'Standort konnte nicht bestimmt werden');
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }
  // OSM-Kacheln; per CSS-Filter (.leaflet-tile-pane) ruhiger dargestellt
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende · Daten: <a href="https://data.wien.gv.at">Stadt Wien</a> (CC BY 4.0)',
  }).addTo(map);
  map.on('click', () => { $('#filter-panel').hidden = true; $('#search-results').hidden = true; });

  const cluster = L.markerClusterGroup({
    showCoverageOnHover: false, maxClusterRadius: 45,
    // eigenes Icon: Zahl exakt mittig (Größe wächst mit der Anzahl)
    iconCreateFunction: c => {
      const n = c.getChildCount();
      const s = n < 10 ? 34 : n < 100 ? 38 : 44;
      return L.divIcon({ html: `<span>${n}</span>`, className: 'able-cluster', iconSize: L.point(s, s) });
    },
  });
  const eventLayer = L.layerGroup();
  map.addLayer(cluster); map.addLayer(eventLayer);
  const markerById = new Map();

  // Popups so öffnen, dass sie nicht unter Suchleiste/Pills (oben) oder Tab-Leiste (unten) rutschen
  const POPUP_OPTS = { autoPanPaddingTopLeft: L.point(12, 130), autoPanPaddingBottomRight: L.point(12, 100), maxWidth: 280 };

  function pinIcon(cat, isEvent, sub) {
    const c = CAT_BY_ID[cat] || CAT_BY_ID.sonstiges;
    const s = SUB_BY_ID[sub];
    if (!isEvent && s?.mark) { // Text-Pin, z. B. grünes „V“ für vegan
      return L.divIcon({
        className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16],
        html: `<div class="pin pin-mark" style="background:${s.markColor}"><span>${s.mark}</span></div>`,
      });
    }
    const icon = isEvent ? '📅' : (s?.icon || c.icon);
    return L.divIcon({
      className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16],
      html: `<div class="pin ${isEvent ? 'event' : ''}" style="background:${c.color}"><span>${icon}</span></div>`,
    });
  }
  // Symbol einer Unterkategorie für Listen/Chips/Popups
  const subIcon = s => s.mark ? `<b class="vmark" style="background:${s.markColor}">${s.mark}</b>` : s.icon;

  function placePopup(p) {
    const c = CAT_BY_ID[p.category];
    const s = SUB_BY_ID[p.sub];
    const route = `https://www.openstreetmap.org/directions?to=${p.lat}%2C${p.lon}`;
    return `<div class="popup">
      <h3>${esc(p.name)}</h3>
      <div class="cat">${s ? `${subIcon(s)} ${esc(s.name)}` : `${c.icon} ${esc(c.name)}`}</div>
      ${p.address ? `<p>📍 ${esc(p.address)}</p>` : ''}
      ${p.access24 && !p.opening_hours ? '<p>🕑 rund um die Uhr zugänglich</p>' : ''}
      ${p.tools?.length ? `<p>🧰 ${esc(p.tools.join(', '))}</p>` : ''}
      ${p.opening_hours ? `<p>🕑 ${esc(p.opening_hours === '24/7' ? 'rund um die Uhr (24/7)' : p.opening_hours)}</p>` : ''}
      ${p.description ? `<p>${esc(p.description)}</p>` : ''}
      <div class="actions">
        ${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">Website</a>` : ''}
        <a href="${route}" target="_blank" rel="noopener">Route</a>
        <button data-share-place="${esc(p.id)}">Teilen</button>
        ${p.osmId ? `<a href="https://www.openstreetmap.org/${p.osmType}/${p.osmId}" target="_blank" rel="noopener">In OSM</a>` : ''}
      </div>
      ${p.attribution ? `<p class="popup-src">Quelle: ${esc(p.attribution)}</p>` : ''}</div>`;
  }

  function eventPopup(ev) {
    const c = CAT_BY_ID[ev.category];
    const d = new Date(ev.start);
    return `<div class="popup">
      <h3>${esc(ev.title)}${ev.demo ? '<span class="demo-tag">Demo</span>' : ''}</h3>
      <div class="cat">${c.icon} ${esc(c.name)} · Event</div>
      <p>📅 ${fmtShort.format(d)}, ${timeOf(ev.start)}–${timeOf(ev.end)}</p>
      <p>📍 ${esc(ev.address || ev.place)}</p>
      ${ev.description ? `<p>${esc(ev.description)}</p>` : ''}
      <div class="actions">
        ${ev.website ? `<a href="${esc(ev.website)}" target="_blank" rel="noopener">Website</a>` : ''}
        <button data-share-event="${esc(ev.id)}">Teilen</button>
        <button data-open-event="${esc(ev.id)}">Details</button>
      </div></div>`;
  }

  function renderMarkers() {
    cluster.clearLayers(); eventLayer.clearLayers(); markerById.clear();
    const ms = [];
    for (const p of places) {
      if (!placeVisible(p)) continue;
      const m = L.marker([p.lat, p.lon], { icon: pinIcon(p.category, false, p.sub), title: p.name }).bindPopup(() => placePopup(p), POPUP_OPTS);
      markerById.set(p.id, m); ms.push(m);
    }
    cluster.addLayers(ms);
    if (showEvents) {
      const from = startOfToday(), to = new Date(from); to.setDate(to.getDate() + 7);
      for (const ev of events) {
        const d = new Date(ev.start);
        if (d < from || d >= to || !activeCats.has(ev.category) || ev.lat == null) continue;
        const m = L.marker([ev.lat, ev.lon], { icon: pinIcon(ev.category, true), title: ev.title, zIndexOffset: 500 })
          .bindPopup(() => eventPopup(ev), POPUP_OPTS);
        m.addTo(eventLayer); markerById.set(ev.id, m);
      }
    }
  }

  function focusOnMap(item, isEvent) {
    if (!item || item.lat == null) { toast('Für dieses Event ist kein Kartenpunkt hinterlegt'); return; }
    showTab('karte');
    setTimeout(() => {
      // Kategorie ggf. einschalten, damit der Marker sichtbar ist
      if (!activeCats.has(item.category) || (item.sub && !activeSubs.has(item.sub))) {
        activeCats.add(item.category); if (item.sub) activeSubs.add(item.sub);
        renderFilterList(); applyFilter();
      }
      let m = markerById.get(item.id);
      if (!m && isEvent) {
        m = L.marker([item.lat, item.lon], { icon: pinIcon(item.category, true), zIndexOffset: 500 })
          .bindPopup(() => eventPopup(item), POPUP_OPTS).addTo(eventLayer);
        markerById.set(item.id, m);
      }
      if (!m) return;
      if (cluster.hasLayer(m)) cluster.zoomToShowLayer(m, () => m.openPopup());
      else { map.setView([item.lat, item.lon], 17); m.openPopup(); }
    }, 50);
  }

  // Popup-Buttons (Event-Delegation)
  document.addEventListener('click', e => {
    const sp = e.target.closest('[data-share-place]');
    if (sp) { const p = places.find(x => x.id === sp.dataset.sharePlace); if (p) share(p.name, `${CAT_BY_ID[p.category].name} in Wien – ${p.address}`, `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`); }
    const se = e.target.closest('[data-share-event]');
    if (se) shareEvent(events.find(x => x.id === se.dataset.shareEvent));
    const ce = e.target.closest('[data-cal-event]');
    if (ce) { const ev = events.find(x => x.id === ce.dataset.calEvent); if (ev) { const d = new Date(ev.start); range = 'day'; selectedDay = dayKey(d); showTab('kalender'); } }
  });

  function shareEvent(ev) {
    if (!ev) return;
    share(ev.title, `${fmtShort.format(new Date(ev.start))}, ${timeOf(ev.start)} Uhr – ${ev.place}`);
  }

  // Orte laden
  let statusTimer;
  async function loadPlaces(force) {
    const status = $('#map-status');
    clearTimeout(statusTimer); status.classList.remove('mini');
    status.textContent = 'Lade Orte …';
    if (!force && !places.some(p => p.osmId)) { // noch keine OSM-Daten angezeigt
      const instant = getInstantOsmPlaces();
      if (instant.length) {
        places = withCurated(instant);
        renderFilterList(); renderMarkers();
        status.textContent = 'Aktualisiere Orte …';
      }
    }
    try {
      const { places: osm, source, time } = await loadOsmPlaces(force);
      places = withCurated(osm);
      const when = time ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(time) : '';
      const note = { live: '', cache: '', 'cache-alt': ` (Stand ${when}, Server gerade nicht erreichbar)`, snapshot: ` (gespeicherte Kopie${when ? ', Stand ' + when : ''})` }[source];
      status.innerHTML = `${places.length} Orte · OpenStreetMap${esc(note)} & Stadt Wien`;
      if (source === 'live' || source === 'cache') statusTimer = setTimeout(() => { status.textContent = ''; }, 2500);
      else { status.insertAdjacentHTML('beforeend', ' · <a href="#" data-retry>neu laden</a>'); statusTimer = setTimeout(() => status.classList.add('mini'), 3000); }
    } catch (err) {
      console.error(err);
      status.innerHTML = 'Server gerade nicht erreichbar. <a href="#" data-retry>Erneut versuchen</a>';
      statusTimer = setTimeout(() => status.classList.add('mini'), 3000);
    }
    renderFilterList(); renderMarkers();
  }
  // Zusammengeklappten Status (ⓘ) per Tipp auf- und wieder zuklappen
  $('#map-status').addEventListener('click', e => {
    if (e.target.matches('[data-retry]')) { e.preventDefault(); loadPlaces(true); return; }
    clearTimeout(statusTimer); e.currentTarget.classList.toggle('mini');
  });
  loadPlaces(false);

  /* ---------- Suche ---------- */
  const searchInput = $('#search');
  const results = $('#search-results');
  let srItems = [];

  function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  function runSearch() {
    const q = norm(searchInput.value.trim());
    if (q.length < 2) { results.hidden = true; return; }
    const today = startOfToday();
    const matchCat = id => norm(CAT_BY_ID[id].name).includes(q);
    const matchSub = id => !!id && norm(SUB_BY_ID[id]?.name).includes(q);
    const pl = places.filter(p => norm(p.name).includes(q) || norm(p.address).includes(q) || matchCat(p.category) || matchSub(p.sub)).slice(0, 8);
    const ev = events.filter(e => new Date(e.start) >= today && (norm(e.title).includes(q) || norm(e.place).includes(q) || matchCat(e.category))).slice(0, 5);
    srItems = [];
    let html = '';
    if (pl.length) { html += '<li class="sr-head">Orte</li>'; pl.forEach(p => { srItems.push({ type: 'place', item: p }); html += `<li data-i="${srItems.length - 1}">${SUB_BY_ID[p.sub] ? subIcon(SUB_BY_ID[p.sub]) : CAT_BY_ID[p.category].icon} ${esc(p.name)}<small>${esc(p.address.split(',').pop() || '')}</small></li>`; }); }
    if (ev.length) { html += '<li class="sr-head">Events</li>'; ev.forEach(e => { srItems.push({ type: 'event', item: e }); html += `<li data-i="${srItems.length - 1}">📅 ${esc(e.title)}<small>${fmtShort.format(new Date(e.start))}</small></li>`; }); }
    srItems.push({ type: 'address' });
    html += `<li data-i="${srItems.length - 1}">🔎 Adresse „${esc(searchInput.value.trim())}“ in Wien suchen</li>`;
    results.innerHTML = html; results.hidden = false;
  }

  async function searchAddress(q) {
    // Nominatim (OSM-Geocoder), auf Wien begrenzt
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=at&bounded=1&viewbox=16.18,48.33,16.58,48.11&q=${encodeURIComponent(q)}`;
    try {
      const [hit] = await (await fetch(url, { headers: { 'Accept-Language': 'de' } })).json();
      if (!hit) return toast('Keine Adresse gefunden');
      map.setView([+hit.lat, +hit.lon], 17);
      L.popup().setLatLng([+hit.lat, +hit.lon]).setContent(esc(hit.display_name)).openOn(map);
    } catch (_) { toast('Adresssuche nicht erreichbar'); }
  }

  let searchTimer;
  searchInput.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(runSearch, 150); });
  searchInput.addEventListener('focus', runSearch);
  searchInput.addEventListener('keydown', e => {
    if (e.key === 'Enter') { const first = results.querySelector('li[data-i]'); if (first) first.click(); }
    if (e.key === 'Escape') results.hidden = true;
  });
  results.addEventListener('click', e => {
    const li = e.target.closest('li[data-i]'); if (!li) return;
    const r = srItems[+li.dataset.i];
    results.hidden = true; searchInput.blur();
    if (r.type === 'address') searchAddress(searchInput.value.trim());
    else focusOnMap(r.item, r.type === 'event');
  });

  /* =========================================================
     2. KALENDER
     ========================================================= */

  const eventById = id => events.find(x => x.id === id);

  /* ---------- Favoriten (♥) ---------- */
  const favs = new Set(store.get('favs', []));
  const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z"/></svg>';
  const heartBtn = id => `<button class="heart-btn ${favs.has(id) ? 'on' : ''}" data-fav="${esc(id)}" aria-pressed="${favs.has(id)}" aria-label="${favs.has(id) ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}">${HEART}</button>`;

  function toggleFav(id) {
    if (favs.has(id)) { favs.delete(id); toast('Aus Favoriten entfernt'); }
    else { favs.add(id); toast('♥ Zu Favoriten hinzugefügt'); }
    store.set('favs', [...favs]);
    renderCalendar();
    if (!$('#event-detail').hidden && detailId === id) renderDetailFav();
  }

  /* ---------- Stichwörter (#) ---------- */
  const activeTags = new Set();
  // Stichwörter der kommenden Events, häufigste zuerst (neu berechnet, wenn echte Events geladen sind)
  let allTags = [];
  function computeTags() {
    const count = {};
    const now = new Date();
    events.filter(e => new Date(e.end) >= now).forEach(e => (e.tags || []).forEach(t => { count[t] = (count[t] || 0) + 1; }));
    allTags = Object.keys(count).sort((a, b) => count[b] - count[a] || a.localeCompare(b, 'de'));
    [...activeTags].forEach(t => { if (!count[t]) activeTags.delete(t); });
  }
  computeTags();

  function renderTagChips() {
    $('#tag-chips').innerHTML = allTags.map(t =>
      `<button class="tag-chip ${activeTags.has(t) ? 'on' : ''}" data-tag="${esc(t)}">#${esc(t)}</button>`).join('');
    $('#tag-reset').hidden = activeTags.size === 0;
  }
  $('#tag-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    activeTags.has(b.dataset.tag) ? activeTags.delete(b.dataset.tag) : activeTags.add(b.dataset.tag);
    renderCalendar();
  });
  $('#tag-reset').addEventListener('click', () => { activeTags.clear(); renderCalendar(); });

  // Event passt zu Kategorie-Filter UND (falls Stichwörter gewählt) zu mindestens einem Stichwort
  // Kalender hat eigene Filter (Zeitraum, #Stichwörter) – der Kategorien-Filter der Karte gilt hier nicht
  const matches = e => (activeTags.size === 0 || (e.tags || []).some(t => activeTags.has(t)));
  // Mehrtägige Events (z. B. Flohmarkt Di–Do) erscheinen an jedem Tag zwischen Start- und Enddatum.
  // Langläufer (> 7 Tage, z. B. Ausstellungen) stehen nicht in jeder Tagesliste, sondern gesammelt unter "läuft gerade".
  const isLong = e => (new Date(e.end.slice(0, 10)) - new Date(e.start.slice(0, 10))) / 864e5 > 7;
  const runsOn = (e, key) => e.start.slice(0, 10) <= key && e.end.slice(0, 10) >= key;
  function eventsOn(key) { return events.filter(e => runsOn(e, key) && !isLong(e) && matches(e)); }
  function ongoingOn(key) { return events.filter(e => runsOn(e, key) && isLong(e) && matches(e)); }
  function ongoingBlock(key, givenList, label = 'läuft gerade') {
    const list = givenList || ongoingOn(key);
    if (!list.length) return '';
    return `<li class="list-sep">${label} · ${list.length}</li>` + list.map(e => {
      const c = CAT_BY_ID[e.category];
      return `<li class="event-item ongoing" data-open-event="${esc(e.id)}" tabindex="0" role="button" aria-label="${esc(e.title)} – Details">
        <div class="body">
          <div class="title">${c.icon} ${esc(e.title)}</div>
          <div class="meta">${[e.type, 'bis ' + fmtDate(e.end), e.place].filter(Boolean).map(esc).join(' · ')}</div>
        </div>
        ${heartBtn(e.id)}
      </li>`;
    }).join('');
  }

  function eventItems(list, withDate, emptyText) {
    if (!list.length) return `<li class="empty">${emptyText || (activeTags.size ? 'Keine Events mit diesen Stichwörtern an diesem Tag.' : 'Keine Events an diesem Tag.')}</li>`;
    const now = Date.now();
    return list.map(e => {
      const c = CAT_BY_ID[e.category];
      const past = new Date(e.end) < now;
      return `<li class="event-item ${past ? 'past' : ''}" data-open-event="${esc(e.id)}" tabindex="0" role="button" aria-label="${esc(e.title)} – Details">
        <span class="time">${withDate ? `<small>${fmtDayMonth(e.start)}</small>` : ''}${e.allDay ? '<small>ganz­tägig</small>' : timeOf(e.start)}</span>
        <div class="body">
          <div class="title">${c.icon} ${esc(e.title)}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}</div>
          <div class="meta">${[e.type, e.noEnd || e.allDay ? '' : 'bis ' + timeOf(e.end), e.place].filter(Boolean).map(esc).join(' · ')}</div>
          ${e.tags?.length ? `<div class="mini-tags">${e.tags.slice(0, 3).map(t => `<span class="${activeTags.has(t) ? 'hit' : ''}">#${esc(t)}</span>`).join('')}</div>` : ''}
        </div>
        ${heartBtn(e.id)}
      </li>`;
    }).join('');
  }
  const fmtDayMonth = iso => new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(new Date(iso));

  document.addEventListener('click', e => {
    const fav = e.target.closest('[data-fav]');
    if (fav) { e.stopPropagation(); toggleFav(fav.dataset.fav); return; }
    const open = e.target.closest('[data-open-event]');
    if (open) openDetail(open.dataset.openEvent);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches?.('[data-open-event]')) openDetail(e.target.dataset.openEvent);
    if (e.key === 'Escape' && !$('#event-detail').hidden) history.back();
  });

  /* ---------- Ansicht: Kalender | Favoriten ---------- */
  let calView = 'kalender';
  $$('[data-calview]').forEach(b => b.addEventListener('click', () => {
    calView = b.dataset.calview;
    $$('[data-calview]').forEach(x => x.classList.toggle('active', x === b));
    $('#calview-kalender').hidden = calView !== 'kalender';
    $('#calview-favoriten').hidden = calView !== 'favoriten';
    renderCalendar();
  }));

  function renderFavs() {
    $('#fav-count').textContent = favs.size || '';
    if (calView !== 'favoriten') return;
    const list = events.filter(e => favs.has(e.id) && (activeTags.size === 0 || (e.tags || []).some(t => activeTags.has(t))));
    const now = Date.now();
    const upcoming = list.filter(e => new Date(e.end) >= now);
    const past = list.filter(e => new Date(e.end) < now).reverse();
    $('#fav-events').innerHTML = !favs.size
      ? '<li class="empty fav-empty">Noch keine Favoriten. Tippe bei einem Event auf das ♥, um es hier zu speichern.</li>'
      : eventItems(upcoming, true, 'Keine kommenden Favoriten (mit diesen Stichwörtern).') +
        (past.length ? `<li class="list-sep">Vergangen</li>` + eventItems(past, true) : '');
  }

  /* ---------- Detailansicht ---------- */
  let detailId = null;
  const fmtDate = iso => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}.${m}.${y}`; }; // TT.MM.JJJJ
  // "17:00 – 19:00 Uhr", "ab 17:00 Uhr" (kein Ende bekannt) oder "ganztägig"
  function timeLabel(e) {
    if (e.allDay) return 'ganztägig';
    if (e.noEnd) return `ab ${timeOf(e.start)} Uhr`;
    return `${timeOf(e.start)} – ${timeOf(e.end)} Uhr`;
  }

  function renderDetailFav() {
    const on = favs.has(detailId);
    const b = $('#detail-fav');
    b.innerHTML = HEART; b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', on ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen');
  }

  function openDetail(id, fromHistory) {
    const e = eventById(id); if (!e) return;
    detailId = id;
    const c = CAT_BY_ID[e.category];
    $('#detail-cat').innerHTML = `${c.icon} ${esc(e.type || c.name)}${e.price ? ' · ' + esc(e.price) : ''}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}`;
    const src = $('#detail-source');
    src.innerHTML = e.source?.url
      ? `Quelle: <a href="${esc(e.source.url)}" target="_blank" rel="noopener">${esc(e.source.name || new URL(e.source.url).hostname)}</a>. Angaben ohne Gewähr – bitte vor dem Besuch beim Veranstalter prüfen.`
      : '';
    $('#detail-title').textContent = e.title;
    $('#detail-time').textContent = timeLabel(e) + ' · ' + fmtDate(e.start) +
      (e.end.slice(0, 10) !== e.start.slice(0, 10) ? ' – ' + fmtDate(e.end) : '');
    const addr = e.address || e.place;
    const a = $('#detail-address');
    a.textContent = '📍 ' + addr;
    a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    $('#detail-tags').innerHTML = (e.tags || []).map(t => `<button class="tag-chip" data-detail-tag="${esc(t)}">#${esc(t)}</button>`).join('');
    $('#detail-desc').textContent = e.description || 'Für dieses Event gibt es noch keine Beschreibung.';
    const reg = $('#detail-register');
    reg.hidden = !e.registration;
    reg.href = e.registration?.url || '#';
    reg.dataset.empty = e.registration && !e.registration.url ? '1' : '';
    const k = e.contact || {};
    $('#detail-contact').innerHTML = [
      k.name ? `<p class="contact-name">${esc(k.name)}</p>` : '',
      k.email ? `<p>✉️ <a href="mailto:${esc(k.email)}">${esc(k.email)}</a></p>` : '',
      k.phone ? `<p>📞 <a href="tel:${esc(k.phone.replace(/\s/g, ''))}">${esc(k.phone)}</a></p>` : '',
      k.website || e.website ? `<p>🌐 <a href="${esc(k.website || e.website)}" target="_blank" rel="noopener">${esc(k.website || e.website)}</a></p>` : '',
    ].join('') || '<p class="hint">Keine Kontaktdaten angegeben.</p>';
    renderDetailFav();
    $('#addcal-options').hidden = true;
    $('#addcal-btn').setAttribute('aria-expanded', 'false');
    const d = $('#event-detail');
    d.hidden = false; d.scrollTop = 0;
    if (!fromHistory) history.pushState({ detail: id }, '', '#event-' + id);
    $('#detail-back').focus();
  }
  function closeDetail() { $('#event-detail').hidden = true; detailId = null; }

  $('#detail-back').addEventListener('click', () => {
    if (history.state?.detail) history.back(); else { closeDetail(); history.replaceState(null, '', '#kalender'); }
  });
  window.addEventListener('popstate', ev => {
    if (ev.state?.detail) openDetail(ev.state.detail, true); else closeDetail();
  });
  $('#detail-fav').addEventListener('click', () => toggleFav(detailId));
  $('#detail-share').addEventListener('click', () => shareEvent(eventById(detailId)));
  $('#detail-map').addEventListener('click', () => {
    const e = eventById(detailId); closeDetail(); history.replaceState(null, '', '#karte'); focusOnMap(e, true);
  });
  /* ---------- Zum Kalender hinzufügen (Google-Link / .ics für Apple, Samsung, Outlook …) ---------- */
  const TZ = 'Europe/Vienna';
  const compact = s => s.replace(/[-:]/g, '');                         // 2026-12-14T16:30 → 20261214T1630
  const addDays = (ymd, n) => { const d = new Date(ymd + 'T12:00'); d.setDate(d.getDate() + n); return dayKey(d); };
  // Ohne bekanntes Ende: 2 Stunden annehmen
  function calTimes(e) {
    if (e.allDay) return { allDay: true, start: e.start.slice(0, 10), end: addDays(e.end.slice(0, 10), 1) }; // Ende exklusiv
    let end = e.end;
    if (e.noEnd) { const d = new Date(e.start); d.setHours(d.getHours() + 2); end = `${dayKey(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; }
    return { allDay: false, start: e.start, end };
  }
  function calDescription(e) {
    return [
      e.description,
      e.registration ? `Anmeldung: ${e.registration.url || 'Link folgt'}` : '',
      e.price ? `Preis: ${e.price}` : '',
      e.contact?.name ? `Kontakt: ${[e.contact.name, e.contact.email, e.contact.phone].filter(Boolean).join(', ')}` : '',
      e.source?.url ? `Quelle: ${e.source.url}` : '',
      'Gefunden auf able. – nachhaltig in Wien',
    ].filter(Boolean).join('\n\n');
  }
  // Ort + Adresse, ohne Doppelungen wie "Online (Vetmeduni), Online"
  const calLocation = e => [e.place, e.address].filter((v, i, a) => v && !(i > 0 && (a[0] || '').toLowerCase().includes(v.toLowerCase()))).join(', ');

  function googleCalUrl(e) {
    const t = calTimes(e);
    const dates = t.allDay ? `${compact(t.start)}/${compact(t.end)}` : `${compact(t.start)}00/${compact(t.end)}00`;
    const p = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates, details: calDescription(e), location: calLocation(e) });
    if (!t.allDay) p.set('ctz', TZ);
    return 'https://calendar.google.com/calendar/render?' + p.toString();
  }

  function buildIcs(e) {
    const t = calTimes(e);
    const escIcs = s => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
    // Zeilen nach RFC 5545 auf max. 75 Bytes falten
    const fold = line => {
      const out = []; let cur = ''; let bytes = 0;
      for (const ch of line) {
        const b = new TextEncoder().encode(ch).length;
        if (bytes + b > 73) { out.push(cur); cur = ' '; bytes = 1; }
        cur += ch; bytes += b;
      }
      out.push(cur); return out.join('\r\n');
    };
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//able//nachhaltig in Wien//DE', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      // Zeitzone Wien (MEZ/MESZ), damit alle Kalender die Uhrzeit richtig übernehmen
      'BEGIN:VTIMEZONE', `TZID:${TZ}`,
      'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
      'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
      'END:VTIMEZONE',
      'BEGIN:VEVENT',
      `UID:${e.id}@able.wien`,
      `DTSTAMP:${stamp}`,
      t.allDay ? `DTSTART;VALUE=DATE:${compact(t.start)}` : `DTSTART;TZID=${TZ}:${compact(t.start)}00`,
      t.allDay ? `DTEND;VALUE=DATE:${compact(t.end)}` : `DTEND;TZID=${TZ}:${compact(t.end)}00`,
      `SUMMARY:${escIcs(e.title)}`,
      `DESCRIPTION:${escIcs(calDescription(e))}`,
      `LOCATION:${escIcs(calLocation(e))}`,
      e.lat != null ? `GEO:${e.lat};${e.lon}` : '',
      e.source?.url ? `URL:${e.source.url}` : '',
      // Erinnerung 1 Stunde vorher (bei ganztägigen Events am Vortag um 18 Uhr)
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(e.title)}`, t.allDay ? 'TRIGGER:-PT6H' : 'TRIGGER:-PT1H', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR',
    ].filter(Boolean);
    return lines.map(fold).join('\r\n') + '\r\n';
  }

  const icsFileName = e => (e.id || 'event').replace(/[^a-z0-9-]/gi, '-').slice(0, 60) + '.ics';
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  async function addToCalendar(kind, e) {
    if (kind === 'google') { window.open(googleCalUrl(e), '_blank', 'noopener'); return; }
    const ics = buildIcs(e);
    // iPhone/iPad: direkt öffnen → iOS zeigt "Zum Kalender hinzufügen"
    if (isIOS()) { location.href = 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics); return; }
    // Android (z. B. Samsung): über das Teilen-Menü kann man den Kalender direkt auswählen
    const file = new File([ics], icsFileName(e), { type: 'text/calendar' });
    if (kind === 'samsung' && navigator.canShare?.({ files: [file] })) {
      try { await navigator.share({ files: [file], title: e.title }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    // Sonst: Datei herunterladen und öffnen (Mac öffnet Apple Kalender, Windows Outlook, Android den Standardkalender)
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: icsFileName(e) });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(kind === 'samsung' ? 'Datei geladen – öffnen und „Samsung Kalender“ wählen' : 'Kalender-Datei geladen – zum Hinzufügen öffnen');
  }

  $('#addcal-btn').addEventListener('click', () => {
    const o = $('#addcal-options'); o.hidden = !o.hidden;
    $('#addcal-btn').setAttribute('aria-expanded', String(!o.hidden));
  });
  $('#addcal-options').addEventListener('click', ev => {
    const b = ev.target.closest('[data-addcal]'); if (!b) return;
    addToCalendar(b.dataset.addcal, eventById(detailId));
  });

  $('#detail-register').addEventListener('click', e => {
    if (e.currentTarget.dataset.empty) { e.preventDefault(); toast('Anmeldung folgt in Kürze'); }
  });
  $('#detail-tags').addEventListener('click', e => {
    const b = e.target.closest('[data-detail-tag]'); if (!b) return;
    activeTags.clear(); activeTags.add(b.dataset.detailTag);
    range = 'all'; selectedDay = null;
    history.back();
    showTab('kalender');
    setTimeout(() => $('.list-box').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    toast(`Gefiltert nach #${b.dataset.detailTag}`);
  });

  /* ---------- Liste aller Events unter dem Kalender: Filter nach Zeitraum + #Stichwörtern ---------- */
  // range: all (Standard) | tomorrow | week | month | custom (Von–Bis) | day (Tag im Kalender angetippt)
  let range = 'all';
  let selectedDay = null; // JJJJ-MM-TT, wenn range === 'day'
  const fmtDayHead = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShortDate = key => { const [, m, d] = key.split('-'); return `${d}.${m}.`; };
  const plusDays = n => { const d = startOfToday(); d.setDate(d.getDate() + n); return dayKey(d); };
  const RANGE_LABEL = { tomorrow: 'Morgen', week: 'Diese Woche', month: 'Dieses Monat' };

  // Liefert [von, bis] als JJJJ-MM-TT (beide inklusive)
  function rangeBounds() {
    const t = dayKey(startOfToday());
    switch (range) {
      case 'tomorrow': return [plusDays(1), plusDays(1)];
      case 'week': { const wd = (startOfToday().getDay() + 6) % 7; return [t, plusDays(6 - wd)]; }       // bis Sonntag
      case 'month': { const d = startOfToday(); return [t, dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; } // bis Monatsende
      case 'custom': {
        let from = $('#range-from').value || t, to = $('#range-to').value || from;
        if (to < from) [from, to] = [to, from];
        return [from, to];
      }
      case 'day': return [selectedDay, selectedDay];
      default: return [plusDays(1), '9999-12-31']; // „Alle“ ab morgen – heute steht schon oben in der schwarzen Box
    }
  }

  function rangeLabel() {
    const [from, to] = rangeBounds();
    if (range === 'day') return from === dayKey(startOfToday()) ? 'Heute' : fmtDayHead.format(new Date(from + 'T12:00'));
    if (range === 'custom') return from === to ? fmtShortDate(from) : `${fmtShortDate(from)} – ${fmtShortDate(to)}`;
    return RANGE_LABEL[range] || 'Alle Events';
  }

  function renderActiveFilters() {
    let html = '';
    if (range !== 'all') html += `<button class="af-chip" data-af="range">📅 ${esc(rangeLabel())} <i aria-hidden="true">✕</i></button>`;
    activeTags.forEach(t => { html += `<button class="af-chip" data-af-tag="${esc(t)}">#${esc(t)} <i aria-hidden="true">✕</i></button>`; });
    const n = (range !== 'all' ? 1 : 0) + activeTags.size;
    if (n > 1) html += '<button class="af-clear" data-af="all">alle zurücksetzen</button>';
    $('#active-filters').innerHTML = html;
    $('#list-filter-badge').hidden = n === 0;
    $('#list-filter-badge').textContent = n;
  }

  function renderRangeList() {
    const [from, to] = rangeBounds();
    $('#list-title').textContent = range === 'all' && !activeTags.size ? 'Alle Events' : rangeLabel();
    $$('.range-pill').forEach(b => b.classList.toggle('on', b.dataset.range === range));
    $('#range-custom').hidden = range !== 'custom';

    const inRange = events.filter(e => matches(e) && e.start.slice(0, 10) <= to && e.end.slice(0, 10) >= from);
    const short = inRange.filter(e => !isLong(e));
    const long = inRange.filter(isLong);

    // Nach Tag gruppieren – mehrtägige Events erscheinen am ersten Tag im Zeitraum
    const groups = new Map();
    short.forEach(e => {
      const key = e.start.slice(0, 10) < from ? from : e.start.slice(0, 10);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(e);
    });
    const days = [...groups.keys()].sort();
    const singleDay = from === to;

    let html = '';
    if (!short.length) html = eventItems([], false, activeTags.size ? 'Keine Events mit diesen Stichwörtern in diesem Zeitraum.' : 'Keine Events in diesem Zeitraum.');
    else if (singleDay) html = eventItems(short);
    else days.forEach(k => {
      const head = k === dayKey(startOfToday()) ? 'Heute' : k === plusDays(1) ? 'Morgen' : fmtDayHead.format(new Date(k + 'T12:00'));
      html += `<li class="list-sep day-sep">${head} · ${groups.get(k).length}</li>` + eventItems(groups.get(k));
    });
    html += ongoingBlock(null, long, singleDay ? 'läuft an diesem Tag' : 'läuft im Zeitraum');
    $('#day-events').innerHTML = html;

    const n = short.length + long.length;
    const span = range === 'all'
      ? (days.length ? `ab morgen bis ${fmtShortDate(days[days.length - 1])}${days[days.length - 1].slice(0, 4)}` : '')
      : singleDay ? '' : `${fmtShortDate(from)} – ${fmtShortDate(to)}`;
    $('#range-count').textContent = `${n} ${n === 1 ? 'Event' : 'Events'}${span ? ' · ' + span : ''}`;
    renderActiveFilters();
  }

  // Zeitraum-Picker (Filter → „Zeitraum“): 1. Tipp = Start, 2. Tipp = Ende, danach neu beginnen
  let rpMonth = (() => { const d = startOfToday(); d.setDate(1); return d; })();
  let rpPicking = false; // true = Start gewählt, Ende fehlt noch

  function renderPicker() {
    const from = $('#range-from').value, to = rpPicking ? '' : $('#range-to').value;
    const todayKey = dayKey(startOfToday());
    $('#rp-title').textContent = fmtMonth.format(rpMonth);
    const thisMonth = new Date(startOfToday().getFullYear(), startOfToday().getMonth(), 1);
    $('#rp-prev').disabled = rpMonth <= thisMonth;
    const startOffset = (rpMonth.getDay() + 6) % 7; // Montag = 0
    const days = new Date(rpMonth.getFullYear(), rpMonth.getMonth() + 1, 0).getDate();
    let html = '<span></span>'.repeat(startOffset);
    for (let d = 1; d <= days; d++) {
      const key = dayKey(new Date(rpMonth.getFullYear(), rpMonth.getMonth(), d));
      const past = key < todayKey;
      const inBand = from && to && key >= from && key <= to;
      const cls = ['rp-day',
        past ? 'past' : '',
        inBand ? 'band' : '',
        (startOffset + d - 1) % 7 === 0 || d === 1 ? 'row-a' : '',
        (startOffset + d) % 7 === 0 || d === days ? 'row-z' : '',
        key === from ? 'start' : '',
        key === (to || from) ? 'end' : '',
        key === todayKey ? 'today' : '',
        !past && events.some(e => runsOn(e, key) && !isLong(e)) ? 'has' : ''].join(' ');
      html += `<button class="${cls}" data-rp="${key}" ${past ? 'disabled' : ''}><span>${d}</span></button>`;
    }
    $('#rp-grid').innerHTML = html;
    $('#rp-hint').textContent = rpPicking ? 'Jetzt das Ende antippen' : from ? 'Tippen, um einen neuen Zeitraum zu wählen' : 'Start antippen';
  }

  $('#rp-grid').addEventListener('click', e => {
    const b = e.target.closest('[data-rp]'); if (!b || b.disabled) return;
    const key = b.dataset.rp;
    if (!rpPicking) { $('#range-from').value = key; $('#range-to').value = key; rpPicking = true; }
    else {
      if (key < $('#range-from').value) { $('#range-to').value = $('#range-from').value; $('#range-from').value = key; }
      else $('#range-to').value = key;
      rpPicking = false;
    }
    renderCalendar();
  });
  $('#rp-prev').addEventListener('click', () => { rpMonth = new Date(rpMonth.getFullYear(), rpMonth.getMonth() - 1, 1); renderPicker(); });
  $('#rp-next').addEventListener('click', () => { rpMonth = new Date(rpMonth.getFullYear(), rpMonth.getMonth() + 1, 1); renderPicker(); });

  function setRange(r, day) {
    range = r; selectedDay = r === 'day' ? day : null;
    if (r === 'custom' && !$('#range-from').value) {
      $('#range-from').value = plusDays(0); $('#range-to').value = plusDays(6); rpPicking = false;
    }
    renderCalendar();
  }

  $('#list-filter-btn').addEventListener('click', () => {
    const p = $('#list-filter-panel'); p.hidden = !p.hidden;
    $('#list-filter-btn').setAttribute('aria-expanded', String(!p.hidden));
  });
  $('#range-pills').addEventListener('click', e => {
    const b = e.target.closest('[data-range]'); if (b) setRange(b.dataset.range);
  });
  $('#active-filters').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.afTag) activeTags.delete(b.dataset.afTag);
    if (b.dataset.af === 'range' || b.dataset.af === 'all') { range = 'all'; selectedDay = null; }
    if (b.dataset.af === 'all') activeTags.clear();
    renderCalendar();
  });

  function renderCalendar() {
    renderTagChips();
    renderFavs();
    const today = startOfToday();
    const todayKey = dayKey(today);

    // Schwarze Box: immer nur heute (hier gilt kein Filter)
    $('#today-big').textContent = 'Heute ist ' + fmtLong.format(today);
    const todayAll = events.filter(e => runsOn(e, todayKey));
    $('#today-events').innerHTML = eventItems(todayAll.filter(e => !isLong(e)), false, 'Heute keine Events.') +
      ongoingBlock(null, todayAll.filter(isLong));

    if (range === 'custom') renderPicker();
    renderRangeList();
  }

  // Um Mitternacht "Heute" aktualisieren
  setInterval(() => {
    const label = fmtShort.format(new Date());
    if ($('#today-label').textContent !== label) { $('#today-label').textContent = label; renderCalendar(); renderMarkers(); }
  }, 60 * 1000);

  /* =========================================================
     3. TEILEN – Tauschbörse, Inserat erstellen, Ort/Event melden
     ========================================================= */
  const TYPE_LABEL = { verschenken: 'Verschenken', verleihen: 'Verleihen', tauschen: 'Tauschen', suchen: 'Suche' };
  const DEMO_POSTS = [
    { id: 'p1', type: 'verleihen', title: 'Bohrmaschine zum Ausborgen', text: 'Gerne für ein Wochenende.', category: 'haushalt', district: '7., Neubau', contact: 'Nachricht über die App', date: Date.now() - 864e5, demo: true },
    { id: 'p2', type: 'verschenken', title: 'Kinderfahrrad 16 Zoll', text: 'Etwas abgenutzt, fährt aber gut.', category: 'secondhand', district: '16., Ottakring', contact: 'Nachricht über die App', date: Date.now() - 2 * 864e5, demo: true },
    { id: 'p3', type: 'suchen', title: 'Einmachgläser', text: 'Für Marmelade, gerne auch gemischt.', category: 'einkaufen', district: '2., Leopoldstadt', contact: 'Nachricht über die App', date: Date.now() - 3 * 864e5, demo: true },
    { id: 'p4', type: 'tauschen', title: 'Zimmerpflanzen-Ableger gegen Kräuter', text: 'Habe Monstera- und Efeutute-Ableger.', category: 'haushalt', district: '22., Donaustadt', contact: 'Nachricht über die App', date: Date.now() - 4 * 864e5, demo: true },
  ];
  let posts = store.get('posts', null) || DEMO_POSTS;

  // Selects befüllen
  const catOptions = CATEGORIES.map(c => `<option value="${c.id}">${c.icon} ${esc(c.name)}</option>`).join('');
  const distOptions = DISTRICTS.map(d => `<option>${esc(d)}</option>`).join('');
  $$('[data-category-select]').forEach(s => { s.innerHTML = catOptions; });
  $$('[data-district-select]').forEach(s => { s.innerHTML = '<option value="">Bitte wählen</option>' + distOptions; });
  $('#board-district').insertAdjacentHTML('beforeend', distOptions);

  $$('.seg').forEach(b => b.addEventListener('click', () => {
    $$('.seg').forEach(x => x.classList.toggle('active', x === b));
    $$('.seg-panel').forEach(p => { p.hidden = p.id !== 'seg-' + b.dataset.seg; });
  }));
  const openSeg = name => $(`.seg[data-seg="${name}"]`).click();

  function renderBoard() {
    const type = $('#board-type').value, dist = $('#board-district').value;
    const list = posts.filter(p => (!type || p.type === type) && (!dist || p.district === dist)).sort((a, b) => b.date - a.date);
    $('#board-list').innerHTML = list.length ? list.map(p => {
      const c = CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges;
      return `<li>
        <span class="type type-${p.type}">${TYPE_LABEL[p.type]}</span>${p.demo ? '<span class="demo-tag">Demo</span>' : ''}
        <h3>${esc(p.title)}</h3>
        ${p.text ? `<p>${esc(p.text)}</p>` : ''}
        <div class="meta"><span>${c.icon} ${esc(c.name)}</span><span>📍 ${esc(p.district)}</span>
          <span>${new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(p.date)}</span>
          <button data-share-post="${esc(p.id)}">Teilen</button></div>
      </li>`;
    }).join('') : '<li>Keine Inserate gefunden.</li>';
  }
  $('#board-type').addEventListener('change', renderBoard);
  $('#board-district').addEventListener('change', renderBoard);
  $('#board-list').addEventListener('click', e => {
    const b = e.target.closest('[data-share-post]'); if (!b) return;
    const p = posts.find(x => x.id === b.dataset.sharePost);
    share(`${TYPE_LABEL[p.type]}: ${p.title}`, `${p.text} (${p.district}) – gefunden auf able`);
  });

  $('#seg-new').addEventListener('submit', e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    posts = [{ ...f, id: 'p' + Date.now(), date: Date.now() }, ...posts];
    store.set('posts', posts);
    e.target.reset();
    toast('Inserat veröffentlicht');
    openSeg('board'); renderBoard();
  });

  const suggestForm = $('#seg-suggest');
  const updateSuggestCount = () => { $('#suggest-count').textContent = store.get('suggestions', []).length; };
  suggestForm.kind.addEventListener('change', () => {
    $$('[data-event-only]').forEach(el => { el.hidden = suggestForm.kind.value !== 'event'; });
  });
  suggestForm.addEventListener('submit', e => {
    e.preventDefault();
    const list = store.get('suggestions', []);
    list.push({ ...Object.fromEntries(new FormData(suggestForm)), submitted: new Date().toISOString() });
    store.set('suggestions', list);
    suggestForm.reset(); suggestForm.kind.dispatchEvent(new Event('change'));
    updateSuggestCount();
    toast('Danke! Dein Vorschlag wurde gespeichert');
  });
  $('#export-suggestions').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(store.get('suggestions', []), null, 2)], { type: 'application/json' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'able-vorschlaege.json' });
    a.click(); URL.revokeObjectURL(a.href);
  });
  updateSuggestCount();

  $('#share-app').addEventListener('click', () => share('able', 'Alle nachhaltigen Orte und Events in Wien auf einer Karte.'));

  /* ---------- Start ---------- */
  saveFilter();
  renderFilterList();
  renderMarkers();
  renderBoard();
  const startTab = location.hash.slice(1);
  if (['karte', 'kalender', 'teilen'].includes(startTab)) showTab(startTab);

  // Echte Events nachladen, dann Karte/Kalender aktualisieren und ggf. Deep-Link #event-… öffnen
  loadRealEvents().then(real => {
    if (real) {
      computeTags();
      renderMarkers();
      if ($('#tab-kalender').classList.contains('active')) renderCalendar();
    }
    if (startTab.startsWith('event-') && eventById(startTab.slice(6))) {
      showTab('kalender');      // ersetzt den Eintrag durch #kalender …
      openDetail(startTab.slice(6)); // … und legt die Detailansicht darüber, damit "Zurück" im Kalender landet
    }
  });
})();
