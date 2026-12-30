import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { ForwardIcon } from "@/icons";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type StatCardProps = {
  label: string;
  value: number;
  icon: ReactNode;
  color?: string;
  backgroundColor?: string;
  borderColor?: string;
  onPress?: () => void;
};

export default function StatCard({ label, value, icon, color, backgroundColor, borderColor, onPress }: StatCardProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const cardStyle = [
    sharedStyles.outlinedCard,
    styles.card,
    { backgroundColor: backgroundColor ?? colors.surface, borderColor: borderColor ?? colors.border },
  ];

  const content = (
    <>
      <View style={sharedStyles.rowBetween}>
        {icon}

        <Text style={[styles.value, { color: color ?? colors.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
          {value}
        </Text>
      </View>

      <View style={[sharedStyles.row, { justifyContent: "center", gap: 2 }]}>
        <Text style={[sharedStyles.caption, sharedStyles.centeredText, { flexShrink: 1 }]} numberOfLines={2}>
          {label}
        </Text>

        {onPress && <ForwardIcon width={12} height={12} color={colors.muted} />}
      </View>
    </>
  );

  return onPress ? (
    <Pressable style={({ pressed }) => [cardStyle, pressed && { opacity: 0.75 }]} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    <View style={cardStyle}>{content}</View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({
    card: { flex: 1, minWidth: 0, padding: spacing.sm, gap: spacing.xs },
    value: { ...sharedStyles.title, fontSize: 24, flex: 1, minWidth: 0, textAlign: "center", fontVariant: ["tabular-nums"] },
  }),
);
