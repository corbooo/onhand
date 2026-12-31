import { Pressable, Text, View } from "react-native";

import { useTheme } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type ChoiceProps = { label: string; selected: boolean; disabled?: boolean; onPress: () => void };

export function ExchangeChoice({ label, selected, disabled, onPress }: ChoiceProps) {
  const { colors, sharedStyles } = useTheme();
  return (
    <Pressable
      disabled={disabled}
      onPress={onPress}
      style={[
        sharedStyles.outline,
        { paddingHorizontal: spacing.sm, paddingVertical: spacing.sm, borderRadius: radius.sm },
        selected && { backgroundColor: colors.listSurface, borderColor: colors.primary },
        disabled && sharedStyles.disabled,
      ]}
    >
      <Text style={selected ? sharedStyles.actionText : sharedStyles.subtitle}>{label}</Text>
    </Pressable>
  );
}

type ChoiceGroupProps<T extends string | number | boolean> = {
  label?: string;
  options: readonly { label: string; value: T }[];
  value: T;
  disabled?: boolean;
  onChange: (value: T) => void;
};

export default function ExchangeChoices<T extends string | number | boolean>({ label, options, value, disabled, onChange }: ChoiceGroupProps<T>) {
  const { sharedStyles } = useTheme();
  return (
    <View style={sharedStyles.formField}>
      {!!label && <Text style={sharedStyles.subtitle}>{label}</Text>}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.xs }}>
        {options.map((option) => (
          <ExchangeChoice
            key={String(option.value)}
            label={option.label}
            selected={value === option.value}
            disabled={disabled}
            onPress={() => onChange(option.value)}
          />
        ))}
      </View>
    </View>
  );
}
