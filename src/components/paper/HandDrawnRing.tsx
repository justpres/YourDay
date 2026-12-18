import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

interface HandDrawnRingProps {
  size: number;
  active: boolean;
  strokeColor: string;
  secondaryColor?: string;
  children: React.ReactNode;
}

class RingSvgErrorBoundary extends React.Component<
  { fallback: React.ReactNode; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(): void {
    // Fall back to standard View border ring if native SVG fails
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

export function HandDrawnRing({
  size,
  active,
  strokeColor,
  secondaryColor,
  children,
}: HandDrawnRingProps) {
  const strokeWidth = active ? 3.2 : 2;
  const fallbackRing = (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: size / 2,
          borderWidth: strokeWidth,
          borderColor: strokeColor,
          borderStyle: active ? 'solid' : 'dashed',
        },
      ]}
    />
  );

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      <RingSvgErrorBoundary fallback={fallbackRing}>
        <Svg width={size} height={size} viewBox="0 0 120 120" style={StyleSheet.absoluteFill}>
          <Path
            d="M 60 6 C 92 5, 115 28, 114 60 C 113 91, 90 115, 59 114 C 27 113, 6 91, 7 59 C 8 28, 30 7, 60 6 Z"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={active ? undefined : '6 6'}
          />
          {active && secondaryColor ? (
            <Path
              d="M 62 9 C 90 9, 112 31, 111 61 C 110 89, 88 112, 58 111 C 29 110, 9 88, 10 58 C 11 30, 32 10, 62 9 Z"
              fill="none"
              stroke={secondaryColor}
              strokeWidth={1.6}
              strokeOpacity={0.65}
              strokeLinecap="round"
            />
          ) : null}
        </Svg>
      </RingSvgErrorBoundary>
      <View style={[styles.inner, { width: size - 16, height: size - 16, borderRadius: (size - 16) / 2 }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  inner: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
