import { Text } from "react-native";

import Dialog from "@/components/dialogs/Dialog";

import { sharedStyles } from "@/theme/styles";

type MessageDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  error?: string | null;
  onConfirm?: () => void;
  onClose: () => void;
};

export default function MessageDialog({
  visible,
  title,
  message,
  confirmLabel = "OK",
  destructive = false,
  busy = false,
  error,
  onConfirm,
  onClose,
}: MessageDialogProps) {
  return (
    <Dialog
      visible={visible}
      title={title}
      confirmLabel={confirmLabel}
      destructive={destructive}
      busy={busy}
      error={error}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <Text style={sharedStyles.paragraph}>{message}</Text>
    </Dialog>
  );
}
