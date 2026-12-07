import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { formatDistanceToNow } from 'date-fns';
import { Eye, X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaperBackground, StickyNote } from '@/components/paper';
import { BotAvatar } from '@/squad/BotAvatar';
import { PAPER_FONTS } from '@/theme/tokens';
import type {
  BotReaction,
  MemoRecord,
  PaperStyle,
  PaperThemeTokens,
  SquadBot,
} from '@/types';

interface MarginNotesSheetProps {
  visible: boolean;
  onClose: () => void;
  memo: MemoRecord;
  reactions: BotReaction[];
  allReactionsCount: number;
  bots: SquadBot[];
  theme: PaperThemeTokens;
  paperStyle: PaperStyle;
}

export const MarginNotesSheet = React.memo(function MarginNotesSheet({
  visible,
  onClose,
  memo,
  reactions,
  allReactionsCount,
  bots,
  theme,
  paperStyle,
}: MarginNotesSheetProps) {
  const insets = useSafeAreaInsets();
  const botById = useMemo(() => new Map(bots.map((b) => [b.id, b])), [bots]);
  const pollSticker = memo.stickers.find((s) => s.kind === 'poll');
  const noteColors = [theme.washiYellow, theme.washiSage, theme.washiBlush, theme.washiSky];
  const totalPollVotes = useMemo(
    () => reactions.filter((r) => r.pollVoteIndex != null).length,
    [reactions],
  );
  const remainingCount = allReactionsCount - reactions.length;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View style={[styles.sheet, { borderColor: theme.ruledLine }]}>
          <PaperBackground theme={theme} paperStyle={paperStyle} showMarginLine={false}>
            <View style={[styles.handle, { backgroundColor: theme.ruledLine }]} />
            <View style={[styles.header, { borderBottomColor: theme.ruledLine }]}>
              <View style={styles.headerLeft}>
                <Eye size={18} color={theme.inkAccent} />
                <Text
                  style={[
                    styles.title,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                  ]}
                >
                  Margin Notes
                </Text>
                <View style={[styles.countPill, { backgroundColor: theme.washiYellow }]}>
                  <Text
                    style={[
                      styles.countText,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                    ]}
                  >
                    {reactions.length} seen
                  </Text>
                </View>
              </View>
              <Pressable onPress={onClose} hitSlop={12}>
                <X size={20} color={theme.pencilSecondary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(20, insets.bottom + 16) },
              ]}
            >
              {pollSticker && pollSticker.kind === 'poll' ? (
                <View
                  style={[
                    styles.pollCard,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <Text
                    style={[
                      styles.pollQuestion,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                    ]}
                  >
                    Poll: {pollSticker.question}
                  </Text>
                  {pollSticker.options.map((opt, idx) => {
                    const votes = reactions.filter((r) => r.pollVoteIndex === idx).length;
                    const pct =
                      totalPollVotes > 0 ? Math.round((votes / totalPollVotes) * 100) : 0;
                    return (
                      <View key={`${idx}-${opt}`} style={styles.pollRow}>
                        <View style={styles.pollLabelRow}>
                          <Text
                            style={[
                              styles.pollOptionText,
                              { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                            ]}
                          >
                            {opt}
                          </Text>
                          <Text
                            style={[
                              styles.pollPct,
                              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                            ]}
                          >
                            {votes} ({pct}%)
                          </Text>
                        </View>
                        <View style={[styles.barTrack, { backgroundColor: theme.ruledLine }]}>
                          <View
                            style={[
                              styles.barFill,
                              { backgroundColor: theme.inkAccent, width: `${pct}%` },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              ) : null}

              {reactions.length === 0 ? (
                <View style={styles.emptyBox}>
                  <Text
                    style={[
                      styles.emptyTitle,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                    ]}
                  >
                    Your squad is flipping to your page...
                  </Text>
                  <Text
                    style={[
                      styles.emptySub,
                      { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                    ]}
                  >
                    Views trickle in naturally over the next few moments ({allReactionsCount}{' '}
                    {allReactionsCount === 1 ? 'buddy' : 'buddies'} on their way).
                  </Text>
                </View>
              ) : (
                reactions.map((rx, index) => {
                  const bot = botById.get(rx.botId);
                  if (!bot) return null;
                  const seenAgo = formatDistanceToNow(rx.viewedAt, { addSuffix: true });
                  return (
                    <View key={rx.id} style={styles.viewerBlock}>
                      <View style={styles.viewerRow}>
                        <BotAvatar
                          styleId={bot.avatarStyle}
                          seed={bot.avatarSeed}
                          label={bot.name}
                          bgColor={bot.avatarBgColor}
                          size={42}
                          borderColor={theme.ruledLine}
                        />
                        <View style={styles.viewerMeta}>
                          <Text
                            style={[
                              styles.botName,
                              { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                            ]}
                          >
                            {bot.name}
                          </Text>
                          <Text
                            style={[
                              styles.seenTime,
                              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                            ]}
                          >
                            peeked {seenAgo}
                          </Text>
                        </View>
                        <Text style={styles.reactionEmoji}>{rx.emoji}</Text>
                      </View>

                      {rx.noteText ? (
                        <StickyNote
                          backgroundColor={noteColors[index % noteColors.length]}
                          rotateDeg={index % 2 === 0 ? -0.6 : 0.7}
                          style={styles.noteCard}
                        >
                          <Text
                            style={[
                              styles.noteText,
                              { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                            ]}
                          >
                            {rx.noteText}
                          </Text>
                        </StickyNote>
                      ) : null}

                      {rx.promptReply ? (
                        <Text
                          style={[
                            styles.promptReply,
                            { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.bodyHand },
                          ]}
                        >
                          ↳ &ldquo;{rx.promptReply}&rdquo;
                        </Text>
                      ) : null}
                    </View>
                  );
                })
              )}

              {remainingCount > 0 && reactions.length > 0 ? (
                <Text
                  style={[
                    styles.moreHint,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                  ]}
                >
                  {remainingCount} more squad {remainingCount === 1 ? 'buddy' : 'buddies'} peeking
                  soon...
                </Text>
              ) : null}
            </ScrollView>
          </PaperBackground>
        </View>
      </View>
    </Modal>
  );
});

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.42)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  sheet: {
    height: '66%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    borderTopWidth: 1,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 26,
  },
  countPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  countText: {
    fontSize: 12,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 16,
  },
  pollCard: {
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    gap: 8,
  },
  pollQuestion: {
    fontSize: 18,
  },
  pollRow: {
    gap: 4,
  },
  pollLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  pollOptionText: {
    fontSize: 13,
  },
  pollPct: {
    fontSize: 12,
  },
  barTrack: {
    height: 7,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  emptyBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: {
    fontSize: 20,
  },
  emptySub: {
    fontSize: 13,
    textAlign: 'center',
  },
  viewerBlock: {
    gap: 8,
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  viewerMeta: {
    flex: 1,
  },
  botName: {
    fontSize: 15,
  },
  seenTime: {
    fontSize: 12,
  },
  reactionEmoji: {
    fontSize: 22,
  },
  noteCard: {
    marginLeft: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  noteText: {
    fontSize: 17,
    lineHeight: 22,
  },
  promptReply: {
    marginLeft: 16,
    fontSize: 15,
  },
  moreHint: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 4,
  },
});
