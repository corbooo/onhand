import { useCallback, useState, type ComponentRef } from "react";
import { BackHandler, Keyboard, type ScrollView } from "react-native";
import type { AnimatedRef } from "react-native-reanimated";
import { useFocusEffect } from "expo-router";

export function useResourceSearch(scrollRef: AnimatedRef<ScrollView>) {
  const [searchOpen, setSearchOpen] = useState(false);

  const scrollToTop = useCallback(() => {
    const view = scrollRef.current as unknown as ComponentRef<typeof ScrollView> | null;

    view?.scrollTo({ y: 0, animated: false });
  }, [scrollRef]);

  const closeSearch = useCallback(() => {
    Keyboard.dismiss();
    setSearchOpen(false);
    scrollToTop();
  }, [scrollToTop]);

  function toggleSearch() {
    if (searchOpen) {
      closeSearch();
      return;
    }

    scrollToTop();
    setSearchOpen(true);
  }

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

  return { searchOpen, toggleSearch, closeSearch };
}
