// Die 15 Filter-Kategorien der App (Reihenfolge = Reihenfolge im Filter).
window.CATEGORIES = [
  { id: 'einkaufen',     name: 'Einkaufen',                 color: '#7cb342', icon: '🛒',
    subs: [
      { id: 'einkaufen-markt',     name: 'Bauernmarkt / Markt', icon: '🧺' },
      { id: 'einkaufen-bio',       name: 'Bioladen',            icon: '🥕' },
      { id: 'einkaufen-sonstiges', name: 'Sonstiges (Unverpackt, Hofladen …)', icon: '🫙' },
    ] },
  { id: 'restaurants',   name: 'Restaurants & Cafés',       color: '#f4511e', icon: '🍽️',
    subs: [
      // mark = Text-Symbol statt Emoji (grünes „V“ = vegan, „V+“ = vegetarisch)
      { id: 'restaurant-vegan',       name: 'Vegan',       icon: 'V',  mark: 'V',  markColor: '#2e7d32' },
      { id: 'restaurant-vegetarisch', name: 'Vegetarisch', icon: 'V+', mark: 'V+', markColor: '#7cb342' },
      { id: 'restaurant-nachhaltig',  name: 'Nachhaltig (Bio)', icon: '♻️' },
    ] },
  { id: 'automaten',     name: 'Automaten/Milchautomaten',  color: '#4fc3f7', icon: '🥛' },
  { id: 'koerperpflege', name: 'Körperpflege',              color: '#f06292', icon: '🧴' },
  { id: 'reinigung',     name: 'Reinigungsmittel',          color: '#26a69a', icon: '🧽' },
  { id: 'fahrrad',       name: 'Fahrrad',                   color: '#1e88e5', icon: '🚲',
    subs: [
      { id: 'fahrrad-station',   name: 'Reparaturbox / 24/7 Selbstreparatur', icon: '🔧' },
      { id: 'fahrrad-werkstatt', name: 'Fahrrad-Reparatur-Shop',              icon: '🛠️' },
      { id: 'fahrrad-handel',    name: 'Fahrradfachhandel',                   icon: '🚲' },
    ] },
  { id: 'secondhand',    name: 'Second Hand',               color: '#8d6e63', icon: '♻️' },
  { id: 'haushalt',      name: 'Haushalt & Garten',         color: '#43a047', icon: '🪴' },
  { id: 'mode',          name: '(Faire) Mode',              color: '#ab47bc', icon: '👕' },
  { id: 'fairtrade',     name: 'Fair Trade',                color: '#ef6c00', icon: '🤝' },
  { id: 'upcycling',     name: 'Upcycling',                 color: '#00897b', icon: '🔁' },
  { id: 'reparaturen',   name: 'Reparaturen',               color: '#546e7a', icon: '🔧' },
  { id: 'kinder',        name: 'Kinder',                    color: '#ffb300', icon: '🧸' },
  { id: 'beratung',      name: 'Beratung',                  color: '#5c6bc0', icon: '💬' },
  { id: 'vereine',       name: 'Vereine & Initiativen',     color: '#e8505b', icon: '🫶' },
  { id: 'sonstiges',     name: 'Sonstiges',                 color: '#9e9e9e', icon: '✨' },
  // Extras: sehr viele Punkte → standardmäßig aus, nur wenn man sie extra auswählt
  { id: 'trinkbrunnen',  name: 'Trinkbrunnen',              color: '#0288d1', icon: '🚰', optIn: true },
  { id: 'wlan',          name: 'Öffentliches WLAN',         color: '#6d4c41', icon: '📶', optIn: true },
];
window.CAT_BY_ID = Object.fromEntries(window.CATEGORIES.map(c => [c.id, c]));
// Unterkategorien: id → { …sub, parent }
window.SUB_BY_ID = Object.fromEntries(window.CATEGORIES.flatMap(c => (c.subs || []).map(s => [s.id, { ...s, parent: c.id }])));

window.DISTRICTS = [
  '1., Innere Stadt', '2., Leopoldstadt', '3., Landstraße', '4., Wieden', '5., Margareten',
  '6., Mariahilf', '7., Neubau', '8., Josefstadt', '9., Alsergrund', '10., Favoriten',
  '11., Simmering', '12., Meidling', '13., Hietzing', '14., Penzing', '15., Rudolfsheim-Fünfhaus',
  '16., Ottakring', '17., Hernals', '18., Währing', '19., Döbling', '20., Brigittenau',
  '21., Floridsdorf', '22., Donaustadt', '23., Liesing',
];
