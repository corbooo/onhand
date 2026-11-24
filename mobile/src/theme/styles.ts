import { StyleSheet } from "react-native";

import { colors } from "./colors";
import { fontSize, layout, radius, spacing } from "./tokens";

export const sharedStyles = StyleSheet.create({
  screen: {
    flex: 1,
    padding: layout.screenPadding,
    backgroundColor: colors.background,
  },
  title: {
    fontSize: fontSize.title,
    fontWeight: "700",
    color: colors.text,
  },
  topLevelScreen: {
    paddingTop: 0,
  },
  card: {
    padding: spacing.lg,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
  },
  input: {
    padding: spacing.md,
    minHeight: layout.touchTarget,
    borderWidth: 1,
    borderRadius: radius.sm,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    color: colors.text,
    fontSize: fontSize.item,
  },
  primaryButton: {
    minHeight: layout.touchTarget,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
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
  sectionTitle: {
    fontSize: fontSize.section,
    fontWeight: "600",
    color: colors.text,
  },
  cardTitle: {
    fontSize: fontSize.card,
    fontWeight: "600",
    color: colors.text,
  },
  itemTitle: {
    fontSize: fontSize.item,
    fontWeight: "600",
    color: colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.xl,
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
    color: colors.secondary,
    fontWeight: "600",
  },
  dangerText: {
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
    borderRadius: radius.md,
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
