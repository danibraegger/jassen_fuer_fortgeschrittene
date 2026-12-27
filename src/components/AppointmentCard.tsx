"use client";

import { useState } from "react";
import {
  CalendarCheck2,
  CalendarPlus,
  Check,
  Clock,
  Download,
  Lock,
  Mail,
  MailCheck,
  MapPin,
  MessageCircle,
  RotateCcw,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { Appointment, Profile } from "@/types/database";
import {
  buildGoogleCalendarUrl,
  buildOutlookCalendarUrl,
  generateIcsContent,
  type CalendarEventInput,
} from "@/lib/calendar";
import { JASS_SUITS } from "@/components/JassSuits";

interface AppointmentCardProps {
  appointment: Appointment;
  currentUserId: string;
  allProfiles: Profile[];
  isDemo?: boolean;
  onRespond: (
    appointmentId: string,
    response: "accepted" | "declined" | "clear"
  ) => Promise<void>;
  onDelete?: (appointmentId: string) => Promise<void>;
  onResendInvite?: (appointmentId: string) => Promise<void>;
  onOpenResults?: (appointment: Appointment) => void;
}

export function AppointmentCard({
  appointment,
  currentUserId,
  allProfiles,
  isDemo = false,
  onRespond,
  onDelete,
  onResendInvite,
  onOpenResults,
}: AppointmentCardProps) {
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const accepted = appointment.responses.filter(
    (r) => r.response === "accepted"
  );
  const declined = appointment.responses.filter(
    (r) => r.response === "declined"
  );

  const respondedUserIds = new Set(appointment.responses.map((r) => r.user_id));
  const pendingMembers = allProfiles.filter((p) => !respondedUserIds.has(p.id));

  const myResponse = appointment.responses.find(
    (r) => r.user_id === currentUserId
  )?.response;

  const isConfirmed =
    appointment.status === "confirmed" ||
    accepted.length >= appointment.max_participants;
  const isCreator = appointment.created_by === currentUserId;
  const isAcceptedByMe = myResponse === "accepted";

  const startDate = new Date(appointment.starts_at);
  const endDate = new Date(
    startDate.getTime() + appointment.duration_minutes * 60_000
  );

  const weekday = new Intl.DateTimeFormat("de-CH", {
    weekday: "short",
    timeZone: "Europe/Zurich",
  })
    .format(startDate)
    .replace(".", "");
  const dayNum = new Intl.DateTimeFormat("de-CH", {
    day: "2-digit",
    timeZone: "Europe/Zurich",
  }).format(startDate);
  const monthShort = new Intl.DateTimeFormat("de-CH", {
    month: "short",
    timeZone: "Europe/Zurich",
  })
    .format(startDate)
    .replace(".", "");

  const timeRange = `${new Intl.DateTimeFormat("de-CH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zurich",
  }).format(startDate)} – ${new Intl.DateTimeFormat("de-CH", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zurich",
  }).format(endDate)}`;

  const calendarEvent: CalendarEventInput = {
    id: appointment.id,
    title: appointment.title,
    startsAt: appointment.starts_at,
    durationMinutes: appointment.duration_minutes,
    location: appointment.location,
    notes: appointment.notes,
    organizer: appointment.creator
      ? {
          name: appointment.creator.display_name,
          email: appointment.creator.email,
        }
      : undefined,
    attendees: accepted.map((r) => ({
      name: r.profile?.display_name || "Spieler",
      email: r.profile?.email || "",
    })),
  };

  async function handleAction(
    actionKey: string,
    fn: () => Promise<void>
  ): Promise<void> {
    setBusyAction(actionKey);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }

  function handleDemoIcsDownload() {
    const ics = generateIcsContent(calendarEvent, "PUBLISH");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${appointment.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "coiffeur-termin"}.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  const slots = Array.from({ length: appointment.max_participants }, (_, i) => {
    return accepted[i] ?? null;
  });

  const whatsappDate = new Intl.DateTimeFormat("de-CH", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Zurich",
  }).format(startDate);
  const whatsappPlayers = accepted
    .map((r) => r.profile?.display_name || "Spieler")
    .join(", ");
  const whatsappText = [
    `🃏 ${appointment.title} fixiert (${accepted.length}/${appointment.max_participants})!`,
    `📅 ${whatsappDate} Uhr`,
    appointment.location ? `📍 ${appointment.location}` : "",
    `👥 Dabei: ${whatsappPlayers}`,
  ]
    .filter(Boolean)
    .join("\n");
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

  return (
    <article
      className={`jass-slate rounded-2xl text-[#f5f1e6] transition-all ${
        isConfirmed ? "ring-1 ring-[#eab308]/55" : ""
      }`}
    >
      <div className="p-5 sm:p-6">
        {/* Kopfzeile: Datum-Kachel + Kreideschrift-Titel + Status */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            {/* Datumskachel auf Schiefer */}
            <div
              className={`flex w-16 shrink-0 flex-col items-center justify-center rounded-xl border border-dashed py-2 text-center ${
                isConfirmed
                  ? "border-[#f4d47c]/70 bg-[#f4d47c]/10 text-[#f7e7ae]"
                  : "border-[#f5f1e6]/30 bg-white/5 text-[#f5f1e6]"
              }`}
            >
              <span className="font-chalk text-[11px] font-bold uppercase tracking-wider opacity-85">
                {weekday}
              </span>
              <span className="font-chalk text-2xl font-bold leading-tight tabular-nums">
                {dayNum}
              </span>
              <span className="font-chalk text-[11px] uppercase tracking-wide opacity-85">
                {monthShort}
              </span>
            </div>

            {/* Titel & Details */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-chalk text-xl font-bold tracking-wide text-[#faf6ec]">
                  {appointment.title}
                </h3>
                {isConfirmed ? (
                  <span className="font-chalk inline-flex items-center gap-1 rounded-full border border-[#f4d47c]/60 bg-[#f4d47c]/15 px-2.5 py-0.5 text-xs font-bold text-[#f7e7ae]">
                    <Lock className="h-3 w-3" />
                    Fixiert ({accepted.length}/{appointment.max_participants})
                  </span>
                ) : (
                  <span className="font-chalk inline-flex items-center gap-1 rounded-full border border-dashed border-[#f5f1e6]/35 bg-white/5 px-2.5 py-0.5 text-xs font-bold text-[#e5dfd0]">
                    <Users className="h-3 w-3 text-[#f4d47c]" />
                    Noch {appointment.max_participants - accepted.length}{" "}
                    {appointment.max_participants - accepted.length === 1
                      ? "Platz"
                      : "Plätze"}{" "}
                    frei
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#d4cec0]">
                <span className="font-chalk inline-flex items-center gap-1.5 tabular-nums">
                  <Clock className="h-4 w-4 text-[#f4d47c]/80" />
                  {timeRange}
                </span>
                {appointment.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-4 w-4 text-[#f4d47c]/80" />
                    {appointment.location}
                  </span>
                )}
              </div>

              {appointment.notes && (
                <p className="mt-2 text-sm text-[#d4cec0]">
                  {appointment.notes}
                </p>
              )}

              {appointment.creator && (
                <p className="mt-1.5 text-xs text-[#a9a294]">
                  Vorgeschlagen von {appointment.creator.display_name}
                </p>
              )}
            </div>
          </div>

          {/* Löschen-Button für Ersteller (nur solange offen) */}
          {isCreator && !isConfirmed && onDelete && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() =>
                handleAction("delete", () => onDelete(appointment.id))
              }
              title="Terminvorschlag löschen"
              className="self-end rounded-lg p-2 text-[#a9a294] transition-colors hover:bg-rose-500/15 hover:text-rose-300 disabled:opacity-50 sm:self-start cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* 4er-Tisch-Plätze */}
        <div className="mt-5 border-t border-dashed border-[#f5f1e6]/20 pt-4">
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {slots.map((resp, idx) => {
              const suit = JASS_SUITS[idx % JASS_SUITS.length];
              const SuitIcon = suit.Icon;
              return (
                <div
                  key={resp ? resp.id : `empty-${idx}`}
                  className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                    resp
                      ? "border-[#f4d47c]/45 bg-[#fcf8ee]/10 text-[#faf6ec] font-bold"
                      : "border-dashed border-[#f5f1e6]/20 bg-black/20 text-[#8f897c]"
                  }`}
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                      resp ? "bg-[#fbf5e6]" : "bg-white/5"
                    }`}
                  >
                    <SuitIcon
                      className={`h-4 w-4 ${
                        resp ? "opacity-100" : "opacity-35 grayscale"
                      }`}
                    />
                  </span>
                  <span className="font-chalk truncate">
                    {resp ? resp.profile?.display_name || "Spieler" : "Frei"}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="font-chalk mt-2 text-right text-xs font-bold tabular-nums text-[#f4d47c]">
            {accepted.length} / {appointment.max_participants} zugesagt
          </p>
        </div>

        {/* Wer abgesagt hat & wer noch offen ist */}
        {(declined.length > 0 || (!isConfirmed && pendingMembers.length > 0)) && (
          <div className="mt-4 flex flex-col gap-2 border-t border-dashed border-[#f5f1e6]/15 pt-3.5 text-xs">
            {declined.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-chalk mr-1 text-[#b8b2a4]">
                  Abgelehnt ({declined.length}):
                </span>
                {declined.map((r) => (
                  <span
                    key={r.id}
                    className="font-chalk inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/15 px-2.5 py-0.5 font-bold text-rose-200"
                  >
                    <X className="h-3 w-3" />
                    {r.profile?.display_name || "Spieler"}
                  </span>
                ))}
              </div>
            )}

            {!isConfirmed && pendingMembers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-chalk mr-1 text-[#999386]">
                  Noch offen ({pendingMembers.length}):
                </span>
                {pendingMembers.map((m) => (
                  <span
                    key={m.id}
                    className="font-chalk rounded-full border border-dashed border-[#f5f1e6]/20 bg-white/5 px-2.5 py-0.5 text-[#c7c1b3]"
                  >
                    {m.display_name}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Aktionsbereich: Entweder Auswählen (offen) ODER Gesperrt + Kalendereinladung (4/4) */}
        <div className="mt-5 border-t border-dashed border-[#f5f1e6]/20 pt-4">
          {!isConfirmed ? (
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busyAction !== null || myResponse === "accepted"}
                onClick={() =>
                  handleAction("accept", () =>
                    onRespond(appointment.id, "accepted")
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                  myResponse === "accepted"
                    ? "border border-[#eab308]/60 bg-[#1d4f33] text-[#fef7e4] cursor-default"
                    : "border border-[#2f754d] bg-[#1e5436] text-[#fef7e4] hover:bg-[#256542] active:scale-[0.99] disabled:opacity-50 cursor-pointer shadow-xs"
                }`}
              >
                <Check className="h-4 w-4" />
                {myResponse === "accepted"
                  ? "Du hast zugesagt"
                  : busyAction === "accept"
                    ? "Wird gespeichert..."
                    : "Zusagen"}
              </button>

              <button
                type="button"
                disabled={busyAction !== null || myResponse === "declined"}
                onClick={() =>
                  handleAction("decline", () =>
                    onRespond(appointment.id, "declined")
                  )
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-semibold transition-all ${
                  myResponse === "declined"
                    ? "border-rose-400/50 bg-rose-500/20 text-rose-200 cursor-default"
                    : "border-[#f5f1e6]/25 bg-white/5 text-[#e5dfd0] hover:border-rose-400/50 hover:bg-rose-500/15 hover:text-rose-200 disabled:opacity-50 cursor-pointer"
                }`}
              >
                <X className="h-4 w-4" />
                {myResponse === "declined"
                  ? "Du hast abgelehnt"
                  : busyAction === "decline"
                    ? "Wird gespeichert..."
                    : "Ablehnen"}
              </button>

              {myResponse && (
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    handleAction("clear", () =>
                      onRespond(appointment.id, "clear")
                    )
                  }
                  className="inline-flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-medium text-[#b8b2a4] transition-colors hover:bg-white/10 hover:text-[#faf6ec] disabled:opacity-50 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Zurückziehen
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#f4d47c]/40 bg-black/25 p-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <CalendarCheck2 className="mt-0.5 h-5 w-5 shrink-0 text-[#f4d47c]" />
                  <div>
                    <p className="font-chalk text-sm font-bold text-[#f7e7ae]">
                      Termin komplett (4/4) – nicht mehr auswählbar
                    </p>
                    {appointment.invite_sent_at ? (
                      <div className="animate-mail-sent mt-2 inline-flex items-center gap-2 rounded-lg border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-100">
                        <span className="relative flex h-2 w-2 shrink-0">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                        </span>
                        <MailCheck className="animate-mail-icon h-4 w-4 shrink-0 text-emerald-300" />
                        <span>
                          Der Termin wurde per Mail an alle 4 Spieler versendet
                        </span>
                      </div>
                    ) : (
                      <p className="text-xs text-[#cfc9bb] mt-0.5">
                        {isAcceptedByMe
                          ? "Du bist dabei! Übernimm den Termin direkt in deinen Kalender:"
                          : "Die 4 Plätze sind vergeben. Kalendereintrag steht für die Teilnehmer bereit."}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                {isDemo ? (
                  <button
                    type="button"
                    onClick={handleDemoIcsDownload}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3 py-1.5 text-xs font-semibold text-[#1a1205] transition-colors hover:bg-[#d9a63a] cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Kalendereintrag (.ics)
                  </button>
                ) : (
                  <a
                    href={`/api/appointments/${appointment.id}/ics`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#c8962e] px-3 py-1.5 text-xs font-semibold text-[#1a1205] transition-colors hover:bg-[#d9a63a]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Kalendereintrag (.ics)
                  </a>
                )}

                <a
                  href={buildGoogleCalendarUrl(calendarEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#f5f1e6]/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#f5f1e6] transition-colors hover:bg-white/15"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Google Kalender
                </a>

                <a
                  href={buildOutlookCalendarUrl(calendarEvent)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#f5f1e6]/25 bg-white/5 px-3 py-1.5 text-xs font-semibold text-[#f5f1e6] transition-colors hover:bg-white/15"
                >
                  <CalendarPlus className="h-3.5 w-3.5" />
                  Outlook
                </a>

                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/45 bg-emerald-600/25 px-3 py-1.5 text-xs font-semibold text-emerald-100 transition-colors hover:bg-emerald-600/40"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  In WhatsApp teilen
                </a>

                {!isDemo &&
                  !appointment.invite_sent_at &&
                  onResendInvite &&
                  (isAcceptedByMe || isCreator) && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        handleAction("resend", () =>
                          onResendInvite(appointment.id)
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#f5f1e6]/25 bg-white/5 px-3 py-1.5 text-xs font-medium text-[#e5dfd0] transition-colors hover:bg-white/15 disabled:opacity-50 cursor-pointer"
                    >
                      <Mail className="h-3.5 w-3.5" />
                      {busyAction === "resend"
                        ? "Wird gesendet..."
                        : "E-Mail-Einladung senden"}
                    </button>
                  )}

                {onOpenResults && (
                  <button
                    type="button"
                    onClick={() => onOpenResults(appointment)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#f4d47c]/55 bg-[#f4d47c]/15 px-3 py-1.5 text-xs font-semibold text-[#f7e7ae] transition-colors hover:bg-[#f4d47c]/25 cursor-pointer"
                  >
                    <Trophy className="h-3.5 w-3.5 text-[#f4d47c]" />
                    {appointment.games && appointment.games.length > 0
                      ? `Resultate bearbeiten (${appointment.games.length})`
                      : "Resultat eintragen"}
                  </button>
                )}
              </div>

              {/* Eingetragene Jass-Resultate in Kreideschrift */}
              {appointment.games && appointment.games.length > 0 && (
                <div className="mt-3.5 space-y-2 border-t border-dashed border-[#f5f1e6]/20 pt-3">
                  <p className="font-chalk text-xs font-bold tracking-wide text-[#f4d47c]">
                    Eingetragene Resultate
                  </p>
                  {appointment.games.map((game) => {
                    const maxPts = Math.max(
                      ...game.scores.map((s) => s.points),
                      0
                    );
                    const sortedScores = [...game.scores].sort(
                      (a, b) => b.points - a.points
                    );
                    return (
                      <div
                        key={game.id}
                        className="flex flex-wrap items-center gap-1.5 text-xs"
                      >
                        <span className="font-chalk mr-1 text-[#c7c1b3]">
                          Spiel {game.game_number}:
                        </span>
                        {sortedScores.map((s) => {
                          const name =
                            s.profile?.display_name ??
                            allProfiles.find((p) => p.id === s.user_id)
                              ?.display_name ??
                            "Spieler";
                          const isTop = s.points === maxPts && maxPts > 0;
                          return (
                            <span
                              key={s.user_id}
                              className={`font-chalk inline-flex items-center gap-1 rounded-md px-2 py-0.5 tabular-nums ${
                                isTop
                                  ? "bg-[#f4d47c]/20 font-bold text-[#f7e7ae] ring-1 ring-[#f4d47c]/50"
                                  : "bg-white/5 text-[#ece7dc]"
                              }`}
                            >
                              {isTop && (
                                <Trophy className="h-3 w-3 text-[#f4d47c]" />
                              )}
                              <span>{name}:</span>
                              <span className="font-bold">
                                {s.points.toLocaleString("de-CH")}
                              </span>
                            </span>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
