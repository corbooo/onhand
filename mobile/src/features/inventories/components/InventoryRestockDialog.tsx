import { Text } from "react-native";

import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";
import type { InventoryItem } from "@/features/inventories/types";

import { useTheme } from "@/theme/styles";

type InventoryRestockDialogProps = FormDialogProps & {
  item: InventoryItem;
  listName: string;
  quantity: string;
  onChangeQuantity: (value: string) => void;
};

export default function InventoryRestockDialog({ item, listName, quantity, onChangeQuantity, ...dialog }: InventoryRestockDialogProps) {
  const { sharedStyles } = useTheme();

  return (
    <Dialog {...dialog}>
      <Text style={sharedStyles.paragraph}>
        Add {item.name} to {listName}.
      </Text>

      <FormInput
        label={item.unit ? `Quantity to purchase (${item.unit})` : "Quantity to purchase"}
        placeholder="Optional"
        value={quantity}
        onChangeText={onChangeQuantity}
        keyboardType="decimal-pad"
        maxLength={50}
        editable={!dialog.busy && !dialog.disabled}
      />
    </Dialog>
  );
}
