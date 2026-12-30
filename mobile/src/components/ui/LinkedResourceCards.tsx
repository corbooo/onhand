import { Pressable, StyleSheet, Text, View } from "react-native";

import { LinkIcon } from "@/icons";
import type { ResourceSummary } from "@/types/resources";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

type LinkedResourceCardsProps = { resources: ResourceSummary[]; onPress: (id: string) => void };

export default function LinkedResourceCards({ resources, onPress }: LinkedResourceCardsProps) {
  if (resources.length === 0) return null;

  const rows: ResourceSummary[][] = [];

  for (let i = 0; i < resources.length; i += 4) {
    rows.push(resources.slice(i, i + 4));
  }

  return (
    <View style={sharedStyles.section}>
      {rows.map((row) => (
        <View key={row[0].id} style={styles.row}>
          {row.map((resource) => (
            <Pressable
              key={resource.id}
              style={({ pressed }) => [styles.card, row.length > 2 && styles.compact, pressed && { opacity: 0.7 }]}
              onPress={() => onPress(resource.id)}
            >
              <LinkIcon width={18} height={18} color={colors.secondary} />

              <Text style={styles.name} numberOfLines={2}>
                {resource.name}
              </Text>
            </Pressable>
          ))}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: spacing.sm },
  card: {
    ...sharedStyles.card,
    ...sharedStyles.row,
    ...sharedStyles.center,
    ...sharedStyles.outline,
    backgroundColor: colors.spaceSurface,
    borderColor: colors.spaceBorder,
    flex: 1,
    minWidth: 0,
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  compact: { flexDirection: "column" },
  name: { ...sharedStyles.actionText, fontSize: 14, flexShrink: 1, textAlign: "center" },
});
