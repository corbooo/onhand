import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { DialogFrame } from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

export type SelectionOption = {
  id: string;
  label: string;
};

type SelectionDialogProps = {
  visible: boolean;
  title: string;
  options: SelectionOption[];
  selectedId?: string | null;
  loading?: boolean;
  busy?: boolean;
  error?: string | null;
  emptyMessage?: string;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export default function SelectionDialog({
  visible,
  title,
  options,
  selectedId,
  loading = false,
  busy = false,
  error,
  emptyMessage = "No options available",
  onSelect,
  onClose,
}: SelectionDialogProps) {
  return (
    <DialogFrame visible={visible} title={title} busy={busy} onClose={onClose}>
      {loading ? (
        <ActivityIndicator color={colors.secondary} />
      ) : options.length === 0 ? (
        <Text style={sharedStyles.subtitle}>{emptyMessage}</Text>
      ) : (
        <ScrollView style={styles.options}>
          {options.map((option) => (
            <Pressable
              key={option.id}
              style={[styles.option, selectedId === option.id && styles.selected]}
              onPress={() => onSelect(option.id)}
              disabled={busy}
            >
              <Text style={styles.optionText}>{option.label}</Text>
              {selectedId === option.id && <Text style={styles.check}>✓</Text>}
            </Pressable>
          ))}
        </ScrollView>
      )}

      {busy && <ActivityIndicator color={colors.secondary} />}
      {error && <Text style={sharedStyles.errorText}>{error}</Text>}

      <Pressable onPress={onClose} disabled={busy} style={styles.cancel}>
        <Text style={sharedStyles.subtitle}>Cancel</Text>
      </Pressable>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  options: {
    maxHeight: 280,
  },
  option: {
    minHeight: layout.touchTarget,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  optionText: {
    flex: 1,
    fontSize: fontSize.body,
    fontWeight: "500",
    color: colors.text,
  },
  selected: {
    borderColor: colors.secondary,
  },
  check: {
    color: colors.secondary,
    fontSize: fontSize.body,
  },
  cancel: {
    alignSelf: "flex-end",
    minHeight: layout.touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.md,
  },
});
