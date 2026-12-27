"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, CheckCircle2 } from "lucide-react";
import { JassSuitEmblem } from "@/components/JassSuits";

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register" | "forgot">("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showResetHint, setShowResetHint] = useState(false);
  const [info, setInfo] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setShowResetHint(false);
    setLoading(true);

    try {
      if (mode === "forgot") {
        const res = await fetch("/api/auth/forgot-password", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim() }),
        });

        const text = await res.text();
        let data: { error?: string; message?: string } = {};
        try {
          data = JSON.parse(text) as { error?: string; message?: string };
        } catch {
          data = { error: `Serverfehler (${res.status})` };
        }

        if (!res.ok) {
          setError(data.error || "Reset-Link konnte nicht gesendet werden.");
          return;
        }

        setInfo(
          data.message ||
            "Falls ein Konto mit dieser E-Mail existiert, wurde ein Reset-Link verschickt."
        );
        return;
      }

      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login"
          ? { email: email.trim(), password }
          : {
              display_name: displayName.trim(),
              email: email.trim(),
              password,
            };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      let data: { error?: string; code?: string } = {};
      try {
        data = JSON.parse(text) as { error?: string; code?: string };
      } catch {
        data = {
          error: `Serverfehler (${res.status}): ${text.slice(0, 120)}`,
        };
      }

      if (!res.ok) {
        setError(data.error || "Anmeldung fehlgeschlagen.");
        if (
          data.code === "DUPLICATE_EMAIL" ||
          data.code === "DUPLICATE_NAME"
        ) {
          setShowResetHint(true);
        }
        return;
      }

      router.push("/");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Verbindung zum Server fehlgeschlagen."
      );
    } finally {
      setLoading(false);
    }
  }

  function switchMode(next: "login" | "register" | "forgot") {
    setMode(next);
    setError(null);
    setInfo(null);
    setShowResetHint(false);
  }

  return (
    <div className="jass-felt flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        {/* Branding */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 inline-flex">
            <JassSuitEmblem size="md" />
          </div>
          <h1 className="font-jass text-2xl font-bold tracking-tight text-[#fef7e4]">
            Jassen für Fortgeschrittene
          </h1>
        </div>

        <div className="jass-card rounded-2xl p-6 sm:p-8">
          {mode !== "forgot" ? (
            <div className="mb-6 grid grid-cols-2 rounded-xl border border-[#d9c8a5] bg-[#f1e7d2] p-1">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  mode === "login"
                    ? "bg-[#fcf8ee] text-[#231b12] shadow-2xs"
                    : "text-[#6d5b42] hover:text-[#231b12]"
                }`}
              >
                Anmelden
              </button>
              <button
                type="button"
                onClick={() => switchMode("register")}
                className={`rounded-lg py-2 text-sm font-semibold transition-colors cursor-pointer ${
                  mode === "register"
                    ? "bg-[#fcf8ee] text-[#231b12] shadow-2xs"
                    : "text-[#6d5b42] hover:text-[#231b12]"
                }`}
              >
                Registrieren
              </button>
            </div>
          ) : (
            <div className="mb-5">
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#5c4a32] hover:text-[#231b12] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Zurück zur Anmeldung
              </button>
              <h2 className="font-jass mt-3 text-lg font-bold text-[#231b12]">
                Passwort zurücksetzen
              </h2>
              <p className="mt-1 text-xs text-[#6d5b42]">
                Gib deine registrierte E-Mail-Adresse ein – wir schicken dir
                einen Link für ein neues Passwort.
              </p>
            </div>
          )}

          {error && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
              {showResetHint && (
                <button
                  type="button"
                  onClick={() => switchMode("forgot")}
                  className="mt-2 ml-6 text-xs font-semibold underline text-rose-900 hover:text-rose-700 cursor-pointer"
                >
                  Jetzt Passwort zurücksetzen →
                </button>
              )}
            </div>
          )}

          {info && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{info}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="display-name"
                  className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600"
                >
                  Dein Name
                </label>
                <input
                  id="display-name"
                  type="text"
                  required
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="z. B. Dani"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="mb-1 block text-xs font-semibold uppercase tracking-wide text-stone-600"
              >
                E-Mail-Adresse
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@beispiel.ch"
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
              />
            </div>

            {mode !== "forgot" && (
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="password"
                    className="block text-xs font-semibold uppercase tracking-wide text-stone-600"
                  >
                    Passwort
                  </label>
                  {mode === "login" && (
                    <button
                      type="button"
                      onClick={() => switchMode("forgot")}
                      className="text-xs font-medium text-[#173c28] hover:underline cursor-pointer"
                    >
                      Passwort vergessen?
                    </button>
                  )}
                </div>
                <input
                  id="password"
                  type="password"
                  required
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mindestens 6 Zeichen"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 outline-none focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#173c28] py-2.5 text-sm font-semibold text-[#fef7e4] shadow-xs transition-colors hover:bg-[#112e1e] disabled:opacity-50 cursor-pointer"
            >
              {loading
                ? "Bitte warten..."
                : mode === "login"
                  ? "Anmelden"
                  : mode === "register"
                    ? "Konto erstellen"
                    : "Reset-Link senden"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
