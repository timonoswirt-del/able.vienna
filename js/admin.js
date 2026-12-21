// able. Admin-Bereich: alle Orte und Events als Tabelle – suchen, filtern, sortieren,
// bearbeiten, neu anlegen, ausblenden/löschen, als CSV exportieren.
// Gespeichert wird in Supabase (js/content.js); die Datenbank lässt nur Admins schreiben.
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const CATS = window.CATEGORIES, CAT = window.CAT_BY_ID, SUB = window.SUB_BY_ID;
  const SRC_LABEL = { db: 'Eigene', kuratiert: 'Recherchiert', wien: 'Stadt Wien', osm: 'OpenStreetMap', scout: 'Event-Scout' };
  const STATUS_LABEL = { edited: 'geändert', hidden: 'ausgeblendet' };
  const PAGE = 300;
  const pad = n => String(n).padStart(2, '0');
  const localNow = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const fmtDate = iso => iso ? new Intl.DateTimeFormat('de-AT', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(iso.slice(0, 10) + 'T12:00')) + (iso.slice(11, 16) && iso.slice(11, 16) !== '00:00' ? ' ' + iso.slice(11, 16) : '') : '';

  let view = 'places', started = false;
  let basePlaces = [], baseEvents = [];
  const sortBy = { places: { key: 'name', dir: 1 }, events: { key: 'starts_at', dir: 1 } };
  let shown = PAGE, current = [];

  function toast(msg, err) {
    const el = $('#ad-toast'), d = $('#ad-dialog');
    (d.open ? d : document.body).appendChild(el); // offener Dialog liegt ganz oben → Hinweis dort hinein
    el.textContent = msg; el.classList.toggle('err', !!err); el.hidden = false;
    clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, err ? 6000 : 2500);
  }
  const errMsg = e => {
    const m = String(e?.message || e || '');
    if (/row-level security|permission denied|42501/i.test(m)) return 'Keine Berechtigung – ist dein Konto in Supabase als Admin eingetragen?';
    if (/schema cache|does not exist|PGRST205/i.test(m)) return 'Tabelle fehlt – bitte supabase/inhalte.sql in Supabase ausführen.';
    if (/offline|Failed to fetch|NetworkError/i.test(m)) return 'Keine Verbindung zu Supabase.';
    const ck = m.match(/check constraint "(?:places|events)_(\w+?)_check"/);
    if (ck) return `„${LABELS[ck[1]] || ck[1]}“ ist zu lang oder ungültig${MAXLEN[ck[1]] ? ` (max. ${MAXLEN[ck[1]]} Zeichen)` : ''}.`;
    return 'Fehler: ' + m;
  };

  // Höchstlängen wie in supabase/inhalte.sql (Eingabefelder lassen nicht mehr zu)
  const MAXLEN = { name: 120, title: 200, title_en: 200, type: 60, address: 200, place: 200, description: 4000, description_en: 4000,
    opening_hours: 300, website: 300, registration_url: 500, email: 200, contact_email: 200, phone: 40, contact_phone: 40,
    contact_name: 120, price: 100, price_en: 100 };
  const LABELS = { name: 'Name', title: 'Titel', title_en: 'Titel Englisch', type: 'Art', address: 'Adresse', place: 'Ort', description: 'Beschreibung',
    description_en: 'Beschreibung Englisch', opening_hours: 'Öffnungszeiten', website: 'Website', registration_url: 'Anmelde-Link',
    email: 'E-Mail', contact_email: 'E-Mail', phone: 'Telefon', contact_phone: 'Telefon', contact_name: 'Veranstalter', price: 'Preis',
    lat: 'Position', lon: 'Position', tags: 'Stichwörter', new_complete: 'Pflichtfelder', end_after_start: 'Ende' };

  /* ---------- Werte vereinheitlichen (Grunddaten und Datenbank → gleiche Felder) ---------- */
  const COLS = { places: Content.COLS.places.filter(c => c !== 'hours'), events: Content.COLS.events };
  const NUM = new Set(['lat', 'lon']);

  function placeBaseVals(p) {
    return {
      name: p.name || '', category: p.category || '', sub: p.sub || '', lat: p.lat ?? null, lon: p.lon ?? null,
      address: p.address || '', description: p.description || '', description_en: window.EN_PLACES?.[p.id]?.description || '',
      opening_hours: p.opening_hours || '', website: p.website || '', email: p.email || '', phone: p.phone || '',
    };
  }
  function eventBaseVals(e) {
    return {
      title: e.title || '', title_en: e.title_en || '', type: e.type || '', type_en: e.type_en || '', category: e.category || '',
      tags: e.tags || [], starts_at: e.start || '', ends_at: e.noEnd ? '' : (e.end || ''), all_day: !!e.allDay,
      place: e.place || '', address: e.address || '', lat: e.lat ?? null, lon: e.lon ?? null,
      description: e.description || '', description_en: e.description_en || '', price: e.price || '', price_en: e.price_en || '',
      registration_url: e.registration?.url || '', contact_name: e.contact?.name || '', contact_email: e.contact?.email || '',
      contact_phone: e.contact?.phone || '', website: e.contact?.website || '', place_id: e.placeId || '',
    };
  }
  function fromDb(col, v) {
    if (v === null || v === undefined) return NUM.has(col) ? null : col === 'tags' ? [] : col === 'all_day' ? false : '';
    if (col === 'starts_at' || col === 'ends_at') return String(v).slice(0, 16);
    return v;
  }
  const rowVals = (r, table) => Object.fromEntries(COLS[table].map(c => [c, fromDb(c, r[c])]));
  const mergeVals = (base, r, table) => Object.fromEntries(COLS[table].map(c => [c, r[c] !== null && r[c] !== undefined ? fromDb(c, r[c]) : base[c]]));
  const same = (a, b) => {
    if (Array.isArray(a) || Array.isArray(b)) return (a || []).join(',') === (b || []).join(',');
    if (typeof a === 'number' || typeof b === 'number') return a == null || b == null ? a == b : Math.abs(a - b) < 1e-7;
    return (a ?? '') === (b ?? '');
  };

  /* ---------- Einträge für die Tabellen ---------- */
  function items(table) {
    const rows = Content.rows()[table] || [];
    const over = new Map(rows.filter(r => r.is_override).map(r => [r.id, r]));
    const base = table === 'places' ? basePlaces : baseEvents;
    const out = base.map(x => {
      const b = table === 'places' ? placeBaseVals(x) : eventBaseVals(x);
      const r = over.get(x.id);
      return { id: x.id, base: b, row: r || null, v: r ? mergeVals(b, r, table) : b,
        src: table === 'places' ? AbleData.sourceOf(x) : 'scout', status: r ? (r.hidden ? 'hidden' : 'edited') : '' };
    });
    rows.filter(r => !r.is_override).forEach(r => out.push({ id: r.id, base: null, row: r, v: rowVals(r, table), src: 'db', status: r.hidden ? 'hidden' : '' }));
    return out;
  }

  const catLabel = v => (CAT[v.category]?.name || v.category || '–') + (v.sub && SUB[v.sub] ? ' · ' + SUB[v.sub].name : '');
  const COLUMNS = {
    places: [
      { key: 'name', label: 'Name', get: it => it.v.name, html: it => `<strong>${esc(it.v.name)}</strong>` },
      { key: 'category', label: 'Kategorie', get: it => catLabel(it.v), html: it => `<span class="ad-dot" style="background:${CAT[it.v.category]?.color || '#999'}"></span>${esc(catLabel(it.v))}`, cls: 'nowrap' },
      { key: 'address', label: 'Adresse', get: it => it.v.address, cls: 'clip' },
      { key: 'opening_hours', label: 'Öffnungszeiten', get: it => it.v.opening_hours, cls: 'clip' },
      { key: 'website', label: 'Website', get: it => it.v.website, html: it => it.v.website ? `<a href="${esc(it.v.website)}" target="_blank" rel="noopener" data-stop>${esc(it.v.website.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''))}</a>` : '', cls: 'clip' },
      { key: 'src', label: 'Quelle', get: it => SRC_LABEL[it.src], html: it => `<span class="ad-pill ${it.src === 'db' ? 'db' : ''}">${esc(SRC_LABEL[it.src])}</span>`, cls: 'nowrap' },
      { key: 'status', label: 'Status', get: it => STATUS_LABEL[it.status] || '', html: it => it.status ? `<span class="ad-pill ${it.status}">${STATUS_LABEL[it.status]}</span>` : '', cls: 'nowrap status' },
    ],
    events: [
      { key: 'starts_at', label: 'Datum', get: it => it.v.starts_at, html: it => esc(fmtDate(it.v.starts_at)) + (it.v.ends_at && it.v.ends_at.slice(0, 10) !== it.v.starts_at.slice(0, 10) ? `<br><small>bis ${esc(fmtDate(it.v.ends_at.slice(0, 10)))}</small>` : ''), cls: 'nowrap' },
      { key: 'title', label: 'Titel', get: it => it.v.title, html: it => `<strong>${esc(it.v.title)}</strong>` },
      { key: 'category', label: 'Kategorie', get: it => catLabel(it.v), html: it => `<span class="ad-dot" style="background:${CAT[it.v.category]?.color || '#999'}"></span>${esc(CAT[it.v.category]?.name || it.v.category)}`, cls: 'nowrap' },
      { key: 'place', label: 'Ort', get: it => it.v.place || it.v.address, cls: 'clip' },
      { key: 'tags', label: 'Stichwörter', get: it => it.v.tags.join(' '), html: it => `<span class="ad-tags">${it.v.tags.map(t => '#' + esc(t)).join(' ')}</span>`, cls: 'clip' },
      { key: 'src', label: 'Quelle', get: it => SRC_LABEL[it.src], html: it => `<span class="ad-pill ${it.src === 'db' ? 'db' : ''}">${esc(SRC_LABEL[it.src])}</span>`, cls: 'nowrap' },
      { key: 'status', label: 'Status', get: it => STATUS_LABEL[it.status] || '', html: it => it.status ? `<span class="ad-pill ${it.status}">${STATUS_LABEL[it.status]}</span>` : '', cls: 'nowrap status' },
    ],
  };

  /* ---------- Filter ---------- */
  function fillFilters() {
    const all = items(view);
    const count = {}; all.forEach(it => { count[it.v.category] = (count[it.v.category] || 0) + 1; });
    const cat = $('#ad-cat'), keepCat = cat.value;
    cat.innerHTML = `<option value="">Alle Kategorien (${all.length})</option>` +
      CATS.filter(c => count[c.id]).map(c => `<option value="${c.id}">${esc(c.name)} (${count[c.id]})</option>`).join('');
    cat.value = [...cat.options].some(o => o.value === keepCat) ? keepCat : '';
    const sc = {}; all.forEach(it => { sc[it.src] = (sc[it.src] || 0) + 1; if (it.status) sc[it.status] = (sc[it.status] || 0) + 1; });
    const opts = view === 'places' ? ['db', 'kuratiert', 'wien', 'osm'] : ['scout', 'db'];
    const src = $('#ad-src'), keepSrc = src.value;
    src.innerHTML = `<option value="">Alle Quellen</option>` +
      opts.map(k => `<option value="${k}">${SRC_LABEL[k]} (${sc[k] || 0})</option>`).join('') +
      `<option value="edited">Geändert (${sc.edited || 0})</option><option value="hidden">Ausgeblendet (${sc.hidden || 0})</option>`;
    src.value = [...src.options].some(o => o.value === keepSrc) ? keepSrc : '';
    $('#ad-when').hidden = view !== 'events';
    $('#ad-new').textContent = view === 'places' ? '+ Neuer Ort' : '+ Neues Event';
  }

  function filtered() {
    const q = $('#ad-q').value.trim().toLowerCase();
    const cat = $('#ad-cat').value, src = $('#ad-src').value, when = $('#ad-when').value, now = localNow();
    const s = sortBy[view], col = COLUMNS[view].find(c => c.key === s.key);
    return items(view).filter(it => {
      const v = it.v;
      if (cat && v.category !== cat) return false;
      if (src && it.src !== src && it.status !== src) return false;
      if (view === 'events' && when !== 'all') {
        const end = v.ends_at || (v.starts_at.slice(0, 10) + 'T23:59');
        if (when === 'upcoming' ? end < now : end >= now) return false;
      }
      if (q) {
        const hay = [v.name, v.title, v.address, v.place, v.description, v.opening_hours, v.website, it.id, (v.tags || []).join(' ')].join(' ').toLowerCase();
        if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
      }
      return true;
    }).sort((a, b) => String(col.get(a) ?? '').localeCompare(String(col.get(b) ?? ''), 'de', { numeric: true, sensitivity: 'base' }) * s.dir);
  }

  /* ---------- Tabelle ---------- */
  function render(resetPage) {
    if (resetPage) shown = PAGE;
    current = filtered();
    const cols = COLUMNS[view], s = sortBy[view];
    $('#ad-table thead').innerHTML = '<tr>' + cols.map(c => `<th data-sort="${c.key}">${esc(c.label)} ${s.key === c.key ? `<span class="arr">${s.dir > 0 ? '▲' : '▼'}</span>` : ''}</th>`).join('') + '</tr>';
    $('#ad-table tbody').innerHTML = current.length
      ? current.slice(0, shown).map((it, i) => `<tr data-i="${i}" class="${it.status === 'hidden' ? 'is-hidden' : ''}">` +
          cols.map(c => `<td class="${c.cls || ''}" title="${esc(c.get(it))}">${c.html ? c.html(it) : esc(c.get(it))}</td>`).join('') + '</tr>').join('')
      : `<tr><td colspan="${cols.length}" class="ad-empty">Nichts gefunden.</td></tr>`;
    $('#ad-count').textContent = `${current.length.toLocaleString('de-AT')} ${view === 'places' ? 'Orte' : 'Events'}`;
    $('#ad-more').hidden = current.length <= shown;
    $('#ad-more').textContent = `Mehr anzeigen (${(current.length - shown).toLocaleString('de-AT')} weitere)`;
  }
  const refresh = () => { fillFilters(); render(); };

  $('#ad-table').addEventListener('click', e => {
    if (e.target.closest('[data-stop]')) return;
    const th = e.target.closest('th[data-sort]');
    if (th) { const s = sortBy[view]; s.dir = s.key === th.dataset.sort ? -s.dir : 1; s.key = th.dataset.sort; render(true); return; }
    const tr = e.target.closest('tr[data-i]');
    if (tr) openEditor(view, current[+tr.dataset.i]);
  });
  $('#ad-more').addEventListener('click', () => { shown += PAGE; render(); });
  let qTimer; $('#ad-q').addEventListener('input', () => { clearTimeout(qTimer); qTimer = setTimeout(() => render(true), 150); });
  ['#ad-cat', '#ad-src', '#ad-when'].forEach(s => $(s).addEventListener('change', () => render(true)));
  $('#ad-tabs').addEventListener('click', e => {
    const b = e.target.closest('[data-view]'); if (!b || b.dataset.view === view) return;
    view = b.dataset.view;
    $$('#ad-tabs button').forEach(x => x.classList.toggle('active', x === b));
    $('#ad-q').value = ''; $('#ad-cat').value = ''; $('#ad-src').value = '';
    fillFilters(); render(true);
  });
  $('#ad-new').addEventListener('click', () => openEditor(view, null));

  /* ---------- CSV für Excel ---------- */
  const CSV_COLS = {
    places: [['id', it => it.id], ['Name', it => it.v.name], ['Kategorie', it => CAT[it.v.category]?.name || it.v.category], ['Unterkategorie', it => SUB[it.v.sub]?.name || ''],
      ['Adresse', it => it.v.address], ['Breitengrad', it => it.v.lat], ['Längengrad', it => it.v.lon], ['Öffnungszeiten', it => it.v.opening_hours],
      ['Website', it => it.v.website], ['E-Mail', it => it.v.email], ['Telefon', it => it.v.phone], ['Beschreibung', it => it.v.description],
      ['Quelle', it => SRC_LABEL[it.src]], ['Status', it => STATUS_LABEL[it.status] || '']],
    events: [['id', it => it.id], ['Titel', it => it.v.title], ['Art', it => it.v.type], ['Kategorie', it => CAT[it.v.category]?.name || it.v.category],
      ['Stichwörter', it => it.v.tags.join(', ')], ['Beginn', it => it.v.starts_at.replace('T', ' ')], ['Ende', it => it.v.ends_at.replace('T', ' ')],
      ['Ganztägig', it => it.v.all_day ? 'ja' : ''], ['Ort', it => it.v.place], ['Adresse', it => it.v.address], ['Breitengrad', it => it.v.lat], ['Längengrad', it => it.v.lon],
      ['Preis', it => it.v.price], ['Anmeldung', it => it.v.registration_url], ['Kontakt', it => it.v.contact_name], ['E-Mail', it => it.v.contact_email],
      ['Telefon', it => it.v.contact_phone], ['Website', it => it.v.website], ['Beschreibung', it => it.v.description],
      ['Quelle', it => SRC_LABEL[it.src]], ['Status', it => STATUS_LABEL[it.status] || '']],
  };
  $('#ad-csv').addEventListener('click', () => {
    const cols = CSV_COLS[view];
    const cell = x => { const s = x == null ? '' : typeof x === 'number' ? String(x).replace('.', ',') : String(x); return /[;"\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    const lines = [cols.map(c => c[0]).join(';'), ...current.map(it => cols.map(c => cell(c[1](it))).join(';'))];
    const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' }); // BOM → Excel erkennt Umlaute
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `able-${view === 'places' ? 'orte' : 'events'}-${localNow().slice(0, 10)}.csv`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  /* ---------- Bearbeiten / Neu ---------- */
  const dlg = $('#ad-dialog'), form = $('#ad-form');
  let edit = null, map = null, marker = null;

  const field = (name, label, { type = 'text', full = false, hint = '', attrs = '' } = {}) => (attrs += MAXLEN[name] ? ` maxlength="${MAXLEN[name]}"` : '', `
    <label class="ad-field ${full ? 'full' : ''}" data-f="${name}">${esc(label)}${hint ? ` <small>${esc(hint)}</small>` : ''}
      ${type === 'textarea' ? `<textarea name="${name}" ${attrs}></textarea>` : `<input type="${type}" name="${name}" ${attrs}>`}
    </label>`);
  const catSelect = () => `<label class="ad-field" data-f="category">Kategorie *
      <select name="category">${CATS.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>`;
  const addrBlock = () => `
    <div class="ad-field full" data-f="address">Adresse
      <div class="ad-addr"><input type="text" name="address" placeholder="Straße Nr, PLZ Wien"><button type="button" class="ad-btn" data-geo>Auf Karte finden</button></div>
    </div>
    <div class="full"><div class="ad-map" id="ad-map"></div>
      <div class="ad-coords" id="ad-coords"></div>
      <input type="hidden" name="lat"><input type="hidden" name="lon"></div>`;

  function formHtml(table) {
    if (table === 'places') return `
      ${field('name', 'Name *', { full: true })}
      ${catSelect()}
      <label class="ad-field" data-f="sub">Unterkategorie<select name="sub"></select></label>
      ${addrBlock()}
      ${field('description', 'Beschreibung', { type: 'textarea', full: true })}
      ${field('description_en', 'Beschreibung Englisch', { type: 'textarea', full: true, hint: '(optional)' })}
      ${field('opening_hours', 'Öffnungszeiten', { full: true, hint: 'z. B. Mo–Fr 10–18, Sa 10–14' })}
      ${field('website', 'Website', { attrs: 'placeholder="https://…"' })}
      ${field('email', 'E-Mail', { type: 'email' })}
      ${field('phone', 'Telefon', { type: 'tel' })}`;
    return `
      ${field('title', 'Titel *', { full: true })}
      ${field('title_en', 'Titel Englisch', { full: true, hint: '(optional)' })}
      ${catSelect()}
      ${field('type', 'Art', { hint: 'z. B. Workshop, Flohmarkt' })}
      ${field('starts_at', 'Beginn *', { type: 'datetime-local' })}
      ${field('ends_at', 'Ende', { type: 'datetime-local' })}
      <label class="ad-check full" data-f="all_day"><input type="checkbox" name="all_day"> Ganztägig</label>
      ${field('tags', 'Stichwörter', { full: true, hint: 'mit Komma getrennt, ohne #' })}
      ${field('place', 'Ort (Name)', { full: true, hint: 'z. B. WUK, Repair Café Ottakring' })}
      ${addrBlock()}
      ${field('description', 'Beschreibung', { type: 'textarea', full: true })}
      ${field('description_en', 'Beschreibung Englisch', { type: 'textarea', full: true, hint: '(optional)' })}
      ${field('price', 'Preis', { hint: 'z. B. gratis, 5 €' })}
      ${field('registration_url', 'Anmelde-Link', { attrs: 'placeholder="https://…"' })}
      ${field('contact_name', 'Veranstalter')}
      ${field('website', 'Website Veranstalter', { attrs: 'placeholder="https://…"' })}
      ${field('contact_email', 'E-Mail', { type: 'email' })}
      ${field('contact_phone', 'Telefon', { type: 'tel' })}`;
  }

  function fillSubs(cat, value) {
    const sel = form.elements.sub; if (!sel) return;
    const subs = CAT[cat]?.subs || [];
    sel.innerHTML = '<option value="">–</option>' + subs.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
    sel.value = subs.some(s => s.id === value) ? value : '';
    sel.disabled = !subs.length;
  }

  function setPos(lat, lon, fly) {
    form.elements.lat.value = lat ?? ''; form.elements.lon.value = lon ?? '';
    $('#ad-coords').textContent = lat != null ? `Position: ${(+lat).toFixed(6)}, ${(+lon).toFixed(6)} – Pin lässt sich verschieben` : 'Noch keine Position – Adresse suchen oder in die Karte klicken';
    if (lat == null) { if (marker) { marker.remove(); marker = null; } markChanged(); return; }
    if (!marker) {
      marker = L.marker([lat, lon], { draggable: true }).addTo(map);
      marker.on('dragend', () => { const p = marker.getLatLng(); setPos(p.lat, p.lng); });
    } else marker.setLatLng([lat, lon]);
    if (fly) map.setView([lat, lon], 17);
    markChanged();
  }

  function readForm(table) {
    const el = form.elements, v = {};
    COLS[table].forEach(c => {
      const f = el[c]; if (!f) { v[c] = edit?.item?.v?.[c] ?? (NUM.has(c) ? null : ''); return; }
      if (c === 'all_day') v[c] = f.checked;
      else if (NUM.has(c)) v[c] = f.value === '' ? null : +f.value;
      else if (c === 'tags') v[c] = [...new Set(f.value.split(/[,;\s]+/).map(t => t.replace(/^#/, '').trim().toLowerCase()).filter(Boolean))].slice(0, 12);
      else v[c] = f.value.trim();
    });
    ['website', 'registration_url'].forEach(c => { if (v[c] && !/^https?:\/\//i.test(v[c])) v[c] = 'https://' + v[c]; });
    return v;
  }

  function markChanged() {
    if (!edit?.item?.base) return;
    const v = readForm(edit.table), b = edit.item.base; // gelb = weicht vom Original ab
    $$('#ad-form [data-f]').forEach(l => l.classList.toggle('changed', !same(v[l.dataset.f], b[l.dataset.f])));
  }

  function openEditor(table, item) {
    edit = { table, item };
    const isPlace = table === 'places';
    const v = item ? item.v : (isPlace
      ? { category: 'einkaufen', lat: null, lon: null }
      : { category: 'sonstiges', starts_at: localNow().slice(0, 10) + 'T18:00', tags: [], lat: null, lon: null });
    const title = item ? (isPlace ? v.name : v.title) : (isPlace ? 'Neuer Ort' : 'Neues Event');
    const info = !item ? 'Wird in der Datenbank gespeichert und erscheint sofort in der App.'
      : item.base ? `Quelle: ${SRC_LABEL[item.src]} · ${item.id}. Änderungen werden zusätzlich zu den Originaldaten gespeichert – Updates der Originaldaten überschreiben sie nicht.${item.status === 'edited' ? ' Geänderte Felder sind gelb markiert.' : ''}`
      : `Eigener Eintrag · ${item.id}`;
    const left = [];
    if (item?.base && item.status !== 'hidden') left.push('<button type="button" class="ad-btn danger" data-act="hide">Ausblenden</button>');
    if (item?.status === 'hidden') left.push('<button type="button" class="ad-btn" data-act="unhide">Wieder einblenden</button>');
    if (item?.base && item.row && item.status !== 'hidden') left.push('<button type="button" class="ad-btn" data-act="revert">Änderungen verwerfen</button>');
    if (item && !item.base) left.push('<button type="button" class="ad-btn danger" data-act="delete">Löschen</button>');
    form.innerHTML = `
      <div class="ad-dlg-head"><h2>${esc(title)}</h2><p>${esc(info)}</p></div>
      <div class="ad-dlg-body">${formHtml(table)}</div>
      <div class="ad-dlg-foot">${left.join('')}<span class="ad-spacer"></span>
        <button type="button" class="ad-btn" data-act="cancel">Abbrechen</button>
        <button type="submit" class="ad-btn primary">Speichern</button></div>`;
    const el = form.elements;
    COLS[table].forEach(c => {
      const f = el[c]; if (!f || NUM.has(c)) return;
      if (c === 'all_day') f.checked = !!v[c];
      else if (c === 'tags') f.value = (v.tags || []).join(', ');
      else if (c !== 'sub') f.value = v[c] ?? '';
    });
    if (isPlace) fillSubs(v.category, v.sub);
    dlg.showModal();
    // Karte
    if (map) { map.remove(); map = null; marker = null; }
    map = L.map('ad-map', { zoomControl: true }).setView([48.2083, 16.3731], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap-Mitwirkende' }).addTo(map);
    map.on('click', e => setPos(e.latlng.lat, e.latlng.lng));
    setTimeout(() => { map.invalidateSize(); setPos(v.lat, v.lon, v.lat != null); markChanged(); }, 50);
    el[isPlace ? 'name' : 'title'].focus();
  }

  form.addEventListener('input', markChanged);
  form.addEventListener('change', e => {
    if (e.target.name === 'category') fillSubs(e.target.value, form.elements.sub?.value);
    markChanged();
  });

  async function geocode() {
    const q = form.elements.address.value.trim();
    if (!q) { toast('Bitte zuerst eine Adresse eingeben.', true); return; }
    try {
      const url = 'https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=at&viewbox=16.18,48.33,16.58,48.11&bounded=1&q=' + encodeURIComponent(/wien/i.test(q) ? q : q + ', Wien');
      const res = await fetch(url, { headers: { 'Accept-Language': 'de' } });
      const [hit] = await res.json();
      if (!hit) { toast('Adresse nicht gefunden – Pin bitte von Hand in die Karte setzen.', true); return; }
      setPos(+hit.lat, +hit.lon, true);
    } catch (_) { toast('Adresssuche gerade nicht erreichbar.', true); }
  }

  const NULLABLE_DB = c => NUM.has(c) || ['starts_at', 'ends_at'].includes(c);
  const toDbNew = (c, v) => (c === 'tags' ? (v.length ? v : null) : c === 'all_day' ? !!v : (v === '' || v == null) ? null : v);
  const toDbDiff = (c, v) => (c === 'tags' ? v : c === 'all_day' ? !!v : (v === '' && NULLABLE_DB(c)) ? null : v);

  function validate(table, v) {
    if (table === 'places') {
      if (!v.name) return 'Bitte einen Namen eingeben.';
      if (v.lat == null) return 'Bitte eine Position setzen (Adresse suchen oder in die Karte klicken).';
    } else {
      if (!v.title) return 'Bitte einen Titel eingeben.';
      if (!v.starts_at) return 'Bitte einen Beginn eingeben.';
      if (v.ends_at && v.ends_at < v.starts_at) return 'Das Ende liegt vor dem Beginn.';
    }
    return '';
  }

  async function run(fn, okMsg) {
    const btns = $$('#ad-form button'); btns.forEach(b => { b.disabled = true; });
    try { await fn(); toast(okMsg); dlg.close(); refresh(); }
    catch (e) { console.error(e); toast(errMsg(e), true); }
    finally { btns.forEach(b => { b.disabled = false; }); }
  }

  form.addEventListener('submit', e => {
    e.preventDefault();
    const { table, item } = edit, v = readForm(table);
    const problem = validate(table, v);
    if (problem) { toast(problem, true); return; }
    const cols = COLS[table];
    if (!item || !item.base) { // neu oder eigener Eintrag: ganze Zeile
      const row = { is_override: false, hidden: item?.row?.hidden || false };
      if (item) row.id = item.id;
      cols.forEach(c => { row[c] = toDbNew(c, v[c]); });
      run(() => Content.save(table, row), item ? 'Gespeichert.' : 'Angelegt – ist jetzt in der App sichtbar.');
      return;
    }
    // Grunddaten: nur Abweichungen vom Original speichern
    const row = { id: item.id, is_override: true, hidden: false };
    let any = false;
    cols.forEach(c => { const d = !same(v[c], item.base[c]); row[c] = d ? toDbDiff(c, v[c]) : null; any = any || d; });
    if (!any) {
      if (item.row) run(() => Content.remove(table, item.id), 'Keine Abweichungen mehr – Originaldaten gelten wieder.');
      else { toast('Keine Änderungen.'); dlg.close(); }
      return;
    }
    run(() => Content.save(table, row), 'Gespeichert.');
  });

  form.addEventListener('click', e => {
    if (e.target.closest('[data-geo]')) { geocode(); return; }
    const act = e.target.closest('[data-act]')?.dataset.act; if (!act) return;
    const { table, item } = edit;
    const name = item ? (item.v.name || item.v.title) : '';
    if (act === 'cancel') dlg.close();
    if (act === 'hide' && confirm(`„${name}“ ausblenden? Der Eintrag verschwindet aus der App, kann hier aber jederzeit wieder eingeblendet werden.`))
      run(() => Content.save(table, { id: item.id, is_override: true, hidden: true }), 'Ausgeblendet.');
    if (act === 'unhide') {
      const hasEdits = item.row && COLS[table].some(c => item.row[c] !== null && item.row[c] !== undefined);
      run(() => (hasEdits || !item.base ? Content.save(table, { id: item.id, is_override: !!item.base, hidden: false }) : Content.remove(table, item.id)), 'Wieder eingeblendet.');
    }
    if (act === 'revert' && confirm(`Alle Änderungen an „${name}“ verwerfen? Dann gelten wieder die Originaldaten.`))
      run(() => Content.remove(table, item.id), 'Änderungen verworfen.');
    if (act === 'delete' && confirm(`„${name}“ endgültig löschen? Das kann nicht rückgängig gemacht werden.`))
      run(() => Content.remove(table, item.id), 'Gelöscht.');
  });

  /* ---------- Start ---------- */
  function showGate(html) { $('#ad-gate').innerHTML = html; $('#ad-gate').hidden = false; $('#ad-app').hidden = true; $('#ad-tabs').hidden = true; }

  function gate() {
    if (!Account.enabled()) return showGate('<h2>Keine Verbindung</h2><p>Supabase konnte nicht geladen werden. Prüfe die Internetverbindung und lade die Seite neu.</p>');
    const st = Account.status();
    if (st === 'loading') return showGate('Lade …');
    if (st !== 'in') return showGate('<h2>Bitte anmelden</h2><p>Melde dich zuerst <a href="./#profil">in der App</a> mit deinem Admin-Konto an und öffne dann diese Seite wieder.</p>');
    if (!Account.isAdmin()) return showGate(`<h2>Kein Admin-Zugriff</h2><p>Du bist als <strong>${esc(Account.profile()?.email)}</strong> angemeldet, aber dieses Konto ist kein Admin.</p><p>Die Rolle setzt du einmalig in Supabase – siehe <code>supabase/EINRICHTUNG.md</code>, Punkt 1b.</p>`);
    start();
  }

  async function start() {
    if (started) return; started = true;
    $('#ad-gate').hidden = true; $('#ad-app').hidden = false; $('#ad-tabs').hidden = false;
    $('#ad-user').textContent = Account.profile()?.email || '';
    $('#ad-count').textContent = 'Lade Daten …';
    basePlaces = AbleData.mergePlaces(window.getInstantOsmPlaces ? getInstantOsmPlaces() : []);
    refresh();
    const [, ev] = await Promise.all([Content.load(), AbleData.loadScoutEvents()]);
    baseEvents = ev;
    refresh();
    // frische OSM-Daten (aus dem 24-h-Cache oder live)
    loadOsmPlaces().then(r => { basePlaces = AbleData.mergePlaces(r.places); refresh(); }).catch(() => {});
  }

  Account.onChange(gate);
  gate();
  // Fallback, falls die Anmeldung nie fertig meldet
  setTimeout(() => { if (!started && Account.status() === 'loading') showGate('<h2>Bitte anmelden</h2><p>Melde dich zuerst <a href="./#profil">in der App</a> mit deinem Admin-Konto an.</p>'); }, 8000);

  // Für Tests im Browser (Konsole): AbleAdmin.start() zeigt die Tabellen ohne Admin-Prüfung – Speichern verhindert die Datenbank trotzdem
  window.AbleAdmin = { start };
})();
