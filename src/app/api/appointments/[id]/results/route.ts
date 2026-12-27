import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { query } from "@/lib/db";

interface GameDraftInput {
  game_number: number;
  scores: { user_id: string; points: number }[];
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Nicht angemeldet." }, { status: 401 });
  }

  const { id } = await context.params;
  const body = (await request.json()) as { games?: GameDraftInput[] };
  const drafts = body.games ?? [];

  if (!Array.isArray(drafts) || drafts.length === 0) {
    return NextResponse.json(
      { error: "Mindestens ein Spielresultat erforderlich." },
      { status: 400 }
    );
  }

  try {
    const apptRes = await query<{ starts_at: Date | string }>(
      `select starts_at from public.appointments where id = $1 limit 1`,
      [id]
    );

    if (apptRes.rows.length === 0) {
      return NextResponse.json(
        { error: "Termin nicht gefunden." },
        { status: 404 }
      );
    }

    const rawStart = apptRes.rows[0].starts_at;
    const playedAt =
      rawStart instanceof Date ? rawStart.toISOString() : String(rawStart);

    await query(`delete from public.jass_games where appointment_id = $1`, [id]);

    for (let i = 0; i < drafts.length; i++) {
      const draft = drafts[i];
      const gameNum = i + 1;

      const gameRes = await query<{ id: string }>(
        `insert into public.jass_games (appointment_id, game_number, played_at, created_by)
         values ($1, $2, $3, $4)
         returning id`,
        [id, gameNum, playedAt, user.id]
      );

      const gameId = gameRes.rows[0].id;

      for (const s of draft.scores) {
        const pts = Math.max(0, Math.min(100000, Math.round(Number(s.points))));
        await query(
          `insert into public.jass_scores (game_id, user_id, points)
           values ($1, $2, $3)`,
          [gameId, s.user_id, pts]
        );
      }
    }

    return NextResponse.json({ ok: true, count: drafts.length }, { status: 200 });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Resultate konnten nicht gespeichert werden.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
