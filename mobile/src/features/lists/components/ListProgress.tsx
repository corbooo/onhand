import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ListProgressProps = { remaining: number; checked: number };

export default function ListProgress({ remaining, checked }: ListProgressProps) {
  const total = remaining + checked;
  const progress = total > 0 ? checked / total : 0;

  return (
    <View style={[sharedStyles.card, styles.card]}>
      <View style={sharedStyles.rowBetween}>
        <View style={sharedStyles.rowSmall}>
          <Text style={styles.remaining}>{remaining}</Text>
          <Text style={sharedStyles.itemTitle}>remaining</Text>
        </View>

        <Text style={sharedStyles.caption}>
          {checked}/{total} checked
        </Text>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: 12, gap: spacing.sm },
  remaining: { ...sharedStyles.title, fontSize: 24, color: colors.primary },
  track: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: colors.secondary, borderRadius: 2 },
});
