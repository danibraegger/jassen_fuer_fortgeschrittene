import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      endpoint?: string;
      keys?: { p256dh?: string; auth?: string };
    };

    const endpoint = body.endpoint?.trim() ?? "";
    const p256dh = body.keys?.p256dh?.trim() ?? "";
    const auth = body.keys?.auth?.trim() ?? "";

    if (!endpoint || !p256dh || !auth) {
      return NextResponse.json(
        { error: "Ungültige Push-Subscription." },
        { status: 400 }
      );
    }

    await query(
      `insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
       values ($1, $2, $3, $4)
       on conflict (endpoint) do update
         set user_id = excluded.user_id,
             p256dh = excluded.p256dh,
             auth = excluded.auth`,
      [user.id, endpoint, p256dh, auth]
    );

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Push-Abo konnte nicht gespeichert werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      endpoint?: string;
    };

    if (body.endpoint) {
      await query(
        `delete from public.push_subscriptions where user_id = $1 and endpoint = $2`,
        [user.id, body.endpoint]
      );
    } else {
      await query(`delete from public.push_subscriptions where user_id = $1`, [
        user.id,
      ]);
    }

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Push-Abo konnte nicht entfernt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
