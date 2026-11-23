import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { DialogFrame } from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";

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
        <Text style={styles.muted}>{emptyMessage}</Text>
      ) : (
        <ScrollView style={styles.options}>
          {options.map((option) => (
            <Pressable
              key={option.id}
              style={[styles.option, selectedId === option.id && styles.selected]}
              onPress={() => onSelect(option.id)}
              disabled={busy}
            >
              <Text style={styles.optionText} numberOfLines={1}>
                {option.label}
              </Text>
              {selectedId === option.id && <Text style={styles.check}>✓</Text>}
            </Pressable>
          ))}
        </ScrollView>
      )}

      {busy && <ActivityIndicator color={colors.secondary} />}
      {error && <Text style={styles.error}>{error}</Text>}

      <Pressable onPress={onClose} disabled={busy} style={styles.cancel}>
        <Text style={styles.muted}>Cancel</Text>
      </Pressable>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  options: {
    maxHeight: 280,
  },
  option: {
    minHeight: 52,
    paddingHorizontal: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  selected: {
    borderColor: colors.secondary,
  },
  optionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: colors.text,
  },
  check: {
    color: colors.secondary,
    fontSize: 18,
  },
  muted: {
    color: colors.muted,
    fontSize: 14,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
  },
  cancel: {
    alignSelf: "flex-end",
    padding: 8,
  },
});
