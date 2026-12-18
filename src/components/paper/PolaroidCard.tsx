import React from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import { MoodSticker } from '@/components/icons/PaperStickers';
import { RADIUS, SPACING } from '@/theme/tokens';
import type { MoodId, PaperThemeTokens } from '@/types';
import { PaperText } from './PaperText';
import { WashiTape } from './WashiTape';

interface PolaroidCardProps {
  theme: PaperThemeTokens;
  tapeColor?: string;
  caption?: string;
  maxCaptionLines?: number;
  timestampLabel?: string;
  moodId?: MoodId | null;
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
    moodId,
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
          <PaperText
            variant="hand"
            style={[styles.caption, { color: theme.primaryInk }]}
            numberOfLines={resolvedMaxCaptionLines}
          >
            {caption}
          </PaperText>
        ) : null}
        <View style={styles.metaRow}>
          {timestampLabel ? (
            <PaperText
              variant="display"
              style={[styles.timestamp, { color: theme.pencilSecondary }]}
            >
              {timestampLabel}
            </PaperText>
          ) : (
            <View />
          )}
          {moodId ? <MoodSticker moodId={moodId} size={22} inkColor={theme.primaryInk} /> : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    padding: SPACING.sm,
    paddingBottom: SPACING.md,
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
    borderRadius: RADIUS.xs,
    overflow: 'hidden',
  },
  footer: {
    marginTop: SPACING.sm,
    gap: SPACING.xxs,
  },
  caption: {
    fontSize: 18,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xxs,
  },
  timestamp: {
    fontSize: 18,
  },
});
