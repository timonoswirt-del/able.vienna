// Inhalte aus der Datenbank (siehe supabase/inhalte.sql):
// neue Orte/Events sowie Änderungen und Ausblendungen der Grunddaten aus den Dateien.
// Die letzte Antwort wird im Browser gemerkt → sofort verfügbar, auch offline oder wenn
// Supabase gerade nicht erreichbar ist. Ohne Datenbank bleiben einfach die Grunddaten.
(function () {
  const KEY = 'able.content.v1';
  let rows = { places: [], events: [] };
  try { const c = JSON.parse(localStorage.getItem(KEY) || 'null'); if (c?.rows) rows = c.rows; } catch (_) {}

  // nur ausgefüllte Felder übernehmen (bei Änderungen bleibt der Rest vom Original)
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined));

  function placeFromRow(r) {
    return clean({
      name: r.name, category: r.category, sub: r.sub, lat: r.lat, lon: r.lon, address: r.address,
      description: r.description, description_en: r.description_en,
      opening_hours: r.opening_hours, hours: r.hours,
      website: r.website, email: r.email, phone: r.phone, ownerId: r.owner_id,
    });
  }

  function eventFromRow(r, base) {
    const e = clean({
      title: r.title, title_en: r.title_en, type: r.type, type_en: r.type_en, category: r.category, tags: r.tags,
      start: r.starts_at?.slice(0, 16), end: r.ends_at?.slice(0, 16), allDay: r.all_day,
      place: r.place, address: r.address, lat: r.lat, lon: r.lon,
      description: r.description, description_en: r.description_en, price: r.price, price_en: r.price_en,
      placeId: r.place_id, ownerId: r.owner_id,
    });
    if (r.registration_url != null) e.registration = r.registration_url ? { url: r.registration_url } : undefined;
    const contact = clean({ name: r.contact_name, email: r.contact_email, phone: r.contact_phone, website: r.website });
    if (Object.keys(contact).length) e.contact = { ...(base?.contact || {}), ...contact };
    return e;
  }

  const split = list => {
    const over = new Map(), fresh = [];
    list.forEach(r => (r.is_override ? over.set(r.id, r) : fresh.push(r)));
    return { over, fresh };
  };

  // Spalten, die man bearbeiten kann (supabase/inhalte.sql)
  const COLS = {
    places: ['name', 'category', 'sub', 'lat', 'lon', 'address', 'description', 'description_en', 'opening_hours', 'hours', 'website', 'email', 'phone'],
    events: ['title', 'title_en', 'type', 'type_en', 'category', 'tags', 'starts_at', 'ends_at', 'all_day', 'place', 'address', 'lat', 'lon',
      'description', 'description_en', 'price', 'price_en', 'registration_url', 'contact_name', 'contact_email', 'contact_phone', 'website', 'place_id'],
  };
  const client = () => { const sb = window.Account?.client?.(); if (!sb) throw new Error('offline'); return sb; };

  window.Content = {
    rows: () => rows,
    COLS,
    placeFromRow,
    eventFromRow,

    // ---- Schreiben (nur Admin; die Datenbank prüft das selbst) ----
    // Speichert eine Zeile (mit id = aktualisieren/anlegen, ohne id = neu). Gibt die gespeicherte Zeile zurück.
    async save(table, row) {
      const q = client().from(table);
      const { data, error } = await (row.id ? q.upsert(row, { onConflict: 'id' }) : q.insert(row)).select().single();
      if (error) throw error;
      await this.load();
      return data;
    },
    async remove(table, id) {
      const { error } = await client().from(table).delete().eq('id', id);
      if (error) throw error;
      await this.load();
    },

    // Neue Orte aus der Datenbank (im Format der App)
    newPlaces() {
      return rows.places.filter(r => !r.is_override && !r.hidden).map(r => ({ id: r.id, ...placeFromRow(r), db: true }));
    },

    // Änderungen/Ausblendungen auf eine Liste von Orten anwenden
    applyPlaceOverrides(list) {
      const { over } = split(rows.places);
      if (!over.size) return list;
      const out = [];
      list.forEach(p => {
        const r = over.get(p.id);
        if (!r) { out.push(p); return; }
        if (r.hidden) return;
        const f = placeFromRow(r);
        out.push({ ...p, ...f, dbEdited: Object.keys(f) });
      });
      return out;
    },

    // Events: Änderungen/Ausblendungen anwenden und neue Events anhängen.
    // normalize = Prüf-/Vereinheitlichungsfunktion der App (für geänderte und neue Events)
    applyEvents(list, normalize) {
      const { over, fresh } = split(rows.events);
      const out = [];
      list.forEach(e => {
        const r = over.get(e.id);
        if (!r) { out.push(e); return; }
        if (r.hidden) return;
        const merged = normalize({ ...e, ...eventFromRow(r, e) });
        if (!merged) { out.push(e); return; }
        if (r.starts_at == null && r.ends_at == null) merged.noEnd = e.noEnd; // Zeiten unverändert
        out.push({ ...merged, dbEdited: true, demo: e.demo });
      });
      fresh.filter(r => !r.hidden).forEach(r => {
        const ev = normalize({ id: r.id, ...eventFromRow(r) });
        if (ev) out.push({ ...ev, db: true });
      });
      return out;
    },

    // Aktuellen Stand aus der Datenbank holen. true = es hat sich etwas geändert.
    async load() {
      const sb = window.Account?.client?.();
      if (!sb) return false;
      try {
        const [p, e] = await Promise.all([
          sb.from('places').select('*').limit(5000),
          sb.from('events').select('*').limit(5000),
        ]);
        if (p.error || e.error) throw p.error || e.error;
        const next = { places: p.data, events: e.data };
        const changed = JSON.stringify(next) !== JSON.stringify(rows);
        rows = next;
        if (changed) { try { localStorage.setItem(KEY, JSON.stringify({ time: Date.now(), rows })); } catch (_) {} }
        return changed;
      } catch (err) {
        console.warn('Inhalte aus der Datenbank nicht geladen – nutze gemerkten Stand', err?.message || err);
        return false;
      }
    },
  };
})();
