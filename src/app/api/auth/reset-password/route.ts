import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { createSession, hashPassword, sha256Hex } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      token?: string;
      password?: string;
    };

    const token = body.token?.trim() ?? "";
    const password = body.password ?? "";

    if (!token) {
      return NextResponse.json(
        { error: "Ungültiger oder fehlender Reset-Link." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Das neue Passwort muss mindestens 6 Zeichen lang sein." },
        { status: 400 }
      );
    }

    const tokenHash = await sha256Hex(token);

    const { rows } = await query<{ user_id: string }>(
      `select user_id
       from public.password_reset_tokens
       where token_hash = $1
         and used_at is null
         and expires_at > now()
       limit 1`,
      [tokenHash]
    );

    if (rows.length === 0) {
      return NextResponse.json(
        {
          error:
            "Dieser Link ist ungültig oder abgelaufen. Bitte fordere einen neuen Reset-Link an.",
        },
        { status: 400 }
      );
    }

    const userId = rows[0].user_id;
    const newHash = await hashPassword(password);

    await query(`update public.users set password_hash = $1 where id = $2`, [
      newHash,
      userId,
    ]);

    await query(
      `update public.password_reset_tokens set used_at = now() where token_hash = $1`,
      [tokenHash]
    );

    // Alte Sessions sicherheitshalber ungültig machen & direkt neu anmelden
    await query(`delete from public.sessions where user_id = $1`, [userId]);
    await createSession(userId);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Passwort konnte nicht geändert werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
