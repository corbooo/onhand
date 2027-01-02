import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { BackHandler, Pressable, StyleSheet, View } from "react-native";
import { BlurTargetView, BlurView } from "expo-blur";
import { usePathname } from "expo-router";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import AddMenu from "@/components/navigation/AddMenu";
import ExpandableMenu from "@/components/navigation/ExpandableMenu";
import { useMenu, type MenuAction } from "@/context/MenuContext";
import { usePreferences } from "@/context/PreferencesContext";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { navigation, spacing } from "@/theme/tokens";

export default function AddMenuHost({ children }: { children: ReactNode }) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  const { mode } = usePreferences();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { actions, hideDock } = useMenu();

  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const [menuPath, setMenuPath] = useState<string | null>(null);

  const addActions = actions.filter((action) => action.connectionCount === undefined);
  const connection = actions.find((action) => action.connectionCount !== undefined);
  const addEnabled = addActions.some((action) => action.enabled !== false && !!action.onPress);

  const open = menuPath === pathname && addEnabled && !hideDock;

  const dockBottom = Math.max(insets.bottom, navigation.bottomMargin);

  useEffect(() => {
    setMenuPath((current) => (current === pathname && addEnabled && !hideDock ? current : null));
  }, [pathname, addEnabled, hideDock]);

  useEffect(() => {
    if (!open) return;

    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setMenuPath(null);
      return true;
    });

    return () => subscription.remove();
  }, [open]);

  function openMenu() {
    if (!addEnabled) return;

    if (addActions.length == 1) {
      addActions[0].onPress?.();
      return;
    }

    setMenuPath(pathname);
  }

  function closeMenu() {
    setMenuPath(null);
  }

  function selectAction(action: MenuAction) {
    if (!open || action.enabled === false || !action.onPress) return;

    closeMenu();
    action.onPress();
  }

  return (
    <View style={sharedStyles.flexOne}>
      <BlurTargetView ref={blurTarget} style={sharedStyles.flexOne}>
        {children}
      </BlurTargetView>

      {!hideDock && <ExpandableMenu onAdd={openMenu} addEnabled={addEnabled} connection={connection} blurTarget={blurTarget} />}

      {open && (
        <View style={StyleSheet.absoluteFill}>
          <Animated.View entering={FadeIn.duration(180)} pointerEvents="none" style={StyleSheet.absoluteFill}>
            <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={10} tint={mode} style={StyleSheet.absoluteFill} />

            <View style={styles.overlay} />
          </Animated.View>

          <Pressable style={StyleSheet.absoluteFill} onPress={closeMenu} />

          <Animated.View entering={FadeIn.duration(135)} style={[styles.position, { bottom: dockBottom + navigation.height + spacing.lg }]}>
            <AddMenu actions={addActions} onSelect={selectAction} />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const useStyles = createThemedStyles(({ colors }) =>
  StyleSheet.create({
    overlay: { ...StyleSheet.absoluteFill, backgroundColor: colors.overlay },
    position: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  }),
);
