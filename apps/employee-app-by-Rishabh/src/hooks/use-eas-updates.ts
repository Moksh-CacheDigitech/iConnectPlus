import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import * as Updates from "expo-updates";

/**
 * Fetch + apply EAS Update (OTA) on cold start and when returning to foreground.
 * No-op in Expo Go / web / __DEV__. Requires a store/binary build that includes
 * expo-updates and a matching runtimeVersion (appVersion policy).
 */
export function useEasUpdates() {
  const busy = useRef(false);

  useEffect(() => {
    if (Platform.OS === "web" || __DEV__ || !Updates.isEnabled) {
      return;
    }

    async function sync() {
      if (busy.current) return;
      busy.current = true;
      try {
        const check = await Updates.checkForUpdateAsync();
        if (!check.isAvailable) return;
        const result = await Updates.fetchUpdateAsync();
        if (result.isNew) {
          await Updates.reloadAsync();
        }
      } catch {
        // Offline / Expo servers unreachable — keep last cached bundle.
      } finally {
        busy.current = false;
      }
    }

    void sync();

    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => sub.remove();
  }, []);
}
