import { useState } from "react";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";

import ForwardIcon from "@/assets/icons/forward.svg";

import { colors } from "@/theme/colors";
import { fontSize, layout, spacing } from "@/theme/tokens";

type CollapsibleSectionProps = {
  title: string;
  defaultExpanded?: boolean;
  headerStyle?: StyleProp<ViewStyle>;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
};

export default function CollapsibleSection({
  title,
  defaultExpanded = true,
  headerStyle,
  icon,
  action,
  children,
}: CollapsibleSectionProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  return (
    <View style={styles.section}>
      <View style={[styles.header, headerStyle]}>
        <Pressable style={styles.toggle} onPress={() => setExpanded((current) => !current)}>
          <View style={{ transform: [{ rotate: expanded ? "90deg" : "0deg" }] }}>
            <ForwardIcon width={16} height={16} color={colors.muted} />
          </View>

          {icon}

          <Text style={styles.title}>{title}</Text>
        </Pressable>

        {action}
      </View>

      {expanded && children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: spacing.sm,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
  },
  toggle: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    minHeight: layout.touchTarget,
  },
  title: {
    fontSize: fontSize.body,
    fontWeight: "600",
    color: colors.muted,
  },
});
