import { ApiError, isConnectionError } from "@/lib/api";

const RETRY_DELAYS = [5_000, 15_000, 30_000];

export function createReadRetry() {
  let retryIndex = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let canceled = false;

  function schedule(error: unknown, callback: () => void) {
    if (canceled || !isConnectionError(error) || retryIndex >= RETRY_DELAYS.length) return;

    clearTimeout(timer);

    const delay = RETRY_DELAYS[retryIndex++];

    const rateLimited = error instanceof ApiError && error.status === 429;

    timer = setTimeout(callback, rateLimited ? 60_000 : delay);
  }

  function cancel() {
    canceled = true;
    clearTimeout(timer);
  }

  return { schedule, cancel };
}
