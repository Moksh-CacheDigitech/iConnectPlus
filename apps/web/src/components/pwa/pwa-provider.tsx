"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Bell, Download, X } from "lucide-react";

import {
  isStandaloneDisplay,
  pushSubscriptionToJson,
  registerErpServiceWorker,
  urlBase64ToUint8Array,
  type BeforeInstallPromptEvent,
} from "@/lib/pwa";
import { apiClient } from "@/services/api-client";

const DISMISS_INSTALL_KEY = "erp_pwa_install_dismissed_at";
const DISMISS_PUSH_KEY = "erp_pwa_push_dismissed_at";
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function wasRecentlyDismissed(key: string): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return false;
    const at = Number(raw);
    if (!Number.isFinite(at)) return false;
    return Date.now() - at < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

function markDismissed(key: string) {
  try {
    localStorage.setItem(key, String(Date.now()));
  } catch {
    /* ignore */
  }
}

function pushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    window.isSecureContext &&
    "Notification" in window &&
    "PushManager" in window &&
    "serviceWorker" in navigator
  );
}

async function registerPushWithBackend(registration: ServiceWorkerRegistration): Promise<boolean> {
  if (!pushSupported()) return false;

  const vapid = await apiClient<{ public_key: string; configured: boolean }>(
    "/notifications/push/vapid-public-key",
    { auth: true },
  );
  if (!vapid.data?.configured || !vapid.data.public_key) {
    return false;
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") {
    return false;
  }

  const existing = await registration.pushManager.getSubscription();
  const keyBytes = urlBase64ToUint8Array(vapid.data.public_key);
  // Fresh ArrayBuffer-backed view — required by Safari + strict DOM typings.
  const applicationServerKey = Uint8Array.from(keyBytes);
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    }));

  await apiClient("/notifications/device-tokens", {
    method: "POST",
    auth: true,
    body: {
      token: pushSubscriptionToJson(subscription),
      platform: "web",
    },
  });
  return true;
}

/**
 * Registers the service worker, offers install on Windows (Chrome/Edge) and
 * macOS (Chrome; Safari uses Share → Add to Dock), and enables Web Push after sign-in.
 */
export function PwaProvider() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [showInstall, setShowInstall] = useState(false);
  const [showPushPrompt, setShowPushPrompt] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [installBusy, setInstallBusy] = useState(false);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      const registration = await registerErpServiceWorker();
      if (cancelled || !registration) return;
      registrationRef.current = registration;

      if (!pushSupported()) return;

      // Auto-register push when permission already granted (returning users).
      if (Notification.permission === "granted") {
        try {
          await registerPushWithBackend(registration);
        } catch {
          /* network / auth blip — ignore */
        }
        return;
      }

      if (Notification.permission === "default" && !wasRecentlyDismissed(DISMISS_PUSH_KEY)) {
        setShowPushPrompt(true);
      }
    })();

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      const evt = e as BeforeInstallPromptEvent;
      setInstallEvent(evt);
      if (!isStandaloneDisplay() && !wasRecentlyDismissed(DISMISS_INSTALL_KEY)) {
        setShowInstall(true);
      }
    }

    function onInstalled() {
      setShowInstall(false);
      setInstallEvent(null);
    }

    function onSwMessage(event: MessageEvent) {
      if (event.data?.type === "pushsubscriptionchange" && registrationRef.current) {
        void registerPushWithBackend(registrationRef.current).catch(() => undefined);
      }
    }

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    navigator.serviceWorker?.addEventListener("message", onSwMessage);

    return () => {
      cancelled = true;
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      navigator.serviceWorker?.removeEventListener("message", onSwMessage);
    };
  }, []);

  const onInstall = useCallback(async () => {
    if (!installEvent) return;
    setInstallBusy(true);
    try {
      await installEvent.prompt();
      await installEvent.userChoice;
      setShowInstall(false);
      setInstallEvent(null);
    } finally {
      setInstallBusy(false);
    }
  }, [installEvent]);

  const onEnablePush = useCallback(async () => {
    const registration = registrationRef.current;
    if (!registration) return;
    setPushBusy(true);
    try {
      const ok = await registerPushWithBackend(registration);
      if (ok) setShowPushPrompt(false);
      else if (Notification.permission === "denied") {
        setShowPushPrompt(false);
        markDismissed(DISMISS_PUSH_KEY);
      }
    } catch {
      /* keep prompt so user can retry */
    } finally {
      setPushBusy(false);
    }
  }, []);

  if (!showInstall && !showPushPrompt) return null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
      {showInstall ? (
        <div className="pointer-events-auto rounded-lg border border-border bg-card p-3 shadow-lg">
          <div className="flex items-start gap-2">
            <Download className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">Install iConnect Plus</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Add to your desktop for faster access and notifications (Windows &amp; Mac).
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onInstall()}
                  disabled={installBusy}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity duration-200 hover:opacity-90 disabled:opacity-60"
                >
                  {installBusy ? "Installing…" : "Install"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDismissed(DISMISS_INSTALL_KEY);
                    setShowInstall(false);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md px-2 text-xs text-muted-foreground transition-colors duration-200 hover:text-foreground"
                >
                  Not now
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss install prompt"
              onClick={() => {
                markDismissed(DISMISS_INSTALL_KEY);
                setShowInstall(false);
              }}
              className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors duration-200 hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}

      {showPushPrompt ? (
        <div className="pointer-events-auto rounded-lg border border-border bg-card p-3 shadow-lg">
          <div className="flex items-start gap-2">
            <Bell className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-foreground">Enable notifications</p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Get alerts even when the app is in the background.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void onEnablePush()}
                  disabled={pushBusy}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground transition-opacity duration-200 hover:opacity-90 disabled:opacity-60"
                >
                  {pushBusy ? "Enabling…" : "Allow"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    markDismissed(DISMISS_PUSH_KEY);
                    setShowPushPrompt(false);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center rounded-md px-2 text-xs text-muted-foreground transition-colors duration-200 hover:text-foreground"
                >
                  Not now
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification prompt"
              onClick={() => {
                markDismissed(DISMISS_PUSH_KEY);
                setShowPushPrompt(false);
              }}
              className="cursor-pointer rounded p-0.5 text-muted-foreground transition-colors duration-200 hover:text-foreground"
            >
              <X className="size-3.5" />
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
