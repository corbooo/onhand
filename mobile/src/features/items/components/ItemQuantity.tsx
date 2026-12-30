import { usePreferences } from "@/context/PreferencesContext";
import { Text } from "react-native";

import { formatQuantity } from "@/features/items/utils";

import { useTheme } from "@/theme/styles";

type ItemQuantityProps = { quantity: number | null; unit: string | null };

export default function ItemQuantity({ quantity, unit }: ItemQuantityProps) {
  const { sharedStyles } = useTheme();

  const { itemSize } = usePreferences();
  const label = formatQuantity(quantity, unit);

  if (!label) return null;

  return (
    <Text style={[sharedStyles.itemQuantity, { fontSize: itemSize }]} numberOfLines={2}>
      {label}
    </Text>
  );
}
