# Coiffeur-Runde – Terminfindung zu viert

Webapplikation zur Terminfindung für eure **Coiffeur-Jass-Runde** (Next.js + Supabase).

## Funktionen

- **Registrierung & Login** über Supabase Auth (mit Anzeigename)
- **Termine vorschlagen**: Jeder registrierte Spieler kann neue Termine (Datum, Uhrzeit, Dauer, Ort, Notiz) einstellen
- **Übersichtliche Zusagen & Absagen**: Live-Ansicht, wer zugesagt, wer abgelehnt hat und wer noch offen ist (inkl. Supabase Realtime)
- **Automatische 4-Spieler-Sperre**: Sobald 4 Personen zugesagt haben, wird der Termin atomar in Postgres (`FOR UPDATE`-Sperre) fixiert und ist nicht mehr auswählbar
- **Kalendereintrag & Einladung**:
  - Automatischer E-Mail-Versand mit `.ics`-Kalendereinladung (`METHOD:REQUEST`) an alle 4 Teilnehmer (via **Resend** oder **SMTP**)
  - Direkter **`.ics`-Download** (Apple Kalender, Outlook, Thunderbird) sowie **Google Kalender** & **Outlook Web** Links direkt am bestätigten Termin

## Einrichtung

1. **Abhängigkeiten installieren**
   ```bash
   npm install
   ```

2. **Supabase einrichten**
   - Öffne dein Supabase-Projekt → **SQL Editor**
   - Führe die Datei `supabase/migrations/0001_initial_schema.sql` aus
   - Kopiere `.env.example` zu `.env.local` und trage `NEXT_PUBLIC_SUPABASE_URL` und `NEXT_PUBLIC_SUPABASE_ANON_KEY` ein

3. **Optional: Automatischer E-Mail-Versand für Kalendereinladungen**
   - Entweder `RESEND_API_KEY` + `EMAIL_FROM` in `.env.local` setzen
   - Oder `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` eintragen

4. **Lokal starten**
   ```bash
   npm run dev
   ```
   *(Ohne `.env.local` startet automatisch ein interaktiver Vorschau-Modus zum Testen.)*
