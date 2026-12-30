import { StyleSheet, Text, View } from "react-native";

import { CheckmarkIcon } from "@/icons";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ListProgressProps = { remaining: number; checked: number };

export default function ListProgress({ remaining, checked }: ListProgressProps) {
  const total = remaining + checked;
  const progress = total > 0 ? checked / total : 0;

  return (
    <View style={[sharedStyles.outlinedCard, styles.card]}>
      <View style={sharedStyles.rowBetween}>
        <View style={sharedStyles.rowSmall}>
          <Text style={styles.remaining}>{remaining}</Text>
          <Text style={sharedStyles.itemTitle}>remaining</Text>
        </View>

        <View style={[sharedStyles.row, styles.checked]}>
          <CheckmarkIcon width={16} height={16} color={colors.secondary} />
          <Text style={sharedStyles.caption}>
            {checked}/{total} checked
          </Text>
        </View>
      </View>

      <View style={styles.track}>
        <View style={[styles.fill, { width: `${progress * 100}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.md, gap: spacing.sm, backgroundColor: colors.listSurface, borderColor: colors.listBorder },
  checked: { gap: spacing.xs },
  remaining: { ...sharedStyles.title, fontSize: 24, color: colors.primary },
  track: { height: 6, backgroundColor: colors.listBorder, borderRadius: 3, overflow: "hidden" },
  fill: { height: "100%", backgroundColor: colors.secondary, borderRadius: 3 },
});
