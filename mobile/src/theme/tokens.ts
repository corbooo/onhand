export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
} as const;

export const fontSize = {
  caption: 12,
  body: 14,
  item: 16,
  card: 18,
  section: 20,
  dialog: 22,
  hero: 24,
  title: 32,
} as const;

export const lineHeight = {
  body: 21,
  item: 24,
} as const;

export const layout = {
  screenPadding: spacing.lg,
  touchTarget: 48,
  itemRowHeight: 64,
} as const;