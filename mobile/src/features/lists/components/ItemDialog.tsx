import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import ItemFields from "@/features/items/components/ItemFields";

import type { ItemDraft } from "@/features/items/types";

type ItemDialogProps = FormDialogProps & {
  draft: ItemDraft;
  onChange: (draft: ItemDraft) => void;
};

export default function ItemDialog({ draft, onChange, ...dialog }: ItemDialogProps) {
  const editable = !dialog.busy && !dialog.disabled;

  return (
    <Dialog {...dialog} confirmDisabled={!draft.name.trim()}>
      <ItemFields draft={draft} editable={editable} onChange={onChange} />
    </Dialog>
  );
}
