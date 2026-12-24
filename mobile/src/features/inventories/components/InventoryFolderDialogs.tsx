import MessageDialog from "@/components/dialogs/MessageDialog";
import NameDialog from "@/components/dialogs/NameDialog";
import SelectionDialog from "@/components/dialogs/SelectionDialog";

import type { useInventoryFolders } from "@/features/inventories/hooks/useInventoryFolders";

type InventoryFolderDialogsProps = { folders: ReturnType<typeof useInventoryFolders>; busy: boolean; disabled: boolean };

export default function InventoryFolderDialogs({ folders, busy, disabled }: InventoryFolderDialogsProps) {
  const { movingItem, moveOptions, moveError, folderDialog, folderName, folderError } = folders;

  return (
    <>
      <SelectionDialog
        visible={movingItem !== null}
        title={`Move "${movingItem?.name ?? ""}"`}
        options={moveOptions}
        busy={busy}
        disabled={disabled}
        error={moveError}
        onSelect={(id) => {
          if (movingItem) void folders.moveItem(movingItem, id);
        }}
        onClose={folders.closeMoveDialog}
      />

      <NameDialog
        visible={folderDialog !== null && folderDialog.mode !== "delete"}
        title={folderDialog?.mode === "rename" ? "Rename folder" : "New folder"}
        value={folderName}
        confirmLabel={folderDialog?.mode === "rename" ? "Save" : "Create"}
        busy={busy}
        disabled={disabled}
        error={folderError}
        onChangeText={folders.setFolderName}
        onConfirm={folders.confirmFolder}
        onClose={folders.closeFolderDialog}
      />

      <MessageDialog
        visible={folderDialog?.mode === "delete"}
        title="Delete folder?"
        message={folderDialog?.mode === "delete" ? `Delete "${folderDialog.folder.name}"? Its items will be kept in the inventory.` : ""}
        confirmLabel="Delete"
        destructive
        busy={busy}
        disabled={disabled}
        error={folderError}
        onConfirm={folders.confirmFolder}
        onClose={folders.closeFolderDialog}
      />
    </>
  );
}
