import { Pressable, StyleSheet } from "react-native";
import { useRouter } from "expo-router";

import { BackIcon } from "@/icons";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

export default function SpaceBackButton({ spaceId }: { spaceId?: string }) {
  const router = useRouter();

  function goBack() {
    if (spaceId) {
      router.dismissTo({
        pathname: "/spaces/[spaceId]",
        params: { spaceId },
      });
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/spaces");
    }
  }

  return (
    <Pressable style={styles.button} onPress={goBack}>
      <BackIcon width={20} height={20} color={colors.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    ...sharedStyles.iconTarget,
    alignItems: "flex-start",
  },
});
