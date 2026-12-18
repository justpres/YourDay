import { Platform, type TextStyle } from 'react-native';
import type { PaperStyle, PaperThemeMode, PaperThemeTokens } from '@/types';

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

/**
 * Material Design 3 & Apple HIG aligned 8pt/4pt spatial scale.
 * Primary structural rhythm uses 8dp multiples; 4dp/12dp serve micro-alignment & compact controls.
 */
export const SPACING = {
  xxs: 4,
  xs: 8,
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const RADIUS = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  pill: 999,
} as const;

export const TOUCH = {
  minTarget: 44,
  comfortableTarget: 48,
  chipMinHeight: 36,
} as const;

export const LAYOUT = {
  ruledMarginLineLeft: 24,
  ruledContentLeftPad: 32,
  screenMarginHorizontal: 16,
  screenTopPadding: 16,
  screenBottomPadding: 40,
  maxContentWidth: 640,
} as const;

export interface ScreenHorizontalPaddingOptions {
  maxWidth?: number;
  horizontalMargin?: number;
}

export function getScreenHorizontalPadding(
  paperStyle: PaperStyle,
  options?: ScreenHorizontalPaddingOptions,
): {
  paddingLeft: number;
  paddingRight: number;
  width: '100%';
  maxWidth: number;
  alignSelf: 'center';
} {
  const margin = options?.horizontalMargin ?? LAYOUT.screenMarginHorizontal;
  const maxWidth = options?.maxWidth ?? LAYOUT.maxContentWidth;
  return {
    paddingLeft:
      paperStyle === 'classic_ruled' ? Math.max(LAYOUT.ruledContentLeftPad, margin) : margin,
    paddingRight: margin,
    width: '100%',
    maxWidth,
    alignSelf: 'center',
  };
}

export type PaperTextVariant = 'display' | 'hand' | 'uiRegular' | 'uiSemiBold' | 'uiBold';

/**
 * Computes safe fontFamily and vertical lineHeight for custom fonts.
 * Horizontal overhang room for slanted script fonts (Caveat, PatrickHand) is applied
 * inside PaperText's Spannable layout via native NBSP (`\u00A0`) rather than TextView
 * padding, because Android AppCompatTextView subtracts padding back out of layoutWidth.
 */
export function getSafeTextMetrics(
  variant: PaperTextVariant,
  fontSize: number,
  centered = false,
): TextStyle {
  switch (variant) {
    case 'display':
      return {
        fontFamily: PAPER_FONTS.displayHand,
        lineHeight: Math.ceil(fontSize * 1.32),
        ...(centered ? { textAlign: 'center' as const } : null),
      };
    case 'hand':
      return {
        fontFamily: PAPER_FONTS.bodyHand,
        lineHeight: Math.ceil(fontSize * 1.34),
        ...(centered ? { textAlign: 'center' as const } : null),
      };
    case 'uiBold':
      return {
        fontFamily: PAPER_FONTS.uiBold,
        ...(centered ? { textAlign: 'center' as const } : null),
      };
    case 'uiSemiBold':
      return {
        fontFamily: PAPER_FONTS.uiSemiBold,
        ...(centered ? { textAlign: 'center' as const } : null),
      };
    case 'uiRegular':
    default:
      return {
        fontFamily: PAPER_FONTS.uiRegular,
        ...(centered ? { textAlign: 'center' as const } : null),
      };
  }
}

export const BOOK_COVER_PALETTE = [
  { id: 'terracotta', label: 'Terracotta', cover: '#C96B4B', spine: '#A24E33' },
  { id: 'sage', label: 'Sage Linen', cover: '#7F9C84', spine: '#5F7B64' },
  { id: 'ochre', label: 'Warm Ochre', cover: '#D4A553', spine: '#AE8237' },
  { id: 'blush', label: 'Dusty Rose', cover: '#C98A92', spine: '#A3666E' },
  { id: 'slate', label: 'Evening Slate', cover: '#6E859E', spine: '#51677E' },
  { id: 'lavender', label: 'Muted Iris', cover: '#8E80A8', spine: '#6E6188' },
  { id: 'espresso', label: 'Espresso Cloth', cover: '#4A3F38', spine: '#322A25' },
] as const;

export function getBookSpineColor(coverHex: string): string {
  const match = BOOK_COVER_PALETTE.find(
    (entry) => entry.cover.toLowerCase() === coverHex.toLowerCase(),
  );
  if (match) return match.spine;
  const cleaned = coverHex.replace('#', '');
  if (cleaned.length !== 6) return '#3A3430';
  const r = Math.max(0, Math.round(parseInt(cleaned.slice(0, 2), 16) * 0.78));
  const g = Math.max(0, Math.round(parseInt(cleaned.slice(2, 4), 16) * 0.78));
  const b = Math.max(0, Math.round(parseInt(cleaned.slice(4, 6), 16) * 0.78));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

export interface BookshelfPalette {
  frameOuter: string;
  frameInner: string;
  backboard: string;
  backboardShadow: string;
  plankTop: string;
  plankFront: string;
  plankHighlight: string;
  plankGrain: string;
  plankShadow: string;
  pageEdge: string;
  pageEdgeLine: string;
  paperPlate: string;
  paperPlateBorder: string;
  ghostBg: string;
  ghostBorder: string;
}

export const BOOKSHELF_PALETTES: Record<'day_paper' | 'midnight_sketchpad', BookshelfPalette> = {
  day_paper: {
    frameOuter: '#B8895C',
    frameInner: '#986C43',
    backboard: '#EFE5D3',
    backboardShadow: 'rgba(92, 64, 38, 0.14)',
    plankTop: '#D6AC7E',
    plankFront: '#AC7C4F',
    plankHighlight: 'rgba(255, 248, 232, 0.45)',
    plankGrain: 'rgba(116, 76, 40, 0.22)',
    plankShadow: 'rgba(64, 42, 22, 0.20)',
    pageEdge: '#FAF5E8',
    pageEdgeLine: '#DDD2BC',
    paperPlate: '#FAF5E8',
    paperPlateBorder: '#DFD4BE',
    ghostBg: 'rgba(253, 251, 247, 0.45)',
    ghostBorder: '#B39778',
  },
  midnight_sketchpad: {
    frameOuter: '#4A392B',
    frameInner: '#34271D',
    backboard: '#171411',
    backboardShadow: 'rgba(0, 0, 0, 0.48)',
    plankTop: '#604B38',
    plankFront: '#3C2D21',
    plankHighlight: 'rgba(237, 220, 198, 0.16)',
    plankGrain: 'rgba(22, 14, 9, 0.35)',
    plankShadow: 'rgba(0, 0, 0, 0.54)',
    pageEdge: '#E8DFCC',
    pageEdgeLine: '#B8AE9A',
    paperPlate: '#F5EFE2',
    paperPlateBorder: '#D5CBB7',
    ghostBg: 'rgba(38, 34, 29, 0.65)',
    ghostBorder: '#695848',
  },
};

export function getBookshelfPalette(
  mode: 'day_paper' | 'midnight_sketchpad',
): BookshelfPalette {
  return BOOKSHELF_PALETTES[mode];
}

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
  return luminance < 0.48 ? '#F5F1E8' : '#2B303A';
}
