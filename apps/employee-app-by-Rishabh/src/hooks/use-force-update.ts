import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";
import {
  evaluateForceUpdate,
  type ForceUpdateDecision,
} from "@/lib/force-update";
import { fetchAppVersionPolicy } from "@/services/app-version-service";

const RESUME_DEBOUNCE_MS = 1500;

const idleDecision: ForceUpdateDecision = evaluateForceUpdate(null);

/**
 * Cold-start + foreground resume version gate.
 * Fail-open when the API is unreachable so login still works offline.
 */
export function useForceUpdate() {
  const [decision, setDecision] =
    useState<ForceUpdateDecision>(idleDecision);
  const [checking, setChecking] = useState(true);
  const [softDismissed, setSoftDismissed] = useState(false);
  const lastCheckAt = useRef(0);
  const inFlight = useRef<Promise<void> | null>(null);

  const runCheck = useCallback(async (reason: "mount" | "resume") => {
    const now = Date.now();
    if (
      reason === "resume" &&
      now - lastCheckAt.current < RESUME_DEBOUNCE_MS
    ) {
      return;
    }
    if (inFlight.current) return inFlight.current;

    inFlight.current = (async () => {
      if (reason === "mount") setChecking(true);
      try {
        const policy = await fetchAppVersionPolicy();
        const next = evaluateForceUpdate(policy);
        setDecision(next);
        if (next.required) setSoftDismissed(false);
        lastCheckAt.current = Date.now();
      } finally {
        setChecking(false);
        inFlight.current = null;
      }
    })();

    return inFlight.current;
  }, []);

  useEffect(() => {
    void runCheck("mount");
  }, [runCheck]);

  useEffect(() => {
    const onChange = (state: AppStateStatus) => {
      if (state === "active") {
        void runCheck("resume");
      }
    };
    const sub = AppState.addEventListener("change", onChange);
    return () => sub.remove();
  }, [runCheck]);

  const dismissSoft = useCallback(() => setSoftDismissed(true), []);

  return {
    checking,
    /** Hard block — native store (or forced web). */
    required: decision.required,
    /** Soft PWA prompt — only when not hard-required and not dismissed. */
    soft: decision.soft && !decision.required && !softDismissed,
    decision,
    dismissSoft,
    recheck: () => runCheck("resume"),
  };
}
