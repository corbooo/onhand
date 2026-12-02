import { Text } from "react-native";

import Dialog, { type DialogProps } from "@/components/dialogs/Dialog";
import { sharedStyles } from "@/theme/styles";

type MessageDialogProps = Omit<DialogProps, "children"> & {
  message: string;
};

export default function MessageDialog({ message, ...props }: MessageDialogProps) {
  return (
    <Dialog {...props}>
      <Text style={sharedStyles.paragraph}>{message}</Text>
    </Dialog>
  );
}
