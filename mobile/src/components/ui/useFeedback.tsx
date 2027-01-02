import { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTheme } from "@/theme/styles";
import { navigation, radius, spacing } from "@/theme/tokens";

export function useFeedback() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const [notice, setNotice] = useState<{ message: string } | null>(null);

  function notify(message: string) {
    setNotice({ message });
  }

  useEffect(() => {
    if (!notice) return;

    const timer = setTimeout(() => {
      setNotice(null);
    }, 3000);

    return () => clearTimeout(timer);
  }, [notice]);

  const bottom = Math.max(insets.bottom, navigation.bottomMargin) + navigation.height + spacing.sm;

  const feedback = notice && (
    <View pointerEvents="none" style={{ position: "absolute", bottom, left: spacing.md, right: spacing.md, alignItems: "center" }}>
      <Text
        style={{
          backgroundColor: colors.text,
          color: colors.background,
          paddingVertical: spacing.sm,
          paddingHorizontal: spacing.md,
          borderRadius: radius.lg,
          fontSize: 15,
          fontWeight: "600",
          textAlign: "center",
        }}
      >
        {notice.message}
      </Text>
    </View>
  );

  return { notify, feedback };
}
