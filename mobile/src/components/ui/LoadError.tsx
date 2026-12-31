import { Pressable, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";

import { SyncErrorIcon, SyncIcon } from "@/icons";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export default function LoadError({ error, retry }: { error: string; retry: () => void }) {
  const { colors, sharedStyles } = useTheme();
  const network = /^(failed to fetch|network request failed|load failed)$/i.test(error);
  return (
    <Animated.View
      entering={FadeIn.duration(160)}
      style={[sharedStyles.outlinedCard, { gap: spacing.md, marginVertical: spacing.md, maxWidth: 480, width: "100%", alignSelf: "center" }]}
    >
      <View style={sharedStyles.rowMedium}>
        <SyncErrorIcon width={34} height={34} color={colors.danger} />
        <View style={sharedStyles.itemDetails}>
          <Text style={sharedStyles.sectionTitle}>Couldn’t load data</Text>
          <Text style={sharedStyles.subtitle}>{network ? "Check your connection and try again." : error}</Text>
        </View>
      </View>
      <Pressable
        onPress={retry}
        style={({ pressed }) => [sharedStyles.button, sharedStyles.rowSmall, { backgroundColor: colors.spaceSurface, opacity: pressed ? 0.65 : 1 }]}
      >
        <SyncIcon width={20} height={20} color={colors.secondary} />
        <Text style={sharedStyles.actionText}>Try again</Text>
      </Pressable>
    </Animated.View>
  );
}
