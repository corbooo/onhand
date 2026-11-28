import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, spacing } from "@/theme/tokens";

type ListProgressProps = {
  remaining: number;
  checked: number;
};

export default function ListProgress({ remaining, checked }: ListProgressProps) {
  const total = remaining + checked;
  const progress = total > 0 ? checked / total : 0;

  return (
    <View style={[sharedStyles.card, styles.card]}>
      <View style={sharedStyles.rowBetween}>
        <View>
          <Text style={[sharedStyles.title, styles.remaining]}>
            {remaining}
          </Text>
          <Text style={sharedStyles.itemTitle}>Remaining</Text>
        </View>

        <View style={styles.checked}>
          <Text style={sharedStyles.itemTitle}>
            {checked} of {total}
          </Text>
          <Text style={styles.caption}>Checked off</Text>
        </View>
      </View>

      <View style={styles.track}>
        <View
          style={[styles.fill, { width: `${progress * 100}%` }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  remaining: {
    fontSize: fontSize.display,
    color: colors.primary,
  },
  checked: {
    alignItems: "flex-end",
    gap: spacing.xs,
  },
  caption: {
    fontSize: fontSize.caption,
    color: colors.muted,
  },
  track: {
    height: 5,
    backgroundColor: colors.border,
    borderRadius: 3,
    overflow: "hidden",
  },
  fill: {
    height: "100%",
    backgroundColor: colors.secondary,
    borderRadius: 3,
  },
});