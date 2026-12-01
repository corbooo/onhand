import { isConnectionError } from "./api";

const RETRY_DELAYS = [5_000, 15_000, 30_000];

export function createReadRetry() {
    let retryIndex = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let canceled = false;

    function schedule(error: unknown, callback: () => void) {
        if (canceled || !isConnectionError(error) || retryIndex >= RETRY_DELAYS.length) return;

        clearTimeout(timer);

        timer = setTimeout(callback, RETRY_DELAYS[retryIndex++]);
    }

    function cancel() {
        canceled = true;
        clearTimeout(timer);
    }

    return { schedule, cancel };
}