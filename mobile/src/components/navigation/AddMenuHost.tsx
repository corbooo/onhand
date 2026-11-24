import { useRef, useState } from "react";
import type { ComponentRef, ReactNode } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurTargetView, BlurView } from "expo-blur";

import AddMenu from "@/components/navigation/AddMenu";
import ExpandableMenu from "@/components/navigation/ExpandableMenu";

import { useMenu } from "@/context/MenuContext";

import { colors } from "@/theme/colors";
import { navigation, spacing } from "@/theme/tokens";

type AddMenuHostProps = {
  children: ReactNode;
};

export default function AddMenuHost({ children }: AddMenuHostProps) {
  const insets = useSafeAreaInsets();

  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(24)).current;

  const [open, setOpen] = useState(false);

  const { actions } = useMenu();

  function openMenu() {
    if (actions.length === 0) return;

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
                bottom:
                  Math.max(insets.bottom, navigation.bottomMargin) + navigation.height + spacing.lg,
                opacity: fade,
                transform: [{ translateY: rise }],
              },
            ]}
          >
            <AddMenu actions={actions} onSelect={(action) => closeMenu(action.onPress)} />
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
