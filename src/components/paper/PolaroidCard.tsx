import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { PAPER_FONTS } from '@/theme/tokens';
import type { PaperThemeTokens } from '@/types';
import { WashiTape } from './WashiTape';

interface PolaroidCardProps {
  theme: PaperThemeTokens;
  tapeColor?: string;
  caption?: string;
  maxCaptionLines?: number;
  timestampLabel?: string;
  moodEmoji?: string | null;
  rotateDeg?: number;
  style?: ViewStyle;
  children: React.ReactNode;
}

export function PolaroidCard(props: PolaroidCardProps) {
  const {
    theme,
    tapeColor,
    caption,
    timestampLabel,
    moodEmoji,
    rotateDeg = -0.8,
    style,
    children,
  } = props;
  const resolvedMaxCaptionLines = 'maxCaptionLines' in props ? props.maxCaptionLines : 3;

  return (
    <View
      style={[
        styles.frame,
        {
          backgroundColor: theme.polaroidFrame,
          borderColor: theme.ruledLine,
          transform: [{ rotate: `${rotateDeg}deg` }],
        },
        style,
      ]}
    >
      <View style={styles.tapeAnchor}>
        <WashiTape color={tapeColor ?? theme.washiYellow} width={88} height={22} rotateDeg={2.5} />
      </View>
      <View style={styles.mediaSlot}>{children}</View>
      <View style={styles.footer}>
        {caption ? (
          <Text
            style={[
              styles.caption,
              { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
            ]}
            numberOfLines={resolvedMaxCaptionLines}
          >
            {caption}
          </Text>
        ) : null}
        <View style={styles.metaRow}>
          {timestampLabel ? (
            <Text
              style={[
                styles.timestamp,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.displayHand },
              ]}
            >
              {timestampLabel}
            </Text>
          ) : (
            <View />
          )}
          {moodEmoji ? <Text style={styles.mood}>{moodEmoji}</Text> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: 6,
    borderWidth: 1,
    padding: 12,
    paddingBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  tapeAnchor: {
    position: 'absolute',
    top: -11,
    alignSelf: 'center',
    zIndex: 4,
  },
  mediaSlot: {
    borderRadius: 4,
    overflow: 'hidden',
  },
  footer: {
    marginTop: 10,
    gap: 4,
  },
  caption: {
    fontSize: 18,
    lineHeight: 23,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timestamp: {
    fontSize: 17,
  },
  mood: {
    fontSize: 18,
  },
});
