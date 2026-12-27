import { NextResponse } from "next/server";
import { clearSession, getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  try {
    // Benutzer löschen (Sessions, Antworten, erstellte Termine & Punkte werden via ON DELETE CASCADE entfernt)
    await query(`delete from public.users where id = $1`, [user.id]);

    // Zukünftige Termine, die durch das Löschen unter max_participants fallen, wieder öffnen
    await query(
      `update public.appointments a
       set status = 'open', confirmed_at = null
       where a.status = 'confirmed'
         and a.starts_at > now()
         and (
           select count(*)
           from public.appointment_responses r
           where r.appointment_id = a.id and r.response = 'accepted'
         ) < a.max_participants`
    );

    await clearSession();
    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Konto konnte nicht gelöscht werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
