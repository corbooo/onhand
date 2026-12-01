import { StyleSheet, View } from "react-native";

import FolderIcon from "@/assets/icons/folder.svg";
import InventoryIcon from "@/assets/icons/inventory.svg";
import WarningIcon from "@/assets/icons/warning.svg";

import StatCard from "@/components/ui/StatCard";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type InventorySummaryProps = {
  totalItems: number;
  folderCount: number;
  lowStockCount: number;
};

export default function InventorySummary({
  totalItems,
  folderCount,
  lowStockCount,
}: InventorySummaryProps) {
  const hasLowStock = lowStockCount > 0;
  const stockColor = hasLowStock ? colors.danger : colors.muted;

  return (
    <View style={[sharedStyles.row, styles.summary]}>
      <StatCard
        label="Items"
        value={totalItems}
        icon={<InventoryIcon width={26} height={26} color={colors.inventory} />}
        backgroundColor={colors.inventorySurface}
        borderColor={colors.inventoryBorder}
      />
      <StatCard
        label="Folders"
        value={folderCount}
        icon={<FolderIcon width={26} height={26} color={colors.folder} />}
        backgroundColor={colors.folderSurface}
        borderColor={colors.folderBorder}
      />
      <StatCard
        label="Low stock"
        value={lowStockCount}
        icon={<WarningIcon width={26} height={26} color={stockColor} />}
        color={hasLowStock ? colors.danger : colors.text}
        backgroundColor={hasLowStock ? colors.dangerSurface : undefined}
        borderColor={hasLowStock ? colors.dangerBorder : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  summary: {
    gap: spacing.sm,
    alignItems: "stretch",
  },
});
