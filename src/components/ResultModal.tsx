"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Trash2, Trophy, X } from "lucide-react";
import type { Appointment, JassGame, Profile } from "@/types/database";

export interface SavedGameDraft {
  id?: string;
  game_number: number;
  scores: { user_id: string; points: number }[];
}

interface ResultModalProps {
  appointment: Appointment | null;
  onClose: () => void;
  onSave: (appointmentId: string, games: SavedGameDraft[]) => Promise<void>;
}

interface EditableGame {
  key: string;
  id?: string;
  pointsByUser: Record<string, string>;
}

export function ResultModal({
  appointment,
  onClose,
  onSave,
}: ResultModalProps) {
  const [games, setGames] = useState<EditableGame[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const players: Profile[] = appointment
    ? appointment.responses
        .filter((r) => r.response === "accepted")
        .map((r) => r.profile)
        .filter((p): p is Profile => Boolean(p))
    : [];

  useEffect(() => {
    if (!appointment) return;
    setError(null);

    const acceptedPlayers = appointment.responses
      .filter((r) => r.response === "accepted")
      .map((r) => r.profile)
      .filter((p): p is Profile => Boolean(p));

    const existing: JassGame[] = appointment.games ?? [];

    if (existing.length > 0) {
      setGames(
        existing
          .slice()
          .sort((a, b) => a.game_number - b.game_number)
          .map((g, idx) => {
            const map: Record<string, string> = {};
            for (const p of acceptedPlayers) {
              const found = g.scores.find((s) => s.user_id === p.id);
              map[p.id] = found !== undefined ? String(found.points) : "";
            }
            return {
              key: g.id || `g-${idx}`,
              id: g.id,
              pointsByUser: map,
            };
          })
      );
    } else {
      const emptyMap: Record<string, string> = {};
      for (const p of acceptedPlayers) {
        emptyMap[p.id] = "";
      }
      setGames([{ key: `new-0`, pointsByUser: emptyMap }]);
    }
  }, [appointment]);

  if (!appointment) return null;

  const formattedDate = new Intl.DateTimeFormat("de-CH", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Europe/Zurich",
  }).format(new Date(appointment.starts_at));

  function addGame() {
    const emptyMap: Record<string, string> = {};
    for (const p of players) {
      emptyMap[p.id] = "";
    }
    setGames((prev) => [
      ...prev,
      { key: `new-${Date.now()}`, pointsByUser: emptyMap },
    ]);
  }

  function removeGame(index: number) {
    setGames((prev) => prev.filter((_, i) => i !== index));
  }

  function updateScore(gameIndex: number, userId: string, value: string) {
    // Nur Ziffern erlauben
    const cleaned = value.replace(/[^0-9]/g, "");
    setGames((prev) =>
      prev.map((g, i) =>
        i === gameIndex
          ? {
              ...g,
              pointsByUser: { ...g.pointsByUser, [userId]: cleaned },
            }
          : g
      )
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!appointment) return;
    setError(null);

    const drafts: SavedGameDraft[] = [];

    for (let i = 0; i < games.length; i++) {
      const g = games[i];
      const scores: { user_id: string; points: number }[] = [];

      for (const p of players) {
        const raw = g.pointsByUser[p.id]?.trim() ?? "";
        if (raw === "") {
          setError(
            `Bitte in Spiel ${i + 1} für alle 4 Spieler die Punkte eingeben.`
          );
          return;
        }
        const num = Number(raw);
        if (!Number.isFinite(num) || num < 0) {
          setError(`Ungültige Punktzahl in Spiel ${i + 1}.`);
          return;
        }
        scores.push({ user_id: p.id, points: num });
      }

      drafts.push({
        id: g.id,
        game_number: i + 1,
        scores,
      });
    }

    setSubmitting(true);
    try {
      await onSave(appointment.id, drafts);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Resultate konnten nicht gespeichert werden."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="result-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col rounded-2xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-900">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="result-modal-title"
                className="text-base font-semibold text-stone-900"
              >
                Resultate eintragen
              </h2>
              <p className="text-xs text-stone-500">
                {appointment.title} · {formattedDate}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-1 flex-col overflow-hidden"
        >
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                {error}
              </div>
            )}

            {games.map((game, idx) => (
              <div
                key={game.key}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-4"
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-stone-600">
                    Spiel {idx + 1}
                  </span>
                  {games.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeGame(idx)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-stone-400 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Entfernen
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {players.map((player) => (
                    <div key={player.id}>
                      <label className="mb-1 block truncate text-xs font-medium text-stone-700">
                        {player.display_name}
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Punkte"
                          value={game.pointsByUser[player.id] ?? ""}
                          onChange={(e) =>
                            updateScore(idx, player.id, e.target.value)
                          }
                          className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2 pr-10 text-sm font-medium tabular-nums text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] text-stone-400">
                          Pkt
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))}

            <button
              type="button"
              onClick={addGame}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-stone-300 py-2.5 text-xs font-semibold text-stone-600 transition-colors hover:border-emerald-600 hover:bg-emerald-50/40 hover:text-emerald-900 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Weiteres Spiel hinzufügen
            </button>
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-stone-100 px-5 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
            >
              Abbrechen
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-emerald-900 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-950 disabled:opacity-50 cursor-pointer"
            >
              {submitting ? "Wird gespeichert..." : "Resultate speichern"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
