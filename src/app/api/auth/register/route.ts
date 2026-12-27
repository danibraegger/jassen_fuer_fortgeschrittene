import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      display_name?: string;
      email?: string;
      password?: string;
    };

    const displayName = body.display_name?.trim() ?? "";
    const email = body.email?.trim().toLowerCase() ?? "";
    const password = body.password ?? "";

    if (!displayName || displayName.length > 80) {
      return NextResponse.json(
        { error: "Bitte gib einen gültigen Namen ein." },
        { status: 400 }
      );
    }

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Bitte gib eine gültige E-Mail-Adresse ein." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Das Passwort muss mindestens 6 Zeichen lang sein." },
        { status: 400 }
      );
    }

    const existingEmail = await query<{ id: string }>(
      `select id from public.users where lower(email) = $1 limit 1`,
      [email]
    );

    if (existingEmail.rows.length > 0) {
      return NextResponse.json(
        {
          error:
            "Diese E-Mail-Adresse ist bereits registriert. Hast du dein Passwort vergessen?",
          code: "DUPLICATE_EMAIL",
        },
        { status: 409 }
      );
    }

    const existingName = await query<{ id: string }>(
      `select id from public.users where lower(trim(display_name)) = lower($1) limit 1`,
      [displayName]
    );

    if (existingName.rows.length > 0) {
      return NextResponse.json(
        {
          error: `Der Name «${displayName}» ist bereits vergeben. Falls das dein Konto ist, nutze bitte «Passwort vergessen?».`,
          code: "DUPLICATE_NAME",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const { rows } = await query<{
      id: string;
      display_name: string;
      email: string;
    }>(
      `insert into public.users (display_name, email, password_hash)
       values ($1, $2, $3)
       returning id, display_name, email`,
      [displayName, email, passwordHash]
    );

    const user = rows[0];
    await createSession(user.id);

    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Registrierung fehlgeschlagen.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
