"use client";

import { useEffect } from "react";
import { RotateCcw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App-Fehler:", error);
  }, [error]);

  return (
    <div className="jass-felt flex min-h-screen items-center justify-center p-4">
      <div className="jass-card w-full max-w-sm rounded-2xl p-6 text-center">
        <h2 className="font-jass text-lg font-bold text-[#231b12]">
          Kurze Unterbrechung
        </h2>
        <p className="mt-2 text-sm text-[#5c4c38]">
          Die App wurde gerade aktualisiert oder konnte kurz nicht geladen
          werden.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#173c28] px-4 py-2 text-sm font-semibold text-[#fef7e4] hover:bg-[#112e1e] cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Neu laden
          </button>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl border border-[#ccb791] bg-[#fbf6ea] px-4 py-2 text-sm font-medium text-[#4c3c28] hover:bg-[#f2e6cf] cursor-pointer"
          >
            Erneut versuchen
          </button>
        </div>
      </div>
    </div>
  );
}
