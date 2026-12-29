import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppState, Platform } from "react-native";

import { useAuth } from "@/context/AuthContext";

import { getSpaces } from "@/features/spaces/api";

import { cacheKeys, getCacheRevision, invalidateSpaceCache, reconcileSpaceCache } from "@/lib/cache";
import { startCachedRead, type CachedReadHandle } from "@/lib/cachedRead";
import { supabase } from "@/lib/supabase";

import type { ResourceType } from "@/types/resources";

type ChangeOperation = "INSERT" | "UPDATE" | "DELETE";

type ResourceChange = {
  type: ResourceType;
  resourceId: string;
  spaceId: string;
  operation: ChangeOperation;
  summaryChanged?: boolean;
  linkedListIds?: string[];
  linkedInventoryIds?: string[];
};

type SpaceChange = { type: "space"; spaceId: string; operation: ChangeOperation };

type InvitationChange = { type: "invitations"; spaceId: string; operation: ChangeOperation };

type SpaceScopedChange = ResourceChange | SpaceChange | InvitationChange;
export type RealtimeChange = SpaceScopedChange | { type: "pins" };

type ResyncEvent = { type: "resync" };

export type RealtimeEvent = RealtimeChange | ResyncEvent;

type ChangeListener = (change: RealtimeEvent) => void;

type RealtimeContextValue = { subscribe: (listener: ChangeListener) => () => void; notify: (change: RealtimeEvent) => void };

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

function isRealtimeChange(value: unknown): value is RealtimeChange {
  if (!value || typeof value !== "object") return false;

  if ("type" in value && value.type === "pins") return true;

  const change = value as Partial<SpaceScopedChange>;

  if (typeof change.spaceId !== "string" || (change.operation !== "INSERT" && change.operation !== "UPDATE" && change.operation !== "DELETE")) {
    return false;
  }

  if (change.type === "space" || change.type === "invitations") {
    return true;
  }

  return (
    (change.type === "list" || change.type === "inventory") &&
    typeof change.resourceId === "string" &&
    (change.summaryChanged === undefined || typeof change.summaryChanged === "boolean") &&
    (change.linkedListIds === undefined || (Array.isArray(change.linkedListIds) && change.linkedListIds.every((id) => typeof id === "string"))) &&
    (change.linkedInventoryIds === undefined ||
      (Array.isArray(change.linkedInventoryIds) && change.linkedInventoryIds.every((id) => typeof id === "string")))
  );
}

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;

  const [foreground, setForeground] = useState(AppState.currentState !== "background");

  const channelCleanup = useRef<Promise<unknown>>(Promise.resolve());
  const listeners = useRef(new Set<ChangeListener>());

  const subscribe = useCallback((listener: ChangeListener) => {
    listeners.current.add(listener);

    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  const notify = useCallback((change: RealtimeEvent) => {
    listeners.current.forEach((listener) => listener(change));
  }, []);

  useEffect(() => {
    if (Platform.OS === "web") return;

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        setForeground(false);
      } else if (state === "active") {
        setForeground(true);
      }
    });

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (!userId || !foreground) return;

    let active = true;
    let channel: ReturnType<typeof supabase.channel> | undefined;
    let membershipRead: CachedReadHandle | undefined;
    let checkingMembership = false;

    function checkMembership(userId: string) {
      membershipRead?.stop();
      checkingMembership = true;

      membershipRead = startCachedRead({
        userId,
        cacheKey: cacheKeys.spaces,
        cacheRevision: getCacheRevision(userId),
        load: getSpaces,
        isValid: Array.isArray,
        onState: () => {},
        onConfirmed: (spaces) => {
          reconcileSpaceCache(userId, spaces);
          checkingMembership = false;
        },
      });
    }

    async function connect(userId: string) {
      await channelCleanup.current;

      if (!active) return;

      await supabase.realtime.setAuth();

      if (!active) return;

      channel = supabase
        .channel(`onhand:user:${userId}`, { config: { private: true } })
        .on("broadcast", { event: "changed" }, ({ payload }) => {
          if (!active || !isRealtimeChange(payload)) return;

          if (payload.type === "space") {
            if (payload.operation === "DELETE") {
              invalidateSpaceCache(userId, payload.spaceId);
            }

            if (checkingMembership) {
              checkMembership(userId);
            }

            if (payload.operation === "DELETE") return;
          }

          notify(payload);
        })
        .subscribe((status, error) => {
          if (!active) return;

          console.log("Realtime status:", status, error);

          if (status === "SUBSCRIBED") {
            checkMembership(userId);

            notify({ type: "resync" });
          } else {
            membershipRead?.stop();
            checkingMembership = false;
          }
        });
    }

    void connect(userId).catch(console.error);

    return () => {
      active = false;
      membershipRead?.stop();

      if (channel) {
        channelCleanup.current = supabase.removeChannel(channel).catch(console.error);
      }
    };
  }, [userId, foreground, notify]);

  return <RealtimeContext.Provider value={{ subscribe, notify }}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);

  if (!context) {
    throw new Error("useRealtime must be used inside RealtimeProvider");
  }

  return context;
}
