import { Pressable, StyleSheet, Text, View } from "react-native";

import { ForwardIcon, LinkIcon } from "@/icons";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, spacing } from "@/theme/tokens";

type LinkedResourceCardProps = { label: string; name: string; onPress?: () => void };

export default function LinkedResourceCard({ label, name, onPress }: LinkedResourceCardProps) {
  return (
    <View style={[sharedStyles.card, sharedStyles.row, styles.card]}>
      <Pressable style={styles.link} onPress={onPress} disabled={!onPress}>
        <LinkIcon width={18} height={18} color={colors.secondary} />

        <Text style={sharedStyles.caption}>{label}</Text>

        <Text style={[sharedStyles.actionText, styles.name]} numberOfLines={1}>
          {name}
        </Text>

        <ForwardIcon width={14} height={14} color={colors.secondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, paddingVertical: spacing.sm, minHeight: layout.touchTarget },
  link: { ...sharedStyles.row, flex: 1, gap: spacing.sm, minHeight: layout.touchTarget },
  name: { flex: 1, textAlign: "right" },
});
