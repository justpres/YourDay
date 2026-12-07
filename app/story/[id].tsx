import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronUp, Flame, Pause, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MarginNotesSheet } from '@/components/MarginNotesSheet';
import { PaperBackground, PolaroidCard, StickyNote } from '@/components/paper';
import { MOOD_OPTIONS, SQUAD_VIBES, WEATHER_CHIPS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { storagePaths } from '@/storage/paths';
import { getContrastInkForCard, PAPER_FONTS } from '@/theme/tokens';

const STORY_DURATION_MS = 6500;

export default function StoryViewerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    theme,
    settings,
    store,
    activeMemos,
    squadBots,
    getVisibleReactions,
    burnMemo,
  } = useApp();

  const sequence = useMemo(() => {
    const inActive = activeMemos.findIndex((m) => m.id === id);
    if (inActive >= 0) return activeMemos;
    const single = id ? store.getMemoById(id) : null;
    return single ? [single] : activeMemos;
  }, [activeMemos, id, store]);

  const initialIdx = Math.max(
    0,
    sequence.findIndex((m) => m.id === id),
  );

  const [currentIndex, setCurrentIndex] = useState(initialIdx);
  const [paused, setPaused] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [tick, setTick] = useState(0);
  const [tearAnim] = useState(() => new Animated.Value(0));

  const currentMemo = sequence[currentIndex] ?? null;
  const currentMemoId = currentMemo?.id ?? null;

  useEffect(() => {
    const interval = setInterval(() => setTick((t) => t + 1), 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!currentMemo || paused || drawerOpen) return;
    const stepMs = 80;
    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + stepMs / STORY_DURATION_MS;
        if (next >= 1) {
          if (currentIndex + 1 < sequence.length) {
            setCurrentIndex((i) => i + 1);
            return 0;
          }
          return 1;
        }
        return next;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [currentMemo, paused, drawerOpen, currentIndex, sequence.length]);

  const visibleReactions = useMemo(
    () => (currentMemoId ? getVisibleReactions(currentMemoId, false) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentMemoId, getVisibleReactions, tick],
  );
  const allReactionsCount = useMemo(
    () => (currentMemoId ? getVisibleReactions(currentMemoId, true).length : 0),
    [currentMemoId, getVisibleReactions],
  );

  const botById = useMemo(() => new Map(squadBots.map((b) => [b.id, b])), [squadBots]);

  if (!currentMemo) {
    return (
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <SafeAreaView style={styles.emptyWrap}>
          <Text style={[styles.emptyText, { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand }]}>
            This page has faded away.
          </Text>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: theme.inkAccent }]}
          >
            <Text style={[styles.backBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
              Back to Notebook
            </Text>
          </Pressable>
        </SafeAreaView>
      </PaperBackground>
    );
  }

  const moodMeta = MOOD_OPTIONS.find((m) => m.id === currentMemo.mood);
  const vibeMeta = SQUAD_VIBES.find((v) => v.id === currentMemo.squadVibe);
  const weatherMeta = WEATHER_CHIPS.find((w) => w.id === currentMemo.weatherLabel);
  const pollSticker = currentMemo.stickers.find((s) => s.kind === 'poll');

  const goPrev = () => {
    setProgress(0);
    if (currentIndex > 0) {
      setCurrentIndex((i) => i - 1);
    }
  };

  const goNext = () => {
    setProgress(0);
    if (currentIndex + 1 < sequence.length) {
      setCurrentIndex((i) => i + 1);
    } else {
      router.back();
    }
  };

  const handleReleaseBurn = () => {
    Alert.alert(
      'Tear out & release page?',
      'This will permanently shred this page and its reactions from your notebook.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Release page',
          style: 'destructive',
          onPress: () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            Animated.timing(tearAnim, {
              toValue: 1,
              duration: 420,
              useNativeDriver: true,
            }).start(() => {
              burnMemo(currentMemo.id);
              router.back();
            });
          },
        },
      ],
    );
  };

  const tearStyle = {
    opacity: tearAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }),
    transform: [
      { translateY: tearAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 70] }) },
      { rotate: tearAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '8deg'] }) },
    ],
  };

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe}>
        {/* Progress Bars */}
        <View style={styles.progressRow}>
          {sequence.map((m, idx) => {
            const fill = idx < currentIndex ? 1 : idx === currentIndex ? progress : 0;
            return (
              <View key={m.id} style={[styles.progressTrack, { backgroundColor: theme.ruledLine }]}>
                <View
                  style={[
                    styles.progressFill,
                    { backgroundColor: theme.inkAccent, width: `${Math.round(fill * 100)}%` },
                  ]}
                />
              </View>
            );
          })}
        </View>

        {/* Top Meta Bar */}
        <View style={styles.topMeta}>
          <View>
            <Text
              style={[
                styles.topDate,
                { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
              ]}
            >
              {format(currentMemo.createdAt, 'MMM d · h:mm a')}
            </Text>
            <Text
              style={[
                styles.topSub,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiSemiBold },
              ]}
            >
              {vibeMeta ? `${vibeMeta.emoji} ${vibeMeta.label}` : 'YourDay'}
              {weatherMeta ? ` · ${weatherMeta.emoji} ${weatherMeta.label}` : ''}
              {paused ? ' · Paused' : ''}
            </Text>
          </View>

          <View style={styles.topActions}>
            {paused ? <Pause size={16} color={theme.inkAccent} /> : null}
            <Pressable onPress={handleReleaseBurn} hitSlop={10} style={styles.iconAction}>
              <Flame size={19} color={theme.burnEmber} />
            </Pressable>
            <Pressable onPress={() => router.back()} hitSlop={10} style={styles.iconAction}>
              <X size={22} color={theme.primaryInk} />
            </Pressable>
          </View>
        </View>

        {/* Interactive Tap Canvas */}
        <View style={styles.stage}>
          <Pressable
            style={styles.leftZone}
            onPress={goPrev}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
          />
          <Pressable
            style={styles.rightZone}
            onPress={goNext}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
          />

          <Animated.View pointerEvents="none" style={[styles.cardContainer, tearStyle]}>
            {currentMemo.mediaUri ? (
              <PolaroidCard
                theme={theme}
                tapeColor={theme.washiYellow}
                caption={currentMemo.caption}
                timestampLabel={format(currentMemo.createdAt, 'h:mm a')}
                moodEmoji={moodMeta?.emoji}
                rotateDeg={-0.6}
              >
                <Image
                  source={{ uri: storagePaths.resolveDocumentPath(currentMemo.mediaUri) }}
                  style={styles.storyPhoto}
                />
              </PolaroidCard>
            ) : (
              <StickyNote
                backgroundColor={currentMemo.cardBackground ?? theme.washiYellow}
                tapeColor={theme.washiBlush}
                showTape
                rotateDeg={-0.6}
                style={styles.storySticky}
              >
                {moodMeta ? (
                  <Text style={styles.bigMood}>{moodMeta.emoji}</Text>
                ) : null}
                <Text
                  style={[
                    styles.storyTextBody,
                    {
                      color: getContrastInkForCard(currentMemo.cardBackground ?? theme.washiYellow),
                      fontFamily: PAPER_FONTS.bodyHand,
                    },
                  ]}
                >
                  {currentMemo.caption || 'Quiet check-in'}
                </Text>
                {currentMemo.tags.length > 0 ? (
                  <Text
                    style={[
                      styles.storyTags,
                      {
                        color: `${getContrastInkForCard(
                          currentMemo.cardBackground ?? theme.washiYellow,
                        )}BB`,
                        fontFamily: PAPER_FONTS.uiSemiBold,
                      },
                    ]}
                  >
                    {currentMemo.tags.map((t) => `#${t}`).join('  ')}
                  </Text>
                ) : null}
              </StickyNote>
            )}

            {pollSticker && pollSticker.kind === 'poll' ? (
              <View
                style={[
                  styles.pollBadge,
                  { backgroundColor: theme.polaroidFrame, borderColor: theme.ruledLine },
                ]}
              >
                <Text
                  style={[
                    styles.pollTitle,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                  ]}
                >
                  Poll: {pollSticker.question}
                </Text>
                <Text
                  style={[
                    styles.pollHint,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                  ]}
                >
                  Open Margin Notes below to see how your squad voted
                </Text>
              </View>
            ) : null}
          </Animated.View>
        </View>

        {/* Bottom Seen-By / Margin Notes Trigger */}
        <Pressable
          onPress={() => setDrawerOpen(true)}
          style={[
            styles.marginBar,
            { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
          ]}
        >
          <View style={styles.marginLeft}>
            <View style={styles.avatarRow}>
              {visibleReactions.slice(0, 4).map((rx) => {
                const bot = botById.get(rx.botId);
                if (!bot) return null;
                return (
                  <BotAvatar
                    key={rx.id}
                    styleId={bot.avatarStyle}
                    seed={bot.avatarSeed}
                    bgColor={bot.avatarBgColor}
                    size={28}
                    borderColor={theme.paperElevated}
                    style={styles.overlapAvatar}
                  />
                );
              })}
            </View>
            <View>
              <Text
                style={[
                  styles.marginCount,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                ]}
              >
                {visibleReactions.length > 0
                  ? `Margin Notes · ${visibleReactions.length} seen`
                  : 'Margin Notes · Waiting for squad'}
              </Text>
              <Text
                style={[
                  styles.marginSub,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              >
                Tap to read notes & reactions
              </Text>
            </View>
          </View>
          <ChevronUp size={20} color={theme.inkAccent} />
        </Pressable>

        <MarginNotesSheet
          visible={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          memo={currentMemo}
          reactions={visibleReactions}
          allReactionsCount={allReactionsCount}
          bots={squadBots}
          theme={theme}
          paperStyle={settings.paperStyle}
        />
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: 18,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 8,
    marginBottom: 10,
  },
  progressTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingLeft: 24,
  },
  topDate: {
    fontSize: 25,
    lineHeight: 28,
  },
  topSub: {
    fontSize: 12,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconAction: {
    padding: 4,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 16,
  },
  leftZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '35%',
    zIndex: 5,
  },
  rightZone: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '65%',
    zIndex: 5,
  },
  cardContainer: {
    gap: 14,
  },
  storyPhoto: {
    width: '100%',
    height: 320,
    borderRadius: 4,
    resizeMode: 'cover',
  },
  storySticky: {
    minHeight: 260,
    padding: 24,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  bigMood: {
    fontSize: 38,
  },
  storyTextBody: {
    fontSize: 27,
    lineHeight: 35,
    textAlign: 'center',
  },
  storyTags: {
    fontSize: 13,
    marginTop: 6,
  },
  pollBadge: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
  },
  pollTitle: {
    fontSize: 18,
  },
  pollHint: {
    fontSize: 11,
  },
  marginBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 12,
  },
  marginLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarRow: {
    flexDirection: 'row',
  },
  overlapAvatar: {
    marginRight: -8,
  },
  marginCount: {
    fontSize: 14,
  },
  marginSub: {
    fontSize: 11,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  emptyText: {
    fontSize: 22,
  },
  backBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 16,
  },
  backBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
});
