// Die Filter-Kategorien der App (Reihenfolge = Reihenfolge im Filter). name_en = englischer Name.
// img = handgezeichnetes Symbol (ersetzt das Emoji auf Karte, Pills und Listen); icon = Emoji-Ersatz/Fallback.
window.CATEGORIES = [
  { id: 'einkaufen',     name: 'Einkaufen',                 name_en: 'Shopping',                   color: '#7cb342', icon: '🛒', img: 'icons/cat/einkaufen.png',
    subs: [
      { id: 'einkaufen-markt',     name: 'Bauernmarkt / Markt', name_en: 'Farmers’ market / market', icon: '🧺' },
      { id: 'einkaufen-bio',       name: 'Bioladen',            name_en: 'Organic shop',             icon: '🥕' },
      { id: 'einkaufen-sonstiges', name: 'Sonstiges (Unverpackt, Hofladen …)', name_en: 'Other (zero waste, farm shops …)', icon: '🫙' },
    ] },
  { id: 'restaurants',   name: 'Restaurants & Cafés',       name_en: 'Restaurants & cafés',        color: '#f4511e', icon: '🍽️', img: 'icons/cat/restaurants.png',
    subs: [
      // mark = Text-Symbol statt Emoji (grünes „V“ = vegan, „V+“ = vegetarisch)
      { id: 'restaurant-vegan',       name: 'Vegan',       name_en: 'Vegan',       icon: 'V',  mark: 'V',  markColor: '#2e7d32' },
      { id: 'restaurant-vegetarisch', name: 'Vegetarisch', name_en: 'Vegetarian',  icon: 'V+', mark: 'V+', markColor: '#7cb342' },
      { id: 'restaurant-nachhaltig',  name: 'Nachhaltig (Bio)', name_en: 'Sustainable (organic)', icon: '♻️' },
    ] },
  { id: 'fahrrad',       name: 'Fahrrad',                   name_en: 'Bicycle',                    color: '#1e88e5', icon: '🚲', img: 'icons/cat/fahrrad.png',
    subs: [
      { id: 'fahrrad-station',   name: 'Reparaturbox / 24/7 Selbstreparatur', name_en: 'Repair station / 24/7 self-repair', icon: '🔧' },
      { id: 'fahrrad-werkstatt', name: 'Fahrrad-Reparatur-Shop',              name_en: 'Bike repair shop',                  icon: '🛠️' },
      { id: 'fahrrad-handel',    name: 'Fahrradfachhandel',                   name_en: 'Bike shop',                         icon: '🚲' },
    ] },
  { id: 'secondhand',    name: 'Second Hand',               name_en: 'Second hand',                color: '#8d6e63', icon: '♻️', img: 'icons/cat/secondhand.png' },
  { id: 'haushalt',      name: 'Haushalt & Garten',         name_en: 'Home & garden',              color: '#43a047', icon: '🪴', img: 'icons/cat/haushalt.png' },
  { id: 'fairtrade',     name: 'Fair Trade',                name_en: 'Fair trade',                 color: '#ef6c00', icon: '🤝' },
  { id: 'upcycling',     name: 'Upcycling',                 name_en: 'Upcycling',                  color: '#00897b', icon: '🔁', img: 'icons/cat/upcycling.png' },
  { id: 'reparaturen',   name: 'Reparaturen',               name_en: 'Repairs',                    color: '#546e7a', icon: '🔧', img: 'icons/cat/reparaturen.png' },
  { id: 'beratung',      name: 'Beratung',                  name_en: 'Advice',                     color: '#5c6bc0', icon: '💬' },
  { id: 'vereine',       name: 'Vereine & Initiativen',     name_en: 'Associations & initiatives', color: '#e8505b', icon: '🫶', img: 'icons/cat/vereine.png' },
  { id: 'sonstiges',     name: 'Sonstiges',                 name_en: 'Other',                      color: '#9e9e9e', icon: '✨', img: 'icons/cat/sonstiges.png' },
  // Extras: sehr viele Punkte → standardmäßig aus, nur wenn man sie extra auswählt
  { id: 'trinkbrunnen',  name: 'Trinkbrunnen',              name_en: 'Drinking fountains',         color: '#0288d1', icon: '🚰', img: 'icons/cat/trinkbrunnen.svg', optIn: true },
  { id: 'wlan',          name: 'Öffentliches WLAN',         name_en: 'Public Wi-Fi',               color: '#6d4c41', icon: '📶', img: 'icons/cat/wlan.svg', optIn: true },
];
window.CAT_BY_ID = Object.fromEntries(window.CATEGORIES.map(c => [c.id, c]));
// Unterkategorien: id → { …sub, parent }
window.SUB_BY_ID = Object.fromEntries(window.CATEGORIES.flatMap(c => (c.subs || []).map(s => [s.id, { ...s, parent: c.id }])));
