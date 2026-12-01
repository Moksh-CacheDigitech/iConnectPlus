import type { ApiResponse } from "@/types/api";
import type { EssAppVersionPolicy } from "@/lib/force-update";
import { env } from "@/utils/env";

const ENDPOINT = `${env.apiUrl}/ess/app-version`;

/**
 * Public version policy — no auth. Fail-open: returns null on network/API errors.
 */
export async function fetchAppVersionPolicy(
  signal?: AbortSignal,
): Promise<EssAppVersionPolicy | null> {
  const controller = signal ? null : new AbortController();
  const timer = controller
    ? setTimeout(() => controller.abort(), 10_000)
    : undefined;
  try {
    const res = await fetch(ENDPOINT, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: signal ?? controller!.signal,
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as ApiResponse<EssAppVersionPolicy>;
    if (!payload?.success || !payload.data) return null;
    return payload.data;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
