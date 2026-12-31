import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { DialogCancel, DialogFrame } from "@/components/dialogs/Dialog";
import { ACCENTS, usePreferences, type Accent } from "@/context/PreferencesContext";
import { useTheme } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type Props = { defaultColor: string; selectedAccent?: Accent; onSelect: (accent?: Accent) => void; onClose: () => void };

export default function ResourceColorDialog({ defaultColor, selectedAccent, onSelect, onClose }: Props) {
  const { colors, sharedStyles } = useTheme();
  const { mode } = usePreferences();
  const checkColor = mode === "light" ? "#ffffff" : "#161616";

  return (
    <DialogFrame visible title="Resource color" onClose={onClose} form>
      <Text style={sharedStyles.caption}>Only on this device</Text>
      <ScrollView style={styles.scroller} showsVerticalScrollIndicator>
        <Pressable
          onPress={() => onSelect()}
          style={[sharedStyles.rowSmall, sharedStyles.outline, styles.defaultOption, !selectedAccent && { borderColor: colors.secondary }]}
        >
          <View style={[styles.defaultSwatch, { backgroundColor: defaultColor }]} />
          <Text style={[sharedStyles.itemTitle, { flex: 1 }]}>Default</Text>
          {!selectedAccent && <Text style={sharedStyles.actionText}>✓</Text>}
        </Pressable>
        <View style={styles.palette}>
          {ACCENTS.map((accent) => {
            const selected = selectedAccent === accent.value;
            return (
              <Pressable key={accent.value} onPress={() => onSelect(accent.value)} style={styles.option}>
                <View style={[styles.ring, { borderColor: selected ? colors.text : "transparent" }]}>
                  <View style={[styles.swatch, sharedStyles.center, { backgroundColor: accent[mode] }]}>
                    {selected && <Text style={[styles.check, { color: checkColor }]}>✓</Text>}
                  </View>
                </View>
                <Text style={[sharedStyles.caption, styles.label, selected && { color: colors.text, fontWeight: "600" }]} numberOfLines={1}>
                  {accent.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <View style={styles.actions}>
        <DialogCancel onClose={onClose} />
      </View>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, flexShrink: 1 },
  defaultOption: { borderRadius: radius.sm, minHeight: layout.touchTarget, paddingHorizontal: spacing.sm, marginBottom: spacing.sm },
  defaultSwatch: { width: 24, height: 24, borderRadius: 12 },
  palette: { flexDirection: "row", flexWrap: "wrap" },
  option: {
    width: "20%",
    minWidth: layout.touchTarget,
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  ring: { borderWidth: 2, borderRadius: 22, padding: 2 },
  swatch: { width: 34, height: 34, borderRadius: 17 },
  check: { fontSize: 19, fontWeight: "700" },
  label: { textAlign: "center", fontSize: 11, maxWidth: "100%" },
  actions: { alignItems: "flex-end" },
});
