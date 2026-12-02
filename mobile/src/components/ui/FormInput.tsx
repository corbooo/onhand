import { Text, TextInput, View, type TextInputProps } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type FormInputProps = TextInputProps & {
  label?: string;
};

export default function FormInput({
  label,
  style,
  maxLength = 100,
  placeholderTextColor = colors.muted,
  accessibilityLabel = label,
  ...props
}: FormInputProps) {
  const input = (
    <TextInput
      {...props}
      style={[sharedStyles.input, style]}
      maxLength={maxLength}
      placeholderTextColor={placeholderTextColor}
      accessibilityLabel={accessibilityLabel}
    />
  );

  if (!label) return input;

  return (
    <View style={sharedStyles.formField}>
      <Text style={sharedStyles.subtitle}>{label}</Text>
      {input}
    </View>
  );
}
