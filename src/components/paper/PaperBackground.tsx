import React, { useMemo } from 'react';
import {
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { computeResponsiveMetrics } from '@/theme/responsive';
import { LAYOUT } from '@/theme/tokens';
import type { PaperStyle, PaperThemeTokens } from '@/types';

interface PaperBackgroundProps extends ViewProps {
  theme: PaperThemeTokens;
  paperStyle: PaperStyle;
  showMarginLine?: boolean;
  canvasMaxWidth?: number;
  children?: React.ReactNode;
}

const RULED_SPACING = 32;
const DOT_SPACING_COMPACT = 24;
const DOT_SPACING_WIDE = 28;
const DOT_INSET = 12;

interface PaperPatternProps {
  width: number;
  height: number;
  paperStyle: PaperStyle;
  ruledLineColor: string;
  marginLineColor: string;
  marginLineLeft: number;
  showMarginLine: boolean;
}

class SvgLayerErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Gracefully fall back to solid paper canvas if native SVG fails on a device
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const PaperPatternLayer = React.memo(function PaperPatternLayer({
  width,
  height,
  paperStyle,
  ruledLineColor,
  marginLineColor,
  marginLineLeft,
  showMarginLine,
}: PaperPatternProps) {
  const ruledLineOffsets = useMemo(() => {
    if (paperStyle !== 'classic_ruled') return [];
    const count = Math.max(12, Math.ceil(height / RULED_SPACING) + 2);
    return Array.from({ length: count }, (_, idx) => (idx + 1) * RULED_SPACING);
  }, [height, paperStyle]);

  const dotPath = useMemo(() => {
    if (paperStyle !== 'dot_grid') return '';
    const dotSpacing = width >= 768 ? DOT_SPACING_WIDE : DOT_SPACING_COMPACT;
    const rows = Math.max(12, Math.ceil((height - DOT_INSET) / dotSpacing) + 1);
    const cols = Math.max(10, Math.floor((width - DOT_INSET * 2) / dotSpacing) + 1);
    const stepX = cols > 1 ? (width - DOT_INSET * 2) / (cols - 1) : dotSpacing;
    const segments: string[] = [];
    for (let r = 0; r < rows; r++) {
      const y = DOT_INSET + r * dotSpacing;
      for (let c = 0; c < cols; c++) {
        const x = Math.round((DOT_INSET + c * stepX) * 10) / 10;
        segments.push(`M ${x} ${y} h 0.2`);
      }
    }
    return segments.join(' ');
  }, [height, width, paperStyle]);

  if (paperStyle === 'blank_sketchbook') {
    return null;
  }

  if (paperStyle === 'classic_ruled') {
    return (
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
        {ruledLineOffsets.map((top) => (
          <View
            key={top}
            style={[styles.ruledLine, { top, backgroundColor: ruledLineColor }]}
          />
        ))}
        {showMarginLine ? (
          <View
            style={[
              styles.marginLine,
              { left: marginLineLeft, backgroundColor: marginLineColor },
            ]}
          />
        ) : null}
      </View>
    );
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <SvgLayerErrorBoundary>
        <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
          <Path
            d={dotPath}
            stroke={ruledLineColor}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        </Svg>
      </SvgLayerErrorBoundary>
    </View>
  );
});

export function PaperBackground({
  theme,
  paperStyle,
  showMarginLine = true,
  canvasMaxWidth,
  style,
  children,
  ...rest
}: PaperBackgroundProps) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const metrics = useMemo(() => computeResponsiveMetrics(width, height), [width, height]);
  const svgWidth = Math.max(320, Math.ceil(metrics.width));
  const svgHeight = Math.max(360, Math.ceil(metrics.height));
  const referenceMaxWidth = canvasMaxWidth ?? metrics.contentMaxWidth;
  const safeCanvasWidth = Math.max(0, metrics.width - insets.left - insets.right);
  const contentLeftOffset =
    safeCanvasWidth > referenceMaxWidth
      ? insets.left + Math.round((safeCanvasWidth - referenceMaxWidth) / 2)
      : insets.left;
  const marginLineLeft = contentLeftOffset + LAYOUT.ruledMarginLineLeft;

  return (
    <View style={[styles.container, { backgroundColor: theme.paperCanvas }, style]} {...rest}>
      <PaperPatternLayer
        width={svgWidth}
        height={svgHeight}
        paperStyle={paperStyle}
        ruledLineColor={theme.ruledLine}
        marginLineColor={theme.marginLine}
        marginLineLeft={marginLineLeft}
        showMarginLine={showMarginLine}
      />
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  clip: {
    overflow: 'hidden',
  },
  ruledLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
  },
  marginLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: LAYOUT.ruledMarginLineLeft,
    width: 1.25,
    opacity: 0.75,
  },
});
