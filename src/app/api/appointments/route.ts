import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getDashboardData } from "@/lib/appointments";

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

    const pool = getPool();
    const client = await pool.connect();

    try {
      await client.query("begin");

      const { rows } = await client.query<{ id: string }>(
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
        await client.query(
          `insert into public.appointment_responses (appointment_id, user_id, response)
           values ($1, $2, 'accepted')`,
          [appointmentId, user.id]
        );
      }

      await client.query("commit");
      return NextResponse.json({ id: appointmentId }, { status: 201 });
    } catch (err) {
      await client.query("rollback");
      throw err;
    } finally {
      client.release();
    }
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Termin konnte nicht erstellt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
