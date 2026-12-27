"use client";

import { useMemo, useState } from "react";
import { Award, Calendar, Crown, Medal, TrendingUp, Trophy } from "lucide-react";
import type { Appointment, Profile } from "@/types/database";

interface LeaderboardViewProps {
  appointments: Appointment[];
  profiles: Profile[];
}

interface PlayerStats {
  profile: Profile;
  gamesPlayed: number;
  totalPoints: number;
  averagePoints: number;
  bestScore: number;
}

interface GameHistoryEntry {
  id: string;
  appointmentTitle: string;
  dateIso: string;
  gameNumber: number;
  scores: { name: string; points: number; userId: string }[];
  maxPoints: number;
}

export function LeaderboardView({
  appointments,
  profiles,
}: LeaderboardViewProps) {
  const currentYear = new Date().getFullYear();

  const availableYears = useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const appt of appointments) {
      if (appt.games && appt.games.length > 0) {
        years.add(new Date(appt.starts_at).getFullYear());
      }
    }
    return Array.from(years).sort((a, b) => b - a);
  }, [appointments, currentYear]);

  const [selectedYear, setSelectedYear] = useState<string>(String(currentYear));
  const [sortBy, setSortBy] = useState<"average" | "total">("average");

  const { stats, history, totalGamesCount } = useMemo(() => {
    const profileMap = new Map<string, Profile>();
    for (const p of profiles) {
      profileMap.set(p.id, p);
    }

    const accumulator = new Map<
      string,
      {
        profile: Profile;
        gamesPlayed: number;
        totalPoints: number;
        bestScore: number;
      }
    >();

    const entries: GameHistoryEntry[] = [];

    for (const appt of appointments) {
      if (!appt.games || appt.games.length === 0) continue;

      const apptYear = new Date(appt.starts_at).getFullYear();
      if (selectedYear !== "all" && String(apptYear) !== selectedYear) {
        continue;
      }

      for (const game of appt.games) {
        const scoreRows: { name: string; points: number; userId: string }[] =
          [];
        let maxPoints = 0;

        for (const s of game.scores) {
          const prof = s.profile ?? profileMap.get(s.user_id) ?? {
            id: s.user_id,
            display_name: "Spieler",
            email: "",
            created_at: "",
          };

          if (s.points > maxPoints) maxPoints = s.points;
          scoreRows.push({
            name: prof.display_name,
            points: s.points,
            userId: prof.id,
          });

          const prev = accumulator.get(prof.id);
          if (prev) {
            prev.gamesPlayed += 1;
            prev.totalPoints += s.points;
            prev.bestScore = Math.max(prev.bestScore, s.points);
          } else {
            accumulator.set(prof.id, {
              profile: prof,
              gamesPlayed: 1,
              totalPoints: s.points,
              bestScore: s.points,
            });
          }
        }

        scoreRows.sort((a, b) => b.points - a.points);
        entries.push({
          id: game.id,
          appointmentTitle: appt.title,
          dateIso: appt.starts_at,
          gameNumber: game.game_number,
          scores: scoreRows,
          maxPoints,
        });
      }
    }

    entries.sort(
      (a, b) =>
        new Date(b.dateIso).getTime() - new Date(a.dateIso).getTime() ||
        b.gameNumber - a.gameNumber
    );

    const list: PlayerStats[] = Array.from(accumulator.values()).map((row) => ({
      ...row,
      averagePoints:
        row.gamesPlayed > 0 ? row.totalPoints / row.gamesPlayed : 0,
    }));

    list.sort((a, b) => {
      if (sortBy === "average") {
        return (
          b.averagePoints - a.averagePoints || b.totalPoints - a.totalPoints
        );
      }
      return (
        b.totalPoints - a.totalPoints || b.averagePoints - a.averagePoints
      );
    });

    return {
      stats: list,
      history: entries,
      totalGamesCount: entries.length,
    };
  }, [appointments, profiles, selectedYear, sortBy]);

  const leader = stats[0] ?? null;
  const yearLabel =
    selectedYear === "all" ? "Alle Jahre" : `Jahr ${selectedYear}`;

  return (
    <div className="space-y-6">
      {/* Filterleiste: Jahr & Sortierung */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-stone-400" />
          <label htmlFor="year-select" className="text-xs font-semibold text-stone-600">
            Zeitraum:
          </label>
          <select
            id="year-select"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="rounded-xl border border-stone-200 bg-white px-3 py-1.5 text-sm font-semibold text-stone-900 outline-none focus:border-emerald-700 cursor-pointer"
          >
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                {y}
              </option>
            ))}
            <option value="all">Alle Jahre</option>
          </select>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setSortBy("average")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              sortBy === "average"
                ? "bg-emerald-900 text-white"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            Nach Ø Punkte / Spiel
          </button>
          <button
            type="button"
            onClick={() => setSortBy("total")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              sortBy === "total"
                ? "bg-emerald-900 text-white"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Award className="h-3.5 w-3.5" />
            Nach Gesamtpunkte
          </button>
        </div>
      </div>

      {stats.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-14 text-center">
          <Trophy className="mx-auto h-10 w-10 text-stone-300" />
          <h2 className="mt-3 text-base font-semibold text-stone-800">
            Noch keine Resultate für {yearLabel}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            Trage bei einem fixierten 4/4-Termin über «Resultat eintragen» die
            Punkte ein – danach erscheint hier automatisch die Jahresrangliste.
          </p>
        </div>
      ) : (
        <>
          {/* Führender / Bester Jasser Highlight + Rangliste auf einer echten Schweizer Schiefer-Jasstafel */}
          {leader && (
            <div className="jass-slate rounded-2xl p-6 text-[#f5f1e6]">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-dashed border-[#f4e2a1]/50 bg-white/5 text-[#f4d47c]">
                    <Crown className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="font-chalk text-xs font-bold tracking-wider text-[#f4d47c]">
                      Bester Jasser · {yearLabel}
                    </p>
                    <h2 className="font-chalk mt-0.5 text-3xl font-bold tracking-wide text-[#faf6ec]">
                      {leader.profile.display_name}
                    </h2>
                    <p className="mt-1 text-xs text-[#c7c2b6]">
                      {leader.gamesPlayed}{" "}
                      {leader.gamesPlayed === 1 ? "Spiel" : "Spiele"} gewertet ·{" "}
                      {totalGamesCount}{" "}
                      {totalGamesCount === 1 ? "Partie" : "Partien"} total im{" "}
                      {yearLabel}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-5 rounded-xl border border-dashed border-[#f5f1e6]/25 bg-black/25 px-5 py-3">
                  <div>
                    <p className="font-chalk text-[11px] text-[#c7c2b6]">
                      Ø / Spiel
                    </p>
                    <p className="font-chalk text-2xl font-bold tabular-nums text-[#f4d47c]">
                      {leader.averagePoints.toLocaleString("de-CH", {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}
                    </p>
                  </div>
                  <div className="h-9 w-px border-l border-dashed border-[#f5f1e6]/25" />
                  <div>
                    <p className="font-chalk text-[11px] text-[#c7c2b6]">
                      Gesamt
                    </p>
                    <p className="font-chalk text-xl font-bold tabular-nums text-[#faf6ec]">
                      {leader.totalPoints.toLocaleString("de-CH")}
                    </p>
                  </div>
                </div>
              </div>

              {/* Schiefertafel-Tabelle mit Kreideschrift */}
              <div className="mt-6 border-t-2 border-dashed border-[#f5f1e6]/25 pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-chalk text-lg font-bold text-[#faf6ec]">
                    Jasstafel · Jahresrangliste ({yearLabel})
                  </h3>
                  {/* Dekorative Kreide-Striche (Jass-Tafel-Optik) */}
                  <svg
                    viewBox="0 0 64 20"
                    className="h-5 w-16 text-[#f5f1e6]/45"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M6 16L8 4M14 16L16 4M22 16L24 4M30 16L32 4M3 13L35 7M46 16L48 4M54 16L56 4"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="font-chalk border-b border-dashed border-[#f5f1e6]/30 text-xs text-[#d1cbbd]">
                        <th className="py-2.5 pr-3 w-14">Rang</th>
                        <th className="px-3 py-2.5">Spieler</th>
                        <th className="px-3 py-2.5 text-right">Spiele</th>
                        <th className="px-3 py-2.5 text-right">Gesamt</th>
                        <th className="px-3 py-2.5 text-right">Ø / Spiel</th>
                        <th className="py-2.5 pl-3 text-right">Bestwert</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-dashed divide-[#f5f1e6]/15">
                      {stats.map((row, index) => {
                        const rank = index + 1;
                        return (
                          <tr
                            key={row.profile.id}
                            className="transition-colors hover:bg-white/5"
                          >
                            <td className="py-3 pr-3">
                              <span
                                className={`font-chalk inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold tabular-nums ${
                                  rank === 1
                                    ? "bg-[#f4d47c]/20 text-[#f4d47c] ring-1 ring-[#f4d47c]/60"
                                    : rank === 2
                                      ? "bg-white/15 text-[#faf6ec]"
                                      : rank === 3
                                        ? "bg-[#e3a869]/20 text-[#f0be86]"
                                        : "text-[#bfb9aa]"
                                }`}
                              >
                                {rank}.
                              </span>
                            </td>
                            <td className="font-chalk px-3 py-3 text-base font-bold text-[#faf6ec]">
                              <div className="flex items-center gap-2">
                                <span>{row.profile.display_name}</span>
                                {rank === 1 && (
                                  <Medal className="h-4 w-4 text-[#f4d47c]" />
                                )}
                              </div>
                            </td>
                            <td className="font-chalk px-3 py-3 text-right tabular-nums text-[#d9d4c7]">
                              {row.gamesPlayed}
                            </td>
                            <td className="font-chalk px-3 py-3 text-right font-bold tabular-nums text-[#f5f1e6]">
                              {row.totalPoints.toLocaleString("de-CH")}
                            </td>
                            <td className="font-chalk px-3 py-3 text-right tabular-nums">
                              <span className="inline-flex rounded-lg border border-dashed border-[#f4d47c]/50 bg-[#f4d47c]/10 px-2.5 py-0.5 text-base font-bold text-[#f7e7ae]">
                                {row.averagePoints.toLocaleString("de-CH", {
                                  minimumFractionDigits: 1,
                                  maximumFractionDigits: 1,
                                })}
                              </span>
                            </td>
                            <td className="font-chalk py-3 pl-3 text-right tabular-nums text-[#c7c2b6]">
                              {row.bestScore.toLocaleString("de-CH")}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* Verlauf der gespielten Partien im Schiefertafel-Stil */}
          <div className="jass-slate rounded-2xl text-[#f5f1e6]">
            <div className="flex items-center justify-between border-b border-dashed border-[#f5f1e6]/25 px-5 py-3.5">
              <h3 className="font-chalk text-lg font-bold text-[#faf6ec]">
                Gespielte Partien ({history.length})
              </h3>
              <span className="font-chalk text-xs text-[#c7c2b6]">
                {yearLabel}
              </span>
            </div>
            <div className="divide-y divide-dashed divide-[#f5f1e6]/15">
              {history.map((entry) => {
                const dateStr = new Intl.DateTimeFormat("de-CH", {
                  day: "2-digit",
                  month: "2-digit",
                  year: "numeric",
                  timeZone: "Europe/Zurich",
                }).format(new Date(entry.dateIso));

                return (
                  <div
                    key={entry.id}
                    className="flex flex-col gap-2.5 px-5 py-3.5 transition-colors hover:bg-white/5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="font-chalk text-sm font-bold text-[#faf6ec]">
                        {dateStr} · Spiel {entry.gameNumber}
                      </p>
                      <p className="text-xs text-[#b8b2a4]">
                        {entry.appointmentTitle}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {entry.scores.map((s) => (
                        <span
                          key={s.userId}
                          className={`font-chalk inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs tabular-nums ${
                            s.points === entry.maxPoints && entry.maxPoints > 0
                              ? "bg-[#f4d47c]/20 font-bold text-[#f7e7ae] ring-1 ring-[#f4d47c]/50"
                              : "bg-white/5 text-[#ece7dc]"
                          }`}
                        >
                          {s.points === entry.maxPoints &&
                            entry.maxPoints > 0 && (
                              <Trophy className="h-3 w-3 text-[#f4d47c]" />
                            )}
                          <span>{s.name}:</span>
                          <span className="font-bold">
                            {s.points.toLocaleString("de-CH")}
                          </span>
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
