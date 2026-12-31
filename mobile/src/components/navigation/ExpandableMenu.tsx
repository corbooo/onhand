import { useEffect, useRef, useState, type ComponentRef, type RefObject } from "react";
import { Animated, BackHandler, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname, useRouter } from "expo-router";
import { BlurView } from "expo-blur";
import Reanimated, { FadeIn, FadeOut } from "react-native-reanimated";

import { AddIcon, CloseIcon, HomeIcon, LinkIcon, MenuIcon, SettingsIcon, SpacesIcon } from "@/icons";

import { MenuAction } from "@/context/MenuContext";
import { usePreferences } from "@/context/PreferencesContext";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { navigation, radius, spacing } from "@/theme/tokens";

type ExpandableMenuProps = {
  onAdd: () => void;
  addEnabled: boolean;
  connection?: MenuAction;
  blurTarget: RefObject<ComponentRef<typeof View> | null>;
};

const BUTTON_SIZE = navigation.buttonSize;
const ADD_WIDTH = 88;

const destinations = [
  { id: "home", label: "Home", path: "/", Icon: HomeIcon, color: "primary" },
  { id: "spaces", label: "Spaces", path: "/spaces", Icon: SpacesIcon, color: "secondary" },
  { id: "settings", label: "Settings", path: "/settings", Icon: SettingsIcon, color: "text" },
] as const;

export default function ExpandableMenu({ onAdd, addEnabled, connection, blurTarget }: ExpandableMenuProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();
  const { mode } = usePreferences();

  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const progress = useRef(new Animated.Value(0)).current;

  const [expanded, setExpanded] = useState(false);

  const current = destinations.find((destination) => destination.path === pathname);

  const showConnections = pathname.startsWith("/lists/") || pathname.startsWith("/inventories/");
  const showAdd = /^\/spaces\/[^/]+$/.test(pathname) || showConnections;
  const connectionCount = connection?.connectionCount ?? 0;
  const connected = connectionCount > 0;
  const connectionEnabled = connection?.enabled !== false && !!connection?.onPress;

  useEffect(() => {
    setExpanded(false);
  }, [pathname]);

  useEffect(() => {
    const animation = Animated.timing(progress, {
      toValue: expanded ? 1 : 0,
      duration: expanded ? 180 : 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: Platform.OS !== "web",
    });

    animation.start();

    return () => animation.stop();
  }, [expanded, progress]);

  const translateY = progress.interpolate({ inputRange: [0, 1], outputRange: [12, 0] });

  useEffect(() => {
    if (!expanded) return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setExpanded(false);
      return true;
    });

    return () => subscription.remove();
  }, [expanded]);

  if (pathname === "/sign-in" || pathname.startsWith("/auth/")) {
    return null;
  }

  const addButton = (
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
  );

  return (
    <>
      {expanded && (
        <>
          <Reanimated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(140)} pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={8} tint={mode} style={StyleSheet.absoluteFill} />
            <View style={styles.backdrop} />
          </Reanimated.View>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setExpanded(false)} />
        </>
      )}

      <View pointerEvents="box-none" style={[styles.container, { bottom: Math.max(insets.bottom, navigation.bottomMargin) }]}>
        <Animated.View pointerEvents={expanded ? "auto" : "none"} style={[styles.navigation, { opacity: progress, transform: [{ translateY }] }]}>
          {destinations.map((destination) => {
            const Icon = destination.Icon;
            const active = current?.id === destination.id;
            const color = active ? colors[destination.color] : colors.muted;

            return (
              <Pressable
                key={destination.id}
                style={[styles.destination, active && styles.activeDestination]}
                onPress={() => {
                  setExpanded(false);

                  if (!active) router.navigate(destination.path);
                }}
              >
                <Icon width={23} height={23} color={color} />

                <Text style={[styles.destinationLabel, { color }]}>{destination.label}</Text>
              </Pressable>
            );
          })}
        </Animated.View>

        <View style={styles.dock}>
          <Pressable style={styles.menu} onPress={() => setExpanded((value) => !value)}>
            {current && (
              <View style={styles.button}>
                <current.Icon width={23} height={23} color={colors[current.color]} />
              </View>
            )}

            <View style={styles.button}>
              {expanded ? <CloseIcon width={23} height={23} color={colors.secondary} /> : <MenuIcon width={23} height={23} color={colors.text} />}
            </View>
          </Pressable>

          {showAdd && addButton}

          {showConnections && (
            <Pressable
              disabled={!connectionEnabled}
              style={[styles.connectionBubble, connected && styles.connectedBubble, !connectionEnabled && sharedStyles.disabled]}
              onPress={() => {
                setExpanded(false);
                connection?.onPress?.();
              }}
            >
              <LinkIcon width={22} height={22} color={connected ? colors.onPrimary : colors.secondary} />

              {connected && <Text style={styles.connectionCount}>{connectionCount > 99 ? "99+" : connectionCount}</Text>}
            </Pressable>
          )}
        </View>
      </View>
    </>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay, opacity: 0.3 },
    container: { position: "absolute", left: 0, right: 0, alignItems: "center", gap: spacing.sm },
    menu: {
      ...sharedStyles.row,
      ...sharedStyles.outline,
      padding: spacing.xs,
      backgroundColor: colors.surface,
      borderRadius: navigation.height / 2,
      overflow: "hidden",
    },
    navigation: {
      ...sharedStyles.row,
      ...sharedStyles.outline,
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      padding: spacing.xs,
      gap: spacing.xs,
    },
    button: { ...sharedStyles.center, width: BUTTON_SIZE, height: BUTTON_SIZE },
    dock: { ...sharedStyles.row, gap: spacing.sm },
    addBubble: {
      ...sharedStyles.center,
      width: ADD_WIDTH,
      height: navigation.height,
      borderRadius: navigation.height / 2,
      backgroundColor: colors.primary,
    },
    connectionBubble: {
      ...sharedStyles.row,
      ...sharedStyles.outline,
      justifyContent: "center",
      width: navigation.height,
      height: navigation.height,
      borderRadius: navigation.height / 2,
      backgroundColor: colors.surface,
      gap: spacing.xs,
    },
    connectedBubble: { backgroundColor: colors.secondary, borderColor: colors.secondary },
    connectionCount: { ...sharedStyles.itemTitle, color: colors.onPrimary, fontSize: 14 },
    destination: { ...sharedStyles.center, width: 80, height: 64, borderRadius: radius.sm, gap: spacing.xs },
    activeDestination: { backgroundColor: colors.selection },
    destinationLabel: { fontSize: 12, fontWeight: "600" },
  }),
);
