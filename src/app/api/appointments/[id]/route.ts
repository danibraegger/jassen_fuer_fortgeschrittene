import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const { id } = await context.params;

  const { rows } = await query<{ id: string }>(
    `delete from public.appointments
     where id = $1 and created_by = $2 and status = 'open'
     returning id`,
    [id, user.id]
  );

  if (rows.length === 0) {
    return NextResponse.json(
      {
        error:
          "Termin konnte nicht gelöscht werden (nicht gefunden oder bereits fixiert).",
      },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true }, { status: 200 });
}
