import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

export type SizeClass = 'compact' | 'phone' | 'medium' | 'expanded';

/**
 * Shared iOS/iPadOS Modal supportedOrientations list so RN Modal never locks
 * tablets or landscape phones back to portrait-only when orientation is "default".
 */
export const ALL_MODAL_ORIENTATIONS = [
  'portrait',
  'portrait-upside-down',
  'landscape',
  'landscape-left',
  'landscape-right',
] as const;

/**
 * Computes the horizontal pageX threshold separating left (previous) vs right (next)
 * taps on centered story / Wrapped cards across phones and wide tablets/iPads.
 */
export function computeStoryPrevTapThresholdX(
  windowWidth: number,
  storyMaxWidth: number | undefined,
  horizontalMargin: number,
  leftFraction = 0.35,
): number {
  const safeWindowWidth = Number.isFinite(windowWidth) && windowWidth > 0 ? windowWidth : 390;
  const availableWidth = Math.max(0, safeWindowWidth - horizontalMargin * 2);
  const cardWidth =
    storyMaxWidth != null ? Math.min(availableWidth, storyMaxWidth) : availableWidth;
  const cardLeft = (safeWindowWidth - cardWidth) / 2;
  return cardLeft + cardWidth * leftFraction;
}

export interface ResponsiveMetrics {
  width: number;
  height: number;
  sizeClass: SizeClass;
  isCompact: boolean;
  isPhone: boolean;
  isMedium: boolean;
  isExpanded: boolean;
  isTabletWidth: boolean;
  isLandscape: boolean;
  isShortHeight: boolean;
  contentMaxWidth: number;
  readingMaxWidth: number;
  modalMaxWidth: number | undefined;
  storyMaxWidth: number | undefined;
  cardColumns: 1 | 2;
  useSplitSpread: boolean;
  booksPerCoverShelf: 2 | 3 | 4;
  booksPerSpineShelf: 4 | 5 | 7 | 9;
  screenMarginHorizontal: number;
}

export interface ResponsiveLayout extends ResponsiveMetrics {
  insets: EdgeInsets;
  safeHorizontalPaddingLeft: number;
  safeHorizontalPaddingRight: number;
}

/**
 * Pure breakpoint & layout calculator driven by live window dimensions.
 * Directly unit-testable without DOM or native bridge dependencies.
 */
export function computeResponsiveMetrics(width: number, height: number): ResponsiveMetrics {
  const safeWidth = Number.isFinite(width) && width > 0 ? width : 390;
  const safeHeight = Number.isFinite(height) && height > 0 ? height : 844;

  let sizeClass: SizeClass;
  if (safeWidth < 360) {
    sizeClass = 'compact';
  } else if (safeWidth < 600) {
    sizeClass = 'phone';
  } else if (safeWidth < 900) {
    sizeClass = 'medium';
  } else {
    sizeClass = 'expanded';
  }

  const isCompact = sizeClass === 'compact';
  const isPhone = sizeClass === 'phone';
  const isMedium = sizeClass === 'medium';
  const isExpanded = sizeClass === 'expanded';
  const isTabletWidth = safeWidth >= 600;
  const isLandscape = safeWidth > safeHeight;
  const isShortHeight = safeHeight < 520;

  const contentMaxWidth = isExpanded ? 1040 : isMedium ? 760 : 640;
  const readingMaxWidth = isTabletWidth ? 720 : 640;
  const modalMaxWidth = isTabletWidth ? 580 : undefined;
  const storyMaxWidth = isTabletWidth ? 520 : undefined;
  const cardColumns: 1 | 2 = isTabletWidth ? 2 : 1;
  const useSplitSpread = safeWidth >= 840;

  const booksPerCoverShelf: 2 | 3 | 4 = isExpanded ? 4 : isMedium ? 3 : 2;
  const booksPerSpineShelf: 4 | 5 | 7 | 9 = isExpanded
    ? 9
    : isMedium
      ? 7
      : isPhone
        ? 5
        : 4;
  const screenMarginHorizontal = isCompact ? 12 : isPhone ? 16 : 24;

  return {
    width: safeWidth,
    height: safeHeight,
    sizeClass,
    isCompact,
    isPhone,
    isMedium,
    isExpanded,
    isTabletWidth,
    isLandscape,
    isShortHeight,
    contentMaxWidth,
    readingMaxWidth,
    modalMaxWidth,
    storyMaxWidth,
    cardColumns,
    useSplitSpread,
    booksPerCoverShelf,
    booksPerSpineShelf,
    screenMarginHorizontal,
  };
}

/**
 * Single responsive source of truth for YourDay across phones, foldables,
 * Android tablets, iPads, Split View, Stage Manager, and landscape rotations.
 */
export function useResponsiveLayout(): ResponsiveLayout {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return useMemo(() => {
    const metrics = computeResponsiveMetrics(width, height);
    return {
      ...metrics,
      insets,
      safeHorizontalPaddingLeft: metrics.screenMarginHorizontal + insets.left,
      safeHorizontalPaddingRight: metrics.screenMarginHorizontal + insets.right,
    };
  }, [width, height, insets]);
}
