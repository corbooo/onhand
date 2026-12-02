import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";

type NameDialogProps = FormDialogProps & {
  value: string;
  onChangeText: (value: string) => void;
};

export default function NameDialog({ value, onChangeText, ...dialog }: NameDialogProps) {
  const canSubmit = !!value.trim() && !dialog.busy && !dialog.disabled;

  return (
    <Dialog {...dialog} confirmDisabled={!value.trim()}>
      <FormInput
        placeholder="Name"
        accessibilityLabel="Name"
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={() => {
          if (canSubmit) dialog.onConfirm();
        }}
        editable={!dialog.busy && !dialog.disabled}
        autoFocus
        selectTextOnFocus
      />
    </Dialog>
  );
}
