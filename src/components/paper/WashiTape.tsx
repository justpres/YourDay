import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

interface WashiTapeProps {
  color: string;
  width?: number;
  height?: number;
  rotateDeg?: number;
  style?: ViewStyle;
}

export function WashiTape({
  color,
  width = 84,
  height = 22,
  rotateDeg = -3,
  style,
}: WashiTapeProps) {
  return (
    <View
      pointerEvents="none"
      style={[
        styles.tape,
        {
          backgroundColor: color,
          width,
          height,
          transform: [{ rotate: `${rotateDeg}deg` }],
        },
        style,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  tape: {
    opacity: 0.85,
    borderRadius: 2,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
});
