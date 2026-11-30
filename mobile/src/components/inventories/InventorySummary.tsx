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
        label="Stock"
        value={totalItems}
        icon={<InventoryIcon width={18} height={18} color={colors.inventory} />}
      />
      {folderCount > 0 && (
        <StatCard
          label="Folders"
          value={folderCount}
          icon={<FolderIcon width={18} height={18} color={colors.folder} />}
        />
      )}

      <StatCard
        label="Low stock"
        value={lowStockCount}
        color={lowStockCount > 0 ? colors.danger : colors.text}
        icon={<WarningIcon width={18} height={18} color={stockColor} />}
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
