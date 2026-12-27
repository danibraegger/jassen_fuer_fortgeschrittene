export interface Profile {
  id: string;
  display_name: string;
  email: string;
  email_notifications?: boolean;
  created_at: string;
}

export type AppointmentStatus = "open" | "confirmed" | "cancelled";
export type ResponseType = "accepted" | "declined";

export interface AppointmentResponse {
  id: string;
  appointment_id: string;
  user_id: string;
  response: ResponseType;
  responded_at: string;
  profile?: Profile;
}

export interface GameScore {
  user_id: string;
  points: number;
  profile?: Profile;
}

export interface JassGame {
  id: string;
  appointment_id: string;
  game_number: number;
  played_at: string;
  scores: GameScore[];
}

export interface Appointment {
  id: string;
  title: string;
  starts_at: string;
  duration_minutes: number;
  location: string;
  notes: string;
  max_participants: number;
  status: AppointmentStatus;
  confirmed_at: string | null;
  invite_sent_at: string | null;
  created_by: string;
  created_at: string;
  creator?: Profile;
  responses: AppointmentResponse[];
  games?: JassGame[];
}

export interface RespondResult {
  appointment_id: string;
  status: AppointmentStatus;
  accepted_count: number;
  max_participants: number;
  just_confirmed: boolean;
}
