import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { getAppointmentById } from "@/lib/appointments";
import { sendCalendarInviteEmail } from "@/lib/email";
import { sendPushToUsers } from "@/lib/push";
import type { RespondResult } from "@/types/database";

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

  let result: RespondResult;

  try {
    const { rows } = await query<{ res: RespondResult }>(
      `select public.respond_to_appointment_neon($1::uuid, $2::uuid, $3::text) as res`,
      [id, user.id, response]
    );
    result = rows[0].res;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Antwort konnte nicht gespeichert werden.";
    return NextResponse.json({ error: message }, { status: 409 });
  }

  let emailResult: { sent: boolean; message: string } | null = null;

  if (result.just_confirmed) {
    try {
      const fullAppt = await getAppointmentById(id);
      if (fullAppt) {
        const acceptedAttendees = fullAppt.responses
          .filter(
            (r) =>
              r.response === "accepted" &&
              r.profile?.email_notifications !== false
          )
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
          await query(
            `update public.appointments set invite_sent_at = now() where id = $1`,
            [id]
          );
        }

        // PWA-Push an die 4 bestätigten Spieler senden
        const confirmedUserIds = fullAppt.responses
          .filter((r) => r.response === "accepted")
          .map((r) => r.user_id);
        const formattedDate = new Intl.DateTimeFormat("de-CH", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
          timeZone: "Europe/Zurich",
        }).format(new Date(fullAppt.starts_at));
        const names = acceptedAttendees.map((a) => a.name).join(", ");

        await sendPushToUsers(confirmedUserIds, {
          title: "🎉 Jassrunde fixiert (4/4)!",
          body: `${formattedDate} Uhr · Dabei: ${names}`,
          url: "/",
        }).catch(() => {});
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
      ...result,
      email: emailResult,
    },
    { status: 200 }
  );
}
