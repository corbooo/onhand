import { StyleSheet, Text, View } from "react-native";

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
  const stockColor = lowStockCount > 0 ? colors.danger : colors.muted;

  return (
    <View style={[sharedStyles.row, styles.summary]}>
      <StatCard
        label="Items"
        value={totalItems}
        icon={<InventoryIcon width={26} height={26} color={colors.inventory}/>}
      />

      <StatCard
        label="Folders"
        value={folderCount}
        icon={<FolderIcon width={26} height={26} color={colors.folder}/>}
      />

      <StatCard
        label="Low stock"
        value={lowStockCount}
        color={lowStockCount > 0 ? colors.danger : colors.text}
        icon={<WarningIcon width={26} height={26} color={stockColor}/>}
        backgroundColor={lowStockCount > 0 ? colors.dangerSurface : undefined}
        borderColor={lowStockCount > 0 ? colors.dangerBorder : undefined}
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
