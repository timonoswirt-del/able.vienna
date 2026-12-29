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

  // Bauchiges Herz (statt Schriftzeichen ♥) – überall in der App gleich
  const HEART_PATH = 'M12 21c-.4 0-.8-.15-1.1-.42C6.4 16.7 2.5 13.3 2.5 8.9 2.5 5.9 4.8 3.5 7.6 3.5c1.8 0 3.4.95 4.4 2.4 1-1.45 2.6-2.4 4.4-2.4 2.8 0 5.1 2.4 5.1 5.4 0 4.4-3.9 7.8-8.4 11.68-.3.27-.7.42-1.1.42z';
  const HEART_SOLID = `<svg class="ih" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEART_PATH}"/></svg>`;
  // Jedes „♥“ in Texten (Übersetzungen, Toasts, Chips …) automatisch durch das Herz ersetzen
  function heartify(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: n => n.nodeValue.includes('♥') && !n.parentNode.closest('textarea, script, style, title') ? 1 : 3,
    });
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const frag = document.createDocumentFragment();
      n.nodeValue.split('♥').forEach((part, i) => {
        if (i) { const s = document.createElement('span'); s.className = 'ih-wrap'; s.innerHTML = HEART_SOLID; frag.appendChild(s); }
        if (part) frag.appendChild(document.createTextNode(part));
      });
      n.replaceWith(frag);
    }
  }
  heartify(document.body);
  new MutationObserver(ms => {
    for (const m of ms) {
      if (m.type === 'characterData') { if (m.target.nodeValue?.includes('♥') && m.target.parentNode) heartify(m.target.parentNode); }
      else m.addedNodes.forEach(n => { if (n.nodeType === 1 || n.nodeType === 3) heartify(n.nodeType === 3 ? (n.parentNode || n) : n); });
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });

  // Am Handy: solange getippt wird, die Tab-Leiste ausblenden (sie würde sonst über der Tastatur schweben)
  const isTextField = el => el?.matches?.('textarea, input:not([type=checkbox]):not([type=radio]):not([type=file]):not([type=button])');
  if (matchMedia('(pointer: coarse)').matches) {
    document.addEventListener('focusin', e => { if (isTextField(e.target)) document.body.classList.add('typing'); });
    document.addEventListener('focusout', () => setTimeout(() => {
      if (!isTextField(document.activeElement)) document.body.classList.remove('typing');
    }, 50));
  }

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
  // Grunddaten zusammenführen (js/data.js). Neue Orte aus der Datenbank zählen wie selbst geprüfte;
  // Änderungen/Ausblendungen aus der Datenbank zuletzt
  let lastOsm = [];
  function withCurated(osm) {
    lastOsm = osm;
    return Content.applyPlaceOverrides(AbleData.mergePlaces(osm, Content.newPlaces()));
  }
  let places = withCurated([]);
  const placeById = id => places.find(p => p.id === id);
  // Startet mit den Demo-Events; sobald data/events.json echte Events enthält, werden nur diese gezeigt.
  // Dazu kommen Events/Änderungen aus der Datenbank (js/content.js).
  const sortEvents = list => list.slice().sort((a, b) => a.start.localeCompare(b.start));
  let baseEvents = window.EVENTS || [];
  const buildEvents = () => sortEvents(Content.applyEvents(baseEvents, normalizeEvent));
  let events = buildEvents();

  // Prüft und vereinheitlicht ein Event; ungültige werden verworfen (js/data.js)
  function normalizeEvent(e) { return AbleData.normalizeEvent(e); }

  async function loadRealEvents() {
    try {
      const list = await AbleData.loadScoutEvents();
      if (!list.length) return false;
      baseEvents = list;
      events = buildEvents();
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
      `<button class="chip ${showEvents ? 'on' : ''}" data-chip="events">${eventIcon()} ${esc(t('chip.events'))}</button>` +
      CATEGORIES.map(c => {
        const on = !savedOnly && (c.optIn || !isAllBase()) && activeCats.has(c.id);
        const subChips = on && c.subs
          ? c.subs.map(s => `<button class="chip sub ${activeSubs.has(s.id) && subsOf(c.id).some(x => !activeSubs.has(x.id)) ? 'on' : ''}" data-subchip="${s.id}">${subIcon(s)} ${esc(catName(s))}</button>`).join('')
          : '';
        return `<button class="chip ${on ? 'on' : ''}" data-chip="${c.id}">${catIcon(c)} ${esc(catName(c))}</button>${subChips}`;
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
  // Kartenhintergrund: OpenFreeMap (Vektorkarte, Stil „Liberty“, an Google Maps angelehnt).
  // Ohne WebGL oder wenn der Stil nicht lädt: klassische OSM-Kacheln, per CSS ruhiger dargestellt.
  function useOsmRaster() {
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: t('attr'), className: 'osm-raster' }).addTo(map);
  }
  function googleish(m) {
    const set = (id, prop, val) => { if (m.getLayer(id)) m.setPaintProperty(id, prop, val); };
    const hide = id => { if (m.getLayer(id)) m.setLayoutProperty(id, 'visibility', 'none'); };
    set('background', 'background-color', '#f5f3f0');
    set('landuse_residential', 'fill-color', '#f1efec');
    ['park', 'landcover_grass', 'landuse_cemetery', 'landuse_pitch'].forEach(id => set(id, 'fill-color', '#cdebd0'));
    set('landcover_wood', 'fill-color', '#bfe3c1');
    set('park_outline', 'line-color', '#cdebd0');
    set('water', 'fill-color', '#a6d4fa');
    ['waterway_river', 'waterway_other', 'waterway_tunnel'].forEach(id => set(id, 'line-color', '#a6d4fa'));
    set('building', 'fill-color', '#e8e6e2');
    set('landuse_hospital', 'fill-color', '#f6e6e6');
    set('landuse_school', 'fill-color', '#efede6');
    // Straßen: weiß mit hellgrauem Rand, Autobahnen gelb – wie bei Google
    for (const pre of ['road', 'bridge', 'tunnel']) {
      ['link', 'secondary_tertiary', 'trunk_primary', 'street', 'minor', 'service_track'].forEach(k => {
        set(`${pre}_${k}`, 'line-color', '#ffffff');
        set(`${pre}_${k}_casing`, 'line-color', '#dcd8d2');
      });
      set(`${pre}_motorway`, 'line-color', '#fcd77f'); set(`${pre}_motorway_link`, 'line-color', '#fcd77f');
      set(`${pre}_motorway_casing`, 'line-color', '#e7b95c'); set(`${pre}_motorway_link_casing`, 'line-color', '#e7b95c');
    }
    // Beschriftung in der App-Sprache: Deutsch → „Wien“, Englisch → „Vienna“
    const label = LANG === 'en' ? ['coalesce', ['get', 'name_en'], ['get', 'name']] : ['coalesce', ['get', 'name:de'], ['get', 'name']];
    for (const l of m.getStyle().layers) {
      const tf = l.type === 'symbol' && m.getLayoutProperty(l.id, 'text-field');
      if (tf && /name_en|name:latin/.test(JSON.stringify(tf))) m.setLayoutProperty(l.id, 'text-field', label);
    }
    // Fremde POI-Symbole aus – auf der Karte sollen nur unsere Orte auffallen (U-Bahn-Stationen bleiben)
    ['poi_r20', 'poi_r7', 'poi_r1', 'building-3d'].forEach(hide);
  }
  (function addBaseMap() {
    const c = document.createElement('canvas');
    const webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
    if (!webgl || !window.maplibregl || !L.maplibreGL) return useOsmRaster();
    const gl = L.maplibreGL({
      style: 'https://tiles.openfreemap.org/styles/liberty',
      attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · &copy; <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · ' + t('attr'),
    }).addTo(map);
    const m = gl.getMaplibreMap();
    let ok = false;
    m.on('style.load', () => { ok = true; googleish(m); });
    setTimeout(() => { if (!ok) { map.removeLayer(gl); useOsmRaster(); } }, 8000); // Stil lädt nicht → Ersatz
  })();
  map.on('click', () => { $('#filter-panel').hidden = true; $('#search-results').hidden = true; });

  // Übersicht: jeder Ort ist ein kleiner grüner Punkt (Canvas, schnell auch bei >1000 Orten).
  // Ab DETAIL_ZOOM werden überall gleichzeitig Pins daraus. Highlights (♥, in Listen, Events heute)
  // sind immer Pins.
  const DETAIL_ZOOM = 14;
  // Pins starten ab DETAIL_ZOOM klein und wachsen bis Zoom 17 auf volle Größe
  const pinScale = z => z >= 17 ? 1 : z >= 16 ? 0.9 : z >= 15 ? 0.76 : 0.6;
  const updatePinScale = () => map.getContainer().style.setProperty('--pin-scale', pinScale(map.getZoom()));
  map.on('zoom', updatePinScale); updatePinScale();
  const dotRenderer = L.canvas({ padding: 0.5, tolerance: 8 }); // tolerance: leichter zu treffen
  const dotLayer = L.layerGroup().addTo(map);
  const pinLayer = L.layerGroup().addTo(map);
  const pinById = new Map();       // gerade angezeigte Pins (Orte + Events)
  const isDetail = () => map.getZoom() >= DETAIL_ZOOM;
  const dotRadius = () => { const z = map.getZoom(); return z >= 14 ? 4.4 : z >= 13 ? 3.3 : z >= 12 ? 2.7 : 2.2; };

  // Popups so öffnen, dass sie nicht unter Suchleiste/Pills (oben) oder Tab-Leiste (unten) rutschen
  const POPUP_OPTS = { autoPanPaddingTopLeft: L.point(12, 130), autoPanPaddingBottomRight: L.point(12, 100), maxWidth: 280 };

  function pinIcon(cat, isEvent, sub, saved, today) {
    const hl = saved || today ? ' pin-hl' : '';
    const c = CAT_BY_ID[cat] || CAT_BY_ID.sonstiges;
    const s = SUB_BY_ID[sub];
    const heart = saved ? `<i class="pin-heart">${HEART_SOLID}</i>` : '';
    // Pins: weißer Kreis mit dünnem schwarzem Rand. Ausnahmen mit gefülltem Hintergrund (--c):
    // „V“/„V+“ (vegan/vegetarisch) und Events (dunkles, abgerundetes Quadrat)
    let cls = '', color = 'var(--ink)', inner;
    if (isEvent) { cls = ' event'; inner = '<span>📅</span>'; }
    else if (s?.mark) { cls = ' pin-mark'; color = s.markColor; inner = `<span>${s.mark}</span>`; }
    else if (c.img) { inner = `<img src="${c.img}" alt="">`; } // handgezeichnetes Symbol (auch für Unterkategorien)
    else { inner = `<span>${s?.icon || c.icon}</span>`; }
    return L.divIcon({
      className: '', iconSize: [32, 32], iconAnchor: [16, 16], popupAnchor: [0, -16],
      html: `<div class="pin${cls}${hl}" style="--c:${color}">${inner}${heart}</div>`,
    });
  }
  // Symbol einer Unterkategorie für Listen/Chips/Popups
  // Symbole im Text: weißer Kreis mit dünnem schwarzem Rand; „V“/„V+“ und Events gefüllt
  const ringIcon = inner => `<span class="ci">${inner}</span>`;
  const subIcon = s => s.mark ? `<b class="vmark" style="--c:${s.markColor}">${s.mark}</b>` : ringIcon(`<i>${s.icon}</i>`);
  // Symbol einer Hauptkategorie: Zeichnung, falls vorhanden, sonst Emoji
  const catIcon = c => ringIcon(c.img ? `<img src="${c.img}" alt="">` : `<i>${c.icon}</i>`);
  const eventIcon = () => '<span class="ci ci-event"><i>📅</i></span>';
  const placeIcon = p => SUB_BY_ID[p.sub] ? subIcon(SUB_BY_ID[p.sub]) : catIcon(CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges);
  const HEART = `<svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="${HEART_PATH}"/></svg>`;

  // Route in Google Maps (öffnet am Handy die Maps-App, falls installiert)
  const routeUrl = p => `https://www.google.com/maps/dir/?api=1&destination=${p.lat}%2C${p.lon}`;

  function placePopup(p) {
    const c = CAT_BY_ID[p.category];
    const s = SUB_BY_ID[p.sub];
    const route = routeUrl(p);
    const hours = TX.placeField(p, 'opening_hours');
    const desc = TX.placeField(p, 'description');
    const fav = Account.isFavPlace(p.id);
    // Kurzfassung – alles Weitere auf der Detailseite (Name oder „Mehr Details“ antippen)
    return `<div class="popup">
      <button class="popup-title" data-open-place="${esc(p.id)}">${esc(TX.placeName(p))} <span aria-hidden="true">›</span></button>
      <div class="cat">${s ? `${subIcon(s)} ${esc(catName(s))}` : `${catIcon(c)} ${esc(catName(c))}`}</div>
      ${p.address ? `<p class="popup-line">📍 ${esc(p.address)}</p>` : ''}
      ${p.access24 && !p.opening_hours ? `<p class="popup-line">🕑 ${esc(t('pop.247'))}</p>` : ''}
      ${hours ? `<p class="popup-line">🕑 ${esc(p.opening_hours === '24/7' ? t('pop.247h') : hours)}</p>` : ''}
      ${desc ? `<p class="popup-desc">${esc(desc)}</p>` : ''}
      <div class="save-row">
        <button class="save-btn ${fav ? 'on' : ''}" data-save-place="${esc(p.id)}" aria-pressed="${fav}">${HEART}<span>${esc(t(fav ? 'pop.saved' : 'pop.save'))}</span></button>
        <button class="save-btn" data-list-place="${esc(p.id)}">＋ <span>${esc(t('pop.list'))}</span></button>
      </div>
      <div class="actions">
        <button data-open-place="${esc(p.id)}">${esc(t('pop.more'))}</button>
        ${p.website ? `<a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(t('pop.website'))}</a>` : ''}
        <a href="${route}" target="_blank" rel="noopener">${esc(t('pop.route'))}</a>
      </div></div>`;
  }

  /* ---------- Ort-Detailansicht ---------- */
  let placeDetailId = null;
  // „Mo-Fr 09:00-18:00; Sa 10:00-14:00“ → eine Zeile pro Abschnitt, schöner gesetzt
  const hourLines = s => s.split(/\s*;\s*/).filter(Boolean)
    .map(x => x.replace(/(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/g, '$1–$2').replace(/\b([A-Z][a-z])-([A-Z][a-z])\b/g, '$1–$2').replace(/,(?=\S)/g, ', '));
  function sharePlace(p) {
    // Link führt direkt auf die Detailseite des Ortes in able.
    share(TX.placeName(p), t('share.place', { cat: catName(CAT_BY_ID[p.category]), addr: p.address }), location.origin + location.pathname + '#ort-' + encodeURIComponent(p.id));
  }
  function renderPlaceFav() {
    const on = placeDetailId && Account.isFavPlace(placeDetailId);
    const b = $('#pd-fav');
    b.innerHTML = HEART; b.classList.toggle('on', !!on);
    b.setAttribute('aria-pressed', String(!!on));
    b.setAttribute('aria-label', t(on ? 'fav.remove' : 'fav.add'));
  }
  function openPlace(id, fromHistory) {
    const p = placeById(id); if (!p) return;
    placeDetailId = id;
    map.closePopup();
    const c = CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges, s = SUB_BY_ID[p.sub];
    const hours = TX.placeField(p, 'opening_hours');
    const desc = TX.placeField(p, 'description');
    const route = routeUrl(p);
    const src = p.osmId ? t('pd.src_osm', { link: `<a href="https://www.openstreetmap.org/${p.osmType}/${p.osmId}" target="_blank" rel="noopener">OpenStreetMap</a>` })
      : p.attribution ? `${esc(t('pop.source'))}: ${esc(p.attribution)}`
      : p.source ? t('det.source', { link: `<a href="${esc(p.source)}" target="_blank" rel="noopener">${esc(new URL(p.source).hostname.replace(/^www\./, ''))}</a>` }) : '';
    $('#pd-body').innerHTML = `
      <div class="detail-cat">${s ? `${subIcon(s)}&nbsp;${esc(catName(s))}` : `${catIcon(c)}&nbsp;${esc(catName(c))}`}</div>
      <h1 id="pd-title">${esc(TX.placeName(p))}</h1>
      ${p.address ? `<h3 class="detail-line"><a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(TX.placeName(p) + ', ' + p.address)}" target="_blank" rel="noopener">📍 ${esc(p.address)}</a></h3>` : ''}
      ${hours || p.access24 ? `<section class="pd-hours"><h2>🕑 ${esc(t('pd.hours'))}</h2>
        ${hours && p.opening_hours !== '24/7' ? `<ul>${hourLines(hours).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : `<p>${esc(t('pop.247h'))}</p>`}</section>` : ''}
      ${p.tools?.length ? `<p class="pd-tools">🧰 ${esc(p.tools.map(TX.phrase).join(', '))}</p>` : ''}
      <div class="detail-desc">${esc(desc || t('pd.nodesc'))}</div>
      ${p.website ? `<a class="primary register-btn" href="${esc(p.website)}" target="_blank" rel="noopener">${esc(t('pd.website'))}</a>` : ''}
      <div class="btn-row pd-btns">
        <a class="secondary-btn" href="${route}" target="_blank" rel="noopener">${esc(t('pop.route'))}</a>
        <button class="secondary-btn" data-list-place="${esc(p.id)}">＋ ${esc(t('pop.list'))}</button>
      </div>
      <button class="secondary-btn" data-pd-map>${esc(t('det.showmap'))}</button>
      <section class="detail-contact"><h2>${esc(t('det.contact'))}</h2>
        ${[
          p.website ? `<p>🌐 <a href="${esc(p.website)}" target="_blank" rel="noopener">${esc(p.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a></p>` : '',
          p.email ? `<p>✉️ <a href="mailto:${esc(p.email)}">${esc(p.email)}</a></p>` : '',
          p.phone ? `<p>📞 <a href="tel:${esc(p.phone.replace(/\s/g, ''))}">${esc(p.phone)}</a></p>` : '',
        ].join('') || `<p class="hint">${esc(t('det.nocontact'))}</p>`}
      </section>
      <p class="detail-source">${src}</p>`;
    renderPlaceFav();
    const d = $('#place-detail');
    d.hidden = false; d.scrollTop = 0;
    if (!fromHistory) history.pushState({ place: id }, '', '#ort-' + encodeURIComponent(id));
    $('#pd-back').focus();
  }
  function closePlace() { $('#place-detail').hidden = true; placeDetailId = null; }
  $('#pd-back').addEventListener('click', () => {
    if (history.state?.place) history.back(); else { closePlace(); history.replaceState(null, '', '#karte'); }
  });
  $('#pd-share').addEventListener('click', () => { const p = placeById(placeDetailId); if (p) sharePlace(p); });
  $('#pd-fav').addEventListener('click', () => { const p = placeById(placeDetailId); if (p) toggleFavPlace(p); });
  $('#pd-body').addEventListener('click', e => {
    if (!e.target.closest('[data-pd-map]')) return;
    const p = placeById(placeDetailId); closePlace(); history.replaceState(null, '', '#karte'); focusOnMap(p);
  });

  function eventPopup(ev) {
    const c = CAT_BY_ID[ev.category];
    const d = new Date(ev.start);
    const desc = evT(ev, 'description');
    return `<div class="popup">
      <h3>${esc(evT(ev, 'title'))}${ev.demo ? '<span class="demo-tag">Demo</span>' : ''}</h3>
      <div class="cat">${catIcon(c)} ${esc(catName(c))} · ${esc(t('pop.event'))}</div>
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

  function eventMarker(ev, today) {
    return L.marker([ev.lat, ev.lon], { icon: pinIcon(ev.category, true, null, false, today), title: evT(ev, 'title'), zIndexOffset: 500 })
      .bindPopup(() => eventPopup(ev), POPUP_OPTS);
  }

  // Punkt antippen: hinzoomen und den Ort direkt öffnen
  function makeDot(item) {
    const ll = [item.lat, item.lon];
    return L.circleMarker(ll, {
      renderer: dotRenderer, radius: dotRadius(),
      color: '#ffffff', weight: 1, opacity: 0.9, fillColor: '#1f8a4c', fillOpacity: 0.62,
    }).on('click', () => {
      map.setView(ll, Math.max(16, map.getZoom()), { animate: false });
      renderMarkers();
      pinById.get(item.id)?.openPopup();
    });
  }

  let renderedZoom = null, renderedDetail = null;
  function renderMarkers() {
    const detail = isDetail();
    renderedZoom = map.getZoom(); renderedDetail = detail;
    // im Detail nur Pins rund um den sichtbaren Ausschnitt (bei mittlerem Zoom knapper, das sind mehr Orte)
    const area = map.getBounds().pad(map.getZoom() >= 15 ? 0.5 : 0.2);
    const want = new Map();                // id → Ort/Event, das als Pin gezeigt werden soll
    dotLayer.clearLayers();
    for (const p of places) {
      if (!placeVisible(p)) continue;
      if (savedIds.has(p.id) || (detail && area.contains([p.lat, p.lon]))) want.set(p.id, { p });
      else if (!detail) dotLayer.addLayer(makeDot(p));
    }
    if (showEvents && !savedOnly) {
      const from = startOfToday(), tomorrow = new Date(from), to = new Date(from);
      tomorrow.setDate(tomorrow.getDate() + 1); to.setDate(to.getDate() + 7);
      for (const ev of events) {
        const d = new Date(ev.start);
        if (d < from || d >= to || !activeCats.has(ev.category) || ev.lat == null) continue;
        if (d < tomorrow || (detail && area.contains([ev.lat, ev.lon]))) want.set(ev.id, { ev, today: d < tomorrow }); // heute: immer Pin
        else if (!detail) dotLayer.addLayer(makeDot(ev));
      }
    }
    // Pins abgleichen statt alles neu zu zeichnen (ein offenes Popup bleibt offen)
    for (const [id, m] of pinById) {
      if (!want.has(id) && !m.isPopupOpen()) { pinLayer.removeLayer(m); pinById.delete(id); }
    }
    for (const [id, w] of want) {
      const m = pinById.get(id);
      if (m) { if (w.p && m.savedState !== savedIds.has(id)) refreshPlace(id); continue; }
      const nm = w.p ? placeMarker(w.p) : eventMarker(w.ev, w.today);
      if (w.p) nm.savedState = savedIds.has(id);
      pinLayer.addLayer(nm); pinById.set(id, nm);
    }
  }
  // Zoomen/Verschieben: im Detail Pins nachladen, in der Übersicht nur die Punktgröße anpassen
  map.on('moveend', () => {
    if (isDetail() || renderedDetail !== isDetail()) return renderMarkers();
    if (renderedZoom !== map.getZoom()) {
      renderedZoom = map.getZoom();
      const r = dotRadius(); dotLayer.eachLayer(d => d.setRadius(r));
    }
  });

  // Nach ♥/Liste: Herz am Pin und ein offenes Popup aktualisieren
  function refreshPlace(id) {
    if (placeDetailId === id) renderPlaceFav();
    const m = pinById.get(id), p = placeById(id);
    if (!m || !p) return;
    m.savedState = savedIds.has(id);
    m.setIcon(pinIcon(p.category, false, p.sub, m.savedState));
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
      map.setView([item.lat, item.lon], Math.max(17, map.getZoom()), { animate: false });
      renderMarkers();
      let m = pinById.get(item.id);
      if (!m && isEvent) { // z. B. Event außerhalb der nächsten 7 Tage
        m = eventMarker(item).addTo(pinLayer);
        pinById.set(item.id, m);
      }
      m?.openPopup(); // ohne Pin: z. B. gespeicherter Ort, der nicht mehr in den Daten ist
    }, 50);
  }

  // Popup-Buttons (Event-Delegation)
  document.addEventListener('click', e => {
    const sp = e.target.closest('[data-share-place]');
    if (sp) { const p = placeById(sp.dataset.sharePlace); if (p) sharePlace(p); }
    const op = e.target.closest('[data-open-place]');
    if (op) openPlace(op.dataset.openPlace);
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
          <div class="title">${catIcon(c)} ${esc(evT(e, 'title'))}</div>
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
          <div class="title">${catIcon(c)} ${esc(evT(e, 'title'))}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}</div>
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
    else if (e.key === 'Escape' && !$('#place-detail').hidden) $('#pd-back').click();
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
    $('#detail-cat').innerHTML = `${catIcon(c)} ${esc(evT(e, 'type') || catName(c))}${price ? ' · ' + esc(price) : ''}${e.demo ? '<span class="demo-tag">Demo</span>' : ''}`;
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
    if (ev.state?.place) openPlace(ev.state.place, true); else closePlace();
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
  let profileMode = 'view';      // view | edit (ohne Profil: Erstellen)
  let pendingAvatar;             // undefined = unverändert, '' = entfernen, sonst Bild (data-URL)

  // Alle Abschnitte stehen untereinander – hier nur zum gewünschten Abschnitt scrollen
  function openPseg(name) {
    renderProfileTab();
    const sec = $('#psec-' + name);
    if (!sec || sec.hidden) return;
    requestAnimationFrame(() => (name === 'profil' ? $('#tab-profil') : sec).scrollIntoView({ block: 'start' }));
  }

  function renderProfileTab() {
    renderProfile();
    // „Meine Orte“ erst mit Profil – vorher steht direkt darüber das Formular zum Erstellen
    $('#psec-orte').hidden = !Account.profile();
    $('#psec-profil .psec-h').hidden = !Account.profile(); // ohne Profil reicht „Profil erstellen“
    if (Account.profile()) renderMyPlaces();
    $$('input[name="lang"]').forEach(r => { r.checked = r.value === LANG; });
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

  /* ---------- Registrieren / Anmelden (E-Mail + Passwort, Bestätigung per Code) ---------- */
  let authMode = 'signup';             // signup | login | forgot
  let authBusy = false;
  // { email, purpose: 'signup' | 'reset', firstName, sentAt } – überlebt Neuladen (Wechsel zur Mail-App)
  const otpState = () => store.get('otp', null);
  const LEGAL = 'rechtliches.html';
  const PW_MIN = 8;

  function authError(err) {
    const m = String(err?.message || err || '').toLowerCase();
    if (m.includes('invalid login credentials')) return t('auth.err_login');
    if (m.includes('email not confirmed')) return t('auth.err_unconfirmed');
    if (m.includes('already registered') || m.includes('already been registered')) return t('auth.err_exists');
    if (m.includes('password') && (m.includes('should') || m.includes('weak') || m.includes('least'))) return t('auth.err_pw_short', { n: PW_MIN });
    if (m.includes('same') && m.includes('password')) return t('auth.err_pw_same');
    if (m.includes('signups not allowed') || m.includes('user not found')) return t('auth.err_noaccount');
    if (err?.status === 429 || m.includes('rate limit') || m.includes('security purposes')) return t('auth.err_rate');
    if (m.includes('expired') || m.includes('invalid') || m.includes('token')) return t('auth.err_code');
    if (m.includes('offline') || m.includes('fetch')) return t('auth.err_offline');
    return t('auth.err_generic');
  }
  const pwField = (name, label, auto) => `<label>${esc(label)}
    <span class="pw-wrap"><input name="${name}" type="password" required minlength="${PW_MIN}" maxlength="72" autocomplete="${auto}">
    <button type="button" class="pw-toggle" data-pw-toggle aria-label="${esc(t('auth.pw_show'))}">${esc(t('auth.pw_show'))}</button></span></label>`;
  const btn = (label) => `<button type="submit" class="primary" ${authBusy ? 'disabled' : ''}>${esc(authBusy ? t('auth.busy') : label)}</button>`;

  function renderAuth(box) {
    const otp = otpState();
    if (otp && !window.ABLE_CONFIG?.emailCodes) { // Mail enthält nur einen Link (noch kein eigener Mail-Dienst)
      box.innerHTML = `<div class="card form">
        <h2>${esc(t(otp.purpose === 'reset' ? 'auth.forgot_h' : 'auth.code_h'))}</h2>
        <p class="muted">${esc(t(otp.purpose === 'reset' ? 'auth.link_p_reset' : 'auth.link_p', { email: otp.email }))}</p>
        <p class="hint">${esc(t('auth.link_hint'))}</p>
        <div class="btn-row center small">
          <button type="button" class="link-btn" data-auth-resend>${esc(t('auth.resend_mail'))}</button>
          <button type="button" class="link-btn" data-auth-reset>${esc(t('auth.other_email'))}</button>
        </div>
      </div>`;
      return;
    }
    if (otp) { // Code aus der E-Mail eingeben
      box.innerHTML = `<form id="auth-code" class="card form" novalidate>
        <h2>${esc(t(otp.purpose === 'reset' ? 'auth.forgot_h' : 'auth.code_h'))}</h2>
        <p class="muted">${esc(t('auth.code_p', { email: otp.email }))}</p>
        <label>${esc(t('auth.code'))} <input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]*" maxlength="10" required class="code-input"></label>
        <button type="submit" class="primary" ${authBusy ? 'disabled' : ''}>${esc(t(authBusy ? 'auth.busy' : 'auth.confirm'))}</button>
        <div class="btn-row center small">
          <button type="button" class="link-btn" data-auth-resend>${esc(t('auth.resend'))}</button>
          <button type="button" class="link-btn" data-auth-reset>${esc(t('auth.other_email'))}</button>
        </div>
      </form>`;
      return;
    }
    if (authMode === 'login') {
      box.innerHTML = `<form id="auth-login" class="card form" novalidate>
        <h2>${esc(t('auth.login_h'))}</h2>
        <label>${esc(t('prof.email'))} <input name="email" type="email" required autocomplete="email" maxlength="120"></label>
        ${pwField('password', t('auth.pw'), 'current-password')}
        <button type="button" class="link-btn small forgot-link" data-auth-mode="forgot">${esc(t('auth.forgot'))}</button>
        ${btn(t('auth.login_h'))}
        <p class="hint center">${esc(t('auth.no_account'))} <button type="button" class="link-btn" data-auth-mode="signup">${esc(t('prof.create_h'))}</button></p>
      </form>`;
      return;
    }
    if (authMode === 'forgot') {
      box.innerHTML = `<form id="auth-forgot" class="card form" novalidate>
        <h2>${esc(t('auth.forgot_h'))}</h2>
        <p class="muted">${esc(t('auth.forgot_p'))}</p>
        <label>${esc(t('prof.email'))} <input name="email" type="email" required autocomplete="email" maxlength="120"></label>
        ${btn(t('auth.send_code'))}
        <p class="hint center"><button type="button" class="link-btn" data-auth-mode="login">← ${esc(t('auth.login_h'))}</button></p>
      </form>`;
      return;
    }
    box.innerHTML = `<form id="profile-create" class="card form" novalidate>
      <h2>${esc(t('prof.create_h'))}</h2>
      <label>${esc(t('prof.email'))} <input name="email" type="email" required autocomplete="email" maxlength="120"></label>
      ${pwField('password', t('auth.pw'), 'new-password')}
      <p class="hint pw-hint">${esc(t('auth.pw_hint', { n: PW_MIN }))}</p>
      <div class="row2">
        <label>${esc(t('prof.first'))} <input name="firstName" required autocomplete="given-name" maxlength="40"></label>
        <label>${esc(t('prof.last'))} <input name="lastName" required autocomplete="family-name" maxlength="40"></label>
      </div>
      <div class="field-label">${esc(t('prof.photo'))} <small>${esc(t('prof.optional'))}</small></div>
      ${photoField('')}
      <label><span>${esc(t('prof.bio'))} <small>${esc(t('prof.optional'))}</small></span>
        <textarea name="bio" rows="3" maxlength="300" placeholder="${esc(t('prof.bio_ph'))}"></textarea></label>
      <label class="check-row"><input type="checkbox" name="terms" required>
        <span>${t('auth.terms', {
          terms: `<a href="${LEGAL}#nutzungsbedingungen" target="_blank">${esc(t('legal.terms'))}</a>`,
          privacy: `<a href="${LEGAL}#datenschutz" target="_blank">${esc(t('legal.privacy'))}</a>`,
        })}</span></label>
      ${btn(t('prof.create_btn'))}
      <p class="hint center">${esc(t('auth.have_account'))} <button type="button" class="link-btn" data-auth-mode="login">${esc(t('auth.login_h'))}</button></p>
    </form>`;
  }

  // Wartet auf den Code: Formular für die Code-Eingabe anzeigen
  function awaitCode(email, purpose, firstName = '') {
    store.set('otp', { email, purpose, firstName, sentAt: Date.now() });
    pendingAvatar = undefined;
    toast(t('auth.sent'));
  }
  // Async-Aktion mit „Einen Moment …“ am Button
  async function busy(fn) {
    // Eingaben merken, damit sie nach dem Neuzeichnen (z. B. bei falschem Passwort) erhalten bleiben
    const box = $('#pseg-profil'), formId = box.querySelector('form')?.id;
    const vals = [...box.querySelectorAll('input[name], textarea[name]')].map(i => [i.name, i.type === 'checkbox' ? i.checked : i.value]);
    const restore = () => {
      if (box.querySelector('form')?.id !== formId) return;
      vals.forEach(([n, v]) => { const i = box.querySelector(`[name="${n}"]`); if (i && i.type !== 'file') i.type === 'checkbox' ? (i.checked = v) : (i.value = v); });
    };
    authBusy = true; renderProfile(); restore();
    try { await fn(); } catch (err) { toast(authError(err)); }
    authBusy = false; renderProfileTab(); restore();
    $('#pseg-profil .code-input')?.focus();
  }

  function renderProfile() {
    const box = $('#pseg-profil');
    const p = Account.profile();
    if (!p && Account.status() === 'loading') { box.innerHTML = `<div class="card center muted">${esc(t('auth.loading'))}</div>`; return; }
    if (!p) { renderAuth(box); return; }
    if (profileMode === 'password') { // nach „Passwort vergessen“ oder über „Passwort ändern“
      box.innerHTML = `<form id="pw-form" class="card form" novalidate>
        <h2>${esc(t('auth.new_pw_h'))}</h2>
        ${pwField('password', t('auth.new_pw'), 'new-password')}
        <p class="hint pw-hint">${esc(t('auth.pw_hint', { n: PW_MIN }))}</p>
        <div class="btn-row">
          <button type="button" class="secondary-btn" data-edit-cancel>${esc(t('prof.cancel'))}</button>
          ${btn(t('prof.save'))}
        </div>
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
        <p class="muted small">${esc(t('prof.email'))}: ${esc(p.email)} · <button type="button" class="link-btn" data-change-pw>${esc(t('auth.change_pw'))}</button></p>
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
        ${Account.isAdmin() ? `<a class="primary admin-link" href="admin.html">${esc(t('prof.admin'))}</a>` : ''}
      </div>
      <p class="hint center"><button class="link-btn" data-sign-out>${esc(t('auth.sign_out'))}</button></p>`;
  }

  const validEmail = s => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);
  function saveSafely(fn) {
    try { fn(); return true; } catch (_) { toast(t('prof.store_err')); return false; }
  }

  $('#pseg-profil').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (authBusy) return;
    const email = f.email?.value.trim();
    const checkEmail = () => { if (validEmail(email)) return true; f.email.focus(); toast(t('err.email')); return false; };
    const checkPw = () => { if (f.password.value.length >= PW_MIN) return true; f.password.focus(); toast(t('auth.err_pw_short', { n: PW_MIN })); return false; };
    if (f.id === 'profile-create') {
      const firstName = f.firstName.value.trim(), lastName = f.lastName.value.trim();
      if (!checkEmail() || !checkPw()) return;
      if (!firstName) return f.firstName.focus();
      if (!lastName) return f.lastName.focus();
      if (!f.terms.checked) { f.terms.focus(); return toast(t('auth.err_terms')); }
      busy(async () => {
        const r = await Account.signUp({ email, password: f.password.value, firstName, lastName, avatar: pendingAvatar || '', bio: f.bio.value.trim() });
        if (r.needsCode) awaitCode(email, 'signup', firstName);
        else { profileMode = 'view'; toast(t('prof.created', { name: firstName })); }
      });
    }
    if (f.id === 'auth-login') {
      if (!checkEmail() || !f.password.value) return;
      busy(async () => {
        try { await Account.signIn(email, f.password.value); profileMode = 'view'; toast(t('auth.welcome_back')); }
        catch (err) { // E-Mail noch nicht bestätigt → neuen Bestätigungscode schicken
          if (!/not confirmed/i.test(err?.message || '')) throw err;
          await Account.requestCode(email, 'signup'); awaitCode(email, 'signup');
        }
      });
    }
    if (f.id === 'auth-forgot') {
      if (!checkEmail()) return;
      busy(async () => { await Account.requestCode(email, 'reset'); awaitCode(email, 'reset'); });
    }
    if (f.id === 'auth-code') {
      const code = f.code.value.replace(/\D/g, ''), otp = otpState();
      if (code.length < 6) { f.code.focus(); return toast(t('auth.err_code')); }
      busy(async () => {
        await Account.verifyCode(otp.email, code, otp.purpose);
        store.set('otp', null);
        if (otp.purpose === 'reset') { profileMode = 'password'; toast(t('auth.set_new_pw')); }
        else { profileMode = 'view'; toast(t('prof.created', { name: otp.firstName || Account.profile()?.firstName || '' })); }
      });
    }
    if (f.id === 'pw-form') {
      if (!checkPw()) return;
      busy(async () => { await Account.setPassword(f.password.value); profileMode = 'view'; toast(t('auth.pw_saved')); });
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
      Account.remove().then(() => { profileMode = 'view'; pendingAvatar = undefined; toast(t('prof.deleted')); }, err => toast(authError(err)));
    }
    if (e.target.closest('[data-sign-out]')) Account.signOut().then(() => toast(t('auth.signed_out')));
    const mode = e.target.closest('[data-auth-mode]');
    if (mode) { authMode = mode.dataset.authMode; pendingAvatar = undefined; renderProfile(); }
    if (e.target.closest('[data-auth-reset]')) { store.set('otp', null); renderProfile(); }
    if (e.target.closest('[data-auth-resend]')) {
      const otp = otpState(); if (!otp) return;
      const wait = Math.ceil((otp.sentAt + 60000 - Date.now()) / 1000);
      if (wait > 0) return toast(t('auth.wait', { s: wait }));
      busy(async () => { await Account.requestCode(otp.email, otp.purpose); awaitCode(otp.email, otp.purpose, otp.firstName); });
    }
    if (e.target.closest('[data-change-pw]')) { profileMode = 'password'; renderProfile(); }
    const tg = e.target.closest('[data-pw-toggle]');
    if (tg) { // Passwort anzeigen / verbergen
      const inp = tg.previousElementSibling, show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      tg.textContent = t(show ? 'auth.pw_hide' : 'auth.pw_show');
    }
  });
  // Fehler beim Speichern im Hintergrund
  Account.onError(() => toast(t('auth.sync_err')));

  /* ---------- Meine Orte: ♥ Favoriten + Listen ---------- */
  const placeCount = n => n === 1 ? t('places.count1') : t('places.count', { n });
  function savedItem(p, listId) {
    const c = CAT_BY_ID[p.category] || CAT_BY_ID.sonstiges;
    return `<li class="saved-item">
      <span class="si-icon">${placeIcon(p)}</span>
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
    // Über den Link in der Mail angemeldet (statt Code): Code-Schritt beenden; nach „Passwort vergessen“ neues Passwort festlegen
    const otp = otpState();
    if (otp && Account.profile()) {
      store.set('otp', null);
      if (otp.purpose === 'reset') { profileMode = 'password'; showTab('profil'); }
    }
    const before = savedIds;
    savedIds = Account.savedPlaceIds();
    favs = Account.favEvents();
    if (!savedIds.size) savedOnly = false;
    // Gespeicherte Orte werden zu Pins (bzw. wieder zu Punkten); Herz am Pin + offenes Popup aktualisieren
    const changed = [...new Set([...before, ...savedIds])].filter(id => before.has(id) !== savedIds.has(id));
    renderMarkers(); changed.forEach(refreshPlace);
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
  // Link auf einen Ort (#ort-…): Karte zeigen, Detailseite darüber öffnen, sobald der Ort geladen ist
  if (startTab.startsWith('ort-')) {
    const pid = decodeURIComponent(startTab.slice(4));
    startTab = 'karte';
    let tries = 0;
    const tryOpen = () => { if (placeById(pid)) { history.replaceState(null, '', '#karte'); openPlace(pid); } else if (++tries < 40) setTimeout(tryOpen, 500); };
    setTimeout(tryOpen, 0);
  }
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

  // Neue/geänderte Orte und Events aus der Datenbank nachladen (gemerkter Stand ist schon eingerechnet)
  async function refreshContent() {
    if (!(await Content.load())) return;
    places = withCurated(lastOsm);
    events = buildEvents();
    computeTags();
    renderFilterList(); renderMarkers();
    if ($('#tab-kalender').classList.contains('active')) renderCalendar();
  }
  refreshContent();
  // beim Zurückkehren in die App (z. B. Handy aus dem Hintergrund) höchstens alle 5 Min. neu holen
  let contentAt = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - contentAt > 5 * 60 * 1000) { contentAt = Date.now(); refreshContent(); }
  });
})();
