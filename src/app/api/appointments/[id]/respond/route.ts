import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPool } from "@/lib/db";
import { getAppointmentById } from "@/lib/appointments";
import { sendCalendarInviteEmail } from "@/lib/email";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as { response?: string };
  const response = body.response;

  if (
    response !== "accepted" &&
    response !== "declined" &&
    response !== "clear"
  ) {
    return NextResponse.json({ error: "Ungültige Antwort." }, { status: 400 });
  }

  const pool = getPool();
  const client = await pool.connect();

  let justConfirmed = false;
  let acceptedCount = 0;
  let maxParticipants = 4;
  let nextStatus: "open" | "confirmed" = "open";

  try {
    await client.query("begin");

    const apptRes = await client.query<{
      id: string;
      status: string;
      max_participants: number;
    }>(
      `select id, status, max_participants
       from public.appointments
       where id = $1
       for update`,
      [id]
    );

    if (apptRes.rows.length === 0) {
      await client.query("rollback");
      return NextResponse.json(
        { error: "Termin wurde nicht gefunden." },
        { status: 404 }
      );
    }

    const appt = apptRes.rows[0];
    maxParticipants = appt.max_participants;

    if (appt.status === "cancelled") {
      await client.query("rollback");
      return NextResponse.json(
        { error: "Dieser Termin wurde abgesagt." },
        { status: 400 }
      );
    }

    if (appt.status === "confirmed") {
      await client.query("rollback");
      return NextResponse.json(
        {
          error:
            "Dieser Termin ist bereits vollständig besetzt (4/4) und nicht mehr auswählbar.",
        },
        { status: 409 }
      );
    }

    const existingRes = await client.query<{ response: string }>(
      `select response
       from public.appointment_responses
       where appointment_id = $1 and user_id = $2`,
      [id, user.id]
    );
    const existing = existingRes.rows[0]?.response ?? null;

    if (response === "clear") {
      await client.query(
        `delete from public.appointment_responses
         where appointment_id = $1 and user_id = $2`,
        [id, user.id]
      );
    } else {
      if (response === "accepted" && existing !== "accepted") {
        const countRes = await client.query<{ count: string }>(
          `select count(*)::text as count
           from public.appointment_responses
           where appointment_id = $1 and response = 'accepted'`,
          [id]
        );
        const currentAccepted = Number(countRes.rows[0]?.count ?? 0);
        if (currentAccepted >= maxParticipants) {
          await client.query("rollback");
          return NextResponse.json(
            { error: `Dieser Termin ist bereits voll (${currentAccepted}/${maxParticipants}).` },
            { status: 409 }
          );
        }
      }

      await client.query(
        `insert into public.appointment_responses (appointment_id, user_id, response, responded_at)
         values ($1, $2, $3, now())
         on conflict (appointment_id, user_id) do update
           set response = excluded.response,
               responded_at = now()`,
        [id, user.id, response]
      );
    }

    const finalCountRes = await client.query<{ count: string }>(
      `select count(*)::text as count
       from public.appointment_responses
       where appointment_id = $1 and response = 'accepted'`,
      [id]
    );
    acceptedCount = Number(finalCountRes.rows[0]?.count ?? 0);

    if (acceptedCount >= maxParticipants) {
      await client.query(
        `update public.appointments
         set status = 'confirmed', confirmed_at = now()
         where id = $1`,
        [id]
      );
      justConfirmed = true;
      nextStatus = "confirmed";
    }

    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    const message =
      err instanceof Error ? err.message : "Antwort konnte nicht gespeichert werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    client.release();
  }

  let emailResult: { sent: boolean; message: string } | null = null;

  if (justConfirmed) {
    try {
      const fullAppt = await getAppointmentById(id);
      if (fullAppt) {
        const acceptedAttendees = fullAppt.responses
          .filter((r) => r.response === "accepted")
          .map((r) => ({
            name: r.profile?.display_name || "Spieler",
            email: r.profile?.email || "",
          }));

        const res = await sendCalendarInviteEmail({
          id: fullAppt.id,
          title: fullAppt.title,
          startsAt: fullAppt.starts_at,
          durationMinutes: fullAppt.duration_minutes,
          location: fullAppt.location,
          notes: fullAppt.notes,
          organizer: fullAppt.creator
            ? {
                name: fullAppt.creator.display_name,
                email: fullAppt.creator.email,
              }
            : undefined,
          attendees: acceptedAttendees,
          appUrl: process.env.NEXT_PUBLIC_APP_URL,
        });

        emailResult = { sent: res.sent, message: res.message };

        if (res.sent) {
          await pool.query(
            `update public.appointments set invite_sent_at = now() where id = $1`,
            [id]
          );
        }
      }
    } catch (err) {
      emailResult = {
        sent: false,
        message:
          err instanceof Error
            ? err.message
            : "E-Mail-Einladung konnte nicht gesendet werden.",
      };
    }
  }

  return NextResponse.json(
    {
      appointment_id: id,
      status: nextStatus,
      accepted_count: acceptedCount,
      max_participants: maxParticipants,
      just_confirmed: justConfirmed,
      email: emailResult,
    },
    { status: 200 }
  );
}
