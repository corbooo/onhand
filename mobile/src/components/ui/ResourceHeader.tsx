import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { CloseIcon, SearchIcon } from "@/icons";

import ResourceHelp from "@/components/ui/ResourceHelp";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ResourceHeaderProps = {
  icon: ReactNode;
  spaceName: string;
  title: string;
  resourceType?: "list" | "inventory";
  dimmed?: boolean;
  searchOpen?: boolean;
  onSearch?: () => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};

export default function ResourceHeader({
  icon,
  spaceName,
  title,
  resourceType,
  dimmed = false,
  searchOpen,
  onSearch,
  onLayout,
}: ResourceHeaderProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <View style={[sharedStyles.headerRow, styles.header, dimmed && { opacity: 0.45 }]} pointerEvents={dimmed ? "none" : "auto"} onLayout={onLayout}>
      {icon}

      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.resourceLabel}>{spaceName}</Text>

        <Text style={styles.title}>{title}</Text>
      </View>

      {onSearch && (
        <Pressable style={sharedStyles.iconTarget} onPress={onSearch}>
          {searchOpen ? <CloseIcon width={30} height={30} color={colors.secondary} /> : <SearchIcon width={24} height={24} color={colors.muted} />}
        </Pressable>
      )}

      {resourceType && <ResourceHelp resourceType={resourceType} />}
    </View>
  );
}

const useStyles = createThemedStyles(({ sharedStyles }) =>
  StyleSheet.create({ header: { gap: spacing.sm, marginBottom: spacing.sm }, title: { ...sharedStyles.title, fontSize: 28 } }),
);
