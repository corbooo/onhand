import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { DialogCancel, DialogFrame, type DialogBaseProps } from "@/components/dialogs/Dialog";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type SelectionOption = { id: string; label: string; swatch?: string };

type SelectionDialogProps = DialogBaseProps & {
  options: SelectionOption[];
  selectedId?: string | null;
  description?: string;
  emptyMessage?: string;
  emptyHint?: string;
  loading?: boolean;
  onSelect: (id: string) => void;
  closeLabel?: string;
};

export default function SelectionDialog({
  visible,
  title,
  options,
  selectedId,
  description,
  emptyMessage = "No options available",
  emptyHint,
  loading = false,
  busy = false,
  disabled = false,
  error,
  onSelect,
  onClose,
  closeLabel,
}: SelectionDialogProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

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
        <View style={styles.emptyState}>
          <Text style={sharedStyles.itemTitle}>{emptyMessage}</Text>

          {emptyHint && <Text style={styles.helperText}>{emptyHint}</Text>}
        </View>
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
                {option.swatch && <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: option.swatch }} />}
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
        <DialogCancel label={closeLabel} busy={busy} onClose={onClose} />
      </View>
    </DialogFrame>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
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
    emptyState: { ...sharedStyles.outline, borderRadius: radius.sm, padding: spacing.md, gap: spacing.xs },
    helperText: { fontSize: 14, lineHeight: 20, color: colors.muted },
  }),
);
