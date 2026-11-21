import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Animated, Pressable, StyleSheet, View } from "react-native";
import { DraxProvider } from "react-native-drax";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurTargetView, BlurView } from "expo-blur";
import { Stack, usePathname, useRouter } from "expo-router";

import AddMenu from "@/components/navigation/AddMenu";
import ExpandableMenu from "@/components/navigation/ExpandableMenu";

import { AuthProvider } from "@/context/AuthContext";

import { colors } from "@/theme/colors";

export default function RootLayout() {
  const pathname = usePathname();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(24)).current;

  const [addOpen, setAddOpen] = useState(false);

  const isItemScreen = pathname.startsWith("/lists/") || pathname.startsWith("/inventories/");

  const options = isItemScreen
    ? ["Add Item"]
    : pathname.startsWith("/spaces/")
      ? ["New List", "New Inventory", "New Folder"]
      : pathname === "/spaces"
        ? ["New Space"]
        : ["Choose a Space"];

  function openAddMenu() {
    fade.setValue(0);
    rise.setValue(24);
    setAddOpen(true);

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

  function closeAddMenu(onClosed?: () => void) {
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
        setAddOpen(false);
        onClosed?.();
      }
    });
  }

  function handleAddOption(option: string) {
    if (option === "New List" && pathname.startsWith("/spaces/")) {
      closeAddMenu(() => {
        router.setParams({ create: "list" });
      });
    } else if (option === "Add Item" && isItemScreen) {
      closeAddMenu(() => {
        router.setParams({ create: "item" });
      });
    } else if (option === "New Inventory" && pathname.startsWith("/spaces")) {
      closeAddMenu(() => {
        router.setParams({ create: "inventory" });
      });
    }
  }

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <DraxProvider style={{ flex: 1, backgroundColor: colors.background }}>
        <AuthProvider>
          <View style={{ flex: 1 }}>
            <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
              <Stack
                screenOptions={{
                  headerStyle: { backgroundColor: colors.background },
                  headerTintColor: colors.text,
                }}
              >
                <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                <Stack.Screen name="lists/[listId]" />
              </Stack>

              <ExpandableMenu onAdd={openAddMenu} />
            </BlurTargetView>

            {addOpen && (
              <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { opacity: fade }]}
                >
                  <BlurView
                    blurTarget={blurTarget}
                    blurMethod="dimezisBlurViewSdk31Plus"
                    intensity={10}
                    tint="dark"
                    style={StyleSheet.absoluteFill}
                  />

                  <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.overlay }]} />
                </Animated.View>

                <Pressable style={StyleSheet.absoluteFill} onPress={() => closeAddMenu()} />

                <Animated.View
                  style={[
                    styles.addPosition,
                    {
                      bottom: Math.max(insets.bottom, 16) + 85,
                      opacity: fade,
                      transform: [{ translateY: rise }],
                    },
                  ]}
                >
                  <AddMenu
                    options={options}
                    enabledOptions={
                      pathname.startsWith("/spaces/")
                        ? ["New List", "New Inventory"]
                        : isItemScreen
                          ? ["Add Item"]
                          : []
                    }
                    onSelect={handleAddOption}
                  />
                </Animated.View>
              </View>
            )}
          </View>
        </AuthProvider>
      </DraxProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  addPosition: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
});
