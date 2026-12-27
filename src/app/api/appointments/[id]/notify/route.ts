import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPool, isDatabaseConfigured } from "@/lib/db";
import { getAppointmentById } from "@/lib/appointments";
import { sendCalendarInviteEmail } from "@/lib/email";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Datenbank ist nicht konfiguriert." },
      { status: 503 }
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const { id } = await context.params;
  const appointment = await getAppointmentById(id);

  if (!appointment) {
    return NextResponse.json(
      { error: "Termin nicht gefunden." },
      { status: 404 }
    );
  }

  if (appointment.status !== "confirmed") {
    return NextResponse.json(
      {
        error:
          "Einladungen werden erst verschickt, sobald 4 Personen zugesagt haben.",
      },
      { status: 400 }
    );
  }

  const acceptedAttendees = appointment.responses
    .filter((r) => r.response === "accepted")
    .map((r) => ({
      name: r.profile?.display_name || "Spieler",
      email: r.profile?.email || "",
    }));

  try {
    const result = await sendCalendarInviteEmail({
      id: appointment.id,
      title: appointment.title,
      startsAt: appointment.starts_at,
      durationMinutes: appointment.duration_minutes,
      location: appointment.location,
      notes: appointment.notes,
      organizer: appointment.creator
        ? {
            name: appointment.creator.display_name,
            email: appointment.creator.email,
          }
        : undefined,
      attendees: acceptedAttendees,
      appUrl: process.env.NEXT_PUBLIC_APP_URL,
    });

    if (result.sent) {
      const pool = getPool();
      await pool.query(
        `update public.appointments set invite_sent_at = now() where id = $1`,
        [appointment.id]
      );
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Fehler beim E-Mail-Versand.";
    return NextResponse.json({ sent: false, message }, { status: 500 });
  }
}
