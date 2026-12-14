// Eigene, kuratierte Orte und Organisationen, die (noch) nicht in OpenStreetMap stehen
// oder dort nicht eindeutig erkennbar sind. Sie erscheinen zusätzlich zu den OSM-Daten.
//
// Format pro Eintrag:
// {
//   id: 'eindeutige-id',
//   name: 'Name der Organisation',
//   category: 'reparaturen',          // id aus js/categories.js
//   lat: 48.2, lon: 16.37,
//   address: 'Straße 1, 1010 Wien',
//   website: 'https://…',
//   description: 'Kurzbeschreibung',
//   opening_hours: 'Mo-Fr 10:00-18:00'
// }
window.CURATED_PLACES = [
  {
    // Quelle: https://robin-foods.org/ (Startseite, Kennenlerntag) – geprüft 14.12.2026
    id: 'verein-robin-foods',
    name: 'Robin Foods',
    category: 'vereine',
    lat: 48.2211653, lon: 16.3150745,
    address: 'Seitenberggasse 62 (Keller), 1160 Wien',
    website: 'https://robin-foods.org/',
    description: 'Initiative zur Lebensmittelrettung: gerettete Lebensmittel werden per Lastenrad im ganzen Grätzl verteilt, dazu Food-Waste-Buffets und Workshops. Neue Leute sind beim wöchentlichen Kennenlerntag willkommen.',
    opening_hours: 'Kennenlerntag: Di ab 15:00',
  },
];
