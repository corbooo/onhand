import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useFocusEffect } from "expo-router";

export type MenuAction = {
  id: string;
  label: string;
  enabled?: boolean;
  onPress?: () => void;
};

type ActiveMenu = {
  owner: symbol;
  actions: MenuAction[];
};

type MenuContextValue = {
  actions: MenuAction[];
  register: (owner: symbol, actions: MenuAction[]) => void;
  unregister: (owner: symbol) => void;
};

const MenuContext = createContext<MenuContextValue | null>(null);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveMenu | null>(null);

  const register = useCallback((owner: symbol, actions: MenuAction[]) => {
    setActive({ owner, actions });
  }, []);

  const unregister = useCallback((owner: symbol) => {
    setActive((current) => (current?.owner === owner ? null : current));
  }, []);

  return (
    <MenuContext.Provider value={{ actions: active?.actions ?? [], register, unregister }}>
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

export function useScreenActions(actions: MenuAction[]) {
  const { register, unregister } = useMenu();

  const owner = useRef(Symbol("screen"));
  const focused = useRef(false);
  const latestActions = useRef(actions);

  useEffect(() => {
    latestActions.current = actions;
  }, [actions]);

  const buildMenuActions = useCallback(
    () =>
      latestActions.current.map(({ id, label, enabled, onPress }) => ({
        id,
        label,
        enabled: enabled !== false && !!onPress,
        onPress: () => {
          if (!focused.current) return;

          const action = latestActions.current.find((action) => action.id === id);

          if (action && action.enabled !== false) {
            action.onPress?.();
          }
        },
      })),
    [],
  );

  const signature = JSON.stringify(
    actions.map(({ id, label, enabled, onPress }) => [id, label, enabled !== false && !!onPress]),
  );

  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      register(owner.current, buildMenuActions());

      return () => {
        focused.current = false;
        unregister(owner.current);
      };
    }, [register, unregister, buildMenuActions]),
  );

  useEffect(() => {
    if (focused.current) {
      register(owner.current, buildMenuActions());
    }
  }, [signature, register, buildMenuActions]);
}
