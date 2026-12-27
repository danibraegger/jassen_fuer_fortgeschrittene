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

  const acceptedAttendees = appointment.responses
    .filter((r) => r.response === "accepted")
    .map((r) => ({
      name: r.profile?.display_name || "Spieler",
      email: r.profile?.email || "",
    }));

  const ics = generateIcsContent(
    {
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
    },
    "PUBLISH"
  );

  const safeSlug = appointment.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  return new NextResponse(ics, {
    status: 200,
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeSlug || "coiffeur-termin"}.ics"`,
    },
  });
}
