export const spacing = { xs: 4, sm: 8, md: 16, lg: 24 } as const;

export const radius = { sm: 8, lg: 16 } as const;

export const fontSize = { caption: 12, body: 16, heading: 20, title: 32, display: 48 } as const;

export const layout = { touchTarget: 48 } as const;

const navigationButtonSize = 52;

export const navigation = {
  buttonSize: navigationButtonSize,
  height: navigationButtonSize + 2 * (spacing.xs + 1),
  bottomMargin: spacing.md,
} as const;

export const itemRowPadding = { compact: 0, standard: spacing.xs, comfortable: spacing.sm } as const;
