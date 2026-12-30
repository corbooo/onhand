import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { StyleProp, TextStyle, ViewStyle } from "react-native";
import Animated, { FadeIn, useAnimatedStyle, withTiming } from "react-native-reanimated";

import { ForwardIcon } from "@/icons";

import { useTheme } from "@/theme/styles";
import { fontSize, layout, spacing } from "@/theme/tokens";

type CollapsibleSectionProps = {
  title: string;
  defaultExpanded?: boolean;
  count?: number;
  titleStyle?: StyleProp<TextStyle>;
  headerStyle?: StyleProp<ViewStyle>;
  accentColor?: string;
  compact?: boolean;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
};

export default function CollapsibleSection({
  title,
  defaultExpanded = true,
  count,
  titleStyle,
  headerStyle,
  accentColor: customAccent,
  compact = false,
  icon,
  action,
  children,
}: CollapsibleSectionProps) {
  const { colors, sharedStyles } = useTheme();

  const accentColor = customAccent ?? colors.muted;
  const [expanded, setExpanded] = useState(defaultExpanded);

  const arrowStyle = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(expanded ? "90deg" : "0deg", { duration: 180 }) }] }));

  return (
    <View style={[sharedStyles.section, compact && styles.compactSection]}>
      <View style={[sharedStyles.row, headerStyle]}>
        <Pressable style={[styles.toggle, compact && styles.compactToggle]} onPress={() => setExpanded((current) => !current)}>
          <Animated.View style={arrowStyle}>
            <ForwardIcon width={16} height={16} color={accentColor} />
          </Animated.View>

          {icon}

          <Text style={[styles.title, { color: accentColor }, titleStyle]}>{title}</Text>

          {count !== undefined && <Text style={sharedStyles.caption}>{count}</Text>}
        </Pressable>

        {action}
      </View>

      {expanded && (
        <Animated.View entering={FadeIn.duration(135)} style={sharedStyles.section}>
          {children}
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggle: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm, minHeight: layout.touchTarget },
  compactToggle: { minHeight: 32, gap: spacing.xs },
  compactSection: { marginTop: -spacing.sm },
  title: { fontSize: fontSize.body, fontWeight: "600" },
});
