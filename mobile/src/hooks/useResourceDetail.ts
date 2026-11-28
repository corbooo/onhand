import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

type ResourceResult<T> = {
  scope: string;
  data: T | null;
  error: string | null;
};

export function useResourceDetail<T>(
  resourceId: string | undefined,
  loadResource: (id: string) => Promise<T>,
) {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const scope = !authLoading && userId && resourceId ? `${userId}:${resourceId}` : null;

  const [result, setResult] = useState<ResourceResult<T> | null>(null);
  const [busy, setBusy] = useState(false);

  const requestVersion = useRef(0);
  const writing = useRef(false);

  const current = result?.scope === scope ? result : null;

  const data = current?.data ?? null;
  const error = current?.error ?? null;
  const loading = authLoading || (!!scope && current === null);

  useEffect(() => {
    setResult(null);
    setBusy(false);

    return () => {
      requestVersion.current++;
      writing.current = false;
    };
  }, [scope]);

  useFocusEffect(
    useCallback(() => {
      if (!scope || !resourceId || writing.current) return;

      let active = true;
      const version = ++requestVersion.current;

      loadResource(resourceId)
        .then((data) => {
          if (active && requestVersion.current === version) {
            setResult({ scope, data, error: null });
          }
        })
        .catch((error) => {
          if (active && requestVersion.current === version) {
            setResult({
              scope,
              data: null,
              error: error instanceof Error ? error.message : "Could not load resource",
            });
          }
        });

      return () => {
        active = false;
      };
    }, [scope, resourceId, loadResource]),
  );

  async function mutate(
    change: (current: T) => Promise<T>,
    optimistic?: T,
  ) {
    if (!data || !scope || writing.current) throw new Error("Resource is not ready");

    writing.current = true;
    const version = ++requestVersion.current;

    setBusy(true);

    try {
      if (optimistic !== undefined) {
        setResult({ scope, data: optimistic, error: null });
      }

      const updated = await change(data);

      if (requestVersion.current === version) {
        setResult({ scope, data: updated, error: null });
      }
    } catch (error) {
      if (optimistic !== undefined && requestVersion.current === version) {
        setResult({ scope, data, error: null });
      }

      throw error;
    } finally {
      if (requestVersion.current === version) {
        writing.current = false;
        setBusy(false);
      }
    }
  }

  return { data, loading, error, userId, busy, mutate };
}