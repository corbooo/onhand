import { StyleSheet, View } from "react-native";

import { FolderIcon, InventoryIcon, WarningIcon } from "@/icons";

import StatCard from "@/components/ui/StatCard";

import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type InventorySummaryProps = {
  accent: { color: string; backgroundColor: string; borderColor: string };
  totalItems: number;
  folderCount: number;
  lowStockCount: number;
  onLowStockPress: () => void;
};

export default function InventorySummary({ accent, totalItems, folderCount, lowStockCount, onLowStockPress }: InventorySummaryProps) {
  const { colors, sharedStyles } = useTheme();

  const hasLowStock = lowStockCount > 0;
  const stockColor = hasLowStock ? colors.danger : colors.muted;

  return (
    <View style={[sharedStyles.row, styles.summary]}>
      <StatCard
        label="Items"
        value={totalItems}
        icon={<InventoryIcon width={22} height={22} color={accent.color} />}
        backgroundColor={accent.backgroundColor}
        borderColor={accent.borderColor}
      />
      <StatCard
        label="Folders"
        value={folderCount}
        icon={<FolderIcon width={22} height={22} color={colors.folder} />}
        backgroundColor={colors.folderSurface}
        borderColor={colors.folderBorder}
      />
      <StatCard
        label="Low stock"
        value={lowStockCount}
        icon={<WarningIcon width={22} height={22} color={stockColor} />}
        color={hasLowStock ? colors.danger : colors.text}
        backgroundColor={hasLowStock ? colors.dangerSurface : undefined}
        borderColor={hasLowStock ? colors.dangerBorder : undefined}
        onPress={onLowStockPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({ summary: { gap: spacing.sm, alignItems: "stretch" } });
