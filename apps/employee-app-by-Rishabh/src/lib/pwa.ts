import { Platform } from "react-native";
import { ESS_API_BASE } from "@/utils/env";
import { getAccessToken, getRequestAccessToken } from "@/lib/auth";
import { authService } from "@/services/api-client";
import { essService } from "@/services/ess-service";

/** Same VAPID public key as ERP API defaults (Coolify VAPID_PUBLIC_KEY). */
const FALLBACK_VAPID_PUBLIC_KEY =
  "BEfQDcHGGiHQVstj_nA4hXNk8GHwDN7oj-U-OJuI8YglXuQ9VNP1KBh4jPtrsR2sJUXmImPczmAg3_j_aU3z_Xg";

function isBrowser(): boolean {
  return Platform.OS === "web" && typeof window !== "undefined";
}

export function canInstallAsPwa(): boolean {
  return (
    isBrowser() &&
    window.isSecureContext &&
    "serviceWorker" in navigator &&
    "PushManager" in window
  );
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out;
}

/** Ensure installability meta exists even if Expo single-export HTML is minimal. */
export function ensurePwaHeadTags(): void {
  if (!isBrowser() || typeof document === "undefined") return;

  const ensureLink = (rel: string, href: string, attrs: Record<string, string> = {}) => {
    const existing = document.querySelector(`link[rel="${rel}"][href="${href}"]`);
    if (existing) return;
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    for (const [k, v] of Object.entries(attrs)) link.setAttribute(k, v);
    document.head.appendChild(link);
  };

  const ensureMeta = (name: string, content: string) => {
    let meta = document.querySelector(`meta[name="${name}"]`);
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", name);
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", content);
  };

  ensureLink("manifest", "/manifest.webmanifest");
  ensureLink("apple-touch-icon", "/apple-touch-icon.png", { sizes: "180x180" });
  ensureMeta("mobile-web-app-capable", "yes");
  ensureMeta("apple-mobile-web-app-capable", "yes");
  ensureMeta("apple-mobile-web-app-title", "iConnect+");
  ensureMeta("theme-color", "#004ac6");
}

export async function registerEssServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isBrowser() || !window.isSecureContext || !("serviceWorker" in navigator)) {
    return null;
  }
  ensurePwaHeadTags();
  try {
    return await navigator.serviceWorker.register("/sw.js", { scope: "/" });
  } catch {
    return null;
  }
}

async function fetchVapidPublicKey(): Promise<string> {
  await authService.refreshSession();
  const token = getRequestAccessToken() ?? getAccessToken();
  if (!token) return FALLBACK_VAPID_PUBLIC_KEY;
  try {
    const res = await fetch(`${ESS_API_BASE}/notifications/push/vapid-public-key`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    });
    if (!res.ok) return FALLBACK_VAPID_PUBLIC_KEY;
    const json = (await res.json()) as {
      data?: { public_key?: string; configured?: boolean };
    };
    if (json.data?.configured && json.data.public_key) {
      return json.data.public_key;
    }
  } catch {
    /* fall through */
  }
  return FALLBACK_VAPID_PUBLIC_KEY;
}

/** Web Push subscription for Android Chrome PWA (platform=web on device-tokens). */
export async function registerWebPushSubscription(
  registration: ServiceWorkerRegistration,
): Promise<boolean> {
  if (!canInstallAsPwa() || !("Notification" in window)) return false;

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") return false;

  const publicKey = await fetchVapidPublicKey();
  const keyBytes = urlBase64ToUint8Array(publicKey);
  const applicationServerKey = Uint8Array.from(keyBytes);

  const existing = await registration.pushManager.getSubscription();
  const subscription =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey,
    }));

  await essService.registerDeviceToken({
    token: JSON.stringify(subscription.toJSON()),
    platform: "web",
  });
  return true;
}
