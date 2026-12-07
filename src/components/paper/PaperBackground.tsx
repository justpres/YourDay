import React, { useMemo } from 'react';
import {
  Dimensions,
  StyleSheet,
  useWindowDimensions,
  View,
  type ViewProps,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { PaperStyle, PaperThemeTokens } from '@/types';

interface PaperBackgroundProps extends ViewProps {
  theme: PaperThemeTokens;
  paperStyle: PaperStyle;
  showMarginLine?: boolean;
  children?: React.ReactNode;
}

const RULED_SPACING = 32;
const DOT_SPACING = 24;
const DOT_INSET = 12;

interface PaperPatternProps {
  width: number;
  height: number;
  paperStyle: PaperStyle;
  ruledLineColor: string;
  marginLineColor: string;
  showMarginLine: boolean;
}

const PaperPatternLayer = React.memo(function PaperPatternLayer({
  width,
  height,
  paperStyle,
  ruledLineColor,
  marginLineColor,
  showMarginLine,
}: PaperPatternProps) {
  const ruledPath = useMemo(() => {
    if (paperStyle !== 'classic_ruled') return '';
    const count = Math.max(12, Math.ceil(height / RULED_SPACING) + 2);
    const segments: string[] = [];
    for (let idx = 1; idx <= count; idx++) {
      const y = idx * RULED_SPACING;
      segments.push(`M 0 ${y} H ${width}`);
    }
    return segments.join(' ');
  }, [height, width, paperStyle]);

  const dotPath = useMemo(() => {
    if (paperStyle !== 'dot_grid') return '';
    const rows = Math.max(16, Math.ceil((height - DOT_INSET) / DOT_SPACING) + 1);
    const cols = Math.max(10, Math.floor((width - DOT_INSET * 2) / DOT_SPACING) + 1);
    const stepX = cols > 1 ? (width - DOT_INSET * 2) / (cols - 1) : DOT_SPACING;
    const segments: string[] = [];
    for (let r = 0; r < rows; r++) {
      const y = DOT_INSET + r * DOT_SPACING;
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

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
      <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
        {paperStyle === 'classic_ruled' ? (
          <>
            <Path d={ruledPath} stroke={ruledLineColor} strokeWidth={1} fill="none" />
            {showMarginLine ? (
              <Path
                d={`M 34 0 V ${height}`}
                stroke={marginLineColor}
                strokeWidth={1.25}
                strokeOpacity={0.75}
                fill="none"
              />
            ) : null}
          </>
        ) : null}
        {paperStyle === 'dot_grid' ? (
          <Path
            d={dotPath}
            stroke={ruledLineColor}
            strokeWidth={2.5}
            strokeLinecap="round"
            fill="none"
          />
        ) : null}
      </Svg>
    </View>
  );
});

export function PaperBackground({
  theme,
  paperStyle,
  showMarginLine = true,
  style,
  children,
  ...rest
}: PaperBackgroundProps) {
  const { width, height } = useWindowDimensions();
  const screenHeight = Dimensions.get('screen').height;
  const svgWidth = Math.max(360, Math.ceil(width));
  // Anchor minimum height to full screen so Android keyboard resize does not recompute the SVG path
  const svgHeight = Math.max(800, Math.ceil(Math.max(height, screenHeight)));

  return (
    <View style={[styles.container, { backgroundColor: theme.paperCanvas }, style]} {...rest}>
      <PaperPatternLayer
        width={svgWidth}
        height={svgHeight}
        paperStyle={paperStyle}
        ruledLineColor={theme.ruledLine}
        marginLineColor={theme.marginLine}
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
});
