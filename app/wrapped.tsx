import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Easing,
  Linking,
  Pressable,
  Share,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect, useIsFocused, useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Pause, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NotebookGlyph } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import {
  buildWrappedSlideIds,
  WrappedSlideCard,
  type WrappedSlideId,
} from '@/components/wrapped/WrappedSlideCards';
import { useApp } from '@/context/AppContext';
import { computeStoryPrevTapThresholdX, useResponsiveLayout } from '@/theme/responsive';
import { RADIUS, SPACING, TOUCH } from '@/theme/tokens';
import type { WrappedPeriodKind } from '@/types';
import { useLiveNowMs } from '@/utils/useLiveNowMs';
import { buildWrappedReport, listAvailableWrappedPeriods } from '@/wrapped/wrappedEngine';
import {
  buildWrappedShareText,
  exportWrappedScrapbookHtml,
} from '@/wrapped/wrappedExport';

const WRAPPED_SLIDE_DURATION_MS = 7500;
const LONG_PRESS_PAUSE_MS = 180;

interface WrappedProgressBarProps {
  slides: WrappedSlideId[];
  activeIndex: number;
  resetNonce: number;
  paused: boolean;
  completeActiveSegment: boolean;
  durationMs: number;
  trackColor: string;
  fillColor: string;
  onComplete: () => void;
}

const WrappedProgressBar = React.memo(function WrappedProgressBar({
  slides,
  activeIndex,
  resetNonce,
  paused,
  completeActiveSegment,
  durationMs,
  trackColor,
  fillColor,
  onComplete,
}: WrappedProgressBarProps) {
  const [progressAnim] = useState(() => new Animated.Value(0));
  const currentProgressRef = useRef(0);
  const lastSlideKeyRef = useRef('');
  const runningAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const onCompleteRef = useRef(onComplete);
  const [trackWidth, setTrackWidth] = useState(0);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  const activeSlide = slides[activeIndex] ?? '';
  const slideKey = `${activeIndex}:${activeSlide}:${resetNonce}`;

  useEffect(() => {
    if (!activeSlide) return;

    if (lastSlideKeyRef.current !== slideKey) {
      runningAnimRef.current?.stop();
      runningAnimRef.current = null;
      lastSlideKeyRef.current = slideKey;
      currentProgressRef.current = 0;
      progressAnim.setValue(0);
    }

    if (completeActiveSegment) {
      runningAnimRef.current?.stop();
      runningAnimRef.current = null;
      currentProgressRef.current = 1;
      progressAnim.setValue(1);
      return;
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
  }, [slideKey, activeSlide, paused, completeActiveSegment, durationMs, progressAnim]);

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

  if (slides.length === 0) return null;

  return (
    <View style={styles.progressRow}>
      {slides.map((slideId, idx) => (
        <View
          key={slideId}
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

function parseIntParam(raw: string | string[] | undefined): number | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val) return null;
  const parsed = Number.parseInt(val, 10);
  return Number.isInteger(parsed) ? parsed : null;
}

export default function WrappedScreen() {
  const router = useRouter();
  const isFocused = useIsFocused();
  const layout = useResponsiveLayout();
  const params = useLocalSearchParams<{
    period?: string | string[];
    year?: string | string[];
    month?: string | string[];
  }>();

  const {
    theme,
    settings,
    snapshotAtMs,
    store,
    archivedMemos,
    sealedCapsules,
    diaryEntries,
    squadBots,
    isLocked,
    isBackgroundBlurred,
    notificationPermission,
    refreshAll,
    suppressAutoLock,
    setWrappedAlertsEnabled,
  } = useApp();

  const { nowMs, syncOnFocus } = useLiveNowMs({
    snapshotAtMs,
    sealedCapsules,
    refreshAll,
  });

  useFocusEffect(syncOnFocus);

  const now = useMemo(() => new Date(nowMs), [nowMs]);
  const available = useMemo(
    () => listAvailableWrappedPeriods(archivedMemos, diaryEntries, nowMs),
    [archivedMemos, diaryEntries, nowMs],
  );

  const rawPeriodParam = Array.isArray(params.period) ? params.period[0] : params.period;
  const initialKind: WrappedPeriodKind = rawPeriodParam === 'year' ? 'year' : 'month';
  const paramYear = parseIntParam(params.year);
  const paramMonth = parseIntParam(params.month);

  const fallbackMonth = available.months[0]?.period;
  const fallbackYear = available.years[0]?.period;
  const routeKey = `${rawPeriodParam ?? ''}:${paramYear ?? ''}:${paramMonth ?? ''}`;

  const defaultKind: WrappedPeriodKind = initialKind;
  const defaultYear =
    paramYear ??
    (initialKind === 'year' ? fallbackYear?.year : fallbackMonth?.year) ??
    now.getFullYear();
  const defaultMonth0 =
    paramMonth != null && paramMonth >= 0 && paramMonth <= 11
      ? paramMonth
      : (fallbackMonth?.monthIndex0 ?? now.getMonth());

  const hasPendingCapsuleUnlock = useMemo(
    () => sealedCapsules.some((c) => c.capsuleUnlockAt <= nowMs),
    [sealedCapsules, nowMs],
  );
  const hasDefaultTarget =
    initialKind === 'year' ? fallbackYear != null : fallbackMonth != null;
  const initialPeriodLocked =
    !hasPendingCapsuleUnlock && (paramYear != null || paramMonth != null || hasDefaultTarget);

  const [deckState, setDeckState] = useState(() => ({
    routeKey,
    periodKind: defaultKind,
    selectedYear: defaultYear,
    selectedMonth0: defaultMonth0,
    slideIndex: 0,
    resetNonce: 0,
    periodLocked: initialPeriodLocked,
  }));

  const isCurrentRoute = deckState.routeKey === routeKey;
  const useStoredPeriod = isCurrentRoute && deckState.periodLocked;
  const periodKind = useStoredPeriod ? deckState.periodKind : defaultKind;
  const selectedYear = useStoredPeriod ? deckState.selectedYear : defaultYear;
  const selectedMonth0 = useStoredPeriod ? deckState.selectedMonth0 : defaultMonth0;
  const slideIndex = isCurrentRoute ? deckState.slideIndex : 0;
  const resetNonce = isCurrentRoute ? deckState.resetNonce : 0;

  const [holdPaused, setHoldPaused] = useState(false);
  const [sharingBusy, setSharingBusy] = useState(false);
  const [shareNotice, setShareNotice] = useState('');

  const periodMemoIds = useMemo(() => {
    const startMs =
      periodKind === 'year'
        ? new Date(selectedYear, 0, 1, 0, 0, 0, 0).getTime()
        : new Date(selectedYear, selectedMonth0, 1, 0, 0, 0, 0).getTime();
    const endMs =
      periodKind === 'year'
        ? new Date(selectedYear + 1, 0, 1, 0, 0, 0, 0).getTime()
        : new Date(selectedYear, selectedMonth0 + 1, 1, 0, 0, 0, 0).getTime();
    return archivedMemos
      .filter((m) => m.createdAt >= startMs && m.createdAt < endMs)
      .map((m) => m.id);
  }, [archivedMemos, periodKind, selectedYear, selectedMonth0]);

  const reactions = useMemo(
    () => store.getReactionsForMemos(periodMemoIds, nowMs),
    [store, periodMemoIds, nowMs],
  );

  const report = useMemo(
    () =>
      buildWrappedReport({
        kind: periodKind,
        year: selectedYear,
        monthIndex0: selectedMonth0,
        memos: archivedMemos,
        diaryEntries,
        reactions,
        bots: squadBots,
        nowMs,
      }),
    [
      periodKind,
      selectedYear,
      selectedMonth0,
      archivedMemos,
      diaryEntries,
      reactions,
      squadBots,
      nowMs,
    ],
  );

  const slides = useMemo(() => buildWrappedSlideIds(report), [report]);
  const clampedIndex = slides.length > 0 ? Math.min(slideIndex, slides.length - 1) : 0;
  const activeSlideId = slides[clampedIndex] ?? null;
  const isFinalSlide = activeSlideId === 'keepsake';

  const isTimerPaused =
    holdPaused ||
    sharingBusy ||
    isFinalSlide ||
    !report.hasContent ||
    !isFocused ||
    isLocked ||
    isBackgroundBlurred;

  const handleSwitchKind = (nextKind: WrappedPeriodKind) => {
    if (nextKind === periodKind) return;
    setShareNotice('');
    let nextMonth0 = selectedMonth0;
    if (nextKind === 'month') {
      const currentMonthKey = `${selectedYear}-${String(selectedMonth0 + 1).padStart(2, '0')}`;
      const hasCurrentMonth = available.months.some((m) => m.period.key === currentMonthKey);
      if (!hasCurrentMonth) {
        const bestInYear = available.months.find((m) => m.period.year === selectedYear);
        if (bestInYear && bestInYear.period.monthIndex0 != null) {
          nextMonth0 = bestInYear.period.monthIndex0;
        }
      }
    }
    setDeckState({
      routeKey,
      periodKind: nextKind,
      selectedYear,
      selectedMonth0: nextMonth0,
      slideIndex: 0,
      resetNonce: resetNonce + 1,
      periodLocked: true,
    });
  };

  const handleStepPeriod = (delta: -1 | 1) => {
    setShareNotice('');
    const minYear = 1970;
    const maxYear = now.getFullYear() + 1;
    if (periodKind === 'year') {
      const nextYear = Math.max(minYear, Math.min(maxYear, selectedYear + delta));
      if (nextYear === selectedYear) return;
      setDeckState({
        routeKey,
        periodKind,
        selectedYear: nextYear,
        selectedMonth0,
        slideIndex: 0,
        resetNonce: resetNonce + 1,
        periodLocked: true,
      });
    } else {
      const nextDate = new Date(selectedYear, selectedMonth0 + delta, 1);
      const nextYear = nextDate.getFullYear();
      if (nextYear < minYear || nextYear > maxYear) return;
      setDeckState({
        routeKey,
        periodKind,
        selectedYear: nextYear,
        selectedMonth0: nextDate.getMonth(),
        slideIndex: 0,
        resetNonce: resetNonce + 1,
        periodLocked: true,
      });
    }
  };

  const handlePrevSlide = useCallback(() => {
    setDeckState((prev) => {
      const base =
        prev.routeKey === routeKey && prev.periodLocked
          ? prev
          : {
              routeKey,
              periodKind: defaultKind,
              selectedYear: defaultYear,
              selectedMonth0: defaultMonth0,
              slideIndex: prev.routeKey === routeKey ? prev.slideIndex : 0,
              resetNonce: prev.routeKey === routeKey ? prev.resetNonce : 0,
              periodLocked: true,
            };
      return {
        ...base,
        slideIndex: base.slideIndex > 0 ? base.slideIndex - 1 : 0,
        resetNonce: base.resetNonce + 1,
        periodLocked: true,
      };
    });
  }, [routeKey, defaultKind, defaultYear, defaultMonth0]);

  const handleNextSlide = useCallback(() => {
    setDeckState((prev) => {
      const base =
        prev.routeKey === routeKey && prev.periodLocked
          ? prev
          : {
              routeKey,
              periodKind: defaultKind,
              selectedYear: defaultYear,
              selectedMonth0: defaultMonth0,
              slideIndex: prev.routeKey === routeKey ? prev.slideIndex : 0,
              resetNonce: prev.routeKey === routeKey ? prev.resetNonce : 0,
              periodLocked: true,
            };
      const nextIndex = base.slideIndex + 1 < slides.length ? base.slideIndex + 1 : base.slideIndex;
      return {
        ...base,
        slideIndex: nextIndex,
        resetNonce: base.resetNonce + 1,
        periodLocked: true,
      };
    });
  }, [routeKey, defaultKind, defaultYear, defaultMonth0, slides.length]);

  const handleShareVibeCard = async () => {
    if (sharingBusy) return;
    setSharingBusy(true);
    setShareNotice('');
    suppressAutoLock(true);
    try {
      const result = await exportWrappedScrapbookHtml(report, theme.mode, { share: true });
      setShareNotice(
        result.shared
          ? 'Vibe keepsake card shared.'
          : 'Saved vibe keepsake card to local cache.',
      );
    } catch {
      Alert.alert('Could not share vibe card', 'Please try again.');
    } finally {
      suppressAutoLock(false);
      setSharingBusy(false);
    }
  };

  const handleShareTextSummary = async () => {
    if (sharingBusy) return;
    setSharingBusy(true);
    setShareNotice('');
    suppressAutoLock(true);
    try {
      const message = buildWrappedShareText(report);
      await Share.share({ message });
      setShareNotice('Text summary ready to share.');
    } catch {
      Alert.alert('Could not share summary', 'Please try again.');
    } finally {
      suppressAutoLock(false);
      setSharingBusy(false);
    }
  };

  const handleEnableWrappedAlerts = async () => {
    try {
      const status = await setWrappedAlertsEnabled(true);
      if (status === 'denied') {
        setShareNotice('Saved preference. Allow notifications in Device Settings to receive alerts.');
      } else {
        setShareNotice('Wrapped Ready alerts turned on.');
      }
    } catch {
      setShareNotice('Could not update alert preference right now.');
    }
  };

  const handleOpenNotificationSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert(
        'Notification Settings',
        'Open your device Settings > Apps > YourDay > Notifications to allow local alerts.',
      );
    });
  };

  const storyBandStyle = layout.storyMaxWidth
    ? { maxWidth: layout.storyMaxWidth, width: '100%' as const, alignSelf: 'center' as const }
    : undefined;
  const prevTapThresholdX = computeStoryPrevTapThresholdX(
    layout.width,
    layout.storyMaxWidth,
    layout.screenMarginHorizontal,
  );

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle} showMarginLine={false}>
      <SafeAreaView
        style={[styles.safe, { paddingHorizontal: layout.screenMarginHorizontal }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        {/* Top Progress Bars */}
        <View style={storyBandStyle}>
          <WrappedProgressBar
            slides={slides}
            activeIndex={clampedIndex}
            resetNonce={resetNonce}
            paused={isTimerPaused}
            completeActiveSegment={isFinalSlide}
            durationMs={WRAPPED_SLIDE_DURATION_MS}
            trackColor={theme.ruledLine}
            fillColor={theme.inkAccent}
            onComplete={handleNextSlide}
          />
        </View>

        {/* Top Switcher & Close Bar */}
        <View style={[styles.topBar, layout.isCompact && styles.topBarCompact, storyBandStyle]}>
          <View
            style={[
              styles.modePillGroup,
              { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
            ]}
          >
            <Pressable
              onPress={() => handleSwitchKind('month')}
              accessibilityRole="button"
              accessibilityState={{ selected: periodKind === 'month' }}
              style={[
                styles.modePill,
                layout.isCompact && styles.modePillCompact,
                periodKind === 'month' && { backgroundColor: theme.inkAccent },
              ]}
            >
              <PaperText
                variant="uiBold"
                style={[
                  styles.modePillText,
                  { color: periodKind === 'month' ? '#FDFBF7' : theme.primaryInk },
                ]}
              >
                Month
              </PaperText>
            </Pressable>
            <Pressable
              onPress={() => handleSwitchKind('year')}
              accessibilityRole="button"
              accessibilityState={{ selected: periodKind === 'year' }}
              style={[
                styles.modePill,
                layout.isCompact && styles.modePillCompact,
                periodKind === 'year' && { backgroundColor: theme.inkAccent },
              ]}
            >
              <PaperText
                variant="uiBold"
                style={[
                  styles.modePillText,
                  { color: periodKind === 'year' ? '#FDFBF7' : theme.primaryInk },
                ]}
              >
                Year
              </PaperText>
            </Pressable>
          </View>

          <View style={styles.periodStepper}>
            <Pressable
              onPress={() => handleStepPeriod(-1)}
              accessibilityLabel="Previous period"
              hitSlop={6}
              style={[styles.stepIconBtn, layout.isCompact && styles.stepIconBtnCompact]}
            >
              <ChevronLeft size={18} color={theme.primaryInk} />
            </Pressable>
            <PaperText
              variant="uiBold"
              numberOfLines={1}
              style={[
                styles.periodLabel,
                layout.isCompact && styles.periodLabelCompact,
                { color: theme.primaryInk },
              ]}
            >
              {report.period.shortLabel}
            </PaperText>
            <Pressable
              onPress={() => handleStepPeriod(1)}
              accessibilityLabel="Next period"
              hitSlop={6}
              style={[styles.stepIconBtn, layout.isCompact && styles.stepIconBtnCompact]}
            >
              <ChevronRight size={18} color={theme.primaryInk} />
            </Pressable>
          </View>

          <View style={styles.topRight}>
            {holdPaused ? <Pause size={15} color={theme.inkAccent} /> : null}
            <Pressable
              onPress={() => router.back()}
              accessibilityLabel="Close Wrapped"
              hitSlop={4}
              style={[styles.closeBtn, layout.isCompact && styles.closeBtnCompact]}
            >
              <X size={21} color={theme.primaryInk} />
            </Pressable>
          </View>
        </View>

        {/* Main Slide Stage */}
        <View style={styles.stage}>
          {!report.hasContent || !activeSlideId ? (
            <View style={storyBandStyle}>
              <StickyNote
                backgroundColor={theme.polaroidFrame}
                tapeColor={theme.washiYellow}
                showTape
                rotateDeg={-0.4}
                style={styles.emptyCard}
              >
                <NotebookGlyph
                  kind="notebook"
                  size={40}
                  inkColor={theme.primaryInk}
                  accentColor={theme.washiYellow}
                />
                <PaperText
                  variant="display"
                  centered
                  style={[styles.emptyTitle, { color: theme.primaryInk }]}
                >
                  No pages in {report.period.label} yet
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.emptyBody, { color: theme.pencilSecondary }]}
                >
                  YourDay Wrapped gathers your unlocked MyDays and Diary entries strictly on this
                  device. Try another month or write your first page whenever you feel ready.
                </PaperText>
                <Pressable
                  onPress={() => router.back()}
                  style={[styles.emptyBtn, { backgroundColor: theme.inkAccent }]}
                >
                  <PaperText variant="uiBold" centered style={styles.emptyBtnText}>
                    Back to Notebook
                  </PaperText>
                </Pressable>
              </StickyNote>
            </View>
          ) : (
            <>
              {/* Edge tap zones spanning full stage width behind the centered card */}
              {!isFinalSlide ? (
                <>
                  <Pressable
                    style={styles.leftZone}
                    accessibilityLabel="Previous card"
                    delayLongPress={LONG_PRESS_PAUSE_MS}
                    onPress={handlePrevSlide}
                    onLongPress={() => setHoldPaused(true)}
                    onPressOut={() => setHoldPaused(false)}
                  />
                  <Pressable
                    style={styles.rightZone}
                    accessibilityLabel="Next card"
                    delayLongPress={LONG_PRESS_PAUSE_MS}
                    onPress={handleNextSlide}
                    onLongPress={() => setHoldPaused(true)}
                    onPressOut={() => setHoldPaused(false)}
                  />
                </>
              ) : null}

              <View pointerEvents="box-none" style={[styles.cardHolder, storyBandStyle]}>
                <WrappedSlideCard
                  slideId={activeSlideId}
                  report={report}
                  theme={theme}
                  prevTapThresholdX={prevTapThresholdX}
                  isCompact={layout.isCompact}
                  isShortHeight={layout.isShortHeight}
                  wrappedAlertsEnabled={settings.wrappedAlertsEnabled}
                  notificationPermission={notificationPermission}
                  sharingBusy={sharingBusy}
                  shareNotice={shareNotice}
                  onPrev={handlePrevSlide}
                  onNext={handleNextSlide}
                  onHoldStart={() => setHoldPaused(true)}
                  onHoldEnd={() => setHoldPaused(false)}
                  onShareVibeCard={() => {
                    void handleShareVibeCard();
                  }}
                  onShareTextSummary={() => {
                    void handleShareTextSummary();
                  }}
                  onEnableWrappedAlerts={() => {
                    void handleEnableWrappedAlerts();
                  }}
                  onOpenNotificationSettings={handleOpenNotificationSettings}
                  onDone={() => router.back()}
                />
              </View>
            </>
          )}
        </View>

        {/* Bottom Prev / Counter / Next Controls */}
        {report.hasContent && slides.length > 0 ? (
          <View style={[styles.footerNav, storyBandStyle]}>
            <Pressable
              disabled={clampedIndex === 0}
              onPress={handlePrevSlide}
              accessibilityRole="button"
              accessibilityLabel="Previous Wrapped card"
              style={[
                styles.navPill,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                clampedIndex === 0 && styles.navPillDisabled,
              ]}
            >
              <ChevronLeft size={16} color={theme.primaryInk} />
              <PaperText variant="uiSemiBold" style={[styles.navText, { color: theme.primaryInk }]}>
                Prev
              </PaperText>
            </Pressable>

            <PaperText
              variant="uiSemiBold"
              centered
              style={[styles.counterText, { color: theme.pencilSecondary }]}
            >
              {clampedIndex + 1} / {slides.length}
            </PaperText>

            <Pressable
              onPress={isFinalSlide ? () => router.back() : handleNextSlide}
              accessibilityRole="button"
              accessibilityLabel={isFinalSlide ? 'Finish Wrapped' : 'Next Wrapped card'}
              style={[styles.navPill, { backgroundColor: theme.inkAccent, borderColor: theme.inkAccent }]}
            >
              <PaperText variant="uiBold" style={styles.navNextText}>
                {isFinalSlide ? 'Done' : 'Next'}
              </PaperText>
              {!isFinalSlide ? <ChevronRight size={16} color="#FDFBF7" /> : null}
            </Pressable>
          </View>
        ) : null}
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  progressRow: {
    flexDirection: 'row',
    gap: 5,
    marginTop: SPACING.xs,
    marginBottom: SPACING.xs,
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    marginBottom: SPACING.xs,
  },
  topBarCompact: {
    gap: 4,
  },
  modePillGroup: {
    flexDirection: 'row',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    padding: 2,
  },
  modePill: {
    minHeight: 30,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modePillCompact: {
    paddingHorizontal: SPACING.xs,
  },
  modePillText: {
    fontSize: 11,
  },
  periodStepper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  stepIconBtn: {
    width: 34,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIconBtnCompact: {
    width: 26,
  },
  periodLabel: {
    fontSize: 13,
    flexShrink: 1,
  },
  periodLabelCompact: {
    fontSize: 12,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnCompact: {
    width: 36,
    height: 38,
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    position: 'relative',
  },
  leftZone: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: '32%',
    zIndex: 1,
  },
  rightZone: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: '68%',
    zIndex: 1,
  },
  cardHolder: {
    zIndex: 2,
    maxHeight: '96%',
    justifyContent: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    gap: SPACING.sm,
    padding: SPACING.lg,
  },
  emptyTitle: {
    fontSize: 28,
  },
  emptyBody: {
    fontSize: 13,
    lineHeight: 20,
  },
  emptyBtn: {
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: SPACING.xs,
  },
  emptyBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  footerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  navPill: {
    minHeight: 40,
    minWidth: 86,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  navPillDisabled: {
    opacity: 0.4,
  },
  navText: {
    fontSize: 13,
  },
  navNextText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  counterText: {
    fontSize: 12,
  },
});
