"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  LogOut,
  Mail,
  MailCheck,
  Plus,
  Trash2,
  Trophy,
  Users,
  X,
} from "lucide-react";
import type { Appointment, Profile } from "@/types/database";
import { JassSuitEmblem } from "@/components/JassSuits";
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
import { PushNotificationButton } from "@/components/PushNotificationButton";
import { PushPromptBanner } from "@/components/PushPromptBanner";

interface DashboardClientProps {
  currentUser: Profile;
  initialProfiles: Profile[];
  initialAppointments: Appointment[];
}

type MainSection = "appointments" | "leaderboard";
type FilterTab = "upcoming" | "open" | "confirmed" | "past";

export function DashboardClient({
  currentUser,
  initialProfiles,
  initialAppointments,
}: DashboardClientProps) {
  const router = useRouter();

  const [section, setSection] = useState<MainSection>("appointments");
  const [profiles, setProfiles] = useState<Profile[]>(initialProfiles);
  const [appointments, setAppointments] =
    useState<Appointment[]>(initialAppointments);
  const [filter, setFilter] = useState<FilterTab>("upcoming");
  const [modalOpen, setModalOpen] = useState(false);
  const [resultTarget, setResultTarget] = useState<Appointment | null>(null);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [emailNotifyEnabled, setEmailNotifyEnabled] = useState<boolean>(
    currentUser.email_notifications ?? true
  );
  const [togglingEmail, setTogglingEmail] = useState(false);
  const [toast, setToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const showToast = useCallback((type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 6000);
  }, []);

  const refreshData = useCallback(async () => {
    try {
      const res = await fetch("/api/appointments", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) return;
      const data = (await res.json()) as {
        profiles: Profile[];
        appointments: Appointment[];
      };
      setProfiles(data.profiles);
      setAppointments(data.appointments);
    } catch {
      // stille Hintergrund-Aktualisierung
    }
  }, [router]);

  // Automatische Aktualisierung im Hintergrund alle 15 Sekunden
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshData();
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [refreshData]);

  async function handleCreateAppointment(input: NewAppointmentInput) {
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });

    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || "Termin konnte nicht erstellt werden.");
    }

    setSection("appointments");
    await refreshData();
    showToast("success", "Neuer Terminvorschlag wurde eingestellt.");
  }

  async function handleRespond(
    appointmentId: string,
    response: "accepted" | "declined" | "clear"
  ) {
    const res = await fetch(`/api/appointments/${appointmentId}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ response }),
    });

    const data = (await res.json()) as {
      error?: string;
      just_confirmed?: boolean;
      email?: { sent?: boolean; message?: string } | null;
    };

    if (!res.ok) {
      showToast("error", data.error || "Antwort konnte nicht gespeichert werden.");
      await refreshData();
      return;
    }

    if (data.just_confirmed) {
      if (data.email?.sent) {
        showToast(
          "success",
          "Termin komplett (4/4)! Kalendereinladungen wurden per E-Mail an alle 4 Spieler verschickt."
        );
      } else {
        showToast(
          "success",
          `Termin komplett (4/4) & fixiert! Kalendereintrag (.ics) steht direkt bereit.`
        );
      }
    } else if (response === "accepted") {
      showToast("success", "Deine Zusage wurde gespeichert.");
    } else if (response === "declined") {
      showToast("success", "Deine Absage wurde gespeichert.");
    } else {
      showToast("success", "Deine Antwort wurde zurückgezogen.");
    }

    await refreshData();
  }

  async function handleDelete(appointmentId: string) {
    const res = await fetch(`/api/appointments/${appointmentId}`, {
      method: "DELETE",
    });

    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      showToast("error", data.error || "Termin konnte nicht gelöscht werden.");
      return;
    }

    showToast("success", "Terminvorschlag wurde gelöscht.");
    await refreshData();
  }

  async function handleResendInvite(appointmentId: string) {
    try {
      const res = await fetch(`/api/appointments/${appointmentId}/notify`, {
        method: "POST",
      });
      const payload = (await res.json()) as {
        sent?: boolean;
        message?: string;
        error?: string;
      };
      if (payload.sent) {
        showToast("success", payload.message || "Kalendereinladung verschickt.");
      } else {
        showToast(
          "error",
          payload.message || payload.error || "E-Mail konnte nicht gesendet werden."
        );
      }
      await refreshData();
    } catch {
      showToast("error", "Fehler beim Versenden der E-Mail-Einladung.");
    }
  }

  async function handleSaveResults(
    appointmentId: string,
    drafts: SavedGameDraft[]
  ) {
    const res = await fetch(`/api/appointments/${appointmentId}/results`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ games: drafts }),
    });

    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || "Resultate konnten nicht gespeichert werden.");
    }

    await refreshData();
    showToast(
      "success",
      "Jass-Resultate gespeichert – die Jahresrangliste wurde aktualisiert."
    );
  }

  async function handleToggleEmailNotify() {
    setTogglingEmail(true);
    const nextValue = !emailNotifyEnabled;
    try {
      const res = await fetch("/api/auth/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email_notifications: nextValue }),
      });
      if (!res.ok) {
        showToast("error", "E-Mail-Einstellung konnte nicht gespeichert werden.");
        return;
      }
      setEmailNotifyEnabled(nextValue);
      showToast(
        "success",
        nextValue
          ? "E-Mail-Benachrichtigungen aktiviert (neue Termine & 4/4-Kalendereinladungen)."
          : "E-Mail-Benachrichtigungen deaktiviert."
      );
    } catch {
      showToast("error", "Verbindung zum Server fehlgeschlagen.");
    } finally {
      setTogglingEmail(false);
    }
  }

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  async function handleDeleteAccount() {
    setDeletingAccount(true);
    try {
      const res = await fetch("/api/auth/account", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        showToast("error", data.error || "Konto konnte nicht gelöscht werden.");
        return;
      }
      router.push("/login");
      router.refresh();
    } catch {
      showToast("error", "Fehler beim Löschen des Kontos.");
    } finally {
      setDeletingAccount(false);
    }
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
      {/* Header im grünen Jass-Teppich-Stil */}
      <header className="jass-felt sticky top-0 z-30 border-b-2 border-[#c8962e]/75 shadow-sm">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2 px-4 py-3 sm:px-6 sm:py-3.5">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <JassSuitEmblem size="sm" />
            <h1 className="font-jass truncate text-sm font-bold tracking-tight text-[#fef7e4] sm:text-xl">
              Jassen für Fortgeschrittene
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              title="Mein Konto verwalten"
              className="inline-flex max-w-[100px] items-center gap-1.5 rounded-full border border-[#c8962e]/45 bg-[#102c1d]/80 px-2.5 py-1.5 text-xs font-medium text-[#fef7e4] transition-colors hover:bg-[#0d2217] cursor-pointer sm:max-w-none sm:px-3"
            >
              <Users className="h-3.5 w-3.5 shrink-0 text-[#eab308]" />
              <span className="truncate">{currentUser.display_name}</span>
            </button>

            <PushNotificationButton onNotify={showToast} />

            <button
              type="button"
              disabled={togglingEmail}
              onClick={() => void handleToggleEmailNotify()}
              title={
                emailNotifyEnabled
                  ? "E-Mail-Benachrichtigungen aktiv (klicken zum Deaktivieren)"
                  : "E-Mail-Benachrichtigungen aktivieren"
              }
              className={`shrink-0 rounded-xl border p-2 transition-colors disabled:opacity-50 cursor-pointer ${
                emailNotifyEnabled
                  ? "border-[#eab308]/70 bg-[#c8962e]/25 text-[#f7e7ae] hover:bg-[#c8962e]/35"
                  : "border-[#c8962e]/45 bg-[#102c1d]/80 text-[#d6c49e] hover:bg-[#0d2217] hover:text-[#fef7e4]"
              }`}
            >
              {emailNotifyEnabled ? (
                <MailCheck className="h-4 w-4" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              title="Abmelden"
              className="shrink-0 rounded-xl border border-[#c8962e]/45 bg-[#102c1d]/80 p-2 text-[#d6c49e] transition-colors hover:bg-[#0d2217] hover:text-[#fef7e4] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hauptnavigation */}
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
        <PushPromptBanner onNotify={showToast} />

        {/* Toast-Meldung */}
        {toast && (
          <div
            className={`mb-5 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-xs ${
              toast.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            {toast.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-700" />
            )}
            <span>{toast.text}</span>
          </div>
        )}

        {section === "leaderboard" ? (
          <LeaderboardView appointments={appointments} profiles={profiles} />
        ) : (
          <>
            {/* Filter, Neuer Termin & Statistik */}
            <div className="mb-6 flex flex-col gap-3">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-flex w-full justify-between overflow-x-auto rounded-xl border border-[#d4c29e] bg-[#fbf6ea] p-1 shadow-2xs sm:w-auto sm:justify-start">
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
                      className={`shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer sm:px-3 sm:text-sm ${
                        filter === tab.id
                          ? "bg-[#173c28] text-[#fef7e4]"
                          : "text-[#65533a] hover:text-[#231b12]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#c8962e] bg-[#c8962e] px-4 py-2.5 text-sm font-semibold text-[#1a1205] shadow-xs transition-colors hover:bg-[#d9a63a] sm:w-auto sm:py-2 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  <span>Neuen Termin vorschlagen</span>
                </button>
              </div>

              <p className="text-xs font-medium text-[#756248]">
                {profiles.length}{" "}
                {profiles.length === 1
                  ? "registrierter Spieler"
                  : "registrierte Spieler"}{" "}
                in der Gruppe
              </p>
            </div>

            {/* Terminliste */}
            {filteredAppointments.length === 0 ? (
              <div className="jass-slate rounded-2xl px-6 py-14 text-center text-[#f5f1e6]">
                <CalendarCheck className="mx-auto h-10 w-10 text-[#f4d47c]/60" />
                <h2 className="font-chalk mt-3 text-lg font-bold text-[#faf6ec]">
                  Noch keine Termine in dieser Ansicht
                </h2>
                <p className="mt-1 text-sm text-[#c7c1b3]">
                  Schlag direkt einen neuen Termin für die nächste
                  Coiffeur-Runde vor.
                </p>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl border border-[#eab308]/60 bg-[#c8962e] px-4 py-2 text-sm font-semibold text-[#1a1205] hover:bg-[#d9a63a] cursor-pointer"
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
                    onRespond={handleRespond}
                    onDelete={handleDelete}
                    onResendInvite={handleResendInvite}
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
        onCreate={handleCreateAppointment}
      />

      <ResultModal
        appointment={resultTarget}
        onClose={() => setResultTarget(null)}
        onSave={handleSaveResults}
      />

      {/* Konto-Modal (inkl. Konto löschen) */}
      {accountModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/55 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="account-modal-title"
        >
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
              <h2
                id="account-modal-title"
                className="text-base font-semibold text-stone-900"
              >
                Mein Konto
              </h2>
              <button
                type="button"
                onClick={() => setAccountModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div className="rounded-xl bg-stone-50 p-3.5 text-sm">
                <p className="font-semibold text-stone-900">
                  {currentUser.display_name}
                </p>
                <p className="text-xs text-stone-500 mt-0.5">
                  {currentUser.email}
                </p>
              </div>

              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
                <p className="text-xs font-semibold text-rose-900">
                  Konto dauerhaft löschen
                </p>
                <p className="mt-1 text-xs leading-relaxed text-rose-800/90">
                  Dein Konto sowie deine Zusagen, Absagen und eingetragenen
                  Punkte werden dauerhaft aus der Datenbank entfernt.
                </p>
                <button
                  type="button"
                  disabled={deletingAccount}
                  onClick={handleDeleteAccount}
                  className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deletingAccount
                    ? "Wird gelöscht..."
                    : "Konto endgültig löschen"}
                </button>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="rounded-xl border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                >
                  Schliessen
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
