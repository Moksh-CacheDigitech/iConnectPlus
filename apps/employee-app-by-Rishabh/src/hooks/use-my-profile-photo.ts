import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/auth-context";
import { resolveFeedMediaUri } from "@/lib/feed-media";
import { env } from "@/utils/env";

/**
 * Authenticated blob/file URI for the signed-in user's enrolled selfie.
 * Shared by AppHeader, Profile, Stories, etc. (Expo Go / PWA / native).
 */
export function useMyProfilePhotoUri(): string | null {
  const { me } = useAuth();
  const [uri, setUri] = useState<string | null>(null);

  const cacheKey = useMemo(() => {
    if (!me?.has_profile_photo || !me.employee_id) return null;
    return `${me.employee_id}:${me.profile_photo_updated_at ?? "1"}`;
  }, [me?.employee_id, me?.has_profile_photo, me?.profile_photo_updated_at]);

  useEffect(() => {
    let cancelled = false;
    if (env.useMock || !cacheKey) {
      setUri(null);
      return;
    }
    void (async () => {
      try {
        const next = await resolveFeedMediaUri("/ess/me/photo", cacheKey);
        if (!cancelled) setUri(next);
      } catch {
        if (!cancelled) setUri(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheKey]);

  return uri;
}
