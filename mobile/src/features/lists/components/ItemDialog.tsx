import { useState } from "react";
import { Pressable, Text } from "react-native";

import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";

import { sharedStyles } from "@/theme/styles";

type ItemDialogProps = FormDialogProps & {
  name: string;
  quantity: string;
  onChangeName: (value: string) => void;
  onChangeQuantity: (value: string) => void;
};

export default function ItemDialog({ name, quantity, onChangeName, onChangeQuantity, ...dialog }: ItemDialogProps) {
  const [showQuantity, setShowQuantity] = useState(!!quantity);
  const editable = !dialog.busy && !dialog.disabled;

  return (
    <Dialog {...dialog} confirmDisabled={!name.trim()}>
      <FormInput
        label="Item name"
        placeholder="Name"
        value={name}
        onChangeText={onChangeName}
        editable={editable}
        autoFocus
      />

      {showQuantity || quantity ? (
        <FormInput
          label="Quantity (optional)"
          placeholder="e.g. 2 bottles"
          value={quantity}
          onChangeText={onChangeQuantity}
          editable={editable}
        />
      ) : (
        <Pressable onPress={() => setShowQuantity(true)} disabled={!editable}>
          <Text style={sharedStyles.actionText}>+ Add quantity</Text>
        </Pressable>
      )}
    </Dialog>
  );
}
