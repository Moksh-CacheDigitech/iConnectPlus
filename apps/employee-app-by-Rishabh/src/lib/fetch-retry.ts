function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableHttpStatus(status: number): boolean {
  return status === 502 || status === 503 || status === 504;
}

/** Default per-attempt budget — prevents auth boot from spinning forever. */
export const FETCH_TIMEOUT_MS = 8_000;

/** Feed/story/document base64 uploads need a much larger budget than auth probes. */
export const UPLOAD_FETCH_TIMEOUT_MS = 120_000;

function mergeAbortSignals(
  timeoutMs: number,
  userSignal?: AbortSignal | null,
): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onUserAbort = () => controller.abort();
  if (userSignal) {
    if (userSignal.aborted) {
      controller.abort();
    } else {
      userSignal.addEventListener("abort", onUserAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      userSignal?.removeEventListener("abort", onUserAbort);
    },
  };
}

/** GET-safe retry for brief API/network blips. */
export async function fetchWithRetry(
  url: string,
  init?: RequestInit,
  options?: {
    attempts?: number;
    baseDelayMs?: number;
    /** Per-attempt timeout. Default 12s. Pass 0 to disable. */
    timeoutMs?: number;
  },
): Promise<Response> {
  const attempts = options?.attempts ?? 2;
  const baseDelayMs = options?.baseDelayMs ?? 350;
  const timeoutMs = options?.timeoutMs ?? FETCH_TIMEOUT_MS;
  const method = (init?.method ?? "GET").toUpperCase();
  const idempotent = method === "GET" || method === "HEAD";

  let lastError: unknown;

  for (let attempt = 0; attempt < attempts; attempt++) {
    const merged =
      timeoutMs > 0
        ? mergeAbortSignals(timeoutMs, init?.signal)
        : null;
    try {
      const response = await fetch(url, {
        ...init,
        ...(merged ? { signal: merged.signal } : null),
      });
      merged?.clear();
      if (
        idempotent &&
        isRetryableHttpStatus(response.status) &&
        attempt < attempts - 1
      ) {
        await sleep(baseDelayMs * (attempt + 1));
        continue;
      }
      return response;
    } catch (err) {
      merged?.clear();
      lastError = err;
      if (attempt < attempts - 1) {
        await sleep(baseDelayMs * (attempt + 1));
        continue;
      }
      throw err;
    }
  }

  throw lastError instanceof Error ? lastError : new Error("fetch failed");
}
