import { Text, View } from "react-native";
import { colors } from "@/theme/colors";

export default function SpacesScreen() {
    return (
        <View style={{ flex: 1, padding: 24, backgroundColor: colors.background}}>
            <Text style={{ flex: 1, padding: 24, backgroundColor: colors.text }}>
                Spaces
            </Text>
            <Text style={{ color: colors.muted, marginTop: 8 }}>
                Personal Space - Coming next
            </Text>
        </View>
    );
}