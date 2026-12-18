// Lädt nachhaltige Orte in Wien live aus OpenStreetMap (Overpass API)
// und ordnet sie den App-Kategorien zu. Ergebnis wird 24 h im Browser gecacht.
(function () {
  const ENDPOINTS = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.private.coffee/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter',
    'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  ];
  const CACHE_KEY = 'able.osm.v6'; // erhöhen, wenn sich toPlace() ändert
  const CACHE_MS = 24 * 60 * 60 * 1000;
  const TIMEOUT_MS = 45000;

  // Bounding Box von Wien (S, W, N, O) – leichter für die Server als eine Flächenabfrage
  const QUERY = `
[out:json][timeout:60][bbox:48.117,16.182,48.323,16.578];
(
  nwr["shop"~"^(organic|farm)$"];
  nwr["organic"="only"];
  nwr["zero_waste"~"^(only|yes)$"];
  nwr["bulk_purchase"~"^(only|yes)$"];
  nwr["amenity"="marketplace"];
  nwr["amenity"="vending_machine"]["vending"~"milk|eggs|food|cheese|meat|potatoes|fruit|vegetables|honey"];
  nwr["shop"="bicycle"];
  nwr["amenity"="bicycle_repair_station"];
  nwr["amenity"="vending_machine"]["vending"~"bicycle_tube"];
  nwr["shop"~"^(second_hand|charity)$"];
  nwr["second_hand"="only"];
  nwr["fair_trade"~"^(only|yes)$"];
  nwr["repair_cafe"="yes"];
  nwr["craft"~"^(shoemaker|tailor|electronics_repair|upholsterer)$"];
  nwr["shop"~"^(repair|computer_repair|mobile_phone_repair)$"];
  nwr["amenity"~"^(give_box|public_bookcase|toy_library|food_sharing)$"];
  nwr["leisure"="garden"]["garden:type"="community"];
  nwr["shop"="garden_centre"];
  nwr["shop"]["name"~"[Uu]pcycl"];
  nwr["craft"]["name"~"[Uu]pcycl"];
  nwr["office"~"^(ngo|association|foundation|charity)$"];
  nwr["club"]["club"!~"^(sport|sports|motor|shooting|hunting|fishing)$"];
  nwr["amenity"~"^(social_centre|community_centre)$"];
);
out center tags;`;

  const is = (v, ...vals) => v != null && vals.includes(v);

  // Unterkategorien (ids siehe js/categories.js → subs)
  function subcategory(t, cat) {
    if (cat === 'einkaufen') {
      if (t.amenity === 'marketplace') return 'einkaufen-markt';
      if (t.shop === 'organic' || t.organic === 'only') return 'einkaufen-bio';
      return 'einkaufen-sonstiges';
    }
    if (cat !== 'fahrrad') return null;
    if (t.amenity === 'bicycle_repair_station' || /bicycle_tube/.test(t.vending || '')) return 'fahrrad-station';
    const name = (t.name || '').toLowerCase();
    if (t['service:bicycle:retail'] === 'no' || /repar|werkst|service|selbsthilfe|kitchen|soli|klinik|doktor/.test(name)) return 'fahrrad-werkstatt';
    return 'fahrrad-handel';
  }
  const yes = v => is(v, 'yes', 'only');

  // Vereine, NGOs, Initiativen: nur wenn Name/Beschreibung/Zweck zu den App-Themen passt
  // Themen der App: Nachhaltigkeit, Klima, Umwelt, Teilen/Reparieren, Mobilität, Gender, Nachbarschaft, Innovation
  const VEREIN_THEMES = /umwelt|klima|nachhalt|energie|naturschutz|naturfreunde|garten|gärtn|permakult|food|lebensmittel|tausch|teilen|sharing|repar|fahrrad|radl|radlobby|mobilität|verkehrswende|zero ?waste|upcycl|recycl|fair ?trade|fairtrade|solidar|commons|transition|gemeinwohl|frauen|gender|queer|lgbt|femin|regenbogen|nachbar|grätzl|gratzl|gb\*|agenda|stadtteil|bürgerinitiative|zukunft|bienen|imker|ökolog|öko|global 2000|greenpeace|wwf|südwind|entwicklungszusammen|menschenrecht|wohnprojekt|baugruppe|foodcoop|kooperative|makerspace|hackerspace|happylab|offene werkstatt/i;
  // trotz Treffer nicht passend: Religion, Parteien, Säle, Kleingärten, Naturisten …
  const VEREIN_EXCLUDE = /pfarr|kirche|seelsorge|evangel|kathol|moschee|gemeindezentrum|kirchenheim|spö|övp|fpö|neos|sektion|saal\b|naturist|kleingart|kleingärt|schrebergarten|jagd|schütz|fachschaft/i;
  const isVereinLike = t => /^(association|ngo|foundation|charity)$/.test(t.office || '') || (t.club && !/^(sport|sports)$/.test(t.club)) || /^(social_centre|community_centre)$/.test(t.amenity || '');
  const vereinMatches = t => {
    const text = [t.name, t.description, t['name:de'], t.operator].filter(Boolean).join(' ');
    return VEREIN_THEMES.test(text) && !VEREIN_EXCLUDE.test(text);
  };

  function classify(t) {
    if (isVereinLike(t)) return vereinMatches(t) ? 'vereine' : null; // unpassende Vereine (z. B. Sport, Parteien) weglassen
    // Lokale kommen nur aus der einzeln geprüften Liste (data/restaurants.js), nie ungeprüft aus OSM
    if (is(t.amenity, 'restaurant', 'cafe', 'fast_food', 'ice_cream', 'bar', 'pub', 'biergarten', 'food_court')) return null;
    const name = (t.name || '').toLowerCase();
    if (t.amenity === 'vending_machine' && /bicycle_tube/.test(t.vending || '')) return 'fahrrad';
    if (t.amenity === 'vending_machine') return null; // Automaten: keine eigene Kategorie mehr
    if (t.amenity === 'marketplace') return 'einkaufen';
    if (t.shop === 'bicycle' || t.amenity === 'bicycle_repair_station') return 'fahrrad';
    if (name.includes('upcycl')) return 'upcycling';
    if (t.repair_cafe === 'yes' || t.craft || is(t.shop, 'repair', 'computer_repair', 'mobile_phone_repair')) return 'reparaturen';
    if (is(t.shop, 'second_hand', 'charity') || t.second_hand === 'only') return 'secondhand';
    if (t.amenity === 'toy_library' || is(t.shop, 'baby_goods', 'toys')) return null; // Kinder: keine eigene Kategorie mehr
    if (is(t.shop, 'clothes', 'shoes', 'fashion')) return 'fairtrade'; // faire Mode gehört zu Fair Trade
    // Körperpflege/Reinigungsmittel: keine eigene Kategorie mehr; Unverpackt-Drogerien bleiben unter Einkaufen
    if (is(t.shop, 'cosmetics', 'beauty', 'perfumery', 'chemist', 'household', 'houseware', 'cleaning')
        && !yes(t.zero_waste) && !yes(t.bulk_purchase)) return null;
    if (t.shop === 'garden_centre' || t.leisure === 'garden') return 'haushalt';
    if (t.office) return 'beratung';
    if (yes(t.fair_trade) && !is(t.shop, 'supermarket', 'convenience', 'organic')) return 'fairtrade';
    if (is(t.shop, 'organic', 'farm', 'supermarket', 'greengrocer', 'bakery', 'deli', 'convenience', 'health_food')
        || t.organic === 'only' || yes(t.zero_waste) || yes(t.bulk_purchase)) return 'einkaufen';
    if (yes(t.fair_trade)) return 'fairtrade';
    return 'sonstiges';
  }

  const FALLBACK_NAMES = {
    give_box: 'Tauschbox / Givebox', public_bookcase: 'Offener Bücherschrank', food_sharing: 'Foodsharing-Kühlschrank',
    bicycle_repair_station: 'Fahrrad-Reparaturstation', vending_machine: 'Automat', marketplace: 'Markt',
    garden: 'Gemeinschaftsgarten',
  };

  function toPlace(el) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (lat == null) return null;
    const street = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ');
    const city = [t['addr:postcode'], t['addr:city'] || (t['addr:postcode'] ? 'Wien' : '')].filter(Boolean).join(' ');
    let name = t.name || FALLBACK_NAMES[t.amenity] || FALLBACK_NAMES[t.leisure];
    if (t.amenity === 'vending_machine' && !t.name) name = /bicycle_tube/.test(t.vending || '') ? 'Fahrradschlauch-Automat' : `Automat (${(t.vending || '').split(';').join(', ')})`;
    if (!name) return null;
    if (classify(t) === null) return null;
    return {
      id: `osm-${el.type}-${el.id}`,
      osmType: el.type, osmId: el.id,
      name,
      category: classify(t),
      sub: subcategory(t, classify(t)),
      access24: t.opening_hours === '24/7' || t.amenity === 'bicycle_repair_station',
      tools: t.amenity === 'bicycle_repair_station'
        ? [t['service:bicycle:pump'] === 'yes' && 'Pumpe', t['service:bicycle:tools'] === 'yes' && 'Werkzeug', t['service:bicycle:stand'] === 'yes' && 'Montageständer'].filter(Boolean)
        : [],
      lat, lon,
      address: [street, city].filter(Boolean).join(', '),
      website: t.website || t['contact:website'] || '',
      opening_hours: t.opening_hours || '',
      description: t.description || '',
    };
  }

  async function fetchFrom(url) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(QUERY), signal: ctrl.signal,
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      if (!res.ok) throw new Error('Overpass ' + res.status);
      const text = await res.text();
      if (!text.trimStart().startsWith('{')) throw new Error('Overpass lieferte keine Daten'); // HTML-Fehlerseite
      const json = JSON.parse(text);
      if (!json.elements || (json.remark && json.elements.length === 0)) throw new Error(json.remark || 'leer');
      return json;
    } finally { clearTimeout(timer); }
  }

  // Sofort verfügbare Daten (Cache oder mitgelieferte Kopie), ohne Netzwerk
  window.getInstantOsmPlaces = function () {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (cached?.places?.length) return cached.places;
    } catch (_) {}
    return window.OSM_SNAPSHOT?.elements ? window.OSM_SNAPSHOT.elements.map(toPlace).filter(Boolean) : [];
  };

  // Wird vom Snapshot-Skript (tools/osm-snapshot.ps1) genutzt bzw. erzeugt
  window.OSM_QUERY = QUERY;

  /**
   * Reihenfolge: frischer Cache → Live-Abfrage → älterer Cache → mitgelieferte Kopie (data/osm-snapshot.js)
   * @param {boolean} force  Cache ignorieren
   */
  window.loadOsmPlaces = async function (force) {
    let cached = null;
    try { cached = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null'); } catch (_) {}
    if (!force && cached && Date.now() - cached.time < CACHE_MS) return { places: cached.places, source: 'cache', time: cached.time };

    for (const url of ENDPOINTS) {
      try {
        const json = await fetchFrom(url);
        const places = json.elements.map(toPlace).filter(Boolean);
        try { localStorage.setItem(CACHE_KEY, JSON.stringify({ time: Date.now(), places })); } catch (_) {}
        return { places, source: 'live', time: Date.now() };
      } catch (e) { console.warn('Overpass', url, e.message); }
    }
    if (cached) return { places: cached.places, source: 'cache-alt', time: cached.time };
    if (window.OSM_SNAPSHOT?.elements?.length) {
      return { places: window.OSM_SNAPSHOT.elements.map(toPlace).filter(Boolean), source: 'snapshot', time: Date.parse(window.OSM_SNAPSHOT.osm3s?.timestamp_osm_base) || null };
    }
    throw new Error('Keine OSM-Daten verfügbar');
  };
})();
