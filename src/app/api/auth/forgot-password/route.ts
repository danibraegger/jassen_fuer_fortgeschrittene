import { NextResponse } from "next/server";
import { query } from "@/lib/db";
import { generateRandomToken, sha256Hex } from "@/lib/auth";
import { sendPasswordResetEmail } from "@/lib/email";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string };
    const email = body.email?.trim().toLowerCase() ?? "";

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "Bitte gib eine gültige E-Mail-Adresse ein." },
        { status: 400 }
      );
    }

    const { rows } = await query<{
      id: string;
      display_name: string;
      email: string;
    }>(
      `select id, display_name, email
       from public.users
       where lower(email) = $1
       limit 1`,
      [email]
    );

    // Immer dieselbe sichere Rückmeldung, wenn E-Mail nicht existiert (kein Account-Enumeration)
    if (rows.length === 0) {
      return NextResponse.json(
        {
          ok: true,
          message:
            "Falls ein Konto mit dieser E-Mail existiert, wurde ein Link zum Zurücksetzen verschickt.",
        },
        { status: 200 }
      );
    }

    const user = rows[0];
    const token = generateRandomToken(32);
    const tokenHash = await sha256Hex(token);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 Stunde gültig

    // Alte ungenutzte Tokens dieses Benutzers bereinigen
    await query(
      `delete from public.password_reset_tokens where user_id = $1`,
      [user.id]
    );

    await query(
      `insert into public.password_reset_tokens (token_hash, user_id, expires_at)
       values ($1, $2, $3)`,
      [tokenHash, user.id, expiresAt.toISOString()]
    );

    const origin =
      process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
      new URL(request.url).origin;
    const resetUrl = `${origin}/reset-password?token=${token}`;

    const emailResult = await sendPasswordResetEmail({
      to: user.email,
      displayName: user.display_name,
      resetUrl,
    });

    if (!emailResult.sent) {
      // Im lokalen Entwicklungsmodus hilfreichen Hinweis geben
      if (process.env.NODE_ENV !== "production") {
        console.log("[Passwort-Reset-Link lokal]:", resetUrl);
      }
      return NextResponse.json(
        {
          error:
            "E-Mail-Versand ist noch nicht konfiguriert (RESEND_API_KEY oder SMTP in den Umgebungsvariablen hinterlegen).",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        ok: true,
        message:
          "Falls ein Konto mit dieser E-Mail existiert, wurde ein Link zum Zurücksetzen verschickt. Bitte prüfe dein Postfach.",
      },
      { status: 200 }
    );
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Reset-Link konnte nicht verschickt werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
