import { useCallback, useState } from "react";
import { BackHandler } from "react-native";
import { useFocusEffect } from "expo-router";

import type { useInventory } from "@/features/inventories/hooks/useInventory";
import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import { getErrorMessage } from "@/lib/errors";

type FolderDialog = { mode: "create" } | { mode: "rename" | "delete"; folder: InventoryFolder };

type FolderActions = Pick<
  ReturnType<typeof useInventory>,
  "inventory" | "busy" | "mutating" | "updateItem" | "saveFolder" | "removeFolder" | "reorderItems" | "reorderFolders"
>;

const ROOT_DESTINATION = "root";

export function useInventoryFolders({
  inventory,
  busy,
  mutating,
  updateItem,
  saveFolder,
  removeFolder,
  reorderItems,
  reorderFolders,
}: FolderActions) {
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [reorderError, setReorderError] = useState<string | null>(null);

  const [folderDialog, setFolderDialog] = useState<FolderDialog | null>(null);
  const [folderName, setFolderName] = useState("");
  const [folderError, setFolderError] = useState<string | null>(null);

  const [movingItem, setMovingItem] = useState<InventoryItem | null>(null);
  const [moveError, setMoveError] = useState<string | null>(null);

  const activeFolder = inventory?.folders.find((folder) => folder.id === activeFolderId);
  const currentFolderId = activeFolder?.id ?? null;
  const visibleItems = inventory?.items.filter((item) => item.folder_id === currentFolderId) ?? [];
  const rootItems = inventory?.items.filter((item) => item.folder_id === null) ?? [];

  const moveOptions = [
    { id: ROOT_DESTINATION, label: "Inventory root" },
    ...(inventory?.folders ?? []).map((folder) => ({ id: folder.id, label: folder.name })),
  ].filter((option) => option.id !== (movingItem?.folder_id ?? ROOT_DESTINATION));

  function openFolder(folderId: string) {
    setReorderError(null);
    setActiveFolderId(folderId);
  }

  const closeFolder = useCallback(() => {
    setActiveFolderId(null);
    setReorderError(null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      if (!currentFolderId) return;

      const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
        if (!mutating) closeFolder();

        return true;
      });

      return () => subscription.remove();
    }, [currentFolderId, mutating, closeFolder]),
  );

  function openFolderDialog(dialog: FolderDialog) {
    if (busy) return;

    setFolderError(null);
    setFolderName(dialog.mode === "create" ? "" : dialog.folder.name);
    setFolderDialog(dialog);
  }

  function closeFolderDialog() {
    setFolderDialog(null);
  }

  async function confirmFolder() {
    if (!folderDialog || busy) return;

    setFolderError(null);

    try {
      if (folderDialog.mode === "delete") {
        await removeFolder(folderDialog.folder.id);
      } else {
        await saveFolder(folderName.trim(), folderDialog.mode === "rename" ? folderDialog.folder.id : undefined);
      }

      closeFolderDialog();
    } catch (error) {
      setFolderError(getErrorMessage(error, "Could not save folder"));
    }
  }

  function openMoveDialog(item: InventoryItem) {
    if (busy) return;

    setMoveError(null);
    setMovingItem(item);
  }

  function closeMoveDialog() {
    setMovingItem(null);
  }

  async function moveItem(item: InventoryItem, destinationId: string) {
    if (busy) return;

    setMoveError(null);

    const folderId = destinationId === ROOT_DESTINATION ? null : destinationId;

    try {
      await updateItem(item.id, { folder_id: folderId });

      closeMoveDialog();
    } catch (error) {
      setMoveError(getErrorMessage(error, "Could not move item"));
    }
  }

  function moveToRoot(item: InventoryItem) {
    return moveItem(item, ROOT_DESTINATION);
  }

  async function handleReorder(action: () => Promise<void>, fallback: string) {
    if (!inventory || busy) return;

    setReorderError(null);

    try {
      await action();
    } catch (error) {
      setReorderError(getErrorMessage(error, fallback));
    }
  }

  function reorderVisibleItems(items: InventoryItem[], folderId: string | null) {
    return handleReorder(() => reorderItems(items, folderId), "Could not save item order.");
  }

  function reorderFolderCards(folders: InventoryFolder[]) {
    return handleReorder(() => reorderFolders(folders.map((folder) => folder.id)), "Could not save folder order.");
  }

  return {
    activeFolder,
    currentFolderId,
    visibleItems,
    rootItems,
    reorderError,
    openFolder,
    closeFolder,
    reorderVisibleItems,
    reorderFolderCards,
    folderDialog,
    folderName,
    folderError,
    setFolderName,
    openFolderDialog,
    closeFolderDialog,
    confirmFolder,
    movingItem,
    moveOptions,
    moveError,
    openMoveDialog,
    closeMoveDialog,
    moveItem,
    moveToRoot,
  };
}
