import { useCallback, useEffect } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

type FocusEffect = () => void | (() => void);

function useForegroundCallback(effect: FocusEffect) {
  return useCallback(() => {
    let previousState = AppState.currentState;
    let cleanup = AppState.currentState === "background" ? undefined : effect();

    function stop() {
      if (typeof cleanup === "function") {
        cleanup();
      }

      cleanup = undefined;
    }

    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        stop();
      } else if (state === "active" && previousState !== "active") {
        stop();
        cleanup = effect();
      }

      previousState = state;
    });

    return () => {
      stop();
      subscription.remove();
    };
  }, [effect]);
}

export function useForegroundFocusEffect(effect: FocusEffect) {
  useFocusEffect(useForegroundCallback(effect));
}

export function useForegroundEffect(effect: FocusEffect) {
  const callback = useForegroundCallback(effect);
  useEffect(callback, [callback]);
}
