import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { getAppointmentById } from "@/lib/appointments";
import { generateIcsContent } from "@/lib/calendar";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "Datenbank ist nicht konfiguriert." },
      { status: 503 }
    );
  }

  const { id } = await context.params;
  const [user, appointment] = await Promise.all([
    getCurrentUser(),
    getAppointmentById(id),
  ]);

  if (!appointment) {
    return NextResponse.json(
      { error: "Termin nicht gefunden." },
      { status: 404 }
    );
  }

  // Ohne Login nur für fixierte (4/4) Termine via unerratbarer UUID erlauben (für 1-Klick-Link in WhatsApp)
  if (!user && appointment.status !== "confirmed") {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const acceptedAttendees = appointment.responses
    .filter((r) => r.response === "accepted")
    .map((r) => ({
      name: r.profile?.display_name || "Spieler",
      // Private E-Mail-Adressen nur für eingeloggte Mitglieder einbetten
      email: user ? r.profile?.email || "" : "",
    }));

  const ics = generateIcsContent(
    {
      id: appointment.id,
      title: appointment.title,
      startsAt: appointment.starts_at,
      durationMinutes: appointment.duration_minutes,
      location: appointment.location,
      notes: appointment.notes,
      organizer:
        user && appointment.creator
          ? {
              name: appointment.creator.display_name,
              email: appointment.creator.email,
            }
          : undefined,
      attendees: acceptedAttendees,
    },
    "PUBLISH"
  );

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="coiffeur-jass.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
