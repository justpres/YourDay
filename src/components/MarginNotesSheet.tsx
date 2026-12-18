import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { formatDistanceToNow } from 'date-fns';
import { Eye, X } from 'lucide-react-native';
import { ReactionSticker } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { ALL_MODAL_ORIENTATIONS, useResponsiveLayout } from '@/theme/responsive';
import { RADIUS, SPACING, TOUCH } from '@/theme/tokens';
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
  const layout = useResponsiveLayout();
  const { insets } = layout;
  const { isLocked, isBackgroundBlurred } = useApp();
  const botById = useMemo(() => new Map(bots.map((b) => [b.id, b])), [bots]);
  const pollSticker = memo.stickers.find((s) => s.kind === 'poll');
  const noteColors = [theme.washiYellow, theme.washiSage, theme.washiBlush, theme.washiSky];
  const totalPollVotes = useMemo(
    () => reactions.filter((r) => r.pollVoteIndex != null).length,
    [reactions],
  );
  const remainingCount = Math.max(0, allReactionsCount - reactions.length);
  const effectiveVisible = visible && !isLocked && !isBackgroundBlurred;

  return (
    <Modal
      visible={effectiveVisible}
      animationType="slide"
      transparent
      statusBarTranslucent
      supportedOrientations={[...ALL_MODAL_ORIENTATIONS]}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.backdrop,
          { paddingLeft: insets.left, paddingRight: insets.right },
        ]}
      >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              borderColor: theme.ruledLine,
              height: layout.isShortHeight ? '88%' : '66%',
              maxHeight: layout.isShortHeight ? '92%' : '82%',
            },
            layout.modalMaxWidth
              ? {
                  maxWidth: layout.modalMaxWidth,
                  width: '100%',
                  alignSelf: 'center',
                  borderLeftWidth: 1,
                  borderRightWidth: 1,
                }
              : null,
          ]}
        >
          <PaperBackground theme={theme} paperStyle={paperStyle} showMarginLine={false}>
            <View style={[styles.handle, { backgroundColor: theme.ruledLine }]} />
            <View style={[styles.header, { borderBottomColor: theme.ruledLine }]}>
              <View style={styles.headerLeft}>
                <Eye size={18} color={theme.inkAccent} />
                <PaperText variant="display" style={[styles.title, { color: theme.primaryInk }]}>
                  Margin Notes
                </PaperText>
                <View style={[styles.countPill, { backgroundColor: theme.washiYellow }]}>
                  <PaperText
                    variant="uiBold"
                    style={[styles.countText, { color: theme.primaryInk }]}
                  >
                    {reactions.length} seen
                  </PaperText>
                </View>
              </View>
              <Pressable
                onPress={onClose}
                accessibilityLabel="Close Margin Notes"
                style={styles.closeBtn}
              >
                <X size={20} color={theme.pencilSecondary} />
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={[
                styles.scrollContent,
                { paddingBottom: Math.max(SPACING.lg, insets.bottom + SPACING.md) },
              ]}
            >
              {pollSticker && pollSticker.kind === 'poll' ? (
                <View
                  style={[
                    styles.pollCard,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText
                    variant="hand"
                    style={[styles.pollQuestion, { color: theme.primaryInk }]}
                  >
                    Poll: {pollSticker.question}
                  </PaperText>
                  {pollSticker.options.map((opt, idx) => {
                    const votes = reactions.filter((r) => r.pollVoteIndex === idx).length;
                    const pct =
                      totalPollVotes > 0 ? Math.round((votes / totalPollVotes) * 100) : 0;
                    return (
                      <View key={`${idx}-${opt}`} style={styles.pollRow}>
                        <View style={styles.pollLabelRow}>
                          <PaperText
                            variant="uiSemiBold"
                            style={[styles.pollOptionText, { color: theme.primaryInk }]}
                          >
                            {opt}
                          </PaperText>
                          <PaperText
                            variant="uiRegular"
                            style={[styles.pollPct, { color: theme.pencilSecondary }]}
                          >
                            {votes} ({pct}%)
                          </PaperText>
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
                  <PaperText
                    variant="hand"
                    centered
                    style={[styles.emptyTitle, { color: theme.primaryInk }]}
                  >
                    {allReactionsCount > 0
                      ? 'Your squad is flipping to your page...'
                      : 'Quiet solo page'}
                  </PaperText>
                  <PaperText
                    variant="uiRegular"
                    centered
                    style={[styles.emptySub, { color: theme.pencilSecondary }]}
                  >
                    {allReactionsCount > 0
                      ? `Views trickle in naturally over the next few moments (${allReactionsCount} ${
                          allReactionsCount === 1 ? 'buddy' : 'buddies'
                        } on their way).`
                      : 'All squad buddies were paused when you created this page.'}
                  </PaperText>
                </View>
              ) : (
                reactions.map((rx, index) => {
                  const bot = botById.get(rx.botId);
                  const displayName = bot?.name ?? 'Past Buddy';
                  const avatarStyle = bot?.avatarStyle ?? 'notionists';
                  const avatarSeed = bot?.avatarSeed ?? rx.botId;
                  const avatarBgColor = bot?.avatarBgColor ?? theme.washiYellow;
                  const seenAgo = formatDistanceToNow(rx.viewedAt, { addSuffix: true });
                  return (
                    <View key={rx.id} style={styles.viewerBlock}>
                      <View style={styles.viewerRow}>
                        <BotAvatar
                          styleId={avatarStyle}
                          seed={avatarSeed}
                          label={displayName}
                          bgColor={avatarBgColor}
                          size={42}
                          borderColor={theme.ruledLine}
                        />
                        <View style={styles.viewerMeta}>
                          <PaperText
                            variant="uiBold"
                            style={[styles.botName, { color: theme.primaryInk }]}
                          >
                            {displayName}
                          </PaperText>
                          <PaperText
                            variant="uiRegular"
                            style={[styles.seenTime, { color: theme.pencilSecondary }]}
                          >
                            peeked {seenAgo}
                          </PaperText>
                        </View>
                        <View style={styles.stickerWrap}>
                          <ReactionSticker
                            reactionKey={rx.emoji}
                            size={26}
                            inkColor={theme.primaryInk}
                          />
                        </View>
                      </View>

                      {rx.noteText ? (
                        <StickyNote
                          backgroundColor={noteColors[index % noteColors.length]}
                          rotateDeg={index % 2 === 0 ? -0.6 : 0.7}
                          style={styles.noteCard}
                        >
                          <PaperText
                            variant="hand"
                            style={[styles.noteText, { color: theme.primaryInk }]}
                          >
                            {rx.noteText}
                          </PaperText>
                        </StickyNote>
                      ) : null}

                      {rx.promptReply ? (
                        <PaperText
                          variant="hand"
                          style={[styles.promptReply, { color: theme.pencilSecondary }]}
                        >
                          ↳ &ldquo;{rx.promptReply}&rdquo;
                        </PaperText>
                      ) : null}
                    </View>
                  );
                })
              )}

              {remainingCount > 0 && reactions.length > 0 ? (
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.moreHint, { color: theme.pencilSecondary }]}
                >
                  {remainingCount} more squad {remainingCount === 1 ? 'buddy' : 'buddies'} peeking
                  soon...
                </PaperText>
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
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    overflow: 'hidden',
    borderTopWidth: 1,
  },
  handle: {
    width: 44,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: SPACING.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: SPACING.md,
    paddingRight: SPACING.xs,
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  title: {
    fontSize: 26,
  },
  countPill: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 3,
    borderRadius: RADIUS.md,
  },
  countText: {
    fontSize: 12,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    gap: SPACING.md,
  },
  pollCard: {
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    gap: SPACING.xs,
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
    paddingVertical: SPACING.lg,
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
    gap: SPACING.xs,
  },
  viewerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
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
  stickerWrap: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteCard: {
    marginLeft: SPACING.sm,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.sm,
  },
  noteText: {
    fontSize: 17,
  },
  promptReply: {
    marginLeft: SPACING.md,
    fontSize: 15,
  },
  moreHint: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: SPACING.xxs,
  },
});
