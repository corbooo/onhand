import { useCallback } from "react";
import { AppState } from "react-native";
import { useFocusEffect } from "expo-router";

type FocusEffect = () => void | (() => void);

export function useForegroundFocusEffect(effect: FocusEffect) {
    useFocusEffect(
        useCallback(() => {
            let previousState = AppState.currentState;
            let cleanup = effect();

            function stop() {
                if (typeof cleanup === "function") {
                    cleanup();
                }

                cleanup = undefined;
            }

            const subscription = AppState.addEventListener(
                "change",
                (state) => {
                    if (state === "background") {
                        stop();
                    } else if (state === "active" && previousState !== "active") {
                        stop();
                        cleanup = effect();
                    }

                    previousState = state;
                },
            );

            return () => {
                stop();
                subscription.remove();
            };
        }, [effect]),
    );
}