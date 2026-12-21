// Konto & gespeicherte Daten (♥ Orte, Listen, ♥ Events) – über Supabase.
//
// Login: per E-Mail-Code bzw. -Link (ohne Passwort). Die App spricht nur über window.Account mit diesen Daten.
// Damit die Oberfläche sofort reagiert, liegt eine Kopie im Speicher/localStorage; Änderungen werden dort
// sofort übernommen und im Hintergrund an den Server geschickt („optimistisch“). Schlägt das fehl,
// wird neu vom Server geladen und ein Hinweis gezeigt.
window.Account = (function () {
  'use strict';
  const CACHE = 'able.account';      // Kopie der Daten des angemeldeten Kontos
  const PENDING = 'able.pendingProfile'; // Bild/Bio aus der Registrierung, bis der Code bestätigt ist
  const LEGACY_DONE = 'able.legacyMigrated';
  const listeners = new Set(), errorListeners = new Set();
  const cfg = window.ABLE_CONFIG || {};

  const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
  const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

  // Alte, nur lokal gespeicherte Prototyp-Daten (ohne Server-ID) → beim ersten Login hochladen
  let legacy = null;
  { const c = read(CACHE); if (c && !c.profile?.id) { legacy = c; write(CACHE, null); } }
  const oldFavs = read('able.favs') || [];

  let data = read(CACHE);            // { profile, favPlaces, lists, favEvents } oder null
  let status = data ? 'in' : 'loading';
  let sb = null;
  try {
    if (window.supabase && cfg.supabaseUrl) {
      sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseKey, {
        auth: { flowType: 'pkce', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
  } catch (e) { console.error(e); }
  if (!sb) status = data ? 'in' : 'out';

  function emit() { listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); }
  function save() { write(CACHE, data); emit(); }
  function fail(err) {
    console.error(err);
    errorListeners.forEach(fn => { try { fn(err); } catch (_) {} });
    load(); // Stand vom Server wiederherstellen
  }
  // Server-Aufruf im Hintergrund
  const push = q => { if (!sb) return; Promise.resolve(q).then(r => { if (r?.error) fail(r.error); }, fail); };
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
  }));
  // Kopie der wichtigsten Ortsdaten, damit gespeicherte Orte auch ohne geladene Karte angezeigt werden können
  const snap = p => ({ id: p.id, name: p.name, category: p.category, sub: p.sub || '', lat: p.lat, lon: p.lon, address: p.address || '' });

  const mapProfile = (row, user) => ({
    id: user.id, email: user.email || '',
    firstName: row?.first_name || '', lastName: row?.last_name || '',
    displayName: row?.display_name || (user.email || '').split('@')[0],
    bio: row?.bio || '', avatar: row?.avatar || '',
    role: row?.role || 'user', // 'user' | 'org' | 'admin' – nur in Supabase änderbar
  });

  // Alle Daten des angemeldeten Kontos vom Server holen
  let loading = null;
  async function load() {
    if (!sb) return;
    if (loading) return loading;
    loading = (async () => {
      const { data: { session } } = await sb.auth.getSession();
      const user = session?.user;
      if (!user) { data = null; status = 'out'; save(); return; }
      const [pr, sp, ls, se] = await Promise.all([
        sb.from('profiles').select('*').eq('id', user.id).maybeSingle(),
        sb.from('saved_places').select('place_id, snapshot, created_at').order('created_at', { ascending: false }),
        sb.from('lists').select('id, name, created_at, list_items(place_id, snapshot, created_at)').order('created_at'),
        sb.from('saved_events').select('event_id'),
      ]);
      const err = pr.error || sp.error || ls.error || se.error;
      if (err) { console.error(err); if (!data) status = 'out'; emit(); return; }
      data = {
        profile: mapProfile(pr.data, user),
        favPlaces: sp.data.map(r => ({ ...r.snapshot, id: r.place_id })),
        lists: ls.data.map(l => ({
          id: l.id, name: l.name,
          items: (l.list_items || []).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(r => ({ ...r.snapshot, id: r.place_id })),
        })),
        favEvents: se.data.map(r => r.event_id),
      };
      status = 'in';
      save();
      await afterLogin(user);
    })().finally(() => {
      loading = null;
      if (reloadAfter) { reloadAfter = false; load(); } // nach Übernahme alter Daten frisch laden
    });
    return loading;
  }

  // Nach dem ersten Login: Bild/Bio aus der Registrierung und alte lokale Daten übernehmen
  async function afterLogin(user) {
    const pend = read(PENDING);
    if (pend && pend.email?.toLowerCase() === (user.email || '').toLowerCase()) {
      write(PENDING, null);
      const patch = {};
      if (pend.avatar) patch.avatar = pend.avatar;
      if (pend.bio) patch.bio = pend.bio;
      if (Object.keys(patch).length) api.update(patch);
    }
    if ((legacy || oldFavs.length) && !read(LEGACY_DONE)) {
      write(LEGACY_DONE, true);
      const L = legacy || {};
      legacy = null;
      try {
        // der Reihe nach: Listeneinträge brauchen die Liste schon auf dem Server
        const favRows = (L.favPlaces || []).map(p => ({ place_id: p.id, snapshot: snap(p) }));
        if (favRows.length) await sb.from('saved_places').upsert(favRows, { onConflict: 'user_id,place_id', ignoreDuplicates: true });
        for (const l of L.lists || []) {
          const id = uuid();
          const r = await sb.from('lists').insert({ id, name: String(l.name || '').slice(0, 40) || '…' });
          if (!r.error && l.items?.length) await sb.from('list_items').insert(l.items.map(p => ({ list_id: id, place_id: p.id, snapshot: snap(p) })));
        }
        const evRows = [...new Set([...(L.favEvents || []), ...oldFavs])].map(id => ({ event_id: id }));
        if (evRows.length) await sb.from('saved_events').upsert(evRows, { onConflict: 'user_id,event_id', ignoreDuplicates: true });
        reloadAfter = true;
      } catch (e) { console.error(e); }
    }
  }
  let reloadAfter = false;

  if (sb) {
    sb.auth.onAuthStateChange((event, session) => {
      // Supabase empfiehlt: im Callback keine weiteren await-Aufrufe → kurz entkoppeln
      setTimeout(() => {
        if (event === 'SIGNED_OUT' || !session) { data = null; status = 'out'; save(); }
        else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'USER_UPDATED') load();
      }, 0);
    });
  }

  const api = {
    onChange: fn => listeners.add(fn),
    onError: fn => errorListeners.add(fn),
    enabled: () => !!sb,
    client: () => sb,                   // für Inhalte (js/content.js) – derselbe Login
    isAdmin: () => data?.profile?.role === 'admin',
    status: () => status,               // 'loading' | 'in' | 'out'
    profile: () => data?.profile || null,

    /* ---------- Registrieren / Anmelden (E-Mail + Passwort) ---------- */
    // Registrieren: Konto mit Passwort anlegen; die E-Mail-Adresse wird per Code bestätigt.
    async signUp({ email, password, firstName, lastName, avatar, bio }) {
      if (!sb) throw new Error('offline');
      write(PENDING, { email, avatar: avatar || '', bio: bio || '' });
      const { data: res, error } = await sb.auth.signUp({
        email, password,
        options: {
          emailRedirectTo: location.origin + location.pathname,
          data: { first_name: firstName, last_name: lastName, terms_accepted: 'true' },
        },
      });
      if (error) throw error;
      // Supabase verrät aus Datenschutzgründen nicht direkt, ob es die Adresse schon gibt – das hier ist das Zeichen dafür
      if (res.user && Array.isArray(res.user.identities) && res.user.identities.length === 0) throw new Error('already registered');
      if (res.session) await load(); // falls E-Mail-Bestätigung ausgeschaltet ist: gleich angemeldet
      return { needsCode: !res.session };
    },
    async signIn(email, password) {
      if (!sb) throw new Error('offline');
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      await load();
    },
    // Code per E-Mail: zum Bestätigen der Registrierung (purpose 'signup') oder bei „Passwort vergessen“ ('reset')
    async requestCode(email, purpose) {
      if (!sb) throw new Error('offline');
      const { error } = purpose === 'signup'
        ? await sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: location.origin + location.pathname } })
        : await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } });
      if (error) throw error;
    },
    async verifyCode(email, code, purpose) {
      if (!sb) throw new Error('offline');
      let { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (error && purpose === 'signup') ({ error } = await sb.auth.verifyOtp({ email, token: code, type: 'signup' }));
      if (error) throw error;
      await load();
    },
    async setPassword(password) {
      if (!sb) throw new Error('offline');
      const { error } = await sb.auth.updateUser({ password });
      if (error) throw error;
    },
    async signOut() { if (sb) await sb.auth.signOut(); data = null; status = 'out'; save(); },
    async remove() {
      if (!sb) throw new Error('offline');
      const { error } = await sb.rpc('delete_my_account');
      if (error) throw error;
      await sb.auth.signOut().catch(() => {});
      data = null; status = 'out'; save();
    },

    /* ---------- Profil ---------- */
    update(patch) {
      if (!data) return;
      data.profile = { ...data.profile, ...patch }; save();
      const row = {};
      if ('displayName' in patch) row.display_name = patch.displayName;
      if ('bio' in patch) row.bio = patch.bio;
      if ('avatar' in patch) row.avatar = patch.avatar;
      push(sb?.from('profiles').update(row).eq('id', data.profile.id));
    },

    /* ---------- ♥ Orte ---------- */
    favPlaces: () => data?.favPlaces || [],
    isFavPlace: id => !!data?.favPlaces.some(p => p.id === id),
    toggleFavPlace(place) {
      if (!data) return null;
      const i = data.favPlaces.findIndex(p => p.id === place.id);
      if (i >= 0) { data.favPlaces.splice(i, 1); push(sb?.from('saved_places').delete().eq('place_id', place.id)); }
      else { const s = snap(place); data.favPlaces.unshift(s); push(sb?.from('saved_places').insert({ place_id: s.id, snapshot: s })); }
      save(); return i < 0;
    },

    /* ---------- Listen ---------- */
    lists: () => data?.lists || [],
    createList(name) {
      if (!data) return null;
      const l = { id: uuid(), name, items: [] };
      data.lists.push(l); save();
      push(sb?.from('lists').insert({ id: l.id, name }));
      return l;
    },
    renameList(id, name) {
      const l = data?.lists.find(x => x.id === id); if (!l) return;
      l.name = name; save(); push(sb?.from('lists').update({ name }).eq('id', id));
    },
    deleteList(id) {
      if (!data) return;
      data.lists = data.lists.filter(x => x.id !== id); save();
      push(sb?.from('lists').delete().eq('id', id));
    },
    inList: (listId, placeId) => !!data?.lists.find(x => x.id === listId)?.items.some(p => p.id === placeId),
    toggleInList(listId, place) {
      const l = data?.lists.find(x => x.id === listId); if (!l) return null;
      const i = l.items.findIndex(p => p.id === place.id);
      if (i >= 0) { l.items.splice(i, 1); push(sb?.from('list_items').delete().eq('list_id', listId).eq('place_id', place.id)); }
      else { const s = snap(place); l.items.unshift(s); push(sb?.from('list_items').insert({ list_id: listId, place_id: s.id, snapshot: s })); }
      save(); return i < 0;
    },
    removeFromList(listId, placeId) {
      const l = data?.lists.find(x => x.id === listId); if (!l) return;
      l.items = l.items.filter(p => p.id !== placeId); save();
      push(sb?.from('list_items').delete().eq('list_id', listId).eq('place_id', placeId));
    },

    // alle gespeicherten Orte (♥ oder in irgendeiner Liste)
    savedPlaceIds() {
      const s = new Set((data?.favPlaces || []).map(p => p.id));
      (data?.lists || []).forEach(l => l.items.forEach(p => s.add(p.id)));
      return s;
    },

    /* ---------- ♥ Events ---------- */
    favEvents: () => new Set(data?.favEvents || []),
    toggleFavEvent(id) {
      if (!data) return null;
      const i = data.favEvents.indexOf(id);
      if (i >= 0) { data.favEvents.splice(i, 1); push(sb?.from('saved_events').delete().eq('event_id', id)); }
      else { data.favEvents.push(id); push(sb?.from('saved_events').insert({ event_id: id })); }
      save(); return i < 0;
    },
  };
  return api;
})();
