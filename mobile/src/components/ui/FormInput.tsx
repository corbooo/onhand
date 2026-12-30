import { Text, TextInput, View, type TextInputProps } from "react-native";

import { useTheme } from "@/theme/styles";

type FormInputProps = TextInputProps & { label?: string };

export default function FormInput({ label, style, maxLength = 100, placeholderTextColor, ...props }: FormInputProps) {
  const { colors, sharedStyles } = useTheme();

  const input = (
    <TextInput {...props} style={[sharedStyles.input, style]} maxLength={maxLength} placeholderTextColor={placeholderTextColor ?? colors.muted} />
  );

  if (!label) return input;

  return (
    <View style={sharedStyles.formField}>
      <Text style={sharedStyles.subtitle}>{label}</Text>
      {input}
    </View>
  );
}
