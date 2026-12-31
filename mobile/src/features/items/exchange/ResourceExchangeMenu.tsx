import { useState } from "react";

import type { DropdownAction } from "@/components/ui/DropdownMenu";
import type { InventoryDetail, InventoryItemInput } from "@/features/inventories/types";
import type { ListDetail } from "@/features/lists/types";
import ResourceMenu from "@/features/spaces/components/ResourceMenu";
import { AddIcon, ShareIcon } from "@/icons";
import { useTheme } from "@/theme/styles";

import ExportDialog from "./ExportDialog";
import ImportDialog from "./ImportDialog";
import type { ListImportItem } from "./model";

type Props = { disabled: boolean; actions?: DropdownAction[] } & (
  | { type: "list"; resource: ListDetail; onImport: (items: ListImportItem[]) => Promise<void> }
  | { type: "inventory"; resource: InventoryDetail; onImport: (items: InventoryItemInput[]) => Promise<void> }
);

export default function ResourceExchangeMenu(props: Props) {
  const { type, resource, disabled, actions = [] } = props;
  const { id, name, space_id, items } = resource;
  const { colors } = useTheme();
  const [dialog, setDialog] = useState<"import" | "export" | null>(null);

  function close() {
    setDialog(null);
  }

  return (
    <>
      <ResourceMenu
        resource={{ type, id, name, space_id }}
        actions={[
          { label: "Import items", icon: <AddIcon width={20} height={20} color={colors.primary} />, disabled, onPress: () => setDialog("import") },
          {
            label: "Export items",
            icon: <ShareIcon width={20} height={20} color={colors.muted} />,
            disabled: disabled || !items.length,
            onPress: () => setDialog("export"),
          },
          ...actions,
        ]}
      />
      {dialog === "import" && (
        <ImportDialog
          existingNames={items.map((item) => item.name)}
          disabled={disabled}
          onClose={close}
          {...(props.type === "inventory"
            ? { resourceType: props.type, folders: props.resource.folders, onImport: props.onImport }
            : { resourceType: props.type, onImport: props.onImport })}
        />
      )}
      {dialog === "export" && (
        <ExportDialog
          name={name}
          resourceType={type}
          items={items}
          folders={props.type === "inventory" ? props.resource.folders : undefined}
          disabled={disabled}
          onClose={close}
        />
      )}
    </>
  );
}
