import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getDashboardData } from "@/lib/appointments";
import { sendPushToAllExcept } from "@/lib/push";
import { sendNewAppointmentEmail } from "@/lib/email";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const data = await getDashboardData();
  return NextResponse.json(data, { status: 200 });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      title?: string;
      starts_at?: string;
      duration_minutes?: number;
      location?: string;
      notes?: string;
      auto_accept?: boolean;
    };

    const title = body.title?.trim() || "Coiffeur-Jass";
    const startsAt = body.starts_at ? new Date(body.starts_at) : null;
    const durationMinutes = Number(body.duration_minutes ?? 180);
    const location = body.location?.trim() ?? "";
    const notes = body.notes?.trim() ?? "";
    const autoAccept = body.auto_accept !== false;

    if (!startsAt || Number.isNaN(startsAt.getTime())) {
      return NextResponse.json(
        { error: "Ungültiges Datum oder ungültige Uhrzeit." },
        { status: 400 }
      );
    }

    const { rows } = await query<{ id: string }>(
      `insert into public.appointments
         (title, starts_at, duration_minutes, location, notes, max_participants, created_by)
       values ($1, $2, $3, $4, $5, 4, $6)
       returning id`,
      [
        title.slice(0, 120),
        startsAt.toISOString(),
        Math.min(720, Math.max(30, durationMinutes)),
        location.slice(0, 200),
        notes.slice(0, 1000),
        user.id,
      ]
    );

    const appointmentId = rows[0].id;

    if (autoAccept) {
      await query(
        `insert into public.appointment_responses (appointment_id, user_id, response)
         values ($1, $2, 'accepted')
         on conflict (appointment_id, user_id) do nothing`,
        [appointmentId, user.id]
      );
    }

    // Alle anderen Spieler per PWA-Push über den neuen Terminvorschlag informieren
    const formattedDate = new Intl.DateTimeFormat("de-CH", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "Europe/Zurich",
    }).format(startsAt);

    await sendPushToAllExcept(user.id, {
      title: "🃏 Neuer Jass-Termin",
      body: `${user.display_name} schlägt ${formattedDate} Uhr vor – bist du dabei?`,
      url: "/",
    }).catch(() => {});

    // E-Mail-Benachrichtigung an alle anderen Spieler mit aktiviertem E-Mail-Toggle
    const { rows: notifyUsers } = await query<{
      display_name: string;
      email: string;
    }>(
      `select display_name, email
       from public.users
       where id <> $1 and email_notifications = true`,
      [user.id]
    );

    if (notifyUsers.length > 0) {
      const origin =
        process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
        new URL(request.url).origin;

      await sendNewAppointmentEmail({
        recipients: notifyUsers.map((u) => ({
          name: u.display_name,
          email: u.email,
        })),
        creatorName: user.display_name,
        title: title.slice(0, 120),
        startsAt: startsAt.toISOString(),
        appUrl: origin,
      }).catch(() => {});
    }

    return NextResponse.json({ id: appointmentId }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Termin konnte nicht erstellt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
