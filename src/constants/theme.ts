/**
 * Figma Design System Tokens — AI Daily Problem Solver
 * Extracted and calibrated from original Figma design exports.
 */

import { Platform } from 'react-native';

export const FigmaColors = {
  // Core Backgrounds
  background: '#E4EDED',      // App global background (pale mint/slate gray)
  card: '#FFFFFF',            // Pure white card background
  cardTint: '#DFF0EE',        // Pale mint-tinted card background
  cautionBg: '#FEFCE8',       // Light amber for warnings/cautions

  // Brand Primaries
  primary: '#00B1A0',         // Vibrant teal primary accent
  primaryDark: '#0D9488',     // Deep teal for gradients and active accents
  primaryLight: '#E0F2F1',    // Subtle teal tint for chips and badges
  primaryMuted: '#B2DFDB',

  // Typography & Content
  text: '#1B1B1B',            // Primary headings and high-emphasis text
  textSecondary: '#585A5A',   // Subtitles, explanations, and secondary copy
  textMuted: '#919699',       // Inactive labels, dates, placeholder text
  textInverse: '#FFFFFF',     // White text on colored buttons

  // Borders & Dividers
  border: '#D1E1DF',          // Subtle container outlines
  borderLight: '#E5E7EB',     // Secondary dividers
  borderActive: '#00B1A0',    // Focused/selected borders

  // Feedback & Accents
  destructive: '#EA4141',     // Red for delete actions and warnings
  destructiveTint: '#F4D1D2', // Pale red for trash badge containers
  cautionAmber: '#CA8A04',    // Caution icon color
  cautionText: '#9B6629',     // Amber warning body copy
  proGold: '#F59E0B',         // Pro/Crown highlights and badges
  shadowColor: '#000000',
} as const;

export const Colors = {
  light: {
    text: FigmaColors.text,
    background: FigmaColors.background,
    backgroundElement: FigmaColors.card,
    backgroundSelected: FigmaColors.primaryLight,
    textSecondary: FigmaColors.textSecondary,
    tint: FigmaColors.primary,
    icon: FigmaColors.textSecondary,
    tabIconDefault: FigmaColors.textMuted,
    tabIconSelected: FigmaColors.primary,
    card: FigmaColors.card,
    border: FigmaColors.border,
  },
  dark: {
    text: '#F1F5F9',
    background: '#0F172A',
    backgroundElement: '#1E293B',
    backgroundSelected: '#0F766E',
    textSecondary: '#94A3B8',
    tint: FigmaColors.primary,
    icon: '#94A3B8',
    tabIconDefault: '#64748B',
    tabIconSelected: FigmaColors.primary,
    card: '#1E293B',
    border: '#334155',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 20,
  five: 24,
  six: 32,
  seven: 40,
  eight: 48,
} as const;

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  card: 20,
  modal: 24,
  pill: 9999,
} as const;

export const Shadows = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 2,
  },
  raisedButton: {
    shadowColor: '#00B1A0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
    elevation: 6,
  },
  modal: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
} as const;

export const BottomTabInset = Platform.select({ ios: 65, android: 75 }) ?? 75;
export const MaxContentWidth = 600;
