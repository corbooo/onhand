import { useCallback, useEffect, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import { getSpaces } from "@/features/spaces/api";
import type { Space } from "@/features/spaces/api";

type SpacesResult = {
  userId: string;
  spaces: Space[];
  error: string | null;
};

export function useSpaces() {
  const { session, loading: authLoading } = useAuth();
  const userId = session?.user.id;

  const [result, setResult] = useState<SpacesResult | null>(null);

  useEffect(() => {
    setResult(null);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      if (authLoading || !userId) return;

      let active = true;

      getSpaces()
        .then((spaces) => {
          if (active) {
            setResult({ userId, spaces, error: null });
          }
        })
        .catch((error) => {
          if (active) {
            setResult({
              userId,
              spaces: [],
              error: error instanceof Error ? error.message : "Could not load spaces",
            });
          }
        });

      return () => {
        active = false;
      };
    }, [userId, authLoading]),
  );

  const current =
    !authLoading && userId && result?.userId === userId
      ? result
      : null;

  return {
    spaces: current?.spaces ?? [],
    loading: authLoading || (!!userId && current === null),
    error: current?.error ?? null,
    userId,
    authLoading,
  };
}