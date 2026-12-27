import { NextResponse } from "next/server";
import { getPool } from "@/lib/db";
import { createSession, verifyPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };

    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Bitte E-Mail und Passwort eingeben." },
        { status: 400 }
      );
    }

    const pool = getPool();
    const { rows } = await pool.query<{
      id: string;
      display_name: string;
      email: string;
      password_hash: string;
    }>(
      `select id, display_name, email, password_hash
       from public.users
       where lower(email) = $1
       limit 1`,
      [email]
    );

    if (rows.length === 0 || !verifyPassword(password, rows[0].password_hash)) {
      return NextResponse.json(
        { error: "E-Mail oder Passwort stimmt nicht." },
        { status: 401 }
      );
    }

    const user = rows[0];
    await createSession(user.id);

    return NextResponse.json(
      {
        user: {
          id: user.id,
          display_name: user.display_name,
          email: user.email,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Anmeldung fehlgeschlagen.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
