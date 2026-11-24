import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";

import { useAuth } from "@/context/AuthContext";

import { getSpaces } from "@/features/spaces/api";
import type { Space } from "@/features/spaces/api";

export function useSpaces() {
  const { session, loading: authLoading } = useAuth();

  const [spaces, setSpaces] = useState<Space[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const userId = session?.user.id;

  useFocusEffect(
    useCallback(() => {
      let active = true;

      setSpaces([]);
      setError(null);

      if (authLoading || !userId) {
        setLoading(authLoading);
        return;
      }

      setLoading(true);

      getSpaces()
        .then((data) => {
          if (active) setSpaces(data);
        })
        .catch((error) => {
          if (active) {
            setError(error instanceof Error ? error.message : "Could not load spaces");
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [userId, authLoading]),
  );

  return { spaces, loading, error, userId, authLoading };
}
