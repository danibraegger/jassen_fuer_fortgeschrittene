import { query } from "@/lib/db";
import type {
  Appointment,
  AppointmentResponse,
  AppointmentStatus,
  JassGame,
  Profile,
  ResponseType,
} from "@/types/database";

function toIso(val: Date | string | null): string | null {
  if (!val) return null;
  return val instanceof Date ? val.toISOString() : String(val);
}

export async function getDashboardData(): Promise<{
  profiles: Profile[];
  appointments: Appointment[];
}> {
  const [usersRes, apptsRes, responsesRes, gamesRes, scoresRes] =
    await Promise.all([
      query<{
        id: string;
        display_name: string;
        email: string;
        email_notifications: boolean;
        created_at: Date | string;
      }>(
        `select id, display_name, email, email_notifications, created_at
         from public.users
         order by display_name asc`
      ),
      query<{
        id: string;
        title: string;
        starts_at: Date | string;
        duration_minutes: number;
        location: string;
        notes: string;
        max_participants: number;
        status: AppointmentStatus;
        confirmed_at: Date | string | null;
        invite_sent_at: Date | string | null;
        created_by: string;
        created_at: Date | string;
      }>(
        `select id, title, starts_at, duration_minutes, location, notes,
                max_participants, status, confirmed_at, invite_sent_at,
                created_by, created_at
         from public.appointments
         order by starts_at asc`
      ),
      query<{
        id: string;
        appointment_id: string;
        user_id: string;
        response: ResponseType;
        responded_at: Date | string;
      }>(
        `select id, appointment_id, user_id, response, responded_at
         from public.appointment_responses
         order by responded_at asc`
      ),
      query<{
        id: string;
        appointment_id: string;
        game_number: number;
        played_at: Date | string;
      }>(
        `select id, appointment_id, game_number, played_at
         from public.jass_games
         order by game_number asc`
      ),
      query<{
        game_id: string;
        user_id: string;
        points: number;
      }>(
        `select game_id, user_id, points
         from public.jass_scores`
      ),
    ]);

  const profiles: Profile[] = usersRes.rows.map((u) => ({
    id: u.id,
    display_name: u.display_name,
    email: u.email,
    email_notifications: u.email_notifications ?? true,
    created_at: toIso(u.created_at)!,
  }));

  const profileMap = new Map(profiles.map((p) => [p.id, p]));

  const responsesByAppt = new Map<string, AppointmentResponse[]>();
  for (const r of responsesRes.rows) {
    const list = responsesByAppt.get(r.appointment_id) ?? [];
    list.push({
      id: r.id,
      appointment_id: r.appointment_id,
      user_id: r.user_id,
      response: r.response,
      responded_at: toIso(r.responded_at)!,
      profile: profileMap.get(r.user_id),
    });
    responsesByAppt.set(r.appointment_id, list);
  }

  const scoresByGame = new Map<
    string,
    { user_id: string; points: number; profile?: Profile }[]
  >();
  for (const s of scoresRes.rows) {
    const list = scoresByGame.get(s.game_id) ?? [];
    list.push({
      user_id: s.user_id,
      points: s.points,
      profile: profileMap.get(s.user_id),
    });
    scoresByGame.set(s.game_id, list);
  }

  const gamesByAppt = new Map<string, JassGame[]>();
  for (const g of gamesRes.rows) {
    const list = gamesByAppt.get(g.appointment_id) ?? [];
    list.push({
      id: g.id,
      appointment_id: g.appointment_id,
      game_number: g.game_number,
      played_at: toIso(g.played_at)!,
      scores: scoresByGame.get(g.id) ?? [],
    });
    gamesByAppt.set(g.appointment_id, list);
  }

  const appointments: Appointment[] = apptsRes.rows.map((a) => ({
    id: a.id,
    title: a.title,
    starts_at: toIso(a.starts_at)!,
    duration_minutes: a.duration_minutes,
    location: a.location,
    notes: a.notes,
    max_participants: a.max_participants,
    status: a.status,
    confirmed_at: toIso(a.confirmed_at),
    invite_sent_at: toIso(a.invite_sent_at),
    created_by: a.created_by,
    created_at: toIso(a.created_at)!,
    creator: profileMap.get(a.created_by),
    responses: responsesByAppt.get(a.id) ?? [],
    games: gamesByAppt.get(a.id) ?? [],
  }));

  return { profiles, appointments };
}

export async function getAppointmentById(
  appointmentId: string
): Promise<Appointment | null> {
  const { appointments } = await getDashboardData();
  return appointments.find((a) => a.id === appointmentId) ?? null;
}
