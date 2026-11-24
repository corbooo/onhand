import { Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import BackIcon from "@/assets/icons/back.svg";

import { colors } from "@/theme/colors";
import { layout } from "@/theme/tokens";

export default function SpaceBackButton() {
  const router = useRouter();

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/spaces");
    }
  }

  return (
    <Pressable
      style={styles.button}
      onPress={goBack}
      accessibilityRole="button"
      accessibilityLabel="Go back"
    >
      <BackIcon width={20} height={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: "flex-start",
    justifyContent: "center",
  },
});
