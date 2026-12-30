import { StyleSheet, Text, View } from "react-native";

import Animated, { useAnimatedStyle, withTiming } from "react-native-reanimated";
import { CheckmarkIcon } from "@/icons";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ListProgressProps = { accent: { color: string; backgroundColor: string; borderColor: string }; remaining: number; checked: number };

export default function ListProgress({ accent, remaining, checked }: ListProgressProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const total = remaining + checked;
  const progress = total > 0 ? checked / total : 0;

  const fillStyle = useAnimatedStyle(() => ({ transform: [{ scaleX: withTiming(progress, { duration: 180 }) }] }));

  return (
    <View style={[sharedStyles.outlinedCard, styles.card, { backgroundColor: accent.backgroundColor, borderColor: accent.borderColor }]}>
      <View style={[sharedStyles.rowBetween, { flexWrap: "wrap", gap: spacing.xs }]}>
        <View style={sharedStyles.rowSmall}>
          <Text style={[styles.remaining, { color: accent.color }]}>{remaining}</Text>
          <Text style={sharedStyles.itemTitle}>remaining</Text>
        </View>

        <View style={[sharedStyles.row, styles.checked]}>
          <CheckmarkIcon width={16} height={16} color={colors.secondary} />
          <Text style={sharedStyles.caption}>
            {checked}/{total} checked
          </Text>
        </View>
      </View>

      <View style={[styles.track, { backgroundColor: accent.borderColor }]}>
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    card: { padding: spacing.md, gap: spacing.sm },
    checked: { gap: spacing.xs },
    remaining: { ...sharedStyles.title, fontSize: 24 },
    track: { height: 6, borderRadius: 3, overflow: "hidden" },
    fill: { transformOrigin: "left center", height: "100%", backgroundColor: colors.secondary, borderRadius: 3 },
  }),
);
