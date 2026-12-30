import { Text } from "react-native";

import Dialog, { type DialogProps } from "@/components/dialogs/Dialog";

import { useTheme } from "@/theme/styles";

type MessageDialogProps = Omit<DialogProps, "children"> & { message: string };

export default function MessageDialog({ message, ...props }: MessageDialogProps) {
  const { sharedStyles } = useTheme();

  return (
    <Dialog {...props}>
      <Text style={sharedStyles.paragraph}>{message}</Text>
    </Dialog>
  );
}
