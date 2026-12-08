import { useCallback, useRef, useState } from "react";

import { useRealtimeRead } from "@/hooks/useRealtimeRead";
import { getErrorMessage } from "@/lib/errors";

type CollectionResult<T> = {
  key: string;
  data: T[];
  loading: boolean;
  error: string | null;
};

export function useLiveCollection<T>(readKey: string | null, load: () => Promise<T[]>) {
  const [result, setResult] = useState<CollectionResult<T> | null>(null);
  const [revision, setRevision] = useState(0);
  const [mutating, setMutating] = useState(false);

  const mutationLock = useRef(false);

  const current = result?.key === readKey ? result : null;

  const data = current?.data ?? [];
  const loading = !!readKey && (current?.loading ?? true);
  const error = current?.error ?? null;
  const busy = loading || mutating;

  const refresh = useCallback(() => {
    setRevision((current) => current + 1);
  }, []);

  const { isReading } = useRealtimeRead(
    readKey,
    useCallback(() => {
      if (!readKey) return;

      let active = true;
      let reading = true;

      setResult({
        key: readKey,
        data: [],
        loading: true,
        error: null,
      });

      load()
        .then((data) => {
          if (!active) return;

          setResult({
            key: readKey,
            data,
            loading: false,
            error: null,
          });
        })
        .catch((error) => {
          if (!active) return;

          setResult({
            key: readKey,
            data: [],
            loading: false,
            error: getErrorMessage(error, "Could not load data"),
          });
        })
        .finally(() => {
          reading = false;
        });

      return {
        stop: () => {
          active = false;
        },
        isReading: () => reading,
      };
    }, [readKey, load, revision]),
    useCallback(() => !mutationLock.current, []),
  );

  async function mutate<R>(action: () => Promise<R>): Promise<R> {
    if (!readKey || busy || error || mutationLock.current || isReading()) throw new Error("Collection is not ready");

    mutationLock.current = true;
    setMutating(true);

    try {
      return await action();
    } finally {
      mutationLock.current = false;
      setMutating(false);
      refresh();
    }
  }

  return {
    data,
    loading,
    error,
    busy,
    mutating,
    refresh,
    mutate,
  };
}
