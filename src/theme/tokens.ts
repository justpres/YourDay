import { Platform } from 'react-native';
import type { PaperThemeMode, PaperThemeTokens } from '@/types';

export const DAY_PAPER_THEME: PaperThemeTokens = {
  mode: 'day_paper',
  paperCanvas: '#FDFBF7',
  paperElevated: '#F7F3EA',
  ruledLine: '#DCE4EC',
  marginLine: '#E8A5A5',
  primaryInk: '#2B303A',
  pencilSecondary: '#6E747E',
  washiYellow: '#FCE38A',
  washiSage: '#D9F2D0',
  washiBlush: '#FADADD',
  washiSky: '#D6ECFA',
  inkAccent: '#C96B4B',
  burnEmber: '#D15B47',
  polaroidFrame: '#FFFFFF',
};

export const MIDNIGHT_SKETCHPAD_THEME: PaperThemeTokens = {
  mode: 'midnight_sketchpad',
  paperCanvas: '#1C1B19',
  paperElevated: '#262421',
  ruledLine: '#2E2C28',
  marginLine: '#5C3B3B',
  primaryInk: '#EDE8DF',
  pencilSecondary: '#9A948A',
  washiYellow: '#4A4128',
  washiSage: '#2B3D2F',
  washiBlush: '#472E33',
  washiSky: '#273A4A',
  inkAccent: '#B85838',
  burnEmber: '#E0725E',
  polaroidFrame: '#2A2825',
};

export const PAPER_FONTS = {
  displayHand: Platform.select({ ios: 'Caveat-SemiBold', default: 'Caveat_600SemiBold' }),
  bodyHand: Platform.select({ ios: 'PatrickHand-Regular', default: 'PatrickHand_400Regular' }),
  uiRegular: Platform.select({ ios: 'Nunito-Regular', default: 'Nunito_400Regular' }),
  uiSemiBold: Platform.select({ ios: 'Nunito-SemiBold', default: 'Nunito_600SemiBold' }),
  uiBold: Platform.select({ ios: 'Nunito-Bold', default: 'Nunito_700Bold' }),
} as const;

export function resolvePaperTheme(
  mode: PaperThemeMode,
  systemScheme: 'light' | 'dark' | null | undefined,
): PaperThemeTokens {
  if (mode === 'midnight_sketchpad') {
    return MIDNIGHT_SKETCHPAD_THEME;
  }
  if (mode === 'system' && systemScheme === 'dark') {
    return MIDNIGHT_SKETCHPAD_THEME;
  }
  return DAY_PAPER_THEME;
}

export function getContrastInkForCard(hexColor: string | null | undefined): string {
  if (!hexColor) return DAY_PAPER_THEME.primaryInk;
  const cleaned = hexColor.replace('#', '');
  if (cleaned.length !== 6) return DAY_PAPER_THEME.primaryInk;
  const r = parseInt(cleaned.slice(0, 2), 16);
  const g = parseInt(cleaned.slice(2, 4), 16);
  const b = parseInt(cleaned.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.45 ? '#F5F1E8' : '#2B303A';
}
