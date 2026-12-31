import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useFocusEffect } from "expo-router";

export type MenuAction = { id: string; label: string; enabled?: boolean; onPress?: () => void; connectionCount?: number };

type ActiveMenu = { owner: symbol; actions: MenuAction[]; hideDock: boolean };

type MenuContextValue = {
  actions: MenuAction[];
  hideDock: boolean;
  register: (owner: symbol, actions: MenuAction[], hideDock: boolean) => void;
  unregister: (owner: symbol) => void;
};

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveMenu | null>(null);

  const register = useCallback((owner: symbol, actions: MenuAction[], hideDock: boolean) => {
    setActive({ owner, actions, hideDock });
  }, []);

  const unregister = useCallback((owner: symbol) => {
    setActive((current) => (current?.owner === owner ? null : current));
  }, []);

  return (
    <MenuContext.Provider value={{ actions: active?.actions ?? [], hideDock: active?.hideDock ?? false, register, unregister }}>
      {children}
    </MenuContext.Provider>
  );
}

export function useMenu() {
  const context = useContext(MenuContext);

  if (!context) {
    throw new Error("useMenu must be used inside MenuProvider");
  }

  return context;
}

export function useScreenActions(actions: MenuAction[], { hideDock = false }: { hideDock?: boolean } = {}) {
  const { register, unregister } = useMenu();

  const owner = useRef(Symbol("screen"));
  const focused = useRef(false);
  const latestActions = useRef(actions);

  useEffect(() => {
    latestActions.current = actions;
  }, [actions]);

  const buildMenuActions = useCallback(
    () =>
      latestActions.current.map((action) => ({
        ...action,
        enabled: action.enabled !== false && !!action.onPress,
        onPress: () => {
          if (!focused.current) return;

          const latest = latestActions.current.find((item) => item.id === action.id);

          if (latest && latest.enabled !== false) {
            latest.onPress?.();
          }
        },
      })),
    [],
  );

  const signature = JSON.stringify(
    actions.map(({ id, label, enabled, onPress, connectionCount }) => [id, label, enabled !== false && !!onPress, connectionCount]),
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      register(owner.current, buildMenuActions(), hideDock);

      return () => {
        focused.current = false;
        unregister(owner.current);
      };
    }, [register, unregister, buildMenuActions, hideDock]),
  );

  useEffect(() => {
    if (focused.current) {
      register(owner.current, buildMenuActions(), hideDock);
    }
  }, [signature, register, buildMenuActions, hideDock]);
}
