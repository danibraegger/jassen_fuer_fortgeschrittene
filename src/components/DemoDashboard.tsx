"use client";

import { useEffect, useState } from "react";
import {
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  Plus,
  RotateCcw,
  Trophy,
  Users,
} from "lucide-react";
import { JassSuitEmblem } from "@/components/JassSuits";
import type { Appointment, JassGame, Profile } from "@/types/database";
import { AppointmentCard } from "@/components/AppointmentCard";
import {
  CreateAppointmentModal,
  type NewAppointmentInput,
} from "@/components/CreateAppointmentModal";
import {
  ResultModal,
  type SavedGameDraft,
} from "@/components/ResultModal";
import { LeaderboardView } from "@/components/LeaderboardView";

const STORAGE_KEY_APPOINTMENTS = "coiffeur_local_appointments_v2";
const STORAGE_KEY_PROFILES = "coiffeur_local_profiles_v2";

const DEFAULT_PROFILES: Profile[] = [
  {
    id: "u1",
    display_name: "Dani",
    email: "dani@beispiel.ch",
    created_at: "2026-01-01T10:00:00Z",
  },
  {
    id: "u2",
    display_name: "Marco",
    email: "marco@beispiel.ch",
    created_at: "2026-01-01T10:00:00Z",
  },
  {
    id: "u3",
    display_name: "Lukas",
    email: "lukas@beispiel.ch",
    created_at: "2026-01-01T10:00:00Z",
  },
  {
    id: "u4",
    display_name: "Reto",
    email: "reto@beispiel.ch",
    created_at: "2026-01-01T10:00:00Z",
  },
  {
    id: "u5",
    display_name: "Sandro",
    email: "sandro@beispiel.ch",
    created_at: "2026-01-01T10:00:00Z",
  },
];

function addDaysIso(days: number, hour: number, minute: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

function buildInitialDemoAppointments(): Appointment[] {
  const pastDate1 = addDaysIso(-28, 19, 30);
  const pastDate2 = addDaysIso(-12, 20, 0);

  return [
    {
      id: "demo-past-1",
      title: "Coiffeur-Jass",
      starts_at: pastDate1,
      duration_minutes: 180,
      location: "",
      notes: "",
      max_participants: 4,
      status: "confirmed",
      confirmed_at: pastDate1,
      invite_sent_at: pastDate1,
      created_by: "u1",
      created_at: pastDate1,
      creator: DEFAULT_PROFILES[0],
      responses: [
        {
          id: "rp1",
          appointment_id: "demo-past-1",
          user_id: "u1",
          response: "accepted",
          responded_at: pastDate1,
          profile: DEFAULT_PROFILES[0],
        },
        {
          id: "rp2",
          appointment_id: "demo-past-1",
          user_id: "u2",
          response: "accepted",
          responded_at: pastDate1,
          profile: DEFAULT_PROFILES[1],
        },
        {
          id: "rp3",
          appointment_id: "demo-past-1",
          user_id: "u3",
          response: "accepted",
          responded_at: pastDate1,
          profile: DEFAULT_PROFILES[2],
        },
        {
          id: "rp4",
          appointment_id: "demo-past-1",
          user_id: "u4",
          response: "accepted",
          responded_at: pastDate1,
          profile: DEFAULT_PROFILES[3],
        },
      ],
      games: [
        {
          id: "g-past-1-1",
          appointment_id: "demo-past-1",
          game_number: 1,
          played_at: pastDate1,
          scores: [
            { user_id: "u1", points: 920, profile: DEFAULT_PROFILES[0] },
            { user_id: "u2", points: 920, profile: DEFAULT_PROFILES[1] },
            { user_id: "u3", points: 780, profile: DEFAULT_PROFILES[2] },
            { user_id: "u4", points: 780, profile: DEFAULT_PROFILES[3] },
          ],
        },
        {
          id: "g-past-1-2",
          appointment_id: "demo-past-1",
          game_number: 2,
          played_at: pastDate1,
          scores: [
            { user_id: "u1", points: 810, profile: DEFAULT_PROFILES[0] },
            { user_id: "u3", points: 810, profile: DEFAULT_PROFILES[2] },
            { user_id: "u2", points: 895, profile: DEFAULT_PROFILES[1] },
            { user_id: "u4", points: 895, profile: DEFAULT_PROFILES[3] },
          ],
        },
      ],
    },
    {
      id: "demo-past-2",
      title: "Coiffeur-Jass",
      starts_at: pastDate2,
      duration_minutes: 180,
      location: "",
      notes: "",
      max_participants: 4,
      status: "confirmed",
      confirmed_at: pastDate2,
      invite_sent_at: pastDate2,
      created_by: "u3",
      created_at: pastDate2,
      creator: DEFAULT_PROFILES[2],
      responses: [
        {
          id: "rp5",
          appointment_id: "demo-past-2",
          user_id: "u1",
          response: "accepted",
          responded_at: pastDate2,
          profile: DEFAULT_PROFILES[0],
        },
        {
          id: "rp6",
          appointment_id: "demo-past-2",
          user_id: "u3",
          response: "accepted",
          responded_at: pastDate2,
          profile: DEFAULT_PROFILES[2],
        },
        {
          id: "rp7",
          appointment_id: "demo-past-2",
          user_id: "u4",
          response: "accepted",
          responded_at: pastDate2,
          profile: DEFAULT_PROFILES[3],
        },
        {
          id: "rp8",
          appointment_id: "demo-past-2",
          user_id: "u5",
          response: "accepted",
          responded_at: pastDate2,
          profile: DEFAULT_PROFILES[4],
        },
      ],
      games: [
        {
          id: "g-past-2-1",
          appointment_id: "demo-past-2",
          game_number: 1,
          played_at: pastDate2,
          scores: [
            { user_id: "u1", points: 960, profile: DEFAULT_PROFILES[0] },
            { user_id: "u5", points: 960, profile: DEFAULT_PROFILES[4] },
            { user_id: "u3", points: 830, profile: DEFAULT_PROFILES[2] },
            { user_id: "u4", points: 830, profile: DEFAULT_PROFILES[3] },
          ],
        },
      ],
    },
    {
      id: "demo-1",
      title: "Coiffeur-Jass",
      starts_at: addDaysIso(4, 19, 30),
      duration_minutes: 180,
      location: "",
      notes: "",
      max_participants: 4,
      status: "open",
      confirmed_at: null,
      invite_sent_at: null,
      created_by: "u2",
      created_at: new Date().toISOString(),
      creator: DEFAULT_PROFILES[1],
      responses: [
        {
          id: "r1",
          appointment_id: "demo-1",
          user_id: "u2",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[1],
        },
        {
          id: "r2",
          appointment_id: "demo-1",
          user_id: "u3",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[2],
        },
        {
          id: "r3",
          appointment_id: "demo-1",
          user_id: "u4",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[3],
        },
        {
          id: "r4",
          appointment_id: "demo-1",
          user_id: "u5",
          response: "declined",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[4],
        },
      ],
      games: [],
    },
    {
      id: "demo-2",
      title: "Coiffeur-Jass",
      starts_at: addDaysIso(11, 20, 0),
      duration_minutes: 180,
      location: "",
      notes: "",
      max_participants: 4,
      status: "confirmed",
      confirmed_at: new Date().toISOString(),
      invite_sent_at: new Date().toISOString(),
      created_by: "u3",
      created_at: new Date().toISOString(),
      creator: DEFAULT_PROFILES[2],
      responses: [
        {
          id: "r5",
          appointment_id: "demo-2",
          user_id: "u1",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[0],
        },
        {
          id: "r6",
          appointment_id: "demo-2",
          user_id: "u2",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[1],
        },
        {
          id: "r7",
          appointment_id: "demo-2",
          user_id: "u3",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[2],
        },
        {
          id: "r8",
          appointment_id: "demo-2",
          user_id: "u5",
          response: "accepted",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[4],
        },
        {
          id: "r9",
          appointment_id: "demo-2",
          user_id: "u4",
          response: "declined",
          responded_at: new Date().toISOString(),
          profile: DEFAULT_PROFILES[3],
        },
      ],
      games: [],
    },
  ];
}

type MainSection = "appointments" | "leaderboard";
type FilterTab = "upcoming" | "open" | "confirmed" | "past";

export function DemoDashboard() {
  const [section, setSection] = useState<MainSection>("appointments");
  const [profiles, setProfiles] = useState<Profile[]>(DEFAULT_PROFILES);
  const [activeUserId, setActiveUserId] = useState<string>("u1");
  const [appointments, setAppointments] = useState<Appointment[]>(
    buildInitialDemoAppointments
  );
  const [hydrated, setHydrated] = useState(false);
  const [filter, setFilter] = useState<FilterTab>("upcoming");
  const [modalOpen, setModalOpen] = useState(false);
  const [resultTarget, setResultTarget] = useState<Appointment | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      const savedProfiles = localStorage.getItem(STORAGE_KEY_PROFILES);
      const savedAppts = localStorage.getItem(STORAGE_KEY_APPOINTMENTS);
      if (savedProfiles) {
        const parsed = JSON.parse(savedProfiles) as Profile[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProfiles(parsed);
        }
      }
      if (savedAppts) {
        const parsed = JSON.parse(savedAppts) as Appointment[];
        if (Array.isArray(parsed)) {
          setAppointments(parsed);
        }
      }
    } catch {
      // ignore localStorage errors
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(STORAGE_KEY_PROFILES, JSON.stringify(profiles));
      localStorage.setItem(
        STORAGE_KEY_APPOINTMENTS,
        JSON.stringify(appointments)
      );
    } catch {
      // ignore localStorage errors
    }
  }, [profiles, appointments, hydrated]);

  const currentUser =
    profiles.find((p) => p.id === activeUserId) ?? profiles[0];

  function notify(msg: string) {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 5500);
  }

  async function handleRespond(
    appointmentId: string,
    response: "accepted" | "declined" | "clear"
  ) {
    setAppointments((prev) =>
      prev.map((appt) => {
        if (appt.id !== appointmentId || appt.status === "confirmed") {
          return appt;
        }

        const others = appt.responses.filter(
          (r) => r.user_id !== currentUser.id
        );
        const nextResponses =
          response === "clear"
            ? others
            : [
                ...others,
                {
                  id: `resp-${Date.now()}`,
                  appointment_id: appointmentId,
                  user_id: currentUser.id,
                  response,
                  responded_at: new Date().toISOString(),
                  profile: currentUser,
                },
              ];

        const acceptedCount = nextResponses.filter(
          (r) => r.response === "accepted"
        ).length;
        const justConfirmed = acceptedCount >= appt.max_participants;

        if (justConfirmed) {
          notify(
            `Termin ist jetzt komplett (4/4), gesperrt und der Kalendereintrag (.ics) steht bereit!`
          );
        } else if (response === "accepted") {
          notify(`${currentUser.display_name} hat zugesagt.`);
        } else if (response === "declined") {
          notify(`${currentUser.display_name} hat abgelehnt.`);
        } else {
          notify(`${currentUser.display_name} hat die Antwort zurückgezogen.`);
        }

        return {
          ...appt,
          responses: nextResponses,
          status: justConfirmed ? "confirmed" : "open",
          confirmed_at: justConfirmed ? new Date().toISOString() : null,
        };
      })
    );
  }

  async function handleCreate(input: NewAppointmentInput) {
    const newId = `local-${Date.now()}`;
    const newAppt: Appointment = {
      id: newId,
      title: input.title,
      starts_at: input.starts_at,
      duration_minutes: input.duration_minutes,
      location: input.location,
      notes: input.notes,
      max_participants: 4,
      status: "open",
      confirmed_at: null,
      invite_sent_at: null,
      created_by: currentUser.id,
      created_at: new Date().toISOString(),
      creator: currentUser,
      responses: input.auto_accept
        ? [
            {
              id: `resp-${Date.now()}`,
              appointment_id: newId,
              user_id: currentUser.id,
              response: "accepted",
              responded_at: new Date().toISOString(),
              profile: currentUser,
            },
          ]
        : [],
      games: [],
    };
    setAppointments((prev) =>
      [...prev, newAppt].sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
      )
    );
    setSection("appointments");
    notify("Neuer Terminvorschlag wurde erstellt.");
  }

  async function handleDelete(appointmentId: string) {
    setAppointments((prev) => prev.filter((a) => a.id !== appointmentId));
    notify("Terminvorschlag wurde gelöscht.");
  }

  async function handleSaveResults(
    appointmentId: string,
    drafts: SavedGameDraft[]
  ) {
    const profileMap = new Map(profiles.map((p) => [p.id, p]));
    setAppointments((prev) =>
      prev.map((appt) => {
        if (appt.id !== appointmentId) return appt;
        const savedGames: JassGame[] = drafts.map((d, idx) => ({
          id: d.id || `game-${appointmentId}-${Date.now()}-${idx}`,
          appointment_id: appointmentId,
          game_number: d.game_number,
          played_at: appt.starts_at,
          scores: d.scores.map((s) => ({
            user_id: s.user_id,
            points: s.points,
            profile: profileMap.get(s.user_id),
          })),
        }));
        return { ...appt, games: savedGames };
      })
    );
    notify(
      `${drafts.length} ${drafts.length === 1 ? "Spielresultat" : "Spielresultate"} gespeichert – die Jahresrangliste wurde aktualisiert.`
    );
  }

  function handleResetDemo() {
    setProfiles(DEFAULT_PROFILES);
    setAppointments(buildInitialDemoAppointments());
    setActiveUserId("u1");
    notify("Lokale Beispieldaten wurden zurückgesetzt.");
  }

  const now = new Date();
  const filteredAppointments = appointments
    .filter((a) => {
      const isPast = new Date(a.starts_at) < now;
      if (filter === "past") return isPast;
      if (isPast) return false;
      if (filter === "open") return a.status === "open";
      if (filter === "confirmed") return a.status === "confirmed";
      return true;
    })
    .sort((a, b) =>
      filter === "past"
        ? new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime()
        : new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime()
    );

  const openCount = appointments.filter(
    (a) => a.status === "open" && new Date(a.starts_at) >= now
  ).length;
  const confirmedCount = appointments.filter(
    (a) => a.status === "confirmed" && new Date(a.starts_at) >= now
  ).length;
  const pastCount = appointments.filter(
    (a) => new Date(a.starts_at) < now
  ).length;

  return (
    <div className="min-h-screen">
      <header className="jass-felt sticky top-0 z-30 border-b-2 border-[#c8962e]/75 shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <JassSuitEmblem size="sm" />
            <div>
              <h1 className="font-jass text-base font-bold tracking-tight text-[#fef7e4] sm:text-xl">
                Jassen für Fortgeschrittene
              </h1>
              <p className="text-xs text-[#d6c49e]">
                Coiffeur-Terminfindung · Zu viert
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#c8962e]/45 bg-[#102c1d]/80 px-2.5 py-1.5 text-xs font-medium text-[#e9dcc0]">
              <Users className="h-3.5 w-3.5 text-[#eab308]" />
              <span className="hidden sm:inline">Testen als:</span>
              <select
                value={activeUserId}
                onChange={(e) => setActiveUserId(e.target.value)}
                className="bg-transparent font-semibold text-[#fef7e4] outline-none cursor-pointer [&>option]:text-stone-900"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.display_name}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#eab308]/60 bg-[#c8962e] px-3.5 py-2 text-sm font-semibold text-[#1a1205] shadow-xs transition-colors hover:bg-[#d9a63a] cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden sm:inline">Termin vorschlagen</span>
              <span className="sm:hidden">Neu</span>
            </button>
          </div>
        </div>

        {/* Hauptnavigation: Termine | Jahresrangliste */}
        <div className="mx-auto flex max-w-4xl items-center gap-1 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setSection("appointments")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              section === "appointments"
                ? "border-[#eab308] text-[#fef7e4]"
                : "border-transparent text-[#b9cebf] hover:text-[#fef7e4]"
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            Termine
          </button>
          <button
            type="button"
            onClick={() => setSection("leaderboard")}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${
              section === "leaderboard"
                ? "border-[#eab308] text-[#fef7e4]"
                : "border-transparent text-[#b9cebf] hover:text-[#fef7e4]"
            }`}
          >
            <Trophy className="h-4 w-4" />
            Jahresrangliste
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Kompakter Lokal-Modus Hinweis */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d7c7a6] bg-[#fbf6ea]/90 px-4 py-2.5 text-xs text-[#5e4d37]">
          <span>
            <strong className="font-semibold text-[#2b2012]">
              Lokaler Testmodus:
            </strong>{" "}
            Termine & Resultate werden im Browser gespeichert. Oben rechts
            kannst du zum Testen zwischen Spielern wechseln (später registriert
            sich jeder einfach selbst).
          </span>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-[#6b583e] hover:bg-[#ede2cb] hover:text-[#231b12] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Zurücksetzen
          </button>
        </div>

        {toast && (
          <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-950 shadow-xs">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{toast}</span>
          </div>
        )}

        {section === "leaderboard" ? (
          <LeaderboardView appointments={appointments} profiles={profiles} />
        ) : (
          <>
            {/* Filter & Statistik */}
            <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex rounded-xl border border-[#d4c29e] bg-[#fbf6ea] p-1 shadow-2xs">
                {(
                  [
                    { id: "upcoming", label: "Anstehend" },
                    { id: "open", label: `Offen (${openCount})` },
                    { id: "confirmed", label: `Fixiert (${confirmedCount})` },
                    { id: "past", label: `Vergangen (${pastCount})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:text-sm ${
                      filter === tab.id
                        ? "bg-[#173c28] text-[#fef7e4]"
                        : "text-[#65533a] hover:text-[#231b12]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <p className="text-xs font-medium text-[#756248]">
                {profiles.length} Spieler in der Gruppe
              </p>
            </div>

            {filteredAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-white/70 px-6 py-14 text-center">
                <CalendarCheck className="mx-auto h-10 w-10 text-stone-300" />
                <h2 className="mt-3 text-base font-semibold text-stone-800">
                  Keine Termine in dieser Ansicht
                </h2>
                <p className="mt-1 text-sm text-stone-500">
                  Schlag direkt einen neuen Termin für die nächste
                  Coiffeur-Runde vor.
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-emerald-900 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-950 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Termin vorschlagen
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredAppointments.map((appointment) => (
                  <AppointmentCard
                    key={appointment.id}
                    appointment={appointment}
                    currentUserId={currentUser.id}
                    allProfiles={profiles}
                    isDemo
                    onRespond={handleRespond}
                    onDelete={handleDelete}
                    onOpenResults={setResultTarget}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </main>

      <CreateAppointmentModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onCreate={handleCreate}
      />

      <ResultModal
        appointment={resultTarget}
        onClose={() => setResultTarget(null)}
        onSave={handleSaveResults}
      />
    </div>
  );
}
