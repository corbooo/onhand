import { StyleSheet } from "react-native";

import { usePreferences } from "@/context/PreferencesContext";

import { dark, light } from "./colors";
import { fontSize, layout, navigation, radius, spacing } from "./tokens";
function buildTheme(colors: typeof dark) {
  const screenRoot = { flex: 1, backgroundColor: colors.background };

  const center = { alignItems: "center", justifyContent: "center" } as const;

  const row = { flexDirection: "row", alignItems: "center" } as const;

  const outline = { borderWidth: 1, borderColor: colors.border };

  const card = { padding: spacing.md, borderRadius: radius.lg, backgroundColor: colors.surface };

  const bodyText = { fontSize: fontSize.body, color: colors.text };

  const itemTitle = { ...bodyText, fontWeight: "600" } as const;

  const sectionTitle = { ...itemTitle, fontSize: fontSize.heading };

  const sectionLabel = { fontSize: fontSize.caption, fontWeight: "600", color: colors.muted, textTransform: "uppercase", letterSpacing: 1 } as const;

  const section = { gap: spacing.sm };

  const separator = { height: 1, backgroundColor: colors.border };

  const button = { ...center, minHeight: layout.touchTarget, paddingHorizontal: spacing.md, borderRadius: radius.sm };

  const sharedStyles = StyleSheet.create({
    // Layout

    screenRoot,
    screen: { ...screenRoot, padding: spacing.md },
    topLevelScreen: { paddingTop: spacing.sm },
    scrollContent: { paddingBottom: navigation.height + spacing.md },
    flexOne: { flex: 1 },
    center,
    row,
    rowBetween: { ...row, justifyContent: "space-between" },
    section,
    pageSection: { ...section, marginBottom: spacing.lg },
    resourceSection: { ...section, marginBottom: spacing.md },
    sectionHeading: { ...row, gap: spacing.sm },
    headerRow: { ...row, gap: spacing.md, marginBottom: spacing.md },
    rowSmall: { ...row, gap: spacing.sm },
    rowMedium: { ...row, gap: spacing.md },

    // Surfaces

    outline,
    card,
    outlinedCard: { ...card, ...outline },
    workspaceTile: { ...row, flexGrow: 1, minHeight: 70, paddingHorizontal: spacing.sm, gap: spacing.sm, ...outline },
    separator,
    divider: { ...separator, marginBottom: spacing.lg },
    sectionCard: { ...card, gap: spacing.sm },

    // Typography

    title: { fontSize: fontSize.title, fontWeight: "700", color: colors.text },
    sectionTitle,
    itemTitle,
    subtitle: { ...bodyText, color: colors.muted },
    centeredText: { textAlign: "center" },
    paragraph: { ...bodyText, color: colors.muted, lineHeight: 24 },
    caption: { fontSize: fontSize.caption, color: colors.muted },
    sectionLabel,
    resourceLabel: { ...sectionLabel, color: colors.secondary },
    actionText: { ...itemTitle, color: colors.secondary },
    dangerText: { ...itemTitle, color: colors.danger },
    errorText: { ...bodyText, color: colors.danger },

    // Forms and buttons

    formField: section,
    input: { ...bodyText, ...outline, padding: spacing.md, minHeight: layout.touchTarget, borderRadius: radius.sm, backgroundColor: colors.surface },
    button,
    primaryButton: { ...button, backgroundColor: colors.primary },
    primaryButtonText: { ...itemTitle, color: colors.onPrimary },
    disabled: { opacity: 0.4 },

    // Resource items

    itemGroup: { backgroundColor: colors.surface, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
    itemRow: { ...row, minHeight: layout.touchTarget, gap: spacing.xs },
    itemRowDetails: { flex: 1, minWidth: 0, gap: spacing.xs, paddingVertical: spacing.xs },
    itemDetails: { flex: 1, minWidth: 0, gap: spacing.xs },
    itemQuantity: { fontSize: fontSize.body, color: colors.muted, fontWeight: "500", textAlign: "right", flexShrink: 1, maxWidth: "35%" },
    itemDivider: { borderTopWidth: 1, borderTopColor: colors.border },
    iconTarget: { ...center, width: layout.touchTarget, height: layout.touchTarget },
    roundIconTarget: { ...center, width: layout.touchTarget, height: layout.touchTarget, borderRadius: layout.touchTarget / 2 },
    backTarget: { width: layout.touchTarget, height: layout.touchTarget, alignItems: "flex-start", justifyContent: "center" },
  });

  return { colors, sharedStyles };
}

const themes = { dark: buildTheme(dark), light: buildTheme(light) };
type Theme = typeof themes.dark;

export function useTheme() {
  return themes[usePreferences().mode];
}

// Create each stylesheet once, including on screens with many rows.
export function createThemedStyles<T>(build: (theme: Theme) => T) {
  const sheets = { dark: build(themes.dark), light: build(themes.light) };
  return function useStyles() {
    return sheets[usePreferences().mode];
  };
}
