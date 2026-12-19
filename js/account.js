// Profil & gespeicherte Daten (♥ Orte, Listen, ♥ Events).
// Vorerst nur lokal im Browser (localStorage). Die App spricht ausschließlich über window.Account mit diesen Daten –
// für einen echten Login (z. B. Supabase) muss später nur diese Datei ausgetauscht werden.
window.Account = (function () {
  'use strict';
  const KEY = 'able.account';
  const listeners = new Set();
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}

  function persist() {
    try { data ? localStorage.setItem(KEY, JSON.stringify(data)) : localStorage.removeItem(KEY); }
    catch (err) { throw new Error('storage'); }
    listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } });
  }
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  // Kopie der wichtigsten Ortsdaten, damit gespeicherte Orte auch ohne geladene Karte angezeigt werden können
  const snap = p => ({ id: p.id, name: p.name, category: p.category, sub: p.sub || '', lat: p.lat, lon: p.lon, address: p.address || '' });

  return {
    onChange: fn => listeners.add(fn),
    profile: () => data?.profile || null,

    create({ email, firstName, lastName, avatar, bio }) {
      // bisherige Event-Favoriten (vor den Profilen gespeichert) übernehmen
      let oldFavs = [];
      try { oldFavs = JSON.parse(localStorage.getItem('able.favs')) || []; } catch (_) {}
      data = {
        profile: { email, firstName, lastName, displayName: `${firstName} ${lastName}`.trim(), avatar: avatar || '', bio: bio || '', created: new Date().toISOString() },
        favPlaces: [], lists: [], favEvents: oldFavs,
      };
      persist();
    },
    update(patch) { if (!data) return; data.profile = { ...data.profile, ...patch }; persist(); },
    remove() { data = null; persist(); },

    /* ♥ Orte */
    favPlaces: () => data?.favPlaces || [],
    isFavPlace: id => !!data?.favPlaces.some(p => p.id === id),
    toggleFavPlace(place) {
      if (!data) return null;
      const i = data.favPlaces.findIndex(p => p.id === place.id);
      if (i >= 0) data.favPlaces.splice(i, 1); else data.favPlaces.unshift(snap(place));
      persist(); return i < 0;
    },

    /* Listen */
    lists: () => data?.lists || [],
    createList(name) { if (!data) return null; const l = { id: uid('l'), name, items: [] }; data.lists.push(l); persist(); return l; },
    renameList(id, name) { const l = data?.lists.find(x => x.id === id); if (l) { l.name = name; persist(); } },
    deleteList(id) { if (!data) return; data.lists = data.lists.filter(x => x.id !== id); persist(); },
    inList: (listId, placeId) => !!data?.lists.find(x => x.id === listId)?.items.some(p => p.id === placeId),
    toggleInList(listId, place) {
      const l = data?.lists.find(x => x.id === listId); if (!l) return null;
      const i = l.items.findIndex(p => p.id === place.id);
      if (i >= 0) l.items.splice(i, 1); else l.items.unshift(snap(place));
      persist(); return i < 0;
    },
    removeFromList(listId, placeId) { const l = data?.lists.find(x => x.id === listId); if (l) { l.items = l.items.filter(p => p.id !== placeId); persist(); } },

    // alle gespeicherten Orte (♥ oder in irgendeiner Liste)
    savedPlaceIds() {
      const s = new Set((data?.favPlaces || []).map(p => p.id));
      (data?.lists || []).forEach(l => l.items.forEach(p => s.add(p.id)));
      return s;
    },

    /* ♥ Events */
    favEvents: () => new Set(data?.favEvents || []),
    toggleFavEvent(id) {
      if (!data) return null;
      const i = data.favEvents.indexOf(id);
      if (i >= 0) data.favEvents.splice(i, 1); else data.favEvents.push(id);
      persist(); return i < 0;
    },
  };
})();
