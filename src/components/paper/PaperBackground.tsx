import React, { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View, type ViewProps } from 'react-native';
import type { PaperStyle, PaperThemeTokens } from '@/types';

interface PaperBackgroundProps extends ViewProps {
  theme: PaperThemeTokens;
  paperStyle: PaperStyle;
  showMarginLine?: boolean;
  children?: React.ReactNode;
}

const RULED_SPACING = 32;
const DOT_SPACING = 24;

export function PaperBackground({
  theme,
  paperStyle,
  showMarginLine = true,
  style,
  children,
  ...rest
}: PaperBackgroundProps) {
  const { width, height } = useWindowDimensions();

  const ruledLineOffsets = useMemo(() => {
    const count = Math.max(12, Math.ceil(Math.max(height, 800) / RULED_SPACING) + 2);
    return Array.from({ length: count }, (_, idx) => (idx + 1) * RULED_SPACING);
  }, [height]);

  const dotRows = useMemo(() => {
    if (paperStyle !== 'dot_grid') return [];
    const rows = Math.max(16, Math.ceil(Math.max(height, 800) / DOT_SPACING) + 1);
    return Array.from({ length: rows }, (_, idx) => idx);
  }, [height, paperStyle]);

  const dotCols = useMemo(() => {
    if (paperStyle !== 'dot_grid') return [];
    const cols = Math.max(10, Math.floor(Math.max(width, 360) / DOT_SPACING));
    return Array.from({ length: cols }, (_, idx) => idx);
  }, [width, paperStyle]);

  return (
    <View style={[styles.container, { backgroundColor: theme.paperCanvas }, style]} {...rest}>
      {paperStyle === 'classic_ruled' ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip]}>
          {ruledLineOffsets.map((top) => (
            <View
              key={top}
              style={[
                styles.ruledLine,
                {
                  top,
                  backgroundColor: theme.ruledLine,
                },
              ]}
            />
          ))}
          {showMarginLine ? (
            <View
              style={[
                styles.marginLine,
                {
                  backgroundColor: theme.marginLine,
                },
              ]}
            />
          ) : null}
        </View>
      ) : null}

      {paperStyle === 'dot_grid' ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.clip, styles.dotGrid]}>
          {dotRows.map((rowIdx) => (
            <View key={rowIdx} style={styles.dotRow}>
              {dotCols.map((colIdx) => (
                <View
                  key={colIdx}
                  style={[styles.dot, { backgroundColor: theme.ruledLine }]}
                />
              ))}
            </View>
          ))}
        </View>
      ) : null}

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
    left: 34,
    width: 1.25,
    opacity: 0.75,
  },
  dotGrid: {
    paddingTop: 12,
    paddingHorizontal: 12,
    gap: DOT_SPACING - 3,
  },
  dotRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dot: {
    width: 2.5,
    height: 2.5,
    borderRadius: 1.25,
  },
});
