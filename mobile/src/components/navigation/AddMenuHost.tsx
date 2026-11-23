
import { useRef, useState } from "react";
import type { ComponentRef, ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurTargetView, BlurView } from "expo-blur";

import AddMenu from "@/components/navigation/AddMenu";
import ExpandableMenu from "@/components/navigation/ExpandableMenu";

import { useMenu } from "@/context/MenuContext";

import { colors } from "@/theme/colors";

type AddMenuHostProps = {
  children: ReactNode;
  options: string[];
  enabledOptions: string[];
  onSelect: (option: string) => void;
};

export default function AddMenuHost({
  children,
  options,
  enabledOptions,
  onSelect,
}: AddMenuHostProps) {
  const insets = useSafeAreaInsets();

  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(24)).current;

  const [open, setOpen] = useState(false);

  const { actions } = useMenu();

  const usingScreenActions = actions.length > 0;

  const menuOptions = usingScreenActions ? actions.map((action) => action.label) : options;

  const menuEnabledOptions = usingScreenActions
    ? actions.filter((action) => action.enabled !== false).map((action) => action.label)
    : enabledOptions;

  function openMenu() {
    if (menuOptions.length === 0) return;

    fade.setValue(0);
    rise.setValue(24);
    setOpen(true);

    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.spring(rise, {
        toValue: 0,
        damping: 20,
        stiffness: 230,
        useNativeDriver: true,
      }),
    ]).start();
  }

  function closeMenu(onClosed?: () => void) {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }),
      Animated.timing(rise, {
        toValue: 18,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setOpen(false);
        onClosed?.();
      }
    });
  }

  function handleSelect(option: string) {
    const callback = usingScreenActions
      ? actions.find((action) => action.label === option)?.onPress
      : () => onSelect(option);

    closeMenu(callback);
  }

  return (
    <View style={{ flex: 1 }}>
      <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
        {children}
        <ExpandableMenu onAdd={openMenu} />
      </BlurTargetView>

      {open && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fade }]}>
            <BlurView
              blurTarget={blurTarget}
              blurMethod="dimezisBlurViewSdk31Plus"
              intensity={10}
              tint="dark"
              style={StyleSheet.absoluteFill}
            />

            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
          </Animated.View>

          <Pressable style={StyleSheet.absoluteFill} onPress={() => closeMenu()} />

          <Animated.View
            style={[
              styles.position,
              {
                bottom: Math.max(insets.bottom, 16) + 85,
                opacity: fade,
                transform: [{ translateY: rise }],
              },
            ]}
          >
            <AddMenu
              options={menuOptions}
              enabledOptions={menuEnabledOptions}
              onSelect={handleSelect}
            />
          </Animated.View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  position: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
});
