"use client";

import { useState, type FormEvent } from "react";
import { CalendarPlus, X } from "lucide-react";

export interface NewAppointmentInput {
  title: string;
  starts_at: string;
  duration_minutes: number;
  location: string;
  notes: string;
  auto_accept: boolean;
}

interface CreateAppointmentModalProps {
  open: boolean;
  onClose: () => void;
  onCreate: (input: NewAppointmentInput) => Promise<void>;
}

function getDefaultDate(): string {
  const d = new Date();
  d.setDate(d.getDate() + 3);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function CreateAppointmentModal({
  open,
  onClose,
  onCreate,
}: CreateAppointmentModalProps) {
  const [date, setDate] = useState(getDefaultDate);
  const [time, setTime] = useState("19:30");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!date || !time) {
      setError("Bitte Datum und Uhrzeit wählen.");
      return;
    }

    const combined = new Date(`${date}T${time}:00`);
    if (Number.isNaN(combined.getTime())) {
      setError("Ungültiges Datum oder ungültige Uhrzeit.");
      return;
    }

    setSubmitting(true);
    try {
      await onCreate({
        title: "Coiffeur-Jass",
        starts_at: combined.toISOString(),
        duration_minutes: 180,
        location: "",
        notes: "",
        auto_accept: true,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Termin konnte nicht erstellt werden."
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
      aria-labelledby="create-modal-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-900 text-emerald-50">
              <CalendarPlus className="h-5 w-5" />
            </div>
            <h2
              id="create-modal-title"
              className="text-base font-semibold text-stone-900"
            >
              Termin vorschlagen
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="appt-date"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600"
              >
                Datum
              </label>
              <input
                id="appt-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            <div>
              <label
                htmlFor="appt-time"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600"
              >
                Uhrzeit
              </label>
              <input
                id="appt-time"
                type="time"
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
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
              {submitting ? "Wird erstellt..." : "Einstellen"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
