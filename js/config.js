// Verbindung zu Supabase (Konten & gespeicherte Daten).
// Diese beiden Werte sind öffentlich und dürfen im Code stehen – die Sicherheit kommt von den
// Regeln in der Datenbank (supabase/schema.sql). Den geheimen „secret“-Key NIE hier eintragen!
window.ABLE_CONFIG = {
  supabaseUrl: 'https://rxabroyxnjmjcmlqbdaw.supabase.co',
  supabaseKey: 'sb_publishable_j9F_dddilK-mwoX3kGieQw_dyZBaHkB',
  // Steht in den Mails ein Code ({{ .Token }})? Erst mit eigenem Mail-Dienst (SMTP) möglich –
  // bis dahin nur Link in der Mail → false. Nach dem Einrichten der Vorlagen auf true stellen.
  emailCodes: false,
};
