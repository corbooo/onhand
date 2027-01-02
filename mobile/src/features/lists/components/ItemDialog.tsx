import { useState } from "react";
import { Keyboard, Pressable, Text } from "react-native";

import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import ItemFields from "@/features/items/components/ItemFields";
import type { ItemDraft, ItemSuggestionScope } from "@/features/items/types";
import { InventoryIcon } from "@/icons";
import { useTheme } from "@/theme/styles";

import InventoryPicker from "./InventoryPicker";

type ItemDialogProps = FormDialogProps & { draft: ItemDraft; suggestionScope?: ItemSuggestionScope; onChange: (draft: ItemDraft) => void };

export default function ItemDialog({ draft, suggestionScope, onChange, ...dialog }: ItemDialogProps) {
  const { colors, sharedStyles } = useTheme();
  const [browsing, setBrowsing] = useState(false);
  const editable = !dialog.busy && !dialog.disabled;
  const listId = suggestionScope?.resourceType === "list" ? suggestionScope.resourceId : undefined;

  function setPicker(open: boolean) {
    Keyboard.dismiss();
    setBrowsing(open);
  }

  if (browsing && listId) {
    return (
      <Dialog form="list" visible={dialog.visible} title="Linked inventory" confirmLabel="Back to item" onClose={() => setPicker(false)}>
        <InventoryPicker
          listId={listId}
          disabled={!editable}
          onSelect={(item) => {
            onChange({ ...draft, name: item.name, catalogId: item.catalog_id, unit: item.unit ?? "" });
            setPicker(false);
          }}
        />
      </Dialog>
    );
  }

  return (
    <Dialog
      {...dialog}
      form
      confirmDisabled={!draft.name.trim()}
      titleAction={
        listId && (
          <Pressable
            style={[sharedStyles.rowSmall, { minHeight: 44 }, !editable && sharedStyles.disabled]}
            disabled={!editable}
            onPress={() => setPicker(true)}
          >
            <InventoryIcon width={21} height={21} color={colors.secondary} />
            <Text style={sharedStyles.actionText}>From inventory</Text>
          </Pressable>
        )
      }
    >
      <ItemFields draft={draft} suggestionScope={suggestionScope} editable={editable} onChange={onChange} />
    </Dialog>
  );
}
