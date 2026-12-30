import type { ReactNode } from "react";
import { Text, View } from "react-native";
import type { LayoutChangeEvent } from "react-native";

import { useTheme } from "@/theme/styles";

type PageHeaderProps = { title: string; icon: ReactNode; subtitle?: string; titleColor?: string; onLayout?: (event: LayoutChangeEvent) => void };

export default function PageHeader({ title, icon, subtitle, titleColor, onLayout }: PageHeaderProps) {
  const { colors, sharedStyles } = useTheme();

  return (
    <View style={sharedStyles.headerRow} onLayout={onLayout}>
      <View style={sharedStyles.itemDetails}>
        <Text style={[sharedStyles.title, { color: titleColor ?? colors.text }]}>{title}</Text>

        {subtitle && <Text style={sharedStyles.subtitle}>{subtitle}</Text>}
      </View>

      {icon}
    </View>
  );
}
