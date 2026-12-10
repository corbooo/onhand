import { Text } from "react-native";

import { formatQuantity } from "@/features/items/utils";

import { sharedStyles } from "@/theme/styles";

type ItemQuantityProps = {
  quantity: number | null;
  unit: string | null;
};

export default function ItemQuantity({ quantity, unit }: ItemQuantityProps) {
  const label = formatQuantity(quantity, unit);

  if (!label) return null;

  return (
    <Text style={sharedStyles.itemQuantity} numberOfLines={2}>
      {label}
    </Text>
  );
}
