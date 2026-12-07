import React from 'react';
import { StyleSheet, View, type ViewProps } from 'react-native';
import Svg, { Circle, Defs, Line, Pattern, Rect } from 'react-native-svg';
import type { PaperStyle, PaperThemeTokens } from '@/types';

interface PaperBackgroundProps extends ViewProps {
  theme: PaperThemeTokens;
  paperStyle: PaperStyle;
  showMarginLine?: boolean;
  children?: React.ReactNode;
}

export function PaperBackground({
  theme,
  paperStyle,
  showMarginLine = true,
  style,
  children,
  ...rest
}: PaperBackgroundProps) {
  return (
    <View style={[styles.container, { backgroundColor: theme.paperCanvas }, style]} {...rest}>
      {paperStyle !== 'blank_sketchbook' ? (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              {paperStyle === 'classic_ruled' ? (
                <Pattern id="ruled-lines" width="32" height="32" patternUnits="userSpaceOnUse">
                  <Line
                    x1="0"
                    y1="31.5"
                    x2="32"
                    y2="31.5"
                    stroke={theme.ruledLine}
                    strokeWidth="1"
                  />
                </Pattern>
              ) : (
                <Pattern id="dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <Circle cx="12" cy="12" r="1.25" fill={theme.ruledLine} />
                </Pattern>
              )}
            </Defs>
            <Rect
              x="0"
              y="0"
              width="100%"
              height="100%"
              fill={paperStyle === 'classic_ruled' ? 'url(#ruled-lines)' : 'url(#dot-grid)'}
            />
            {paperStyle === 'classic_ruled' && showMarginLine ? (
              <Line
                x1="34"
                y1="0"
                x2="34"
                y2="100%"
                stroke={theme.marginLine}
                strokeWidth="1.2"
                strokeOpacity={0.75}
              />
            ) : null}
          </Svg>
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
});
