import { createContext, useCallback, useContext, useEffect, useRef } from "react";
import type { ReactNode } from "react";

import { useAuth } from "@/context/AuthContext";
import { supabase } from "@/lib/supabase";

import type { ResourceType } from "@/types/resources";

export type ResourceChange = {
  type: ResourceType;
  resourceId: string;
  spaceId: string;
  operation: "INSERT" | "UPDATE" | "DELETE";
};

type ChangeListener = (change: ResourceChange) => void;

type RealtimeContextValue = {
  subscribe: (listener: ChangeListener) => () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

function isResourceChange(value: unknown): value is ResourceChange {
  if (!value || typeof value !== "object") return false;

  const change = value as Partial<ResourceChange>;

  return (
    (change.type === "list" || change.type === "inventory") &&
    typeof change.resourceId === "string" &&
    typeof change.spaceId === "string" &&
    (change.operation === "INSERT" || change.operation === "UPDATE" || change.operation === "DELETE")
  );
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;

  const listeners = useRef(new Set<ChangeListener>());

  const subscribe = useCallback((listener: ChangeListener) => {
    listeners.current.add(listener);

    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    if (!userId) return;

    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;

    async function connect() {
      await supabase.realtime.setAuth();

      if (!active) return;

      channel = supabase
        .channel(`onhand:user:${userId}`, {
          config: { private: true },
        })
        .on("broadcast", { event: "changed" }, ({ payload }) => {
          if (!active || !isResourceChange(payload)) return;

          listeners.current.forEach((listener) => listener(payload));
        })
        .subscribe((status, error) => {
          if (active) {
            console.log("Realtime status:", status, error);
          }
        });
    }

    void connect().catch(console.error);

    return () => {
      active = false;

      if (channel) {
        void supabase.removeChannel(channel);
      }
    };
  }, [userId]);

  return <RealtimeContext.Provider value={{ subscribe }}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);

  if (!context) {
    throw new Error("useRealtime must be used inside RealtimeProvider");
  }

  return context;
}
