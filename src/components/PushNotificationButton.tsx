"use client";

import { useEffect, useState } from "react";
import { Bell, BellRing, Share, Smartphone, X } from "lucide-react";

interface PushNotificationButtonProps {
  onNotify: (type: "success" | "error", text: string) => void;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function PushNotificationButton({
  onNotify,
}: PushNotificationButtonProps) {
  const [supported, setSupported] = useState(false);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [needsIosInstall, setNeedsIosInstall] = useState(false);

  useEffect(() => {
    try {
      const ua = window.navigator?.userAgent || "";
      const isIOS = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches) ||
        Boolean(
          (window.navigator as Navigator & { standalone?: boolean })?.standalone
        );

      if (isIOS && !isStandalone) {
        setNeedsIosInstall(true);
        setSupported(true);
        return;
      }

      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        return;
      }

      setSupported(true);

      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => reg?.pushManager?.getSubscription())
        .then((sub) => {
          setSubscribed(Boolean(sub));
        })
        .catch(() => {
          // still silent
        });
    } catch {
      // Browser unterstützt Push nicht
    }
  }, []);

  if (!supported) return null;

  async function handleToggle() {
    if (needsIosInstall) {
      setIosGuideOpen(true);
      return;
    }

    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();

      if (existing) {
        await fetch("/api/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: existing.endpoint }),
        });
        await existing.unsubscribe();
        setSubscribed(false);
        onNotify("success", "Push-Benachrichtigungen wurden deaktiviert.");
        return;
      }

      const keyRes = await fetch("/api/push/public-key");
      const keyData = (await keyRes.json()) as {
        configured?: boolean;
        publicKey?: string;
        error?: string;
      };

      if (!keyData.configured || !keyData.publicKey) {
        onNotify(
          "error",
          "Push ist serverseitig noch nicht fertig eingerichtet (VAPID_PUBLIC_KEY fehlt)."
        );
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        onNotify(
          "error",
          "Benachrichtigungen wurden im Browser nicht erlaubt."
        );
        return;
      }

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey),
      });

      const subJson = sub.toJSON();
      const saveRes = await fetch("/api/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          endpoint: sub.endpoint,
          keys: subJson.keys,
        }),
      });

      if (!saveRes.ok) {
        throw new Error("Abo konnte nicht gespeichert werden.");
      }

      setSubscribed(true);
      onNotify(
        "success",
        "Push aktiv! Du wirst bei neuen Terminen und 4/4-Bestätigungen benachrichtigt."
      );
    } catch (err) {
      onNotify(
        "error",
        err instanceof Error
          ? err.message
          : "Push konnte nicht aktiviert werden."
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={() => void handleToggle()}
        title={
          subscribed
            ? "Push-Benachrichtigungen aktiv (klicken zum Deaktivieren)"
            : "Push-Benachrichtigungen aktivieren"
        }
        className={`shrink-0 rounded-xl border p-2 transition-colors disabled:opacity-50 cursor-pointer ${
          subscribed
            ? "border-[#eab308]/70 bg-[#c8962e]/25 text-[#f7e7ae] hover:bg-[#c8962e]/35"
            : "border-[#c8962e]/45 bg-[#102c1d]/80 text-[#d6c49e] hover:bg-[#0d2217] hover:text-[#fef7e4]"
        }`}
      >
        {subscribed ? (
          <BellRing className="h-4 w-4" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
      </button>

      {iosGuideOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-[#173c28]" />
                <h2 className="text-base font-semibold text-stone-900">
                  Push auf dem iPhone
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-sm text-stone-600 leading-relaxed">
              Damit Push-Benachrichtigungen auf dem iPhone funktionieren, füge
              die App einmalig zu deinem Home-Bildschirm hinzu:
            </p>

            <ol className="mt-3 space-y-2 rounded-xl bg-stone-50 p-3.5 text-xs text-stone-700">
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#173c28]">1.</span>
                <span>
                  Tippe unten in Safari auf das{" "}
                  <strong className="inline-flex items-center gap-0.5">
                    <Share className="inline h-3.5 w-3.5" /> Teilen-Symbol
                  </strong>
                  .
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#173c28]">2.</span>
                <span>
                  Wähle <strong>«Zum Home-Bildschirm»</strong>.
                </span>
              </li>
              <li className="flex items-start gap-2">
                <span className="font-bold text-[#173c28]">3.</span>
                <span>
                  Öffne die App über das neue <strong>Jass-Icon</strong> und
                  tippe oben wieder auf die Glocke.
                </span>
              </li>
            </ol>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setIosGuideOpen(false)}
                className="rounded-xl bg-[#173c28] px-4 py-2 text-sm font-semibold text-[#fef7e4] hover:bg-[#112e1e] cursor-pointer"
              >
                Verstanden
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
