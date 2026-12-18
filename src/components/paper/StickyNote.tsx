import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { RADIUS, SPACING } from '@/theme/tokens';
import { WashiTape } from './WashiTape';

interface StickyNoteProps {
  backgroundColor: string;
  tapeColor?: string;
  rotateDeg?: number;
  showTape?: boolean;
  style?: ViewStyle;
  children: React.ReactNode;
}

export function StickyNote({
  backgroundColor,
  tapeColor,
  rotateDeg = 0.8,
  showTape = false,
  style,
  children,
}: StickyNoteProps) {
  return (
    <View
      style={[
        styles.note,
        {
          backgroundColor,
          transform: [{ rotate: `${rotateDeg}deg` }],
        },
        style,
      ]}
    >
      {children}
      {showTape && tapeColor ? (
        <View pointerEvents="none" style={styles.tapeAnchor}>
          <WashiTape color={tapeColor} width={64} height={18} rotateDeg={-3} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: {
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.06)',
  },
  tapeAnchor: {
    position: 'absolute',
    top: -9,
    alignSelf: 'center',
    zIndex: 4,
  },
});
