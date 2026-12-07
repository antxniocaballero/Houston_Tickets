/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://unistyl.es/), etc.
 */

import "@/global.css";

import { Platform } from "react-native";

export const Colors = {
  light: {
    text: "#000000",
    background: "#ffffff",
    backgroundElement: "#F0F0F3",
    backgroundSelected: "#E0E1E6",
    textSecondary: "#60646C",
  },
  dark: {
    text: "#ffffff",
    background: "#000000",
    backgroundElement: "#212225",
    backgroundSelected: "#2E3135",
    textSecondary: "#B0B4BA",
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "var(--font-display)",
    serif: "var(--font-serif)",
    rounded: "var(--font-rounded)",
    mono: "var(--font-mono)",
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;
export interface ThemeColors {
  background: string;
  card: string;
  cardSecondary: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  inputBg: string;
}

export const lightTheme: ThemeColors = {
  background: "#F8FAFC",
  card: "#FFFFFF",
  cardSecondary: "#F1F5F9",
  text: "#0F172A",
  textSecondary: "#334155",
  textMuted: "#64748B",
  border: "#E2E8F0",
  primary: "#0F172A",
  primaryText: "#FFFFFF",
  accent: "#2563EB",
  accentSoft: "#EEF2FF",
  accentText: "#4F46E5",
  danger: "#DC2626",
  dangerSoft: "#FEE2E2",
  inputBg: "#F8FAFC",
};

export const darkTheme: ThemeColors = {
  background: "#0B0F19",
  card: "#111827",
  cardSecondary: "#1F2937",
  text: "#F9FAFB",
  textSecondary: "#E5E7EB",
  textMuted: "#9CA3AF",
  border: "#1F2937",
  primary: "#2563EB",
  primaryText: "#FFFFFF",
  accent: "#3B82F6",
  accentSoft: "#1E1B4B",
  accentText: "#A5B4FC",
  danger: "#F87171",
  dangerSoft: "#450A0A",
  inputBg: "#1F2937",
};

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
