import { useEffect, useRef, useState } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";

import AddIcon from "@/assets/icons/add.svg";
import HomeIcon from "@/assets/icons/home.svg";
import MenuIcon from "@/assets/icons/menu.svg";
import SettingsIcon from "@/assets/icons/settings.svg";
import SpacesIcon from "@/assets/icons/spaces.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { navigation, spacing } from "@/theme/tokens";

type ExpandableMenuProps = {
  onAdd: () => void;
  addEnabled: boolean;
};

const BUTTON_SIZE = navigation.buttonSize;
const ADD_WIDTH = 88;

const destinations = [
  { id: "home", label: "Home", path: "/", Icon: HomeIcon, color: colors.primary },
  { id: "spaces", label: "Spaces", path: "/spaces", Icon: SpacesIcon, color: colors.secondary },
  { id: "settings", label: "Settings", path: "/settings", Icon: SettingsIcon, color: colors.text },
] as const;

export default function ExpandableMenu({ onAdd, addEnabled }: ExpandableMenuProps) {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const progress = useRef(new Animated.Value(0)).current;

  const [expanded, setExpanded] = useState(false);

  const current = destinations.find((destination) => destination.path === pathname);
  const showAdd =
    pathname === "/spaces" ||
    pathname.startsWith("/spaces/") ||
    pathname.startsWith("/lists/") ||
    pathname.startsWith("/inventories/");

  const navigationWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [current ? BUTTON_SIZE : 0, destinations.length * BUTTON_SIZE],
  });

  const inactiveOpacity = progress.interpolate({
    inputRange: [0, 0.3, 1],
    outputRange: [0, 0, 1],
  });

  useEffect(() => {
    setExpanded(false);
  }, [pathname]);

  useEffect(() => {
    const animation = Animated.spring(progress, {
      toValue: expanded ? 1 : 0,
      stiffness: 220,
      damping: 24,
      mass: 1,
      useNativeDriver: false,
    });

    animation.start();

    return () => animation.stop();
  }, [expanded, progress]);

  if (pathname === "/sign-in" || pathname.startsWith("/auth/")) {
    return null;
  }

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { bottom: Math.max(insets.bottom, navigation.bottomMargin) }]}
    >
      <View style={styles.dock}>
        <View style={styles.menu}>
          <Animated.View style={[styles.navigation, { width: navigationWidth }]}>
            {destinations.map((destination, index) => {
              const Icon = destination.Icon;
              const active = current?.id === destination.id;

              const translateX = active
                ? progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, index * BUTTON_SIZE],
                  })
                : index * BUTTON_SIZE;

              return (
                <Animated.View
                  key={destination.id}
                  pointerEvents={expanded || active ? "auto" : "none"}
                  style={[
                    styles.navigationItem,
                    { opacity: active ? 1 : inactiveOpacity, transform: [{ translateX }] },
                  ]}
                >
                  <Pressable
                    style={styles.button}
                    onPress={() => {
                      if (!expanded) {
                        setExpanded(true);
                        return;
                      }

                      setExpanded(false);

                      if (!active) router.navigate(destination.path);
                    }}
                  >
                    <Icon width={23} height={23} color={active ? destination.color : colors.muted} />
                  </Pressable>
                </Animated.View>
              );
            })}
          </Animated.View>

          <Pressable style={styles.button} onPress={() => setExpanded((value) => !value)}>
            <MenuIcon width={23} height={23} color={colors.text} />
          </Pressable>
        </View>

        {showAdd && (
          <Pressable
            style={[styles.addBubble, !addEnabled && sharedStyles.disabled]}
            disabled={!addEnabled}
            onPress={() => {
              setExpanded(false);
              onAdd();
            }}
          >
            <AddIcon width={28} height={28} color={colors.onPrimary} />
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  menu: {
    ...sharedStyles.row,
    ...sharedStyles.outline,
    padding: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: navigation.height / 2,
    overflow: "hidden",
  },
  navigation: {
    height: BUTTON_SIZE,
    overflow: "hidden",
  },
  navigationItem: {
    position: "absolute",
    left: 0,
    top: 0,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
  },
  button: {
    ...sharedStyles.center,
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
  },
  dock: {
    ...sharedStyles.row,
    gap: spacing.sm,
  },
  addBubble: {
    ...sharedStyles.center,
    width: ADD_WIDTH,
    height: navigation.height,
    borderRadius: navigation.height / 2,
    backgroundColor: colors.primary,
  },
});
