"use client";

import { useEffect, useState } from "react";
import { Bell, Share, X } from "lucide-react";

const DISMISS_KEY = "jass_push_banner_dismissed_v1";

interface PushPromptBannerProps {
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

export function PushPromptBanner({ onNotify }: PushPromptBannerProps) {
  const [visible, setVisible] = useState(false);
  const [isIosInstallNeeded, setIsIosInstallNeeded] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(DISMISS_KEY) === "1") return;

      const ua = window.navigator?.userAgent || "";
      const isIOS = /iPad|iPhone|iPod/.test(ua);
      const isStandalone =
        Boolean(window.matchMedia?.("(display-mode: standalone)")?.matches) ||
        Boolean(
          (window.navigator as Navigator & { standalone?: boolean })?.standalone
        );

      if (isIOS && !isStandalone) {
        setIsIosInstallNeeded(true);
        setVisible(true);
        return;
      }

      if (
        typeof window === "undefined" ||
        !("serviceWorker" in navigator) ||
        !("PushManager" in window)
      ) {
        return;
      }

      if (
        typeof Notification !== "undefined" &&
        Notification.permission === "denied"
      ) {
        return;
      }

      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => reg?.pushManager?.getSubscription())
        .then((sub) => {
          if (!sub) setVisible(true);
        })
        .catch(() => {});
    } catch {
      // ignore
    }
  }, []);

  if (!visible) return null;

  function dismiss() {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // ignore
    }
  }

  async function handleEnable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const keyRes = await fetch("/api/push/public-key");
      const keyData = (await keyRes.json()) as {
        configured?: boolean;
        publicKey?: string;
      };

      if (!keyData.configured || !keyData.publicKey) {
        onNotify("error", "Push ist serverseitig noch nicht konfiguriert.");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        onNotify("error", "Benachrichtigungen wurden im Browser nicht erlaubt.");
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
        throw new Error("Push-Abo konnte nicht gespeichert werden.");
      }

      setVisible(false);
      onNotify(
        "success",
        "Push aktiv! Du wirst ab sofort bei neuen Terminen und 4/4-Bestätigungen benachrichtigt."
      );
      window.location.reload();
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
    <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-[#c8962e]/60 bg-[#fcf6e8] p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#173c28] text-[#f4d47c]">
          <Bell className="h-4 w-4" />
        </div>
        <div className="text-xs sm:text-sm">
          <p className="font-semibold text-[#231b12]">
            Keine Jassrunde verpassen!
          </p>
          {isIosInstallNeeded ? (
            <p className="mt-0.5 text-xs text-[#5c4c38]">
              Für Push-Nachrichten auf dem iPhone: Tippe in Safari auf{" "}
              <strong className="inline-flex items-center gap-0.5">
                <Share className="inline h-3 w-3" /> Teilen
              </strong>{" "}
              → <strong>«Zum Home-Bildschirm»</strong> und öffne die App über
              das Jass-Icon.
            </p>
          ) : (
            <p className="mt-0.5 text-xs text-[#5c4c38]">
              Aktiviere Push-Benachrichtigungen für neue Termine und
              4/4-Bestätigungen direkt aufs Handy.
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center justify-end gap-2 shrink-0">
        {!isIosInstallNeeded && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleEnable()}
            className="rounded-xl bg-[#173c28] px-3.5 py-2 text-xs font-semibold text-[#fef7e4] transition-colors hover:bg-[#112e1e] disabled:opacity-50 cursor-pointer"
          >
            {busy ? "Wird aktiviert..." : "Jetzt aktivieren"}
          </button>
        )}
        <button
          type="button"
          onClick={dismiss}
          aria-label="Hinweis schliessen"
          className="rounded-lg p-1.5 text-[#756248] hover:bg-[#efe4cc] hover:text-[#231b12] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
