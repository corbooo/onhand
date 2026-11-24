import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import ForwardIcon from "@/assets/icons/forward.svg";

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
    <Pressable style={styles.button} onPress={goBack}>
      <View style={{ transform: [{ rotate: "180deg" }] }}>
        <ForwardIcon width={20} height={20} color={colors.muted} />
      </View>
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
