import { StyleSheet } from "react-native";

import { colors } from "./colors";
import { fontSize, layout, navigation, radius, spacing } from "./tokens";

export const sharedStyles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: spacing.md,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: "700",
    color: colors.text,
  },
  topLevelScreen: {
    paddingTop: spacing.sm,
  },
  scrollContent: {
    paddingBottom: navigation.height + spacing.md,
  },
  card: {
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  workspaceTile: {
    flexGrow: 1,
    minHeight: 136,
    justifyContent: "space-between",
    gap: spacing.md,
    borderWidth: 1,
  },
  input: {
    padding: spacing.md,
    minHeight: layout.touchTarget,
    borderWidth: 1,
    borderRadius: radius.sm,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: fontSize.body,
  },
  primaryButton: {
    minHeight: layout.touchTarget,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  primaryButtonText: {
    fontSize: fontSize.body,
    color: colors.onPrimary,
    fontWeight: "600",
  },
  subtitle: {
    fontSize: fontSize.body,
    color: colors.muted,
  },
  paragraph: {
    fontSize: fontSize.body,
    lineHeight: 24,
    color: colors.muted,
  },
  caption: {
    fontSize: fontSize.caption,
    color: colors.muted,
  },
  sectionTitle: {
    fontSize: fontSize.heading,
    fontWeight: "600",
    color: colors.text,
  },
  itemTitle: {
    fontSize: fontSize.body,
    fontWeight: "600",
    color: colors.text,
  },
  separator: {
    height: 1,
    backgroundColor: colors.border,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.lg,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  actionText: {
    fontSize: fontSize.body,
    color: colors.secondary,
    fontWeight: "600",
  },
  dangerText: {
    fontSize: fontSize.body,
    color: colors.danger,
    fontWeight: "600",
  },
  formField: {
    gap: spacing.sm,
  },
  errorText: {
    fontSize: fontSize.body,
    color: colors.danger,
  },
  sectionLabel: {
    fontSize: fontSize.caption,
    fontWeight: "600",
    color: colors.muted,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  resourceLabel: {
    fontSize: fontSize.caption,
    fontWeight: "600",
    color: colors.secondary,
    textTransform: "uppercase",
    letterSpacing: 1,
  },
  itemGroup: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  itemRow: {
    minHeight: 64,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  itemDetails: {
    flex: 1,
    minWidth: 0,
    gap: spacing.xs,
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  iconTarget: {
    width: layout.touchTarget,
    height: layout.touchTarget,
    alignItems: "center",
    justifyContent: "center",
  },
});
