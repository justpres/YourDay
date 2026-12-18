import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import { useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronUp, Flame, Lock, Pause, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MoodSticker,
  NotebookGlyph,
  VibeSticker,
  WeatherSticker,
} from '@/components/icons/PaperStickers';
import { MarginNotesSheet } from '@/components/MarginNotesSheet';
import { PaperBackground, PaperText, PolaroidCard, StickyNote } from '@/components/paper';
import { MOOD_OPTIONS, SQUAD_VIBES, WEATHER_CHIPS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { storagePaths } from '@/storage/paths';
import { computeStoryPrevTapThresholdX, useResponsiveLayout } from '@/theme/responsive';
import { getContrastInkForCard, RADIUS, SPACING, TOUCH } from '@/theme/tokens';

const STORY_DURATION_MS = 6500;
const LONG_PRESS_PAUSE_MS = 180;

interface StoryProgressBarProps {
  ids: string[];
  activeIndex: number;
  resetNonce: number;
  paused: boolean;
  durationMs: number;
  trackColor: string;
  fillColor: string;
  onComplete: () => void;
}

const StoryProgressBar = React.memo(function StoryProgressBar({
  ids,
  activeIndex,
  resetNonce,
  paused,
  durationMs,
  trackColor,
  fillColor,
  onComplete,
}: StoryProgressBarProps) {
  const [progressAnim] = useState(() => new Animated.Value(0));
  const currentProgressRef = useRef(0);
  const lastStoryKeyRef = useRef('');
  const runningAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const onCompleteRef = useRef(onComplete);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const [trackWidth, setTrackWidth] = useState(0);
  const activeId = ids[activeIndex] ?? '';
  const storyKey = `${activeIndex}:${activeId}:${resetNonce}`;

  useEffect(() => {
    if (!activeId) return;

    if (lastStoryKeyRef.current !== storyKey) {
      runningAnimRef.current?.stop();
      runningAnimRef.current = null;
      lastStoryKeyRef.current = storyKey;
      currentProgressRef.current = 0;
      progressAnim.setValue(0);
    }

    if (paused) {
      runningAnimRef.current?.stop();
      runningAnimRef.current = null;
      progressAnim.setValue(currentProgressRef.current);
      return;
    }

    const startProgress = currentProgressRef.current;
    const startedAt = Date.now();
    const remainingMs = Math.max(40, Math.round((1 - startProgress) * durationMs));

    const anim = Animated.timing(progressAnim, {
      toValue: 1,
      duration: remainingMs,
      easing: Easing.linear,
      useNativeDriver: true,
    });
    runningAnimRef.current = anim;

    anim.start(({ finished }) => {
      if (finished && runningAnimRef.current === anim) {
        currentProgressRef.current = 1;
        runningAnimRef.current = null;
        onCompleteRef.current();
      }
    });

    return () => {
      if (runningAnimRef.current === anim) {
        anim.stop();
        runningAnimRef.current = null;
        const elapsedFraction = (Date.now() - startedAt) / durationMs;
        const snapped = Math.min(1, Math.max(0, startProgress + elapsedFraction));
        currentProgressRef.current = snapped;
        progressAnim.setValue(snapped);
      }
    };
  }, [storyKey, activeId, paused, durationMs, progressAnim]);

  const activeFillTransform = useMemo(() => {
    const half = trackWidth / 2;
    return [
      {
        translateX: progressAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [-half, 0],
        }),
      },
      { scaleX: progressAnim },
    ];
  }, [progressAnim, trackWidth]);

  return (
    <View style={styles.progressRow}>
      {ids.map((memoId, idx) => (
        <View
          key={memoId}
          onLayout={
            idx === 0
              ? (e) => {
                  const w = e.nativeEvent.layout.width;
                  if (w > 0 && Math.abs(w - trackWidth) > 0.5) {
                    setTrackWidth(w);
                  }
                }
              : undefined
          }
          style={[styles.progressTrack, { backgroundColor: trackColor }]}
        >
          {idx < activeIndex ? (
            <View style={[styles.progressFill, { backgroundColor: fillColor }]} />
          ) : idx === activeIndex ? (
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: fillColor,
                  transform: activeFillTransform,
                },
              ]}
            />
          ) : null}
        </View>
      ))}
    </View>
  );
});

export default function StoryViewerScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const layout = useResponsiveLayout();
  const windowWidth = layout.width;
  const windowHeight = layout.height;
  const params = useLocalSearchParams<{
    id?: string | string[];
    source?: string | string[];
    highlightId?: string | string[];
  }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id;
  const source = Array.isArray(params.source) ? params.source[0] : params.source;
  const highlightId = Array.isArray(params.highlightId)
    ? params.highlightId[0]
    : params.highlightId;
  const {
    theme,
    settings,
    store,
    activeMemos,
    onThisDayMemos,
    highlights,
    squadBots,
    isLocked,
    isBackgroundBlurred,
    getVisibleReactions,
    burnMemo,
  } = useApp();

  const [mountedAtMs] = useState(() => Date.now());

  const { sequence, sealedCapsuleUnlockAt, expiredBurnId } = useMemo(() => {
    const isReadable = (memo: (typeof activeMemos)[number]) => {
      if (memo.burnedAt) return false;
      if (memo.isBurnMode && memo.expiresAt <= mountedAtMs) return false;
      if (memo.isTimeCapsule && memo.capsuleUnlockAt != null && memo.capsuleUnlockAt > mountedAtMs) {
        return false;
      }
      return true;
    };

    if (highlightId) {
      const hl = highlights.find((h) => h.id === highlightId);
      if (hl) {
        const hlMemos = hl.memoIds
          .map((memoId) => store.getMemoById(memoId))
          .filter((m): m is NonNullable<typeof m> => m != null && isReadable(m));
        if (hlMemos.length > 0) {
          return { sequence: hlMemos, sealedCapsuleUnlockAt: null, expiredBurnId: null };
        }
      }
    }

    if (source === 'onThisDay' && onThisDayMemos.length > 0) {
      const readable = onThisDayMemos.filter(isReadable);
      if (readable.length > 0) {
        return { sequence: readable, sealedCapsuleUnlockAt: null, expiredBurnId: null };
      }
    }

    if (!id) {
      return {
        sequence: activeMemos.filter(isReadable),
        sealedCapsuleUnlockAt: null,
        expiredBurnId: null,
      };
    }

    if (source !== 'single') {
      const inActive = activeMemos.findIndex((m) => m.id === id);
      if (inActive >= 0) {
        return {
          sequence: activeMemos.filter(isReadable),
          sealedCapsuleUnlockAt: null,
          expiredBurnId: null,
        };
      }
    }

    const single = store.getMemoById(id);
    if (!single || single.burnedAt) {
      return { sequence: [], sealedCapsuleUnlockAt: null, expiredBurnId: null };
    }
    if (single.isBurnMode && single.expiresAt <= mountedAtMs) {
      return { sequence: [], sealedCapsuleUnlockAt: null, expiredBurnId: single.id };
    }
    if (
      single.isTimeCapsule &&
      single.capsuleUnlockAt != null &&
      single.capsuleUnlockAt > mountedAtMs
    ) {
      return {
        sequence: [],
        sealedCapsuleUnlockAt: single.capsuleUnlockAt,
        expiredBurnId: null,
      };
    }
    return { sequence: [single], sealedCapsuleUnlockAt: null, expiredBurnId: null };
  }, [activeMemos, highlights, highlightId, id, mountedAtMs, onThisDayMemos, source, store]);

  useEffect(() => {
    if (expiredBurnId) {
      burnMemo(expiredBurnId);
    }
  }, [expiredBurnId, burnMemo]);

  const sequenceIds = useMemo(() => sequence.map((m) => m.id), [sequence]);
  const routeKey = `${id ?? ''}:${source ?? ''}:${highlightId ?? ''}`;

  const initialIdx = useMemo(() => {
    const idx = sequence.findIndex((m) => m.id === id);
    return idx >= 0 ? idx : 0;
  }, [sequence, id]);

  const [cursor, setCursor] = useState(() => ({
    routeKey,
    index: initialIdx,
    resetNonce: 0,
  }));
  const [paused, setPaused] = useState(false);
  const [burnPending, setBurnPending] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [tick, setTick] = useState(0);
  const [tearAnim] = useState(() => new Animated.Value(0));

  const isMountedRef = useRef(true);
  const isBurningRef = useRef(false);
  const hasNavigatedBackRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    hasNavigatedBackRef.current = false;
  }, [routeKey]);

  const rawIndex = cursor.routeKey === routeKey ? cursor.index : initialIdx;
  const currentIndex =
    sequence.length > 0 ? Math.min(Math.max(0, rawIndex), sequence.length - 1) : 0;
  const resetNonce = cursor.routeKey === routeKey ? cursor.resetNonce : 0;

  const safeGoBack = useCallback(() => {
    if (hasNavigatedBackRef.current) return;
    hasNavigatedBackRef.current = true;
    router.back();
  }, [router]);

  const currentMemo = sequence[currentIndex] ?? null;
  const currentMemoId = currentMemo?.id ?? null;

  useEffect(() => {
    tearAnim.setValue(0);
  }, [currentMemoId, tearAnim]);

  const visibleReactions = useMemo(
    () => (currentMemoId ? getVisibleReactions(currentMemoId, false) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentMemoId, getVisibleReactions, tick],
  );
  const allReactionsCount = useMemo(
    () => (currentMemoId ? getVisibleReactions(currentMemoId, true).length : 0),
    [currentMemoId, getVisibleReactions],
  );

  useEffect(() => {
    if (!currentMemoId || visibleReactions.length >= allReactionsCount) return;
    const interval = setInterval(() => setTick((t) => t + 1), 3000);
    return () => clearInterval(interval);
  }, [currentMemoId, visibleReactions.length, allReactionsCount]);

  const botById = useMemo(() => new Map(squadBots.map((b) => [b.id, b])), [squadBots]);

  const goPrev = useCallback(() => {
    if (burnPending) return;
    setCursor((prev) => {
      const base =
        prev.routeKey === routeKey
          ? Math.min(Math.max(0, prev.index), Math.max(0, sequence.length - 1))
          : initialIdx;
      const nextNonce = (prev.routeKey === routeKey ? prev.resetNonce : 0) + 1;
      return {
        routeKey,
        index: base > 0 ? base - 1 : 0,
        resetNonce: nextNonce,
      };
    });
  }, [burnPending, routeKey, initialIdx, sequence.length]);

  const goNext = useCallback(() => {
    if (burnPending) return;
    if (currentIndex + 1 < sequence.length) {
      setCursor({
        routeKey,
        index: currentIndex + 1,
        resetNonce: resetNonce + 1,
      });
    } else {
      safeGoBack();
    }
  }, [burnPending, currentIndex, routeKey, resetNonce, sequence.length, safeGoBack]);

  const isTimerPaused =
    paused || drawerOpen || burnPending || !isFocused || isLocked || isBackgroundBlurred;
  const photoHeight = layout.isShortHeight
    ? Math.max(120, Math.min(180, Math.round(windowHeight * 0.34)))
    : Math.max(200, Math.min(340, Math.round(windowHeight * 0.36)));
  const stickyMaxHeight = layout.isShortHeight
    ? Math.max(170, Math.round(windowHeight * 0.46))
    : 420;
  const stickyMinHeight = layout.isShortHeight ? 130 : 240;
  const storyBandStyle = layout.storyMaxWidth
    ? { maxWidth: layout.storyMaxWidth, width: '100%' as const, alignSelf: 'center' as const }
    : undefined;
  const prevTapThresholdX = computeStoryPrevTapThresholdX(
    windowWidth,
    layout.storyMaxWidth,
    layout.screenMarginHorizontal,
  );

  if (!currentMemo) {
    return (
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <SafeAreaView style={styles.emptyWrap} edges={['top', 'bottom', 'left', 'right']}>
          {sealedCapsuleUnlockAt ? (
            <>
              <View style={[styles.sealedBadge, { backgroundColor: theme.washiYellow }]}>
                <Lock size={28} color={theme.primaryInk} />
              </View>
              <PaperText
                variant="display"
                centered
                style={[styles.emptyText, { color: theme.primaryInk }]}
              >
                Sealed Time Capsule
              </PaperText>
              <PaperText
                variant="uiRegular"
                centered
                style={[styles.sealedSub, { color: theme.pencilSecondary }]}
              >
                Locked for Future You until {format(sealedCapsuleUnlockAt, 'MMM d, yyyy')}.
              </PaperText>
            </>
          ) : (
            <PaperText
              variant="hand"
              centered
              style={[styles.emptyText, { color: theme.primaryInk }]}
            >
              This page has faded away.
            </PaperText>
          )}
          <Pressable
            onPress={safeGoBack}
            style={[styles.backBtn, { backgroundColor: theme.inkAccent }]}
          >
            <PaperText variant="uiBold" centered style={styles.backBtnText}>
              Back to Notebook
            </PaperText>
          </Pressable>
        </SafeAreaView>
      </PaperBackground>
    );
  }

  const moodMeta = MOOD_OPTIONS.find((m) => m.id === currentMemo.mood);
  const vibeMeta = SQUAD_VIBES.find((v) => v.id === currentMemo.squadVibe);
  const weatherMeta = WEATHER_CHIPS.find((w) => w.id === currentMemo.weatherLabel);
  const pollSticker = currentMemo.stickers.find((s) => s.kind === 'poll');
  const stageLeftPad = settings.paperStyle === 'classic_ruled' ? SPACING.md : 0;
  const stickyCardBg = currentMemo.cardBackground ?? theme.washiYellow;
  const stickyCardInk = getContrastInkForCard(stickyCardBg);

  const handleReleaseBurn = () => {
    if (burnPending || isBurningRef.current) return;
    const targetMemoId = currentMemo.id;
    setBurnPending(true);

    Alert.alert(
      'Tear out & release page?',
      'This will permanently shred this page and its reactions from your notebook.',
      [
        {
          text: 'Keep it',
          style: 'cancel',
          onPress: () => {
            if (isMountedRef.current) setBurnPending(false);
          },
        },
        {
          text: 'Release page',
          style: 'destructive',
          onPress: () => {
            if (isBurningRef.current) return;
            isBurningRef.current = true;
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            Animated.timing(tearAnim, {
              toValue: 1,
              duration: 420,
              useNativeDriver: true,
            }).start(() => {
              isBurningRef.current = false;
              if (!isMountedRef.current) return;
              burnMemo(targetMemoId);
              safeGoBack();
            });
          },
        },
      ],
      {
        cancelable: true,
        onDismiss: () => {
          if (isMountedRef.current && !isBurningRef.current) {
            setBurnPending(false);
          }
        },
      },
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
      <SafeAreaView
        style={[styles.safe, { paddingHorizontal: layout.screenMarginHorizontal }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        {/* Progress Bars */}
        <View style={storyBandStyle}>
          <StoryProgressBar
            ids={sequenceIds}
            activeIndex={currentIndex}
            resetNonce={resetNonce}
            paused={isTimerPaused}
            durationMs={STORY_DURATION_MS}
            trackColor={theme.ruledLine}
            fillColor={theme.inkAccent}
            onComplete={goNext}
          />
        </View>

        {/* Top Meta Bar */}
        <View
          style={[
            styles.topMeta,
            storyBandStyle,
            {
              paddingLeft:
                !layout.isTabletWidth && settings.paperStyle === 'classic_ruled' ? SPACING.md : 0,
            },
          ]}
        >
          <View style={styles.topMetaLeft}>
            <PaperText variant="display" style={[styles.topDate, { color: theme.primaryInk }]}>
              {format(currentMemo.createdAt, 'MMM d · h:mm a')}
            </PaperText>
            <View style={styles.topSubRow}>
              {vibeMeta ? (
                <View style={styles.metaChipInline}>
                  <VibeSticker
                    vibeId={vibeMeta.id}
                    size={14}
                    inkColor={theme.pencilSecondary}
                  />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.topSub, { color: theme.pencilSecondary }]}
                  >
                    {vibeMeta.label}
                  </PaperText>
                </View>
              ) : (
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.topSub, { color: theme.pencilSecondary }]}
                >
                  YourDay
                </PaperText>
              )}
              {currentMemo.isTimeCapsule ? (
                <View style={styles.metaChipInline}>
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.topSub, { color: theme.pencilSecondary }]}
                  >
                    ·
                  </PaperText>
                  <NotebookGlyph
                    kind="capsule"
                    size={13}
                    inkColor={theme.pencilSecondary}
                    accentColor={theme.washiYellow}
                  />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.topSub, { color: theme.pencilSecondary }]}
                  >
                    Time Capsule
                  </PaperText>
                </View>
              ) : null}
              {weatherMeta ? (
                <View style={styles.metaChipInline}>
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.topSub, { color: theme.pencilSecondary }]}
                  >
                    ·
                  </PaperText>
                  <WeatherSticker
                    weatherId={weatherMeta.id}
                    size={14}
                    inkColor={theme.pencilSecondary}
                  />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.topSub, { color: theme.pencilSecondary }]}
                  >
                    {weatherMeta.label}
                  </PaperText>
                </View>
              ) : null}
              {isTimerPaused ? (
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.topSub, { color: theme.pencilSecondary }]}
                >
                  · Paused
                </PaperText>
              ) : null}
            </View>
          </View>

          <View style={styles.topActions}>
            {isTimerPaused ? <Pause size={16} color={theme.inkAccent} /> : null}
            <Pressable
              disabled={burnPending}
              onPress={handleReleaseBurn}
              accessibilityLabel="Tear out and release page"
              style={styles.iconAction}
            >
              <Flame size={19} color={theme.burnEmber} />
            </Pressable>
            <Pressable
              onPress={safeGoBack}
              accessibilityLabel="Close viewer"
              style={styles.iconAction}
            >
              <X size={22} color={theme.primaryInk} />
            </Pressable>
          </View>
        </View>

        {/* Interactive Tap Canvas */}
        <View style={[styles.stage, { paddingLeft: layout.isTabletWidth ? 0 : stageLeftPad }]}>
          <Pressable
            style={styles.leftZone}
            delayLongPress={LONG_PRESS_PAUSE_MS}
            onPress={goPrev}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
          />
          <Pressable
            style={styles.rightZone}
            delayLongPress={LONG_PRESS_PAUSE_MS}
            onPress={goNext}
            onLongPress={() => setPaused(true)}
            onPressOut={() => setPaused(false)}
          />

          <Animated.View
            pointerEvents="box-none"
            style={[styles.cardContainer, storyBandStyle, tearStyle]}
          >
            {currentMemo.mediaUri ? (
              <View pointerEvents="none">
                <PolaroidCard
                  theme={theme}
                  tapeColor={theme.washiYellow}
                  caption={currentMemo.caption}
                  maxCaptionLines={layout.isShortHeight ? 2 : undefined}
                  timestampLabel={format(currentMemo.createdAt, 'h:mm a')}
                  moodId={currentMemo.mood}
                  rotateDeg={-0.6}
                >
                  <Image
                    source={{ uri: storagePaths.resolveDocumentPath(currentMemo.mediaUri) }}
                    style={[styles.storyPhoto, { height: photoHeight }]}
                  />
                </PolaroidCard>
              </View>
            ) : (
              <StickyNote
                backgroundColor={stickyCardBg}
                tapeColor={theme.washiBlush}
                showTape
                rotateDeg={-0.6}
                style={{
                  ...styles.storySticky,
                  minHeight: stickyMinHeight,
                  maxHeight: stickyMaxHeight,
                }}
              >
                <ScrollView
                  nestedScrollEnabled
                  showsVerticalScrollIndicator={false}
                  style={styles.storyStickyScroll}
                  contentContainerStyle={styles.storyStickyScrollContent}
                >
                  <Pressable
                    delayLongPress={LONG_PRESS_PAUSE_MS}
                    onPress={(e) => {
                      if (e.nativeEvent.pageX < prevTapThresholdX) {
                        goPrev();
                      } else {
                        goNext();
                      }
                    }}
                    onLongPress={() => setPaused(true)}
                    onPressOut={() => setPaused(false)}
                    style={styles.storyStickyTapArea}
                  >
                    {moodMeta ? (
                      <MoodSticker moodId={moodMeta.id} size={44} inkColor={stickyCardInk} />
                    ) : null}
                    <PaperText
                      variant="hand"
                      centered
                      style={[styles.storyTextBody, { color: stickyCardInk }]}
                    >
                      {currentMemo.caption || 'Quiet check-in'}
                    </PaperText>
                    {currentMemo.tags.length > 0 ? (
                      <PaperText
                        variant="uiSemiBold"
                        centered
                        style={[styles.storyTags, { color: `${stickyCardInk}BB` }]}
                      >
                        {currentMemo.tags.map((t) => `#${t}`).join('  ')}
                      </PaperText>
                    ) : null}
                  </Pressable>
                </ScrollView>
              </StickyNote>
            )}

            {pollSticker && pollSticker.kind === 'poll' ? (
              <Pressable
                onPress={() => setDrawerOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Open poll results for ${pollSticker.question}`}
                style={[
                  styles.pollBadge,
                  { backgroundColor: theme.polaroidFrame, borderColor: theme.ruledLine },
                ]}
              >
                <PaperText
                  variant="hand"
                  centered
                  style={[styles.pollTitle, { color: theme.primaryInk }]}
                >
                  Poll: {pollSticker.question}
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.pollHint, { color: theme.pencilSecondary }]}
                >
                  Tap to open Margin Notes &amp; see how your squad voted
                </PaperText>
              </Pressable>
            ) : null}
          </Animated.View>
        </View>

        {/* Bottom Seen-By / Margin Notes Trigger */}
        <Pressable
          onPress={() => setDrawerOpen(true)}
          style={[
            styles.marginBar,
            storyBandStyle,
            { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
          ]}
        >
          <View style={styles.marginLeft}>
            <View style={styles.avatarRow}>
              {visibleReactions.slice(0, 4).map((rx) => {
                const bot = botById.get(rx.botId);
                return (
                  <BotAvatar
                    key={rx.id}
                    styleId={bot?.avatarStyle ?? 'notionists'}
                    seed={bot?.avatarSeed ?? rx.botId}
                    label={bot?.name ?? 'Past Buddy'}
                    bgColor={bot?.avatarBgColor ?? theme.washiYellow}
                    size={28}
                    borderColor={theme.paperElevated}
                    style={styles.overlapAvatar}
                  />
                );
              })}
            </View>
            <View>
              <PaperText variant="uiBold" style={[styles.marginCount, { color: theme.primaryInk }]}>
                {visibleReactions.length > 0
                  ? `Margin Notes · ${visibleReactions.length} seen`
                  : allReactionsCount > 0
                    ? 'Margin Notes · Waiting for squad'
                    : 'Margin Notes · Solo page'}
              </PaperText>
              <PaperText
                variant="uiRegular"
                style={[styles.marginSub, { color: theme.pencilSecondary }]}
              >
                Tap to read notes &amp; reactions
              </PaperText>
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
    paddingHorizontal: SPACING.md,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: SPACING.xs,
    marginBottom: SPACING.sm,
  },
  progressTrack: {
    flex: 1,
    height: 3.5,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    width: '100%',
    height: '100%',
  },
  topMeta: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  topMetaLeft: {
    flex: 1,
  },
  topDate: {
    fontSize: 25,
  },
  topSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 4,
  },
  metaChipInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  topSub: {
    fontSize: 12,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xxs,
  },
  iconAction: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
  },
  leftZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '35%',
    zIndex: 1,
  },
  rightZone: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '65%',
    zIndex: 1,
  },
  cardContainer: {
    gap: SPACING.md,
    zIndex: 2,
    maxHeight: '88%',
  },
  storyPhoto: {
    width: '100%',
    height: 320,
    borderRadius: RADIUS.xs,
    resizeMode: 'cover',
  },
  storySticky: {
    minHeight: 240,
    maxHeight: 420,
    padding: SPACING.md,
    justifyContent: 'center',
  },
  storyStickyScroll: {
    width: '100%',
  },
  storyStickyScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  storyStickyTapArea: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
    paddingVertical: SPACING.xs,
  },
  storyTextBody: {
    fontSize: 27,
    textAlign: 'center',
  },
  storyTags: {
    fontSize: 13,
    marginTop: SPACING.xs,
  },
  pollBadge: {
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    gap: 2,
    zIndex: 6,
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
    minHeight: TOUCH.comfortableTarget,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  marginLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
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
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  sealedBadge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sealedSub: {
    fontSize: 14,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 24,
  },
  backBtn: {
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
});
