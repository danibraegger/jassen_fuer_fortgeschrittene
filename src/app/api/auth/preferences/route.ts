import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as { email_notifications?: boolean };
    if (typeof body.email_notifications !== "boolean") {
      return NextResponse.json(
        { error: "Ungültige Einstellung." },
        { status: 400 }
      );
    }

    await query(
      `update public.users set email_notifications = $1 where id = $2`,
      [body.email_notifications, user.id]
    );

    return NextResponse.json(
      { ok: true, email_notifications: body.email_notifications },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Einstellung konnte nicht gespeichert werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
