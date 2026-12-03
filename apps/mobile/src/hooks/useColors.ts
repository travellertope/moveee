import { useColorScheme, Appearance } from "react-native";
import { lightColors, darkColors, type ColorPalette } from "../theme";
import { useThemeStore } from "../store/themeStore";

export function useColors(): ColorPalette {
  const { mode } = useThemeStore();
  // useColorScheme() returns null inside React Native Modals (known iOS bug).
  // Fall back to Appearance.getColorScheme() so sheets stay correctly themed.
  const hookScheme = useColorScheme();
  const systemScheme = hookScheme ?? Appearance.getColorScheme();
  const isDark =
    mode === "dark" || (mode === "system" && systemScheme === "dark");
  return isDark ? darkColors : lightColors;
}
