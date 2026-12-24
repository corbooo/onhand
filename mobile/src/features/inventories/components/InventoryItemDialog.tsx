import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";

import ItemFields from "@/features/items/components/ItemFields";
import { ItemSuggestionScope } from "@/features/items/types";
import type { InventoryItemDraft } from "@/features/inventories/types";

type InventoryItemDialogProps = FormDialogProps & {
  draft: InventoryItemDraft;
  suggestionScope?: ItemSuggestionScope;
  onChange: (draft: InventoryItemDraft) => void;
};

export default function InventoryItemDialog({ draft, suggestionScope, onChange, ...dialog }: InventoryItemDialogProps) {
  const editable = !dialog.busy && !dialog.disabled;

  return (
    <Dialog {...dialog} confirmDisabled={!draft.name.trim()}>
      <ItemFields
        draft={draft}
        suggestionScope={suggestionScope}
        editable={editable}
        onChange={onChange}
        defaultExpanded={!!draft.lowStockThreshold}
      >
        <FormInput
          label="Low-stock threshold"
          value={draft.lowStockThreshold}
          onChangeText={(lowStockThreshold) => onChange({ ...draft, lowStockThreshold })}
          keyboardType="decimal-pad"
          maxLength={50}
          editable={editable}
        />
      </ItemFields>
    </Dialog>
  );
}
