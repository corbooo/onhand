import { useCallback, useState } from "react";
import { BackHandler, Keyboard } from "react-native";
import { useFocusEffect } from "expo-router";

export function useResourceSearch(resetScroll: () => void) {
  const [searchOpen, setSearchOpen] = useState(false);

  function openSearch() {
    resetScroll();
    setSearchOpen(true);
  }

  const closeSearch = useCallback(() => {
    Keyboard.dismiss();
    setSearchOpen(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!searchOpen) return;

      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        closeSearch();
        return true;
      });

      return () => subscription.remove();
    }, [searchOpen, closeSearch]),
  );

  return { searchOpen, openSearch, closeSearch };
}
