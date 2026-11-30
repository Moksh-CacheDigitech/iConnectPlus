import { useEffect } from "react";
import { Platform } from "react-native";
import {
  registerEssServiceWorker,
  registerWebPushSubscription,
} from "@/lib/pwa";

/**
 * Registers the installable service worker on web.
 * When signed in, also registers Web Push (Android Chrome PWA notifications).
 */
export function usePwa(signedIn: boolean) {
  useEffect(() => {
    if (Platform.OS !== "web") return;
    let cancelled = false;

    void (async () => {
      const registration = await registerEssServiceWorker();
      if (cancelled || !registration || !signedIn) return;
      try {
        await registerWebPushSubscription(registration);
      } catch (err) {
        console.warn("[pwa] web push registration failed", err);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [signedIn]);
}
