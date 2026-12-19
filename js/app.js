(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('able.' + k)) ?? d; } catch (_) { return d; } },
    set: (k, v) => { try { localStorage.setItem('able.' + k, JSON.stringify(v)); } catch (_) {} },
  };

  // Sprache (js/i18n.js): t() = Oberflächentexte, TX = Inhalte (Orte, Events, Kategorien)
  applyI18n();
  const LOCALE = window.LOCALE;
  const catName = TX.catName;
  const fmtLong = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const fmtShort = new Intl.DateTimeFormat(LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtMonth = new Intl.DateTimeFormat(LOCALE, { month: 'long', year: 'numeric' });
  const dayKey = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const timeOf = iso => iso.slice(11, 16);
  const startOfToday = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };

  // Hinweis unten; optional mit Button (action = { label, fn })
  function toast(msg, action) {
    const el = $('#toast');
    el.innerHTML = esc(msg) + (action ? ` <button class="toast-btn">${esc(action.label)}</button>` : '');
    el.hidden = false;
    if (action) el.querySelector('.toast-btn').onclick = () => { el.hidden = true; action.fn(); };
    clearTimeout(toast.timer); toast.timer = setTimeout(() => { el.hidden = true; }, action ? 5000 : 2600);
  }

  async function share(title, text, url) {
    url = url || location.href.split('#')[0];
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); } catch (_) { /* abgebrochen */ }
    } else {
      try { await navigator.clipboard.writeText(`${title}\n${text}\n${url}`); toast(t('toast.copied')); }
      catch (_) { toast(t('toast.noshare')); }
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
    let tm = 900; // erst nur "able"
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
      }, tm);
      tm += STEP;
    });
    // nach "doable" Vorsilbe ausblenden → nur "able" bleibt, dann App öffnen
    setTimeout(() => { if (!finished) prefix.classList.add('out'); }, tm + 300);
    setTimeout(() => { prefix.textContent = ''; }, tm + 550);
    setTimeout(finish, tm + 1500);
  }
  runSplash();

  /* =========================================================
     Header / Reiter
     ========================================================= */
  $('#today-label').textContent = fmtShort.format(new Date());

  function showTab(name) {
    $$('.tab').forEach(x => x.classList.toggle('active', x.id === 'tab-' + name));
    $$('.tabbtn').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    if (name === 'karte') setTimeout(() => map.invalidateSize(), 0);
    if (name === 'kalender') renderCalendar();
    if (name === 'profil') renderProfileTab();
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
  const placeById = id => places.find(p => p.id === id);
  // Startet mit den Demo-Events; sobald data/events.json echte Events enthält, werden nur diese gezeigt.
  const sortEvents = list => list.slice().sort((a, b) => a.start.localeCompare(b.start));
  let events = sortEvents(window.EVENTS || []);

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
      tags: Array.isArray(e.tags) ? e.tags.map(x => String(x).replace(/^#/, '').toLowerCase()).filter(Boolean) : [],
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
      return true;
    } catch (err) { console.warn('events.json', err); return false; }
  }
  // Übersetzte Event-Felder (title, description, type, price)
  const evT = (e, f) => TX.ev(e, f);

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

  // Gespeicherte Orte (♥ oder in einer Liste) sind immer auf der Karte sichtbar – unabhängig vom Filter.
  // Chip „♥ Gespeichert“ zeigt nur noch diese.
  let savedIds = Account.savedPlaceIds();
  let savedOnly = false;

  // Ort sichtbar? gespeichert ODER Kategorie aktiv und – falls der Ort eine Unterkategorie hat – auch diese
  const placeVisible = p => savedOnly ? savedIds.has(p.id)
    : savedIds.has(p.id) || (activeCats.has(p.category) && (!p.sub || activeSubs.has(p.sub)));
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
      ${c.optIn && !CATEGORIES[i - 1]?.optIn ? `<li class="filter-sep">${esc(t('filter.extras'))} <small>${esc(t('filter.extras_note'))}</small></li>` : ''}
      <li><label>
        <input type="checkbox" value="${c.id}" ${activeCats.has(c.id) ? 'checked' : ''}>
        <span class="dot" style="background:${c.color}"></span>
        <span class="name">${esc(catName(c)).replace('/', '/<wbr>')}</span>
        <span class="count">${counts[c.id] || 0}</span>
      </label></li>
      ${c.subs && activeCats.has(c.id) ? `<li class="sub-row">${c.subs.map(s => `
        <label class="sub-check">
          <input type="checkbox" data-sub="${s.id}" ${activeSubs.has(s.id) ? 'checked' : ''}>
          <span class="name">${subIcon(s)} ${esc(catName(s))}</span>
          <span class="count">${counts[s.id] || 0}</span>
        </label>`).join('')}</li>` : ''}`).join('');
    renderChips();
  }

  // Pills über der Karte: "Alle" + Events + (♥ Gespeichert) + Kategorien; ist eine Kategorie mit Unterkategorien gewählt, folgen deren Pills
  function renderChips() {
    const all = isAllBase() && !savedOnly;
    $('#chips').innerHTML =
      `<button class="chip all ${all ? 'on' : ''}" data-chip="all">${esc(t('chip.all'))}</button>` +
      (savedIds.size ? `<button class="chip saved ${savedOnly ? 'on' : ''}" data-chip="saved">♥ ${esc(t('chip.saved'))} <small>${savedIds.size}</small></button>` : '') +
      `<button class="chip ${showEvents ? 'on' : ''}" data-chip="events">📅 ${esc(t('chip.events'))}</button>` +
      CATEGORIES.map(c => {
        const on = !savedOnly && (c.optIn || !isAllBase()) && activeCats.has(c.id);
        const subChips = on && c.subs
          ? c.subs.map(s => `<button class="chip sub ${activeSubs.has(s.id) && subsOf(c.id).some(x => !activeSubs.has(x.id)) ? 'on' : ''}" data-subchip="${s.id}">${subIcon(s)} ${esc(catName(s))}</button>`).join('')
          : '';
        return `<button class="chip ${on ? 'on' : ''}" data-chip="${c.id}">${c.icon} ${esc(catName(c))}</button>${subChips}`;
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
    if (id === 'saved') { savedOnly = !savedOnly; renderChips(); renderMarkers(); return; }
    if (id !== 'events') savedOnly = false;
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
    savedOnly = false;
    if (e.target.dataset.sub) toggleSub(e.target.dataset.sub);
    else e.target.checked ? activeCats.add(e.target.value) : activeCats.delete(e.target.value);
    renderFilterList(); applyFilter();
  });
  $('[data-filter-all]').addEventListener('click', () => { savedOnly = false; baseIds.forEach(id => activeCats.add(id)); resetSubs(); renderFilterList(); applyFilter(); });
  $('[data-filter-none]').addEventListener('click', () => { savedOnly = false; activeCats.clear(); renderFilterList(); applyFilter(); });
  $('#show-events').checked = showEvents;
  $('#show-events').addEventListener('change', e => { showEvents = e.target.checked; renderChips(); applyFilter(); });
  $('#filter-btn').addEventListener('click', () => {
    const p = $('#filter-panel'); p.hidden = !p.hidden;
    $('#filter-btn').setAttribute('aria-expanded', String(!p.hidden));
  });

  function applyFilter() {
    saveFilter();
    renderMarkers();
  }

  /* =========================================================
     1. KARTE
     ========================================================= */
  const map = L.map('map', { zoomControl: false }).setView([48.2085, 16.3721], 13);
  L.control.zoom({ position: 'bottomright', zoomInTitle: '+', zoomOutTitle: '−' }).addTo(map);

  // Mein Standort (wie bei Google Maps): Start bleibt die Wien-Ansicht, erst ein Tipp auf den Button zoomt zum Standort
  let meDot = null, meRing = null, meWatch = null, meFollow = false;
  const LocateControl = L.Control.extend({
    options: { position: 'bottomright' },
    onAdd() {
      const b = L.DomUtil.create('button', 'locate-btn');
      b.type = 'button'; b.title = t('map.locate'); b.setAttribute('aria-label', t('map.locate'));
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
    if (!('geolocation' in navigator)) { toast(t('loc.unsupported')); return; }
    if (meDot) { map.setView(meDot.getLatLng(), Math.max(map.getZoom(), 16)); return; } // schon bekannt → hinspringen
    btn.classList.add('busy'); meFollow = true;
    meWatch = navigator.geolocation.watchPosition(
      pos => { btn.classList.remove('busy'); btn.classList.add('on'); showMe(pos); },
      err => {
        btn.classList.remove('busy'); meFollow = false;
        if (meWatch != null) { navigator.geolocation.clearWatch(meWatch); meWatch = null; }
        toast(err.code === 1 ? t('loc.denied') : t('loc.fail'));
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  }
  // OSM-Kacheln; per CSS-Filter (.leaflet-tile-pane) ruhiger dargestellt
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: t('attr') }).addTo(map);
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

  function pinIcon(cat, isEvent, sub, saved) {
    const c = CAT_BY_ID[cat] || CAT_BY_ID.sonstiges;
    const s = SUB_BY_ID[sub];
    const heart = saved ? '<i class="pin-heart">♥</i>' : '';
    if (!isEvent && s?.mark) { // Text-Pin, z. B. grünes „V“ für vegan
      return L.divIcon({
        className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16],
        html: `<div class="pin pin-mark" style="background:${s.markColor}"><span>${s.mark}</span>${heart}</div>`,
      });
    }
    const icon = isEvent ? '📅' : (s?.icon || c.icon);
    return L.divIcon({
      className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16],
      html: `<div class="pin ${isEvent ? 'event' : ''}" style="background:${c.color}"><span>${icon}</span>${heart}</div>`,
    });
  }
  // Symbol einer Unterkategorie für Listen/Chips/Popups
  const subIcon = s => s.mark ? `<b class="vmark" style="background:${s.markColor}">${s.mark}</b>` : s.icon;
  const placeIcon = p => SUB_BY_ID[p.sub] ? subIcon(SUB_BY_ID[p.sub]) : (CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges).icon;
  const HEART = '<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 6.9 4.5c2.1 0 3.6 1.2 5.1 3 1.5-1.8 3-3 5.1-3 3.5 0 5.5 3.5 4.2 6.8-1.8 4.6-9.3 9.2-9.3 9.2Z"/></svg>';

  function placePopup(p) {
    const c = CAT_BY_ID[p.category];
    const s = SUB_BY_ID[p.sub];
    const route = `https://www.openstreetmap.org/directions?to=${p.lat}%2C${p.lon}`;
    const hours = TX.placeField(p, 'opening_hours');
    const desc = TX.placeField(p, 'description');
    const fav = Account.isFavPlace(p.id);
    return `<div class="popup">
      <h3>${esc(TX.placeName(p))}</h3>
      <div class="cat">${s ? `${subIcon(s)} ${esc(catName(s))}` : `${c.icon} ${esc(catName(c))}`}</div>
      ${p.address ? `<p>📍 ${esc(p.address)}</p>` : ''}
      ${p.access24 && !p.opening_hours ? `<p>🕑 ${esc(t('pop.247'))}</p>` : ''}
      ${p.tools?.length ? `<p>🧰 ${esc(p.tools.map(TX.phrase).join(', '))}</p>` : ''}
      ${hours ? `<p>🕑 ${esc(p.opening_hours === '24/7' ? t('pop.247h') : hours)}</p>` : ''}
      ${desc ? `<p>${esc(desc)}</p>` : ''}
      <div class="save-row">
        <button class="save-btn ${fav ? 'on' : ''}" data-save-place="${esc(p.id)}" aria-pressed="${fav}">${HEART}<span>${esc(t(fav ? 'pop.saved' : 'pop.save'))}</span></button>
        <button class="save-btn" data-list-place="${esc(p.id)}">＋ <span>${esc(t('pop.list'))}</span></button>
      </div>
      <div class="actions">
        ${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(t('pop.website'))}</a>` : ''}
        <a href="${route}" target="_blank" rel="noopener">${esc(t('pop.route'))}</a>
        <button data-share-place="${esc(p.id)}">${esc(t('pop.share'))}</button>
        ${p.osmId ? `<a href="https://www.openstreetmap.org/${p.osmType}/${p.osmId}" target="_blank" rel="noopener">${esc(t('pop.osm'))}</a>` : ''}
      </div>
      ${p.attribution ? `<p class="popup-src">${esc(t('pop.source'))}: ${esc(p.attribution)}</p>` : ''}</div>`;
  }

  function eventPopup(ev) {
    const c = CAT_BY_ID[ev.category];
    const d = new Date(ev.start);
    const desc = evT(ev, 'description');
    return `<div class="popup">
      <h3>${esc(evT(ev, 'title'))}${ev.demo ? '<span class="demo-tag">Demo</span>' : ''}</h3>
      <div class="cat">${c.icon} ${esc(catName(c))} · ${esc(t('pop.event'))}</div>
      <p>📅 ${fmtShort.format(d)}, ${timeOf(ev.start)}–${timeOf(ev.end)}</p>
      <p>📍 ${esc(ev.address || ev.place)}</p>
      ${desc ? `<p>${esc(desc)}</p>` : ''}
      <div class="actions">
        ${ev.website ? `<a href="${esc(ev.website)}" target="_blank" rel="noopener">${esc(t('pop.website'))}</a>` : ''}
        <button data-share-event="${esc(ev.id)}">${esc(t('pop.share'))}</button>
        <button data-open-event="${esc(ev.id)}">${esc(t('pop.details'))}</button>
      </div></div>`;
  }

  function placeMarker(p) {
    return L.marker([p.lat, p.lon], { icon: pinIcon(p.category, false, p.sub, savedIds.has(p.id)), title: TX.placeName(p) })
      .bindPopup(() => placePopup(p), POPUP_OPTS);
  }

  function renderMarkers() {
    cluster.clearLayers(); eventLayer.clearLayers(); markerById.clear();
    const ms = [];
    for (const p of places) {
      if (!placeVisible(p)) continue;
      const m = placeMarker(p);
      markerById.set(p.id, m); ms.push(m);
    }
    cluster.addLayers(ms);
    if (showEvents && !savedOnly) {
      const from = startOfToday(), to = new Date(from); to.setDate(to.getDate() + 7);
      for (const ev of events) {
        const d = new Date(ev.start);
        if (d < from || d >= to || !activeCats.has(ev.category) || ev.lat == null) continue;
        const m = L.marker([ev.lat, ev.lon], { icon: pinIcon(ev.category, true), title: evT(ev, 'title'), zIndexOffset: 500 })
          .bindPopup(() => eventPopup(ev), POPUP_OPTS);
        m.addTo(eventLayer); markerById.set(ev.id, m);
      }
    }
  }

  // Nach ♥/Liste: nur den betroffenen Marker (Herz am Pin) und ein offenes Popup aktualisieren
  function refreshPlace(id) {
    const m = markerById.get(id), p = placeById(id);
    if (!m || !p) return;
    m.setIcon(pinIcon(p.category, false, p.sub, savedIds.has(id)));
    if (m.isPopupOpen()) m.setPopupContent(placePopup(p));
  }

  function focusOnMap(item, isEvent) {
    if (!item || item.lat == null) { toast(t('toast.nomap')); return; }
    showTab('karte');
    setTimeout(() => {
      // Kategorie ggf. einschalten, damit der Marker sichtbar ist
      if (!isEvent && !placeVisible(item)) {
        savedOnly = false; activeCats.add(item.category); if (item.sub) activeSubs.add(item.sub);
        renderFilterList(); applyFilter();
      } else if (isEvent && !activeCats.has(item.category)) {
        activeCats.add(item.category); renderFilterList(); applyFilter();
      }
      let m = markerById.get(item.id);
      if (!m && isEvent) {
        m = L.marker([item.lat, item.lon], { icon: pinIcon(item.category, true), zIndexOffset: 500 })
          .bindPopup(() => eventPopup(item), POPUP_OPTS).addTo(eventLayer);
        markerById.set(item.id, m);
      }
      if (!m) { map.setView([item.lat, item.lon], 17); return; } // z. B. gespeicherter Ort, der nicht mehr in den Daten ist
      if (cluster.hasLayer(m)) cluster.zoomToShowLayer(m, () => m.openPopup());
      else { map.setView([item.lat, item.lon], 17); m.openPopup(); }
    }, 50);
  }

  // Popup-Buttons (Event-Delegation)
  document.addEventListener('click', e => {
    const sp = e.target.closest('[data-share-place]');
    if (sp) { const p = placeById(sp.dataset.sharePlace); if (p) share(TX.placeName(p), t('share.place', { cat: catName(CAT_BY_ID[p.category]), addr: p.address }), `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=18/${p.lat}/${p.lon}`); }
    const se = e.target.closest('[data-share-event]');
    if (se) shareEvent(events.find(x => x.id === se.dataset.shareEvent));
    const sv = e.target.closest('[data-save-place]');
    if (sv) { const p = placeById(sv.dataset.savePlace); if (p) toggleFavPlace(p); }
    const lp = e.target.closest('[data-list-place]');
    if (lp) { const p = placeById(lp.dataset.listPlace); if (p) openListSheet(p); }
  });

  function shareEvent(ev) {
    if (!ev) return;
    share(evT(ev, 'title'), t('share.event', { date: fmtShort.format(new Date(ev.start)), time: timeOf(ev.start), place: ev.place }));
  }

  // Orte laden
  let statusTimer;
  async function loadPlaces(force) {
    const status = $('#map-status');
    clearTimeout(statusTimer); status.classList.remove('mini');
    status.textContent = t('status.loading');
    if (!force && !places.some(p => p.osmId)) { // noch keine OSM-Daten angezeigt
      const instant = getInstantOsmPlaces();
      if (instant.length) {
        places = withCurated(instant);
        renderFilterList(); renderMarkers();
        status.textContent = t('status.updating');
      }
    }
    try {
      const { places: osm, source, time } = await loadOsmPlaces(force);
      places = withCurated(osm);
      const when = time ? new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short' }).format(time) : '';
      const note = { live: '', cache: '', 'cache-alt': t('status.alt', { when }), snapshot: t('status.snap', { when: when ? t('status.asof', { when }) : '' }) }[source];
      status.innerHTML = esc(t('status.places', { n: places.length, note }));
      if (source === 'live' || source === 'cache') statusTimer = setTimeout(() => { status.textContent = ''; }, 2500);
      else { status.insertAdjacentHTML('beforeend', ` · <a href="#" data-retry>${esc(t('status.reload'))}</a>`); statusTimer = setTimeout(() => status.classList.add('mini'), 3000); }
    } catch (err) {
      console.error(err);
      status.innerHTML = `${esc(t('status.error'))} <a href="#" data-retry>${esc(t('status.retry'))}</a>`;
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
    const hit = (...xs) => xs.some(x => norm(x).includes(q));
    const matchCat = id => hit(CAT_BY_ID[id].name, CAT_BY_ID[id].name_en);
    const matchSub = id => !!id && hit(SUB_BY_ID[id]?.name, SUB_BY_ID[id]?.name_en);
    const pl = places.filter(p => hit(p.name, TX.placeName(p), p.address) || matchCat(p.category) || matchSub(p.sub)).slice(0, 8);
    const ev = events.filter(e => new Date(e.start) >= today && (hit(e.title, e.title_en, e.place) || matchCat(e.category))).slice(0, 5);
    srItems = [];
    let html = '';
    if (pl.length) { html += `<li class="sr-head">${esc(t('sr.places'))}</li>`; pl.forEach(p => { srItems.push({ type: 'place', item: p }); html += `<li data-i="${srItems.length - 1}">${savedIds.has(p.id) ? '<span class="sr-heart">♥</span> ' : ''}${placeIcon(p)} ${esc(TX.placeName(p))}<small>${esc(p.address.split(',').pop() || '')}</small></li>`; }); }
    if (ev.length) { html += `<li class="sr-head">${esc(t('sr.events'))}</li>`; ev.forEach(e => { srItems.push({ type: 'event', item: e }); html += `<li data-i="${srItems.length - 1}">📅 ${esc(evT(e, 'title'))}<small>${fmtShort.format(new Date(e.start))}</small></li>`; }); }
    srItems.push({ type: 'address' });
    html += `<li data-i="${srItems.length - 1}">🔎 ${esc(t('sr.addr', { q: searchInput.value.trim() }))}</li>`;
    results.innerHTML = html; results.hidden = false;
  }

  async function searchAddress(q) {
    // Nominatim (OSM-Geocoder), auf Wien begrenzt
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=at&bounded=1&viewbox=16.18,48.33,16.58,48.11&q=${encodeURIComponent(q)}`;
    try {
      const [hit] = await (await fetch(url, { headers: { 'Accept-Language': LANG } })).json();
      if (!hit) return toast(t('toast.noaddr'));
      map.setView([+hit.lat, +hit.lon], 17);
      L.popup().setLatLng([+hit.lat, +hit.lon]).setContent(esc(hit.display_name)).openOn(map);
    } catch (_) { toast(t('toast.addrerr')); }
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
     Gespeichertes: ♥ Orte, Listen, ♥ Events (nur mit Profil)
     ========================================================= */
  function needProfile() {
    toast(t('need.profile'), { label: t('need.create'), fn: () => {
      if (!$('#event-detail').hidden) closeDetail();
      map.closePopup(); showTab('profil'); openPseg('profil');
    } });
  }

  function toggleFavPlace(p) {
    if (!Account.profile()) return needProfile();
    const added = Account.toggleFavPlace(p);
    toast(added ? t('fav.added') : t('fav.removed'));
    refreshPlace(p.id);
  }

  /* ---------- Sheet „Speichern in …“ (♥ Favoriten + eigene Listen) ---------- */
  let sheetPlace = null;
  function openListSheet(p) {
    if (!Account.profile()) return needProfile();
    sheetPlace = p;
    $('#sheet-place').innerHTML = `${placeIcon(p)} ${esc(TX.placeName(p))}`;
    renderSheet();
    $('#list-sheet').hidden = false;
  }
  function renderSheet() {
    const p = sheetPlace; if (!p) return;
    const row = (id, label, on, count) => `<li><label><input type="checkbox" data-sheet="${esc(id)}" ${on ? 'checked' : ''}><span>${label}</span><small>${count}</small></label></li>`;
    $('#sheet-lists').innerHTML =
      row('fav', esc(t('sheet.favs')), Account.isFavPlace(p.id), Account.favPlaces().length) +
      Account.lists().map(l => row(l.id, esc(l.name), Account.inList(l.id, p.id), l.items.length)).join('');
  }
  function closeSheet() { $('#list-sheet').hidden = true; if (sheetPlace) refreshPlace(sheetPlace.id); sheetPlace = null; }
  $('#sheet-lists').addEventListener('change', e => {
    const id = e.target.dataset.sheet; if (!id || !sheetPlace) return;
    if (id === 'fav') Account.toggleFavPlace(sheetPlace);
    else Account.toggleInList(id, sheetPlace); // kein Hinweis nötig – das Häkchen zeigt es
    renderSheet();
  });
  $('#sheet-new').addEventListener('submit', e => {
    e.preventDefault();
    const name = e.target.name.value.trim(); if (!name || !sheetPlace) return;
    const l = Account.createList(name);
    Account.toggleInList(l.id, sheetPlace);
    e.target.reset();
    renderSheet();
  });
  $('#sheet-done').addEventListener('click', closeSheet);
  $('#list-sheet').addEventListener('click', e => { if (e.target.id === 'list-sheet') closeSheet(); });

  /* =========================================================
     2. KALENDER
     ========================================================= */

  const eventById = id => events.find(x => x.id === id);

  /* ---------- Favoriten (♥) ---------- */
  let favs = Account.favEvents();
  const heartBtn = id => `<button class="heart-btn ${favs.has(id) ? 'on' : ''}" data-fav="${esc(id)}" aria-pressed="${favs.has(id)}" aria-label="${esc(t(favs.has(id) ? 'fav.remove' : 'fav.add'))}">${HEART}</button>`;

  function toggleFav(id) {
    if (!Account.profile()) return needProfile();
    const added = Account.toggleFavEvent(id);
    toast(added ? t('fav.added') : t('fav.removed'));
  }

  /* ---------- Stichwörter (#) ---------- */
  const activeTags = new Set();
  // Stichwörter der kommenden Events, häufigste zuerst (neu berechnet, wenn echte Events geladen sind)
  let allTags = [];
  function computeTags() {
    const count = {};
    const now = new Date();
    events.filter(e => new Date(e.end) >= now).forEach(e => (e.tags || []).forEach(x => { count[x] = (count[x] || 0) + 1; }));
    allTags = Object.keys(count).sort((a, b) => count[b] - count[a] || TX.tag(a).localeCompare(TX.tag(b), LANG));
    [...activeTags].forEach(x => { if (!count[x]) activeTags.delete(x); });
  }
  computeTags();

  function renderTagChips() {
    $('#tag-chips').innerHTML = allTags.map(x =>
      `<button class="tag-chip ${activeTags.has(x) ? 'on' : ''}" data-tag="${esc(x)}">#${esc(TX.tag(x))}</button>`).join('');
    $('#tag-reset').hidden = activeTags.size === 0;
  }
  $('#tag-chips').addEventListener('click', e => {
    const b = e.target.closest('[data-tag]'); if (!b) return;
    activeTags.has(b.dataset.tag) ? activeTags.delete(b.dataset.tag) : activeTags.add(b.dataset.tag);
    renderCalendar();
  });
  $('#tag-reset').addEventListener('click', () => { activeTags.clear(); renderCalendar(); });

  // Kalender hat eigene Filter (Zeitraum, #Stichwörter) – der Kategorien-Filter der Karte gilt hier nicht
  const matches = e => (activeTags.size === 0 || (e.tags || []).some(x => activeTags.has(x)));
  // Mehrtägige Events (z. B. Flohmarkt Di–Do) erscheinen an jedem Tag zwischen Start- und Enddatum.
  // Langläufer (> 7 Tage, z. B. Ausstellungen) stehen nicht in jeder Tagesliste, sondern gesammelt unter "läuft gerade".
  const isLong = e => (new Date(e.end.slice(0, 10)) - new Date(e.start.slice(0, 10))) / 864e5 > 7;
  const runsOn = (e, key) => e.start.slice(0, 10) <= key && e.end.slice(0, 10) >= key;
  function ongoingBlock(givenList, label = t('cal.ongoing')) {
    const list = givenList;
    if (!list.length) return '';
    return `<li class="list-sep">${esc(label)} · ${list.length}</li>` + list.map(e => {
      const c = CAT_BY_ID[e.category];
      return `<li class="event-item ongoing" data-open-event="${esc(e.id)}" tabindex="0" role="button" aria-label="${esc(evT(e, 'title'))} – ${esc(t('cal.details'))}">
        <div class="body">
          <div class="title">${c.icon} ${esc(evT(e, 'title'))}</div>
          <div class="meta">${[evT(e, 'type'), t('cal.until', { d: fmtDate(e.end) }), e.place].filter(Boolean).map(esc).join(' · ')}</div>
        </div>
        ${heartBtn(e.id)}
      </li>`;
    }).join('');
  }

  function eventItems(list, withDate, emptyText) {
    if (!list.length) return `<li class="empty">${esc(emptyText || (activeTags.size ? t('cal.none_day_tags') : t('cal.none_day')))}</li>`;
    const now = Date.now();
    return list.map(e => {
      const c = CAT_BY_ID[e.category];
      const past = new Date(e.end) < now;
      return `<li class="event-item ${past ? 'past' : ''}" data-open-event="${esc(e.id)}" tabindex="0" role="button" aria-label="${esc(evT(e, 'title'))} – ${esc(t('cal.details'))}">
        <span class="time">${withDate ? `<small>${fmtDayMonth(e.start)}</small>` : ''}${e.allDay ? `<small>${t('cal.allday')}</small>` : timeOf(e.start)}</span>
        <div class="body">
          <div class="title">${c.icon} ${esc(evT(e, 'title'))}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}</div>
          <div class="meta">${[evT(e, 'type'), e.noEnd || e.allDay ? '' : t('cal.until', { d: timeOf(e.end) }), e.place].filter(Boolean).map(esc).join(' · ')}</div>
          ${e.tags?.length ? `<div class="mini-tags">${e.tags.slice(0, 3).map(x => `<span class="${activeTags.has(x) ? 'hit' : ''}">#${esc(TX.tag(x))}</span>`).join('')}</div>` : ''}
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
    if (e.key === 'Escape' && !$('#list-sheet').hidden) closeSheet();
    else if (e.key === 'Escape' && !$('#event-detail').hidden) history.back();
  });

  /* ---------- Ansicht: Kalender | Favoriten ---------- */
  let calView = 'kalender';
  function setCalView(v) {
    calView = v;
    $$('[data-calview]').forEach(x => x.classList.toggle('active', x.dataset.calview === v));
    $('#calview-kalender').hidden = calView !== 'kalender';
    $('#calview-favoriten').hidden = calView !== 'favoriten';
    renderCalendar();
  }
  $$('[data-calview]').forEach(b => b.addEventListener('click', () => setCalView(b.dataset.calview)));

  function renderFavs() {
    $('#fav-count').textContent = favs.size || '';
    if (calView !== 'favoriten') return;
    const list = events.filter(e => favs.has(e.id) && matches(e));
    const now = Date.now();
    const upcoming = list.filter(e => new Date(e.end) >= now);
    const past = list.filter(e => new Date(e.end) < now).reverse();
    $('#fav-events').innerHTML = !Account.profile()
      ? `<li class="empty fav-empty">${esc(t('places.need'))}<br><button class="link-btn" data-goto-profile>${esc(t('need.create'))} →</button></li>`
      : !favs.size
        ? `<li class="empty fav-empty">${esc(t('cal.fav_empty'))}</li>`
        : eventItems(upcoming, true, t('cal.fav_none')) +
          (past.length ? `<li class="list-sep">${esc(t('cal.past'))}</li>` + eventItems(past, true) : '');
  }

  /* ---------- Detailansicht ---------- */
  let detailId = null;
  const fmtDate = iso => { const [y, m, d] = iso.slice(0, 10).split('-'); return `${d}.${m}.${y}`; }; // TT.MM.JJJJ
  // "17:00 – 19:00 Uhr", "ab 17:00 Uhr" (kein Ende bekannt) oder "ganztägig"
  function timeLabel(e) {
    if (e.allDay) return t('det.allday');
    if (e.noEnd) return t('det.from', { t: timeOf(e.start) });
    return t('det.time', { a: timeOf(e.start), b: timeOf(e.end) });
  }

  function renderDetailFav() {
    const on = favs.has(detailId);
    const b = $('#detail-fav');
    b.innerHTML = HEART; b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', t(on ? 'fav.remove' : 'fav.add'));
  }

  function openDetail(id, fromHistory) {
    const e = eventById(id); if (!e) return;
    detailId = id;
    const c = CAT_BY_ID[e.category];
    const price = evT(e, 'price');
    $('#detail-cat').innerHTML = `${c.icon} ${esc(evT(e, 'type') || catName(c))}${price ? ' · ' + esc(price) : ''}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}`;
    const src = $('#detail-source');
    src.innerHTML = e.source?.url
      ? t('det.source', { link: `<a href="${esc(e.source.url)}" target="_blank" rel="noopener">${esc(e.source.name || new URL(e.source.url).hostname)}</a>` })
      : '';
    $('#detail-title').textContent = evT(e, 'title');
    $('#detail-time').textContent = timeLabel(e) + ' · ' + fmtDate(e.start) +
      (e.end.slice(0, 10) !== e.start.slice(0, 10) ? ' – ' + fmtDate(e.end) : '');
    const addr = e.address || e.place;
    const a = $('#detail-address');
    a.textContent = '📍 ' + addr;
    a.href = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addr)}`;
    $('#detail-tags').innerHTML = (e.tags || []).map(x => `<button class="tag-chip" data-detail-tag="${esc(x)}">#${esc(TX.tag(x))}</button>`).join('');
    $('#detail-desc').textContent = evT(e, 'description') || t('det.nodesc');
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
    ].join('') || `<p class="hint">${esc(t('det.nocontact'))}</p>`;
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
    const price = evT(e, 'price');
    return [
      evT(e, 'description'),
      e.registration ? t('ics.reg', { u: e.registration.url || t('ics.link_soon') }) : '',
      price ? t('ics.price', { p: price }) : '',
      e.contact?.name ? t('ics.contact', { c: [e.contact.name, e.contact.email, e.contact.phone].filter(Boolean).join(', ') }) : '',
      e.source?.url ? t('ics.source', { u: e.source.url }) : '',
      t('ics.found'),
    ].filter(Boolean).join('\n\n');
  }
  // Ort + Adresse, ohne Doppelungen wie "Online (Vetmeduni), Online"
  const calLocation = e => [e.place, e.address].filter((v, i, a) => v && !(i > 0 && (a[0] || '').toLowerCase().includes(v.toLowerCase()))).join(', ');

  function googleCalUrl(e) {
    const ct = calTimes(e);
    const dates = ct.allDay ? `${compact(ct.start)}/${compact(ct.end)}` : `${compact(ct.start)}00/${compact(ct.end)}00`;
    const p = new URLSearchParams({ action: 'TEMPLATE', text: evT(e, 'title'), dates, details: calDescription(e), location: calLocation(e) });
    if (!ct.allDay) p.set('ctz', TZ);
    return 'https://calendar.google.com/calendar/render?' + p.toString();
  }

  function buildIcs(e) {
    const ct = calTimes(e);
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
    const title = evT(e, 'title');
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
      ct.allDay ? `DTSTART;VALUE=DATE:${compact(ct.start)}` : `DTSTART;TZID=${TZ}:${compact(ct.start)}00`,
      ct.allDay ? `DTEND;VALUE=DATE:${compact(ct.end)}` : `DTEND;TZID=${TZ}:${compact(ct.end)}00`,
      `SUMMARY:${escIcs(title)}`,
      `DESCRIPTION:${escIcs(calDescription(e))}`,
      `LOCATION:${escIcs(calLocation(e))}`,
      e.lat != null ? `GEO:${e.lat};${e.lon}` : '',
      e.source?.url ? `URL:${e.source.url}` : '',
      // Erinnerung 1 Stunde vorher (bei ganztägigen Events am Vortag um 18 Uhr)
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escIcs(title)}`, ct.allDay ? 'TRIGGER:-PT6H' : 'TRIGGER:-PT1H', 'END:VALARM',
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
      try { await navigator.share({ files: [file], title: evT(e, 'title') }); return; } catch (err) { if (err.name === 'AbortError') return; }
    }
    // Sonst: Datei herunterladen und öffnen (Mac öffnet Apple Kalender, Windows Outlook, Android den Standardkalender)
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: icsFileName(e) });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast(kind === 'samsung' ? t('ics.samsung') : t('ics.loaded'));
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
    if (e.currentTarget.dataset.empty) { e.preventDefault(); toast(t('det.reg_soon')); }
  });
  $('#detail-tags').addEventListener('click', e => {
    const b = e.target.closest('[data-detail-tag]'); if (!b) return;
    activeTags.clear(); activeTags.add(b.dataset.detailTag);
    range = 'all'; selectedDay = null;
    history.back();
    showTab('kalender');
    setTimeout(() => $('.list-box').scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
    toast(t('cal.filtered', { t: TX.tag(b.dataset.detailTag) }));
  });

  /* ---------- Liste aller Events: Filter nach Zeitraum + #Stichwörtern ---------- */
  // range: all (Standard) | tomorrow | week | month | custom (Von–Bis) | day (aus Karten-Popup)
  let range = 'all';
  let selectedDay = null; // JJJJ-MM-TT, wenn range === 'day'
  const fmtDayHead = new Intl.DateTimeFormat(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtShortDate = key => { const [, m, d] = key.split('-'); return LANG === 'en' ? `${d}/${m}/` : `${d}.${m}.`; };
  const plusDays = n => { const d = startOfToday(); d.setDate(d.getDate() + n); return dayKey(d); };
  const RANGE_KEY = { tomorrow: 'range.tomorrow', week: 'range.week', month: 'range.month' };

  // Liefert [von, bis] als JJJJ-MM-TT (beide inklusive)
  function rangeBounds() {
    const td = dayKey(startOfToday());
    switch (range) {
      case 'tomorrow': return [plusDays(1), plusDays(1)];
      case 'week': { const wd = (startOfToday().getDay() + 6) % 7; return [td, plusDays(6 - wd)]; }       // bis Sonntag
      case 'month': { const d = startOfToday(); return [td, dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0))]; } // bis Monatsende
      case 'custom': {
        let from = $('#range-from').value || td, to = $('#range-to').value || from;
        if (to < from) [from, to] = [to, from];
        return [from, to];
      }
      case 'day': return [selectedDay, selectedDay];
      default: return [plusDays(1), '9999-12-31']; // „Alle“ ab morgen – heute steht schon oben in der schwarzen Box
    }
  }

  function rangeLabel() {
    const [from, to] = rangeBounds();
    if (range === 'day') return from === dayKey(startOfToday()) ? t('cal.today') : fmtDayHead.format(new Date(from + 'T12:00'));
    if (range === 'custom') return from === to ? fmtShortDate(from) : `${fmtShortDate(from)} – ${fmtShortDate(to)}`;
    return RANGE_KEY[range] ? t(RANGE_KEY[range]) : t('cal.all');
  }

  function renderActiveFilters() {
    let html = '';
    if (range !== 'all') html += `<button class="af-chip" data-af="range">📅 ${esc(rangeLabel())} <i aria-hidden="true">✕</i></button>`;
    activeTags.forEach(x => { html += `<button class="af-chip" data-af-tag="${esc(x)}">#${esc(TX.tag(x))} <i aria-hidden="true">✕</i></button>`; });
    const n = (range !== 'all' ? 1 : 0) + activeTags.size;
    if (n > 1) html += `<button class="af-clear" data-af="all">${esc(t('cal.reset_all'))}</button>`;
    $('#active-filters').innerHTML = html;
    $('#list-filter-badge').hidden = n === 0;
    $('#list-filter-badge').textContent = n;
  }

  function renderRangeList() {
    const [from, to] = rangeBounds();
    $('#list-title').textContent = range === 'all' && !activeTags.size ? t('cal.all') : rangeLabel();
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
    if (!short.length) html = eventItems([], false, activeTags.size ? t('cal.none_range_tags') : t('cal.none_range'));
    else if (singleDay) html = eventItems(short);
    else days.forEach(k => {
      const head = k === dayKey(startOfToday()) ? t('cal.today') : k === plusDays(1) ? t('cal.tomorrow') : fmtDayHead.format(new Date(k + 'T12:00'));
      html += `<li class="list-sep day-sep">${esc(head)} · ${groups.get(k).length}</li>` + eventItems(groups.get(k));
    });
    html += ongoingBlock(long, singleDay ? t('cal.runs_day') : t('cal.runs_range'));
    $('#day-events').innerHTML = html;

    const n = short.length + long.length;
    const span = range === 'all'
      ? (days.length ? t('cal.from_tomorrow', { d: fmtShortDate(days[days.length - 1]) + days[days.length - 1].slice(0, 4) }) : '')
      : singleDay ? '' : `${fmtShortDate(from)} – ${fmtShortDate(to)}`;
    $('#range-count').textContent = `${n === 1 ? t('cal.count1') : t('cal.count', { n })}${span ? ' · ' + span : ''}`;
    renderActiveFilters();
  }

  // Zeitraum-Picker (Filter → „Zeitraum“): 1. Tipp = Start, 2. Tipp = Ende, danach neu beginnen
  $('#rp-weekdays').innerHTML = t('rp.weekdays').split(' ').map(d => `<span>${esc(d)}</span>`).join('');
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
    $('#rp-hint').textContent = rpPicking ? t('rp.end') : from ? t('rp.new') : t('rp.start');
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
    $('#today-big').textContent = t('cal.today_is', { date: fmtLong.format(today) });
    const todayAll = events.filter(e => runsOn(e, todayKey));
    $('#today-events').innerHTML = eventItems(todayAll.filter(e => !isLong(e)), false, t('cal.none_today')) +
      ongoingBlock(todayAll.filter(isLong));

    if (range === 'custom') renderPicker();
    renderRangeList();
  }

  // Um Mitternacht "Heute" aktualisieren
  setInterval(() => {
    const label = fmtShort.format(new Date());
    if ($('#today-label').textContent !== label) { $('#today-label').textContent = label; renderCalendar(); renderMarkers(); }
  }, 60 * 1000);

  /* =========================================================
     3. PROFIL – Profil, Meine Orte, Sprache
     ========================================================= */
  let pseg = 'profil';
  let profileMode = 'view';      // view | edit (ohne Profil: Erstellen)
  let pendingAvatar;             // undefined = unverändert, '' = entfernen, sonst Bild (data-URL)

  function openPseg(name) {
    pseg = name;
    $$('[data-pseg]').forEach(b => b.classList.toggle('active', b.dataset.pseg === name));
    $$('.pseg').forEach(p => { p.hidden = p.id !== 'pseg-' + name; });
    renderProfileTab();
  }
  $$('[data-pseg]').forEach(b => b.addEventListener('click', () => openPseg(b.dataset.pseg)));

  function renderProfileTab() {
    if (pseg === 'profil') renderProfile();
    if (pseg === 'orte') renderMyPlaces();
    if (pseg === 'sprache') $$('input[name="lang"]').forEach(r => { r.checked = r.value === LANG; });
  }

  const initials = p => ((p.firstName || p.displayName || '?')[0] + (p.lastName?.[0] || '')).toUpperCase();
  const avatarHtml = (p, size = 'lg') => p.avatar
    ? `<img class="avatar ${size}" src="${esc(p.avatar)}" alt="">`
    : `<span class="avatar ${size} initials">${esc(initials(p))}</span>`;

  // Profilbild verkleinern (quadratisch, 256 px), damit es lokal gespeichert werden kann
  function readAvatar(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
        const s = Math.min(img.width, img.height);
        c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, S, S);
        URL.revokeObjectURL(img.src);
        resolve(c.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = reject;
      img.src = URL.createObjectURL(file);
    });
  }

  // Bildauswahl (Vorschau + Buttons), gemeinsam für Erstellen und Bearbeiten
  function photoField(current) {
    const show = pendingAvatar !== undefined ? pendingAvatar : current;
    return `<div class="photo-field">
      ${show ? `<img class="avatar md" src="${esc(show)}" alt="">` : '<span class="avatar md initials">📷</span>'}
      <div>
        <label class="small-btn">${esc(t(show ? 'prof.photo_change' : 'prof.photo_pick'))}<input type="file" accept="image/*" data-photo hidden></label>
        ${show ? `<button type="button" class="link-btn" data-photo-remove>${esc(t('prof.photo_remove'))}</button>` : ''}
      </div>
    </div>`;
  }

  function renderProfile() {
    const box = $('#pseg-profil');
    const p = Account.profile();
    if (!p) {
      box.innerHTML = `<form id="profile-create" class="card form" novalidate>
        <h2>${esc(t('prof.create_h'))}</h2>
        <p class="muted">${esc(t('prof.create_p'))}</p>
        <label>${esc(t('prof.email'))} <input name="email" type="email" required autocomplete="email" maxlength="120"></label>
        <div class="row2">
          <label>${esc(t('prof.first'))} <input name="firstName" required autocomplete="given-name" maxlength="40"></label>
          <label>${esc(t('prof.last'))} <input name="lastName" required autocomplete="family-name" maxlength="40"></label>
        </div>
        <div class="field-label">${esc(t('prof.photo'))} <small>${esc(t('prof.optional'))}</small></div>
        ${photoField('')}
        <label><span>${esc(t('prof.bio'))} <small>${esc(t('prof.optional'))}</small></span>
          <textarea name="bio" rows="3" maxlength="300" placeholder="${esc(t('prof.bio_ph'))}"></textarea></label>
        <button type="submit" class="primary">${esc(t('prof.create_btn'))}</button>
        <p class="hint">${esc(t('prof.local_note'))}</p>
      </form>`;
      return;
    }
    if (profileMode === 'edit') {
      box.innerHTML = `<form id="profile-edit" class="card form" novalidate>
        <h2>${esc(t('prof.edit'))}</h2>
        <label>${esc(t('prof.display'))} <input name="displayName" required maxlength="60" value="${esc(p.displayName)}"></label>
        <div class="field-label">${esc(t('prof.photo'))}</div>
        ${photoField(p.avatar)}
        <label>${esc(t('prof.bio'))} <textarea name="bio" rows="3" maxlength="300" placeholder="${esc(t('prof.bio_ph'))}">${esc(p.bio)}</textarea></label>
        <p class="muted small">${esc(t('prof.email'))}: ${esc(p.email)}</p>
        <div class="btn-row">
          <button type="button" class="secondary-btn" data-edit-cancel>${esc(t('prof.cancel'))}</button>
          <button type="submit" class="primary">${esc(t('prof.save'))}</button>
        </div>
      </form>
      <button class="danger-link" data-profile-delete>${esc(t('prof.delete'))}</button>`;
      return;
    }
    const nLists = Account.lists().length;
    box.innerHTML = `<div class="card profile-card">
        ${avatarHtml(p)}
        <h2>${esc(p.displayName)}</h2>
        <p class="bio ${p.bio ? '' : 'muted'}">${esc(p.bio || t('prof.no_bio'))}</p>
        <p class="stats">${esc(t('prof.stats', { p: savedIds.size, l: nLists, e: favs.size }))}</p>
        <button class="secondary-btn" data-edit-profile>${esc(t('prof.edit'))}</button>
      </div>
      <p class="hint center">${esc(t('prof.local_note'))}</p>`;
  }

  const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
  function saveSafely(fn) {
    try { fn(); return true; } catch (_) { toast(t('prof.store_err')); return false; }
  }

  $('#pseg-profil').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.id === 'profile-create') {
      const email = f.email.value.trim(), firstName = f.firstName.value.trim(), lastName = f.lastName.value.trim();
      if (!validEmail(email)) { f.email.focus(); return toast(t('err.email')); }
      if (!firstName) return f.firstName.focus();
      if (!lastName) return f.lastName.focus();
      if (saveSafely(() => Account.create({ email, firstName, lastName, avatar: pendingAvatar || '', bio: f.bio.value.trim() }))) {
        pendingAvatar = undefined; profileMode = 'view';
        toast(t('prof.created', { name: firstName }));
      }
    }
    if (f.id === 'profile-edit') {
      const displayName = f.displayName.value.trim();
      if (!displayName) return f.displayName.focus();
      const patch = { displayName, bio: f.bio.value.trim() };
      if (pendingAvatar !== undefined) patch.avatar = pendingAvatar;
      if (saveSafely(() => Account.update(patch))) { pendingAvatar = undefined; profileMode = 'view'; toast(t('prof.saved')); renderProfile(); }
    }
  });
  $('#pseg-profil').addEventListener('change', async e => {
    if (!e.target.matches('[data-photo]') || !e.target.files[0]) return;
    // Eingaben im Formular behalten, nur die Bildvorschau neu zeichnen
    try { pendingAvatar = await readAvatar(e.target.files[0]); } catch (_) { return toast(t('prof.photo_err')); }
    $('#pseg-profil .photo-field').outerHTML = photoField(Account.profile()?.avatar || '');
  });
  $('#pseg-profil').addEventListener('click', e => {
    if (e.target.closest('[data-photo-remove]')) { pendingAvatar = ''; $('#pseg-profil .photo-field').outerHTML = photoField(''); }
    if (e.target.closest('[data-edit-profile]')) { profileMode = 'edit'; pendingAvatar = undefined; renderProfile(); }
    if (e.target.closest('[data-edit-cancel]')) { profileMode = 'view'; pendingAvatar = undefined; renderProfile(); }
    if (e.target.closest('[data-profile-delete]') && confirm(t('prof.delete_q'))) {
      Account.remove(); profileMode = 'view'; pendingAvatar = undefined; toast(t('prof.deleted'));
    }
  });

  /* ---------- Meine Orte: ♥ Favoriten + Listen ---------- */
  const placeCount = n => n === 1 ? t('places.count1') : t('places.count', { n });
  function savedItem(p, listId) {
    const c = CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges;
    return `<li class="saved-item">
      <span class="si-icon" style="background:${c.color}">${placeIcon(p)}</span>
      <button class="si-body" data-show-place="${esc(p.id)}" title="${esc(t('places.show'))}">
        <b>${esc(TX.placeName(p))}</b><small>${esc(p.address || catName(c))}</small>
      </button>
      <button class="si-remove" data-unsave="${esc(p.id)}" data-from="${esc(listId)}" aria-label="${esc(t('places.remove'))}" title="${esc(t('places.remove'))}">✕</button>
    </li>`;
  }

  function renderMyPlaces() {
    const box = $('#pseg-orte');
    if (!Account.profile()) {
      box.innerHTML = `<div class="card center"><p>${esc(t('places.need'))}</p><button class="primary" data-goto-profile>${esc(t('need.create'))}</button></div>`;
      return;
    }
    const favP = Account.favPlaces(), lists = Account.lists();
    box.innerHTML = `
      <div class="card">
        <h3>${esc(t('places.favs'))} <small>${placeCount(favP.length)}</small></h3>
        ${favP.length ? `<ul class="saved-list">${favP.map(p => savedItem(p, 'fav')).join('')}</ul>` : `<p class="muted">${esc(t('places.favs_empty'))}</p>`}
      </div>
      <div class="card">
        <h3>${esc(t('places.lists'))}</h3>
        ${lists.length ? '' : `<p class="muted">${esc(t('places.lists_empty'))}</p>`}
        ${lists.map(l => `<div class="list-block">
          <div class="list-block-head">
            <strong>${esc(l.name)}</strong> <small>${placeCount(l.items.length)}</small>
            <span class="list-tools">
              <button class="link-btn" data-rename-list="${esc(l.id)}">${esc(t('places.rename'))}</button>
              <button class="link-btn danger" data-delete-list="${esc(l.id)}">${esc(t('places.delete_list'))}</button>
            </span>
          </div>
          ${l.items.length ? `<ul class="saved-list">${l.items.map(p => savedItem(p, l.id)).join('')}</ul>` : `<p class="muted small">${esc(t('places.empty_list'))}</p>`}
        </div>`).join('')}
        <form id="new-list" class="inline-form">
          <input name="name" maxlength="40" required placeholder="${esc(t('places.new_ph'))}" aria-label="${esc(t('places.new_list'))}">
          <button type="submit">＋ ${esc(t('places.add'))}</button>
        </form>
      </div>
      <div class="card events-card">
        <h3>${esc(t('places.events'))}</h3>
        <p class="muted">${esc(favs.size === 1 ? t('places.events_p1') : t('places.events_p', { n: favs.size }))}</p>
        <button class="link-btn" data-goto-favs>${esc(t('places.events_go'))}</button>
      </div>`;
  }

  $('#pseg-orte').addEventListener('submit', e => {
    if (e.target.id !== 'new-list') return;
    e.preventDefault();
    const name = e.target.name.value.trim(); if (!name) return;
    Account.createList(name); toast(t('list.created', { name }));
  });
  $('#pseg-orte').addEventListener('click', e => {
    const show = e.target.closest('[data-show-place]');
    if (show) {
      const id = show.dataset.showPlace;
      const snap = [...Account.favPlaces(), ...Account.lists().flatMap(l => l.items)].find(p => p.id === id);
      focusOnMap(placeById(id) || snap, false);
    }
    const un = e.target.closest('[data-unsave]');
    if (un) {
      const id = un.dataset.unsave;
      if (un.dataset.from === 'fav') { const p = Account.favPlaces().find(x => x.id === id); if (p) Account.toggleFavPlace(p); }
      else Account.removeFromList(un.dataset.from, id);
    }
    const rn = e.target.closest('[data-rename-list]');
    if (rn) {
      const l = Account.lists().find(x => x.id === rn.dataset.renameList);
      const name = l && prompt(t('places.rename_q'), l.name);
      if (name && name.trim()) Account.renameList(l.id, name.trim());
    }
    const del = e.target.closest('[data-delete-list]');
    if (del) {
      const l = Account.lists().find(x => x.id === del.dataset.deleteList);
      if (l && confirm(t('places.delete_q', { name: l.name }))) Account.deleteList(l.id);
    }
  });

  document.addEventListener('click', e => {
    if (e.target.closest('[data-goto-profile]')) { showTab('profil'); openPseg('profil'); }
    if (e.target.closest('[data-goto-favs]')) { showTab('kalender'); setCalView('favoriten'); }
  });

  /* ---------- Sprache ---------- */
  $('#pseg-sprache').addEventListener('change', e => {
    if (e.target.name !== 'lang' || e.target.value === LANG) return;
    store.set('lang', e.target.value);
    store.set('langJustSet', true);
    location.reload(); // alle Texte, Datums- und Zahlenformate neu aufbauen
  });

  /* ---------- Profil im Reiter-Symbol + auf Änderungen reagieren ---------- */
  function renderTabAvatar() {
    const p = Account.profile();
    const el = $('#tab-avatar');
    el.hidden = !p; $('#tab-profile-icon').style.display = p ? 'none' : '';
    el.innerHTML = p ? (p.avatar ? `<img src="${esc(p.avatar)}" alt="">` : esc(initials(p))) : '';
  }
  Account.onChange(() => {
    const before = savedIds;
    savedIds = Account.savedPlaceIds();
    favs = Account.favEvents();
    if (!savedIds.size) savedOnly = false;
    // Herz an den Pins: nur geänderte Orte neu zeichnen (oder alles, wenn sich die Sichtbarkeit ändern kann)
    const changed = [...new Set([...before, ...savedIds])].filter(id => before.has(id) !== savedIds.has(id));
    if (savedOnly || changed.some(id => !markerById.has(id))) renderMarkers(); else changed.forEach(refreshPlace);
    renderChips();
    renderTabAvatar();
    if ($('#tab-profil').classList.contains('active')) renderProfileTab();
    if ($('#tab-kalender').classList.contains('active')) renderCalendar();
    if (!$('#event-detail').hidden) renderDetailFav();
  });

  /* ---------- Start ---------- */
  saveFilter();
  renderFilterList();
  renderMarkers();
  renderTabAvatar();
  let startTab = location.hash.slice(1);
  if (startTab === 'teilen') startTab = 'profil'; // alter Reiter
  if (['karte', 'kalender', 'profil'].includes(startTab)) showTab(startTab);
  if (store.get('langJustSet', false)) { store.set('langJustSet', false); showTab('profil'); openPseg('sprache'); } // nach Sprachwechsel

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
