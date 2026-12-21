// Sprachen der App: Deutsch (Standard) und Englisch.
// Oberflächentexte stehen hier; Inhalte (Orte, Events) haben eigene Übersetzungen
// (data/en-places.js, Felder *_en in data/events.json, data/en-tags.js).
(function () {
  'use strict';
  let lang = 'de';
  try { lang = JSON.parse(localStorage.getItem('able.lang')) || 'de'; } catch (_) {}
  if (lang !== 'en') lang = 'de';
  window.LANG = lang;
  window.LOCALE = lang === 'en' ? 'en-GB' : 'de-AT';
  document.documentElement.lang = lang;

  const STR = {
    de: {
      'app.title': 'able – nachhaltiges Wien',
      'splash.sub': 'nachhaltig in Wien',
      'tab.karte': 'Karte', 'tab.kalender': 'Kalender', 'tab.profil': 'Profil',

      // Karte
      'search.ph': 'Orte suchen',
      'filter.aria': 'Alle Filter', 'filter.title': 'Filter', 'filter.all': 'Alle', 'filter.none': 'Keine',
      'filter.events7': 'Events der nächsten 7 Tage auf der Karte zeigen',
      'filter.extras': 'Extras', 'filter.extras_note': '– viele Punkte, standardmäßig aus',
      'chips.aria': 'Kategorien', 'chip.all': 'Alle', 'chip.events': 'Events', 'chip.saved': 'Gespeichert',
      'status.title': 'Datenstand', 'status.loading': 'Lade Orte …', 'status.updating': 'Aktualisiere Orte …',
      'status.places': '{n} Orte · OpenStreetMap{note} & Stadt Wien',
      'status.alt': ' (Stand {when}, Server gerade nicht erreichbar)', 'status.snap': ' (gespeicherte Kopie{when})', 'status.asof': ', Stand {when}',
      'status.reload': 'neu laden', 'status.error': 'Server gerade nicht erreichbar.', 'status.retry': 'Erneut versuchen',
      'map.locate': 'Mein Standort',
      'loc.unsupported': 'Dein Browser kann den Standort nicht bestimmen',
      'loc.denied': 'Standort nicht freigegeben – bitte in den Browser-Einstellungen erlauben',
      'loc.fail': 'Standort konnte nicht bestimmt werden',
      'attr': '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende · Daten: <a href="https://data.wien.gv.at">Stadt Wien</a> (CC BY 4.0)',
      'pop.247': 'rund um die Uhr zugänglich', 'pop.247h': 'rund um die Uhr (24/7)',
      'pop.website': 'Website', 'pop.route': 'Route', 'pop.share': 'Teilen', 'pop.osm': 'In OSM', 'pop.source': 'Quelle',
      'pop.event': 'Event', 'pop.details': 'Details', 'pop.save': 'Merken', 'pop.saved': 'Gemerkt', 'pop.list': 'Liste',
      'toast.copied': 'In die Zwischenablage kopiert', 'toast.noshare': 'Teilen wird hier nicht unterstützt',
      'toast.nomap': 'Für dieses Event ist kein Kartenpunkt hinterlegt',
      'toast.noaddr': 'Keine Adresse gefunden', 'toast.addrerr': 'Adresssuche nicht erreichbar',
      'share.place': '{cat} in Wien – {addr}', 'share.event': '{date}, {time} Uhr – {place}',
      'share.app': 'Alle nachhaltigen Orte und Events in Wien auf einer Karte.',
      'sr.places': 'Orte', 'sr.events': 'Events', 'sr.addr': 'Adresse „{q}“ in Wien suchen',

      // Favoriten
      'fav.add': 'Zu Favoriten hinzufügen', 'fav.remove': 'Aus Favoriten entfernen',
      'fav.added': '♥ Zu Favoriten hinzugefügt', 'fav.removed': 'Aus Favoriten entfernt',
      'need.profile': 'Zum Speichern brauchst du ein Profil', 'need.create': 'Profil erstellen',

      // Kalender
      'cal.today_h': 'heute in Wien', 'cal.today_is': 'Heute ist {date}',
      'cal.view_cal': 'Kalender', 'cal.view_fav': '♥ Favoriten',
      'cal.all': 'Alle Events', 'cal.filter': 'Filter', 'cal.range': 'Zeitraum',
      'range.all': 'Alle', 'range.tomorrow': 'Morgen', 'range.week': 'Diese Woche', 'range.month': 'Dieses Monat', 'range.custom': 'Zeitraum',
      'rp.prev': 'Voriger Monat', 'rp.next': 'Nächster Monat', 'rp.weekdays': 'Mo Di Mi Do Fr Sa So',
      'rp.start': 'Start antippen', 'rp.end': 'Jetzt das Ende antippen', 'rp.new': 'Tippen, um einen neuen Zeitraum zu wählen',
      'cal.tags': '# Stichwörter', 'cal.reset': 'zurücksetzen', 'cal.reset_all': 'alle zurücksetzen',
      'cal.ongoing': 'läuft gerade', 'cal.until': 'bis {d}', 'cal.allday': 'ganz­tägig',
      'cal.none_day': 'Keine Events an diesem Tag.', 'cal.none_day_tags': 'Keine Events mit diesen Stichwörtern an diesem Tag.',
      'cal.none_today': 'Heute keine Events.',
      'cal.none_range': 'Keine Events in diesem Zeitraum.', 'cal.none_range_tags': 'Keine Events mit diesen Stichwörtern in diesem Zeitraum.',
      'cal.fav_empty': 'Noch keine Favoriten. Tippe bei einem Event auf das ♥, um es hier zu speichern.',
      'cal.fav_none': 'Keine kommenden Favoriten (mit diesen Stichwörtern).', 'cal.past': 'Vergangen',
      'cal.today': 'Heute', 'cal.tomorrow': 'Morgen', 'cal.runs_day': 'läuft an diesem Tag', 'cal.runs_range': 'läuft im Zeitraum',
      'cal.count1': '1 Event', 'cal.count': '{n} Events', 'cal.from_tomorrow': 'ab morgen bis {d}',
      'cal.filtered': 'Gefiltert nach #{t}', 'cal.details': 'Details',

      // Event-Details
      'det.back': 'Zurück', 'det.share': 'Teilen', 'det.addcal': 'Zum Kalender hinzufügen',
      'det.gcal': 'Google Kalender', 'det.apple': 'Apple Kalender (iPhone, Mac)', 'det.samsung': 'Samsung Kalender', 'det.ics': 'Outlook & andere (.ics-Datei)',
      'det.register': 'Zur Anmeldung →', 'det.reg_soon': 'Anmeldung folgt in Kürze', 'det.showmap': 'Auf der Karte zeigen',
      'det.contact': 'Kontakt', 'det.nocontact': 'Keine Kontaktdaten angegeben.',
      'det.nodesc': 'Für dieses Event gibt es noch keine Beschreibung.',
      'det.source': 'Quelle: {link}. Angaben ohne Gewähr – bitte vor dem Besuch beim Veranstalter prüfen.',
      'det.allday': 'ganztägig', 'det.from': 'ab {t} Uhr', 'det.time': '{a} – {b} Uhr',
      'ics.reg': 'Anmeldung: {u}', 'ics.link_soon': 'Link folgt', 'ics.price': 'Preis: {p}', 'ics.contact': 'Kontakt: {c}', 'ics.source': 'Quelle: {u}',
      'ics.found': 'Gefunden auf able. – nachhaltig in Wien',
      'ics.samsung': 'Datei geladen – öffnen und „Samsung Kalender“ wählen', 'ics.loaded': 'Kalender-Datei geladen – zum Hinzufügen öffnen',

      // Profil
      'prof.seg_profile': 'Profil', 'prof.seg_places': 'Meine Orte', 'prof.seg_lang': 'Sprache',
      'prof.create_h': 'Profil erstellen',
      'prof.email': 'E-Mail', 'prof.first': 'Vorname', 'prof.last': 'Nachname',
      'prof.photo': 'Profilbild', 'prof.optional': '(optional)', 'prof.bio': 'Biografie',
      'prof.bio_ph': 'Ein paar Worte über dich …', 'prof.photo_pick': 'Bild auswählen', 'prof.photo_change': 'Anderes Bild', 'prof.photo_remove': 'Bild entfernen',
      'prof.create_btn': 'Profil erstellen',
      'prof.local_note': 'Prototyp: Dein Profil wird vorerst nur auf diesem Gerät gespeichert und nirgends hochgeladen.',
      'prof.created': 'Willkommen bei able., {name}!',
      'prof.edit': 'Profil bearbeiten', 'prof.display': 'Angezeigter Name', 'prof.save': 'Speichern', 'prof.cancel': 'Abbrechen',
      'prof.saved': 'Profil gespeichert', 'prof.delete': 'Konto löschen',
      'prof.delete_q': 'Konto, Profil und alle gespeicherten Orte, Listen und Favoriten endgültig löschen? Das kann nicht rückgängig gemacht werden.',
      'prof.deleted': 'Konto gelöscht', 'prof.photo_err': 'Das Bild konnte nicht gelesen werden', 'prof.store_err': 'Speichern fehlgeschlagen – evtl. ist das Bild zu groß',
      'prof.stats': '{p} Orte · {l} Listen · {e} Events',
      'prof.no_bio': 'Noch keine Biografie.',
      'places.need': 'Erstelle ein Profil, um Orte zu merken und Listen anzulegen.',
      'places.favs': '♥ Favoriten', 'places.favs_empty': 'Noch keine Orte gemerkt. Tippe auf der Karte bei einem Ort auf „♥ Merken“.',
      'places.lists': 'Meine Listen', 'places.lists_empty': 'Noch keine Listen. Lege eine an, z. B. „Wochenende“ oder „Geschenke“.',
      'places.new_list': 'Neue Liste', 'places.new_ph': 'Name der Liste', 'places.add': 'Anlegen',
      'places.rename': 'Umbenennen', 'places.delete_list': 'Löschen', 'places.delete_q': 'Liste „{name}“ löschen?',
      'places.rename_q': 'Neuer Name für die Liste:', 'places.empty_list': 'Diese Liste ist noch leer.',
      'places.show': 'Auf der Karte', 'places.remove': 'Entfernen', 'places.events': '♥ Events',
      'places.events_p': '{n} Events gemerkt', 'places.events_p1': '1 Event gemerkt', 'places.events_go': 'Im Kalender ansehen →',
      'places.count1': '1 Ort', 'places.count': '{n} Orte',
      'sheet.title': 'Speichern in …', 'sheet.done': 'Fertig', 'sheet.favs': '♥ Favoriten',
      'list.added': 'Zu „{name}“ hinzugefügt', 'list.removed': 'Aus „{name}“ entfernt', 'list.created': 'Liste „{name}“ angelegt',
      'lang.h': 'Sprache', 'lang.p': 'In welcher Sprache soll able. angezeigt werden?',
      'lang.de': 'Deutsch', 'lang.en': 'English',
      'lang.note': 'Namen von Orten, Vereinen und Lokalen bleiben im Original.',
      'err.email': 'Bitte eine gültige E-Mail-Adresse eingeben',
      'auth.login_h': 'Anmelden', 'auth.send_code': 'Code per E-Mail schicken',
      'auth.no_account': 'Noch kein Konto?', 'auth.have_account': 'Schon ein Konto?',
      'auth.terms': 'Ich akzeptiere die {terms} und habe die {privacy} gelesen.',
      'auth.code_h': 'Bestätige deine E-Mail', 'auth.code_p': 'Wir haben dir eine E-Mail an {email} geschickt. Gib den Code daraus hier ein – oder tippe in der Mail auf den Link.',
      'auth.code': 'Code', 'auth.confirm': 'Bestätigen', 'auth.busy': 'Einen Moment …',
      'auth.resend': 'Neuen Code schicken', 'auth.other_email': 'Andere E-Mail',
      'auth.sent': 'E-Mail ist unterwegs', 'auth.wait': 'Bitte warte noch {s} Sekunden',
      'auth.welcome_back': 'Schön, dass du wieder da bist!', 'auth.sign_out': 'Abmelden', 'auth.signed_out': 'Du bist abgemeldet',
      'auth.loading': 'Profil wird geladen …',
      'auth.err_terms': 'Bitte stimme den Nutzungsbedingungen zu',
      'auth.err_noaccount': 'Zu dieser E-Mail gibt es noch kein Konto – erstelle zuerst eines.',
      'auth.err_rate': 'Zu viele Versuche – bitte warte ein paar Minuten.',
      'auth.err_code': 'Der Code stimmt nicht oder ist abgelaufen.',
      'auth.err_offline': 'Keine Verbindung – bitte prüfe dein Internet.',
      'auth.err_generic': 'Das hat leider nicht geklappt. Bitte versuch es noch einmal.',
      'auth.sync_err': 'Konnte nicht gespeichert werden – bitte versuch es noch einmal.',
      'legal.terms': 'Nutzungsbedingungen', 'legal.privacy': 'Datenschutzerklärung', 'legal.imprint': 'Impressum',
      'auth.link_p': 'Wir haben dir eine E-Mail an {email} geschickt. Tippe darin auf den Link, um dein Konto zu bestätigen – danach bist du angemeldet.',
      'auth.link_p_reset': 'Wir haben dir eine E-Mail an {email} geschickt. Tippe darin auf den Link – danach kannst du ein neues Passwort festlegen.',
      'auth.link_hint': 'Tipp: Öffne den Link im selben Browser, in dem du able. gerade nutzt. Keine Mail da? Schau auch im Spam-Ordner nach.',
      'auth.resend_mail': 'Mail nochmal schicken',
      'prof.admin': 'Admin-Bereich öffnen',
      'pop.more': 'Mehr Details', 'pd.hours': 'Öffnungszeiten', 'pd.website': 'Zur Website →',
      'pd.nodesc': 'Für diesen Ort gibt es noch keine Beschreibung.', 'pd.src_osm': 'Daten: {link}-Mitwirkende',
      'auth.pw': 'Passwort', 'auth.pw_show': 'Anzeigen', 'auth.pw_hide': 'Verbergen',
      'auth.pw_hint': 'Mindestens {n} Zeichen.',
      'auth.forgot': 'Passwort vergessen?', 'auth.forgot_h': 'Passwort zurücksetzen',
      'auth.forgot_p': 'Wir schicken dir einen Code per E-Mail. Damit meldest du dich an und legst ein neues Passwort fest.',
      'auth.new_pw_h': 'Neues Passwort festlegen', 'auth.new_pw': 'Neues Passwort', 'auth.change_pw': 'Passwort ändern',
      'auth.set_new_pw': 'Lege jetzt ein neues Passwort fest', 'auth.pw_saved': 'Passwort gespeichert',
      'auth.err_login': 'E-Mail oder Passwort stimmt nicht.',
      'auth.err_unconfirmed': 'Bitte bestätige zuerst deine E-Mail-Adresse.',
      'auth.err_exists': 'Zu dieser E-Mail gibt es schon ein Konto – melde dich an.',
      'auth.err_pw_short': 'Das Passwort braucht mindestens {n} Zeichen.',
      'auth.err_pw_same': 'Bitte wähle ein anderes Passwort als bisher.',
    },

    en: {
      'app.title': 'able – sustainable Vienna',
      'splash.sub': 'sustainable in Vienna',
      'tab.karte': 'Map', 'tab.kalender': 'Calendar', 'tab.profil': 'Profile',

      'search.ph': 'Search places',
      'filter.aria': 'All filters', 'filter.title': 'Filters', 'filter.all': 'All', 'filter.none': 'None',
      'filter.events7': 'Show events of the next 7 days on the map',
      'filter.extras': 'Extras', 'filter.extras_note': '– many points, off by default',
      'chips.aria': 'Categories', 'chip.all': 'All', 'chip.events': 'Events', 'chip.saved': 'Saved',
      'status.title': 'Data status', 'status.loading': 'Loading places …', 'status.updating': 'Updating places …',
      'status.places': '{n} places · OpenStreetMap{note} & City of Vienna',
      'status.alt': ' (as of {when}, server currently unreachable)', 'status.snap': ' (saved copy{when})', 'status.asof': ', as of {when}',
      'status.reload': 'reload', 'status.error': 'Server currently unreachable.', 'status.retry': 'Try again',
      'map.locate': 'My location',
      'loc.unsupported': 'Your browser cannot determine your location',
      'loc.denied': 'Location not allowed – please enable it in your browser settings',
      'loc.fail': 'Your location could not be determined',
      'attr': '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Data: <a href="https://data.wien.gv.at">City of Vienna</a> (CC BY 4.0)',
      'pop.247': 'accessible around the clock', 'pop.247h': 'around the clock (24/7)',
      'pop.website': 'Website', 'pop.route': 'Directions', 'pop.share': 'Share', 'pop.osm': 'On OSM', 'pop.source': 'Source',
      'pop.event': 'Event', 'pop.details': 'Details', 'pop.save': 'Save', 'pop.saved': 'Saved', 'pop.list': 'List',
      'toast.copied': 'Copied to clipboard', 'toast.noshare': 'Sharing is not supported here',
      'toast.nomap': 'There is no map location for this event',
      'toast.noaddr': 'No address found', 'toast.addrerr': 'Address search unavailable',
      'share.place': '{cat} in Vienna – {addr}', 'share.event': '{date}, {time} – {place}',
      'share.app': 'All sustainable places and events in Vienna on one map.',
      'sr.places': 'Places', 'sr.events': 'Events', 'sr.addr': 'Search for the address “{q}” in Vienna',

      'fav.add': 'Add to favourites', 'fav.remove': 'Remove from favourites',
      'fav.added': '♥ Added to favourites', 'fav.removed': 'Removed from favourites',
      'need.profile': 'You need a profile to save things', 'need.create': 'Create profile',

      'cal.today_h': 'today in Vienna', 'cal.today_is': 'Today is {date}',
      'cal.view_cal': 'Calendar', 'cal.view_fav': '♥ Favourites',
      'cal.all': 'All events', 'cal.filter': 'Filter', 'cal.range': 'Date range',
      'range.all': 'All', 'range.tomorrow': 'Tomorrow', 'range.week': 'This week', 'range.month': 'This month', 'range.custom': 'Date range',
      'rp.prev': 'Previous month', 'rp.next': 'Next month', 'rp.weekdays': 'Mo Tu We Th Fr Sa Su',
      'rp.start': 'Tap the start date', 'rp.end': 'Now tap the end date', 'rp.new': 'Tap to choose a new range',
      'cal.tags': '# Keywords', 'cal.reset': 'reset', 'cal.reset_all': 'reset all',
      'cal.ongoing': 'ongoing', 'cal.until': 'until {d}', 'cal.allday': 'all day',
      'cal.none_day': 'No events on this day.', 'cal.none_day_tags': 'No events with these keywords on this day.',
      'cal.none_today': 'No events today.',
      'cal.none_range': 'No events in this period.', 'cal.none_range_tags': 'No events with these keywords in this period.',
      'cal.fav_empty': 'No favourites yet. Tap the ♥ on an event to save it here.',
      'cal.fav_none': 'No upcoming favourites (with these keywords).', 'cal.past': 'Past',
      'cal.today': 'Today', 'cal.tomorrow': 'Tomorrow', 'cal.runs_day': 'running on this day', 'cal.runs_range': 'running in this period',
      'cal.count1': '1 event', 'cal.count': '{n} events', 'cal.from_tomorrow': 'from tomorrow until {d}',
      'cal.filtered': 'Filtered by #{t}', 'cal.details': 'Details',

      'det.back': 'Back', 'det.share': 'Share', 'det.addcal': 'Add to calendar',
      'det.gcal': 'Google Calendar', 'det.apple': 'Apple Calendar (iPhone, Mac)', 'det.samsung': 'Samsung Calendar', 'det.ics': 'Outlook & others (.ics file)',
      'det.register': 'Register →', 'det.reg_soon': 'Registration opens soon', 'det.showmap': 'Show on map',
      'det.contact': 'Contact', 'det.nocontact': 'No contact details given.',
      'det.nodesc': 'There is no description for this event yet.',
      'det.source': 'Source: {link}. No guarantee – please check with the organiser before you go.',
      'det.allday': 'all day', 'det.from': 'from {t}', 'det.time': '{a} – {b}',
      'ics.reg': 'Registration: {u}', 'ics.link_soon': 'link to follow', 'ics.price': 'Price: {p}', 'ics.contact': 'Contact: {c}', 'ics.source': 'Source: {u}',
      'ics.found': 'Found on able. – sustainable in Vienna',
      'ics.samsung': 'File downloaded – open it and choose “Samsung Calendar”', 'ics.loaded': 'Calendar file downloaded – open it to add the event',

      'prof.seg_profile': 'Profile', 'prof.seg_places': 'My places', 'prof.seg_lang': 'Language',
      'prof.create_h': 'Create profile',
      'prof.email': 'Email', 'prof.first': 'First name', 'prof.last': 'Last name',
      'prof.photo': 'Profile picture', 'prof.optional': '(optional)', 'prof.bio': 'Bio',
      'prof.bio_ph': 'A few words about you …', 'prof.photo_pick': 'Choose picture', 'prof.photo_change': 'Change picture', 'prof.photo_remove': 'Remove picture',
      'prof.create_btn': 'Create profile',
      'prof.local_note': 'Prototype: for now your profile is only stored on this device and is not uploaded anywhere.',
      'prof.created': 'Welcome to able., {name}!',
      'prof.edit': 'Edit profile', 'prof.display': 'Display name', 'prof.save': 'Save', 'prof.cancel': 'Cancel',
      'prof.saved': 'Profile saved', 'prof.delete': 'Delete account',
      'prof.delete_q': 'Permanently delete your account, profile and all saved places, lists and favourites? This cannot be undone.',
      'prof.deleted': 'Account deleted', 'prof.photo_err': 'The picture could not be read', 'prof.store_err': 'Saving failed – the picture may be too large',
      'prof.stats': '{p} places · {l} lists · {e} events',
      'prof.no_bio': 'No bio yet.',
      'places.need': 'Create a profile to save places and make lists.',
      'places.favs': '♥ Favourites', 'places.favs_empty': 'No saved places yet. On the map, tap “♥ Save” on a place.',
      'places.lists': 'My lists', 'places.lists_empty': 'No lists yet. Create one, e.g. “Weekend” or “Gifts”.',
      'places.new_list': 'New list', 'places.new_ph': 'List name', 'places.add': 'Create',
      'places.rename': 'Rename', 'places.delete_list': 'Delete', 'places.delete_q': 'Delete the list “{name}”?',
      'places.rename_q': 'New name for the list:', 'places.empty_list': 'This list is still empty.',
      'places.show': 'On the map', 'places.remove': 'Remove', 'places.events': '♥ Events',
      'places.events_p': '{n} events saved', 'places.events_p1': '1 event saved', 'places.events_go': 'View in calendar →',
      'places.count1': '1 place', 'places.count': '{n} places',
      'sheet.title': 'Save to …', 'sheet.done': 'Done', 'sheet.favs': '♥ Favourites',
      'list.added': 'Added to “{name}”', 'list.removed': 'Removed from “{name}”', 'list.created': 'List “{name}” created',
      'lang.h': 'Language', 'lang.p': 'Which language should able. use?',
      'lang.de': 'Deutsch', 'lang.en': 'English',
      'lang.note': 'Names of places, associations and restaurants stay in the original.',
      'err.email': 'Please enter a valid email address',
      'auth.login_h': 'Sign in', 'auth.send_code': 'Email me a code',
      'auth.no_account': 'No account yet?', 'auth.have_account': 'Already have an account?',
      'auth.terms': 'I accept the {terms} and have read the {privacy}.',
      'auth.code_h': 'Confirm your email', 'auth.code_p': 'We sent an email to {email}. Enter the code from it here – or tap the link in the email.',
      'auth.code': 'Code', 'auth.confirm': 'Confirm', 'auth.busy': 'One moment …',
      'auth.resend': 'Send a new code', 'auth.other_email': 'Different email',
      'auth.sent': 'Email is on its way', 'auth.wait': 'Please wait {s} more seconds',
      'auth.welcome_back': 'Good to see you again!', 'auth.sign_out': 'Sign out', 'auth.signed_out': 'You are signed out',
      'auth.loading': 'Loading profile …',
      'auth.err_terms': 'Please accept the terms of use',
      'auth.err_noaccount': 'There is no account for this email yet – create one first.',
      'auth.err_rate': 'Too many attempts – please wait a few minutes.',
      'auth.err_code': 'The code is wrong or has expired.',
      'auth.err_offline': 'No connection – please check your internet.',
      'auth.err_generic': 'Sorry, that didn’t work. Please try again.',
      'auth.sync_err': 'Could not be saved – please try again.',
      'legal.terms': 'terms of use', 'legal.privacy': 'privacy policy', 'legal.imprint': 'Imprint',
      'auth.link_p': 'We sent an email to {email}. Tap the link in it to confirm your account – you’ll then be signed in.',
      'auth.link_p_reset': 'We sent an email to {email}. Tap the link in it – you can then set a new password.',
      'auth.link_hint': 'Tip: open the link in the same browser you’re using able. in. No email? Check your spam folder too.',
      'auth.resend_mail': 'Send email again',
      'prof.admin': 'Open admin area',
      'pop.more': 'More details', 'pd.hours': 'Opening hours', 'pd.website': 'Visit website →',
      'pd.nodesc': 'There is no description for this place yet.', 'pd.src_osm': 'Data: {link} contributors',
      'auth.pw': 'Password', 'auth.pw_show': 'Show', 'auth.pw_hide': 'Hide',
      'auth.pw_hint': 'At least {n} characters.',
      'auth.forgot': 'Forgot password?', 'auth.forgot_h': 'Reset password',
      'auth.forgot_p': 'We’ll email you a code. Use it to sign in and set a new password.',
      'auth.new_pw_h': 'Set a new password', 'auth.new_pw': 'New password', 'auth.change_pw': 'Change password',
      'auth.set_new_pw': 'Now set a new password', 'auth.pw_saved': 'Password saved',
      'auth.err_login': 'Email or password is wrong.',
      'auth.err_unconfirmed': 'Please confirm your email address first.',
      'auth.err_exists': 'There is already an account for this email – please sign in.',
      'auth.err_pw_short': 'The password needs at least {n} characters.',
      'auth.err_pw_same': 'Please choose a different password than before.',
    },
  };

  // t('key', {n: 3}) → Text mit Platzhaltern
  window.t = (key, vars) => {
    let s = STR[lang][key] ?? STR.de[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
    return s;
  };

  // Feste Texte im HTML: data-i18n (Text), data-i18n-html, data-i18n-ph (Platzhalter), data-i18n-aria, data-i18n-title
  window.applyI18n = (root = document) => {
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = t(el.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    root.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
    document.title = t('app.title');
  };

  /* ---------- Inhalte übersetzen ---------- */
  const en = lang === 'en';
  // Automatisch erzeugte Namen (Stadt-Wien-Daten, OSM ohne Namen) – Eigennamen bleiben unverändert
  const NAME_EXACT = {
    'Trinkbrunnen': 'Drinking fountain', 'Trinkhydrant': 'Drinking hydrant', 'Auslaufbrunnen': 'Drinking fountain (tap)',
    'Radservicestation': 'Bike service station', 'Tauschbox / Givebox': 'Swap box / give box', 'Offener Bücherschrank': 'Public bookcase',
    'Foodsharing-Kühlschrank': 'Food-sharing fridge', 'Fahrrad-Reparaturstation': 'Bike repair station', 'Markt': 'Market',
    'Gemeinschaftsgarten': 'Community garden', 'Fahrradschlauch-Automat': 'Bike tube vending machine',
  };
  const NAME_PREFIX = [
    [/^Wiener Linien WLAN – /, 'Wiener Linien Wi-Fi – '], [/^WLAN – /, 'Wi-Fi – '],
    [/^Radservicestation \(/, 'Bike service station ('], [/^Schlauchautomat \(/, 'Bike tube vending machine ('],
    [/^Luftpumpe \(/, 'Air pump ('], [/^Druckluft \(/, 'Compressed air ('],
    [/ – Selbsthilfewerkstatt$/, ' – DIY bike workshop'],
  ];
  // Wiederkehrende Texte (Stadt-Wien-Daten, Werkzeuge, Öffnungszeiten-Hinweise)
  const PHRASE = {
    'Trinkwasser der Wiener Hochquellenleitung. Hinweis: Viele Trinkbrunnen sind im Winter abgedreht.':
      'Drinking water from Vienna’s mountain spring pipeline. Note: many drinking fountains are turned off in winter.',
    'Trinkwasser der Wiener Hochquellenleitung. Mit Hundetränke. Hinweis: Viele Trinkbrunnen sind im Winter abgedreht.':
      'Drinking water from Vienna’s mountain spring pipeline. With a dog bowl. Note: many drinking fountains are turned off in winter.',
    'Kostenloses öffentliches WLAN der Stadt Wien („wien.at Public WLAN“).': 'Free public Wi-Fi by the City of Vienna (“wien.at Public WLAN”).',
    'Sozialmarkt: günstige, oft gerettete Lebensmittel. Einkauf nur mit Einkaufspass (für Menschen mit geringem Einkommen).':
      'Social supermarket: cheap, often rescued food. Shopping only with a shopping pass (for people on a low income).',
    'Ständiger Wiener Detailmarkt.': 'Permanent Viennese market.',
    'Gebietsbetreuung/Stadtteilmanagement der Stadt Wien: Anlaufstelle für Nachbarschaft, Wohnen und Grätzl-Projekte.':
      'Local area office of the City of Vienna: point of contact for neighbourhood, housing and local projects.',
    'Gratis-WLAN der Wiener Linien in der Station.': 'Free Wiener Linien Wi-Fi in the station.',
    'Offene Fahrrad-Selbsthilfewerkstatt: Werkzeug und Hilfe zum Selberreparieren.': 'Open DIY bike workshop: tools and help to repair your bike yourself.',
    'Temporärer Markt (an bestimmten Tagen).': 'Temporary market (on certain days).',
    'Antiquitäten- und Kunstmarkt.': 'Antiques and art market.',
    'Flohmarkt der Stadt Wien.': 'City of Vienna flea market.',
    'nur während der Öffnungszeiten': 'only during opening hours',
    'Pumpe': 'Pump', 'Werkzeug': 'Tools', 'Schlauch-Automat': 'Tube vending machine', 'Montageständer': 'Repair stand',
  };
  const DAYS = { MO: 'Mon', DI: 'Tue', MI: 'Wed', DO: 'Thu', FR: 'Fri', SA: 'Sat', SO: 'Sun' };

  window.TX = {
    en,
    phrase: s => (en && PHRASE[s]) || s,
    placeName(p) {
      let n = String(p.name || '').replace(/<br\s*\/?>/gi, ' – ');
      if (!en) return n;
      if (NAME_EXACT[n]) return NAME_EXACT[n];
      for (const [re, rep] of NAME_PREFIX) n = n.replace(re, rep);
      return n;
    },
    placeField(p, field) {
      const v = p[field] || '';
      if (!en || !v) return v;
      // eigene Übersetzung aus der Datenbank; geänderte Felder nicht mit alter Übersetzung überdecken
      const ov = p[field + '_en'] || (!p.dbEdited?.includes(field) && window.EN_PLACES?.[p.id]?.[field]);
      if (ov) return ov;
      if (PHRASE[v]) return PHRASE[v];
      if (field === 'opening_hours') {
        return v.replace(/\b(MO|DI|MI|DO|FR|SA|SO|Mo|Di|Mi|Do|Fr|Sa|So)\b/g, d => DAYS[d.toUpperCase()]).replace(/\s*Uhr\b/g, '');
      }
      return v;
    },
    // Event-Felder: title, description, type, price → *_en, wenn vorhanden
    ev: (e, field) => (en && e[field + '_en']) || e[field] || '',
    tag: tg => (en && window.EN_TAGS?.[tg]) || tg,
    catName: c => (c && ((en && c.name_en) || c.name)) || '',
  };

  // Englisch: Kategorienamen (aus js/categories.js) übernehmen, sobald geladen – siehe TX.catName
})();
