import { useRef, useState } from "react";

import { getErrorMessage } from "@/lib/errors";

export function useConfirmation<T>(busy: boolean, action: (target: T) => Promise<void>, fallback: string) {
  const [target, setTarget] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);

  const submitting = useRef(false);

  function open(value: T) {
    if (busy || submitting.current) return;

    setError(null);
    setTarget(value);
  }

  function close() {
    if (submitting.current) return;

    setTarget(null);
    setError(null);
  }

  async function confirm() {
    if (target === null || busy || submitting.current) return;

    submitting.current = true;
    setError(null);

    try {
      await action(target);
      setTarget(null);
    } catch (error) {
      setError(getErrorMessage(error, fallback));
    } finally {
      submitting.current = false;
    }
  }

  return { target, error, open, close, confirm };
}
