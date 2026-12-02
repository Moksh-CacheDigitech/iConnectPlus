import type { Href } from "expo-router";
import type { EssFaceStatus } from "@/types/api";
import { env } from "@/utils/env";
import { essService } from "@/services/ess-service";

export type PostAuthDecision =
  | { kind: "force-change-password" }
  | { kind: "face-enroll"; next: string }
  | { kind: "face-verify"; next: string }
  | { kind: "home"; href: Href };

const HOME: Href = "/(tabs)/feed";
const DEFAULT_NEXT = "/(tabs)/feed";

/**
 * Decide where to send the user after login / unlock / password change.
 * Order: password → enroll (no selfie) → login face verify → home.
 */
export function resolvePostAuthRoute(opts: {
  mustChangePassword?: boolean;
  face?: Pick<
    EssFaceStatus,
    "enrolled" | "enabled" | "verification_required"
  > | null;
  next?: string;
}): PostAuthDecision {
  const next = opts.next?.trim() || DEFAULT_NEXT;

  if (opts.mustChangePassword) {
    return { kind: "force-change-password" };
  }

  if (env.useMock) {
    return { kind: "home", href: HOME };
  }

  const face = opts.face;
  if (face && !face.enrolled) {
    return { kind: "face-enroll", next };
  }
  if (face?.verification_required) {
    return { kind: "face-verify", next };
  }
  return { kind: "home", href: HOME };
}

/** Fetch face status (best-effort) then resolve the post-auth destination. */
export async function resolvePostAuthRouteAsync(opts: {
  mustChangePassword?: boolean;
  next?: string;
}): Promise<PostAuthDecision> {
  if (opts.mustChangePassword) {
    return { kind: "force-change-password" };
  }
  if (env.useMock) {
    return { kind: "home", href: HOME };
  }
  let face: EssFaceStatus | null = null;
  try {
    const res = await essService.faceStatus();
    face = res.data ?? null;
  } catch {
    // Fail open to home if status is unreachable — punch still enforces enroll.
    face = null;
  }
  return resolvePostAuthRoute({
    mustChangePassword: false,
    face,
    next: opts.next,
  });
}

/** Apply a decision with expo-router `replace`. */
export function hrefForPostAuthDecision(decision: PostAuthDecision): Href {
  switch (decision.kind) {
    case "force-change-password":
      return "/force-change-password";
    case "face-enroll":
      return {
        pathname: "/face-verify",
        params: { mode: "enroll", next: decision.next },
      };
    case "face-verify":
      return {
        pathname: "/face-verify",
        params: { mode: "verify", next: decision.next },
      };
    case "home":
      return decision.href;
  }
}
