import { useRef, useState } from "react";
import type { ComponentRef } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BlurTargetView, BlurView } from "expo-blur";
import { Stack, usePathname } from "expo-router";

import ExpandableMenu from "@/components/ExpandableMenu";
import { AuthProvider } from "@/context/AuthContext";
import { colors } from "@/theme/colors";

export default function RootLayout() {
  const [createOpen, setCreateOpen] = useState(false);
  const blurTarget = useRef<ComponentRef<typeof View>>(null);
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const fade = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(24)).current;

  const options = pathname.startsWith("/lists/")
    ? ["Add Item"]
    : pathname.startsWith("/spaces/")
      ? ["New List", "New Inventory", "New Folder"]
      : pathname === "/spaces"
        ? ["New Space"]
        : ["Choose a Space"];

  function openCreateMenu() {
    fade.setValue(0);
    rise.setValue(24);
    setCreateOpen(true);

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

  function closeCreateMenu() {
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
      if (finished) setCreateOpen(false);
    });
  }

  return (
    <AuthProvider>
      <View style={{ flex: 1 }}>
        <BlurTargetView ref={blurTarget} style={{ flex: 1 }}>
          <Stack screenOptions={{headerStyle: { backgroundColor: colors.background }, headerTintColor: colors.text}}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="lists/[listId]" />
          </Stack>

          <ExpandableMenu onCreate={openCreateMenu} />
        </BlurTargetView>

        {createOpen && (
          <View style={StyleSheet.absoluteFill}>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: fade }]}>
              <BlurView blurTarget={blurTarget} blurMethod="dimezisBlurViewSdk31Plus" intensity={10} tint="dark" pointerEvents="none" style={StyleSheet.absoluteFill}/>

              <Pressable style={[StyleSheet.absoluteFill,{ backgroundColor: colors.overlay },]} onPress={closeCreateMenu} />
            </Animated.View>

            <Animated.View style={[styles.createPanel,{bottom: Math.max(insets.bottom, 16) + 85, opacity: fade, transform: [{ translateY: rise }],},]}>
              <Text style={styles.createTitle}>Create</Text>

              {options.map((option) => (
                <View key={option} style={styles.createOption}>
                  <Text style={styles.createOptionText}>{option}</Text>
                </View>
              ))}
            </Animated.View>
          </View>
        )}
      </View>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  createPanel: {
    position: "absolute",
    left: 24,
    right: 24,
    padding: 20,
    gap: 12,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 20,
  },
  createTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 4,
  },
  createOption: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
    createOptionText: {
    color: colors.text,
    fontSize: 14,
  },
});