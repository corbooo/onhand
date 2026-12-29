import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { DialogCancel, DialogFrame, type DialogBaseProps } from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SelectionOption = { id: string; label: string };

type SelectionDialogProps = DialogBaseProps & {
  options: SelectionOption[];
  selectedId?: string | null;
  description?: string;
  loading?: boolean;
  emptyMessage?: string;
  onSelect: (id: string) => void;
};

export default function SelectionDialog({
  visible,
  title,
  options,
  selectedId,
  description,
  loading = false,
  busy = false,
  disabled = false,
  error,
  emptyMessage = "No options available",
  onSelect,
  onClose,
}: SelectionDialogProps) {
  const blocked = busy || disabled || loading;

  return (
    <DialogFrame visible={visible} title={title} busy={busy} onClose={onClose}>
      {description && (
        <ScrollView style={styles.description}>
          <Text style={sharedStyles.subtitle}>{description}</Text>
        </ScrollView>
      )}

      {loading ? (
        <ActivityIndicator color={colors.secondary} />
      ) : options.length === 0 ? (
        <Text style={sharedStyles.subtitle}>{emptyMessage}</Text>
      ) : (
        <ScrollView style={styles.options}>
          {options.map((option) => {
            const selected = selectedId === option.id;

            return (
              <Pressable
                key={option.id}
                style={[styles.option, selected && styles.selected, blocked && sharedStyles.disabled]}
                onPress={() => onSelect(option.id)}
                disabled={blocked}
              >
                <Text style={styles.optionText}>{option.label}</Text>
                {selected && <Text style={sharedStyles.actionText}>✓</Text>}
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      {busy && !loading && <ActivityIndicator color={colors.secondary} />}
      {error && (
        <ScrollView>
          <Text style={sharedStyles.errorText}>{error}</Text>
        </ScrollView>
      )}

      <View style={styles.actions}>
        <DialogCancel busy={busy} onClose={onClose} />
      </View>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  options: { maxHeight: 280 },
  option: {
    ...sharedStyles.button,
    ...sharedStyles.row,
    ...sharedStyles.outline,
    justifyContent: "flex-start",
    borderRadius: radius.sm,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    gap: spacing.md,
  },
  optionText: { ...sharedStyles.itemTitle, flex: 1, fontWeight: "500" },
  selected: { borderColor: colors.secondary },
  actions: { alignItems: "flex-end" },
  description: { maxHeight: 180 },
  errors: { maxHeight: 140 },
});
