import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/theme/colors";

type AddMenuProps = {
  options: string[];
};

export default function AddMenu({ options }: AddMenuProps) {
  return (
    <View style={styles.panel}>
      {options.map((option) => (
        <View key={option} style={styles.option}>
          <Text style={styles.optionText}>{option}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    width: 220,
    padding: 6,
    gap: 6,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 16,
  },
  option: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  optionText: {
    color: colors.text,
    fontSize: 14,
  },
});
