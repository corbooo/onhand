import { useState } from "react";

import type { Item, ItemDraft, ItemInput } from "@/features/items/types";
import { getChanges } from "@/features/items/utils";
import { getErrorMessage } from "@/lib/errors";

type EditorState<Draft> = { itemId?: string; draft: Draft; initialDraft: Draft };

type ItemEditorOptions<TItem, Draft, Input> = {
  disabled: boolean;
  emptyDraft: Draft;
  toDraft: (item: TItem) => Draft;
  parseDraft: (draft: Draft) => Input;
  create: (input: Input, catalogId?: string) => Promise<void>;
  update: (itemId: string, changes: Partial<Input>) => Promise<void>;
};

export function useItemEditor<TItem extends Item, Draft extends ItemDraft, Input extends ItemInput>({
  disabled,
  emptyDraft,
  toDraft,
  parseDraft,
  create,
  update,
}: ItemEditorOptions<TItem, Draft, Input>) {
  const [editor, setEditor] = useState<EditorState<Draft> | null>(null);
  const [error, setError] = useState<string | null>(null);

  function open(source?: TItem | string) {
    if (disabled) return;

    const item = typeof source === "string" ? undefined : source;
    const name = typeof source === "string" ? source : emptyDraft.name;

    const draft = item ? toDraft(item) : { ...emptyDraft, name };

    setError(null);
    setEditor({ itemId: item?.id, draft, initialDraft: draft });
  }

  function changeDraft(draft: Draft) {
    setEditor((current) => (current ? { ...current, draft } : null));
  }

  function close() {
    setEditor(null);
  }

  async function save() {
    if (!editor || disabled) return;

    setError(null);

    try {
      const input = parseDraft(editor.draft);
      let request: Promise<void>;

      if (editor.itemId) {
        const changes = getChanges(parseDraft(editor.initialDraft), input);

        if (Object.keys(changes).length === 0) {
          close();
          return;
        }

        request = update(editor.itemId, changes);
      } else {
        request = create(input, editor.draft.catalogId);
      }

      close();
      await request;
    } catch (error) {
      setEditor(editor);
      setError(getErrorMessage(error, "Could not save item"));
    }
  }

  return { itemId: editor?.itemId, draft: editor?.draft ?? null, error, open, changeDraft, close, save };
}
