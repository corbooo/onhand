import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import ItemFields from "@/features/items/components/ItemFields";

import type { ItemDraft, ItemSuggestionScope } from "@/features/items/types";

type ItemDialogProps = FormDialogProps & { draft: ItemDraft; suggestionScope?: ItemSuggestionScope; onChange: (draft: ItemDraft) => void };

export default function ItemDialog({ draft, suggestionScope, onChange, ...dialog }: ItemDialogProps) {
  const editable = !dialog.busy && !dialog.disabled;

  return (
    <Dialog {...dialog} form confirmDisabled={!draft.name.trim()}>
      <ItemFields draft={draft} suggestionScope={suggestionScope} editable={editable} onChange={onChange} />
    </Dialog>
  );
}
