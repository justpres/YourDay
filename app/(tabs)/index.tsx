import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { format } from 'date-fns';
import { useFocusEffect, useIsFocused, useRouter } from 'expo-router';
import {
  BookMarked,
  Camera,
  Clock,
  Feather,
  Hourglass,
  Moon,
  Plus,
  Smile,
  Sparkles,
  Sun,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MoodSticker, NotebookGlyph } from '@/components/icons/PaperStickers';
import {
  HandDrawnRing,
  PaperBackground,
  PaperText,
  PolaroidCard,
  StickyNote,
} from '@/components/paper';
import { DAILY_PROMPTS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { storagePaths } from '@/storage/paths';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getContrastInkForCard,
  getScreenHorizontalPadding,
  LAYOUT,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import { useLiveNowMs } from '@/utils/useLiveNowMs';
import { getFeaturedTodayWrapped } from '@/wrapped/wrappedEngine';

export default function TodayScreen() {
  const router = useRouter();
  const {
    theme,
    settings,
    snapshotAtMs,
    activeMemos,
    archivedMemos,
    onThisDayMemos,
    sealedCapsules,
    readyCapsules,
    squadBots,
    diaryBooks,
    diaryEntries,
    refreshAll,
    getVisibleReactions,
    updateSettings,
    openCapsule,
  } = useApp();
  const layout = useResponsiveLayout();

  const isFocused = useIsFocused();

  // Softly tick every 5s while focused and while upcoming bot views are still pending
  const [tick, setTick] = useState(0);
  const hasUpcomingReactions = useMemo(
    () =>
      activeMemos.some(
        (m) => getVisibleReactions(m.id, false).length < getVisibleReactions(m.id, true).length,
      ),
    // tick forces periodic re-evaluation until every upcoming reaction becomes visible
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeMemos, getVisibleReactions, tick],
  );

  useEffect(() => {
    if (!isFocused || activeMemos.length === 0 || !hasUpcomingReactions) return;
    const id = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(id);
  }, [isFocused, activeMemos.length, hasUpcomingReactions]);

  const { nowMs, todayKey, syncOnFocus } = useLiveNowMs({
    snapshotAtMs,
    sealedCapsules,
    activeMemos,
    refreshAll,
  });

  // Purge newly expired pages or unlock ready capsules when returning to Today
  useFocusEffect(syncOnFocus);

  const todayDisplayDate = useMemo(() => {
    const [y, m, d] = todayKey.split('-').map(Number);
    return format(new Date(y, (m || 1) - 1, d || 1), 'EEEE, MMM d');
  }, [todayKey]);

  const promptOfDay = useMemo(() => {
    const dayNum = Number(todayKey.slice(-2)) || 1;
    return DAILY_PROMPTS[dayNum % DAILY_PROMPTS.length];
  }, [todayKey]);

  const horizontalPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });
  const isTwoCol = layout.cardColumns === 2;

  const featuredWrapped = useMemo(
    () => getFeaturedTodayWrapped(archivedMemos, diaryEntries, nowMs),
    [archivedMemos, diaryEntries, nowMs],
  );

  const showPrompt =
    settings.dailyPromptEnabled && settings.lastDismissedPromptDate !== todayKey;

  const firstActive = activeMemos[0] ?? null;
  const latestActive = activeMemos[activeMemos.length - 1] ?? null;
  const defaultDiaryBook = useMemo(
    () => diaryBooks.find((b) => b.isDefault) ?? diaryBooks[0] ?? null,
    [diaryBooks],
  );
  const botById = useMemo(() => new Map(squadBots.map((b) => [b.id, b])), [squadBots]);

  const ringBg = latestActive?.cardBackground ?? theme.paperElevated;
  const ringInk = latestActive?.cardBackground
    ? getContrastInkForCard(latestActive.cardBackground)
    : theme.primaryInk;

  const toggleQuickTheme = () => {
    updateSettings({
      themeMode: theme.mode === 'midnight_sketchpad' ? 'day_paper' : 'midnight_sketchpad',
    });
  };

  return (
    <PaperBackground
      theme={theme}
      paperStyle={settings.paperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={[styles.scroll, horizontalPad]}
          showsVerticalScrollIndicator={false}
        >
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <PaperText variant="display" style={[styles.brandTitle, { color: theme.primaryInk }]}>
                YourDay
              </PaperText>
              <PaperText
                variant="uiSemiBold"
                style={[styles.dateSub, { color: theme.pencilSecondary }]}
              >
                {todayDisplayDate} · Yours only
              </PaperText>
            </View>
            <Pressable
              onPress={toggleQuickTheme}
              accessibilityLabel="Switch Day Paper or Midnight Sketchpad"
              style={[
                styles.themeChip,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              {theme.mode === 'midnight_sketchpad' ? (
                <Sun size={19} color={theme.inkAccent} />
              ) : (
                <Moon size={19} color={theme.primaryInk} />
              )}
            </Pressable>
          </View>

          {/* Motto Strip */}
          <PaperText variant="hand" style={[styles.motto, { color: theme.pencilSecondary }]}>
            &ldquo;This app belongs to you, and for you only.&rdquo;
          </PaperText>

          {/* Your Ring Only + Optional Past-You Rings */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.ringsScroll}
            contentContainerStyle={styles.ringsRow}
          >
            <Pressable
              onPress={() => {
                if (firstActive) {
                  router.push(`/story/${firstActive.id}`);
                } else {
                  router.push('/composer');
                }
              }}
              style={styles.ringColumn}
            >
              <HandDrawnRing
                size={118}
                active={activeMemos.length > 0}
                strokeColor={activeMemos.length > 0 ? theme.inkAccent : theme.pencilSecondary}
                secondaryColor={theme.washiYellow}
              >
                {latestActive?.mediaUri ? (
                  <Image
                    source={{ uri: storagePaths.resolveDocumentPath(latestActive.mediaUri) }}
                    style={styles.ringImage}
                  />
                ) : (
                  <View style={[styles.ringPlaceholder, { backgroundColor: ringBg }]}>
                    {latestActive?.mood ? (
                      <MoodSticker moodId={latestActive.mood} size={42} inkColor={ringInk} />
                    ) : latestActive ? (
                      <NotebookGlyph
                        kind="notebook"
                        size={38}
                        inkColor={ringInk}
                        accentColor={theme.washiYellow}
                      />
                    ) : (
                      <NotebookGlyph
                        kind="pencil"
                        size={38}
                        inkColor={theme.primaryInk}
                        accentColor={theme.washiYellow}
                      />
                    )}
                  </View>
                )}
              </HandDrawnRing>
              <PaperText variant="uiBold" centered style={[styles.ringLabel, { color: theme.primaryInk }]}>
                Your Day
              </PaperText>
              <PaperText
                variant="uiRegular"
                centered
                style={[styles.ringMeta, { color: theme.pencilSecondary }]}
              >
                {activeMemos.length > 0
                  ? `${activeMemos.length} active page${activeMemos.length > 1 ? 's' : ''}`
                  : 'Tap to begin'}
              </PaperText>
            </Pressable>

            {onThisDayMemos.length > 0 ? (
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/story/[id]',
                    params: { id: onThisDayMemos[0].id, source: 'onThisDay' },
                  })
                }
                style={styles.ringColumn}
              >
                <HandDrawnRing
                  size={92}
                  active
                  strokeColor={theme.washiSky}
                  secondaryColor={theme.inkAccent}
                >
                  <View style={[styles.ringPlaceholder, { backgroundColor: theme.washiSky }]}>
                    <Clock size={26} color={theme.primaryInk} />
                  </View>
                </HandDrawnRing>
                <PaperText
                  variant="uiSemiBold"
                  centered
                  style={[styles.ringLabel, { color: theme.primaryInk }]}
                >
                  On This Day
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.ringMeta, { color: theme.pencilSecondary }]}
                >
                  {onThisDayMemos.length} throwback{onThisDayMemos.length === 1 ? '' : 's'}
                </PaperText>
              </Pressable>
            ) : null}

            {readyCapsules.length > 0 ? (
              <Pressable
                onPress={() => {
                  const first = readyCapsules[0];
                  openCapsule(first.id);
                  router.push({
                    pathname: '/story/[id]',
                    params: { id: first.id, source: 'single' },
                  });
                }}
                style={styles.ringColumn}
              >
                <HandDrawnRing size={92} active strokeColor={theme.washiYellow}>
                  <View style={[styles.ringPlaceholder, { backgroundColor: theme.washiYellow }]}>
                    <Hourglass size={24} color={theme.primaryInk} />
                  </View>
                </HandDrawnRing>
                <PaperText
                  variant="uiSemiBold"
                  centered
                  style={[styles.ringLabel, { color: theme.primaryInk }]}
                >
                  Capsule Ready
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.ringMeta, { color: theme.pencilSecondary }]}
                >
                  {readyCapsules.length > 1 ? `${readyCapsules.length} ready` : 'Tap to open'}
                </PaperText>
              </Pressable>
            ) : null}

            {featuredWrapped ? (
              <Pressable
                testID="today-wrapped-ring"
                onPress={() =>
                  router.push({
                    pathname: '/wrapped',
                    params:
                      featuredWrapped.period.kind === 'month'
                        ? {
                            period: 'month',
                            year: String(featuredWrapped.period.year),
                            month: String(featuredWrapped.period.monthIndex0 ?? 0),
                          }
                        : {
                            period: 'year',
                            year: String(featuredWrapped.period.year),
                          },
                  })
                }
                style={styles.ringColumn}
              >
                <HandDrawnRing
                  size={92}
                  active
                  strokeColor={theme.inkAccent}
                  secondaryColor={theme.washiYellow}
                >
                  <View style={[styles.ringPlaceholder, { backgroundColor: theme.washiBlush }]}>
                    <NotebookGlyph
                      kind="sparkle"
                      size={28}
                      inkColor={theme.primaryInk}
                      accentColor={theme.washiYellow}
                    />
                  </View>
                </HandDrawnRing>
                <PaperText
                  variant="uiSemiBold"
                  centered
                  style={[styles.ringLabel, { color: theme.primaryInk }]}
                >
                  {featuredWrapped.period.kind === 'year' ? 'YourYear' : 'YourMonth'}
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.ringMeta, { color: theme.pencilSecondary }]}
                >
                  {featuredWrapped.period.shortLabel}
                </PaperText>
              </Pressable>
            ) : null}
          </ScrollView>

          {/* Quick-Capture Bar: 4-across on tablets, 2x2 on phones */}
          {layout.isTabletWidth ? (
            <View testID="today-quick-4col" style={[styles.quickRow, styles.quickWideMargin]}>
              <Pressable
                onPress={() => router.push({ pathname: '/composer', params: { mode: 'photo' } })}
                style={[
                  styles.quickBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <Camera size={18} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.quickText, { color: theme.primaryInk }]}
                >
                  Photo
                </PaperText>
              </Pressable>
              <Pressable
                onPress={() => router.push({ pathname: '/composer', params: { mode: 'text' } })}
                style={[
                  styles.quickBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <Feather size={18} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.quickText, { color: theme.primaryInk }]}
                >
                  Text Note
                </PaperText>
              </Pressable>
              <Pressable
                onPress={() => router.push({ pathname: '/composer', params: { mode: 'checkin' } })}
                style={[
                  styles.quickBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <Smile size={18} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.quickText, { color: theme.primaryInk }]}
                >
                  Check-In
                </PaperText>
              </Pressable>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/diary/editor',
                    params: defaultDiaryBook ? { bookId: defaultDiaryBook.id } : {},
                  })
                }
                style={[
                  styles.quickBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <BookMarked size={18} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.quickText, { color: theme.primaryInk }]}
                >
                  Diary
                </PaperText>
              </Pressable>
            </View>
          ) : (
            <View style={styles.quickGrid}>
              <View style={styles.quickRow}>
                <Pressable
                  onPress={() => router.push({ pathname: '/composer', params: { mode: 'photo' } })}
                  style={[
                    styles.quickBtn,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <Camera size={18} color={theme.inkAccent} />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.quickText, { color: theme.primaryInk }]}
                  >
                    Photo
                  </PaperText>
                </Pressable>
                <Pressable
                  onPress={() => router.push({ pathname: '/composer', params: { mode: 'text' } })}
                  style={[
                    styles.quickBtn,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <Feather size={18} color={theme.inkAccent} />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.quickText, { color: theme.primaryInk }]}
                  >
                    Text Note
                  </PaperText>
                </Pressable>
              </View>
              <View style={styles.quickRow}>
                <Pressable
                  onPress={() => router.push({ pathname: '/composer', params: { mode: 'checkin' } })}
                  style={[
                    styles.quickBtn,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <Smile size={18} color={theme.inkAccent} />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.quickText, { color: theme.primaryInk }]}
                  >
                    Check-In
                  </PaperText>
                </Pressable>
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/diary/editor',
                      params: defaultDiaryBook ? { bookId: defaultDiaryBook.id } : {},
                    })
                  }
                  style={[
                    styles.quickBtn,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <BookMarked size={18} color={theme.inkAccent} />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.quickText, { color: theme.primaryInk }]}
                  >
                    Diary
                  </PaperText>
                </Pressable>
              </View>
            </View>
          )}

          {/* Gentle Ignorable Prompt Card */}
          {showPrompt ? (
            <StickyNote
              backgroundColor={theme.washiYellow}
              tapeColor={theme.washiBlush}
              showTape
              rotateDeg={-0.6}
              style={styles.promptCard}
            >
              <View style={styles.promptHeader}>
                <View style={styles.promptLabelRow}>
                  <Sparkles size={14} color={theme.primaryInk} />
                  <PaperText
                    variant="uiBold"
                    style={[styles.promptBadge, { color: theme.primaryInk }]}
                  >
                    GENTLE SPARK (OPTIONAL)
                  </PaperText>
                </View>
                <Pressable
                  hitSlop={10}
                  accessibilityLabel="Dismiss daily prompt"
                  onPress={() => updateSettings({ lastDismissedPromptDate: todayKey })}
                >
                  <X size={16} color={theme.primaryInk} />
                </Pressable>
              </View>
              <PaperText variant="hand" style={[styles.promptText, { color: theme.primaryInk }]}>
                {promptOfDay.text}
              </PaperText>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: '/composer',
                    params: {
                      mode: 'text',
                      promptText: promptOfDay.text,
                      suggestedTag: promptOfDay.suggestedTag,
                      suggestedMood: promptOfDay.suggestedMood,
                    },
                  })
                }
                style={[styles.promptAction, { borderColor: theme.primaryInk }]}
              >
                <PaperText
                  variant="uiBold"
                  style={[styles.promptActionText, { color: theme.primaryInk }]}
                >
                  Answer on a page →
                </PaperText>
              </Pressable>
            </StickyNote>
          ) : null}

          {/* Active Today Pages */}
          <View style={styles.sectionHeader}>
            <PaperText variant="display" style={[styles.sectionTitle, { color: theme.primaryInk }]}>
              Today&apos;s Pages
            </PaperText>
            <Pressable
              onPress={() => router.push('/composer')}
              hitSlop={4}
              style={[styles.addMiniBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Plus size={14} color="#FDFBF7" />
              <PaperText variant="uiBold" style={styles.addMiniText}>
                New MyDay
              </PaperText>
            </Pressable>
          </View>

          {activeMemos.length === 0 ? (
            <View
              style={[
                styles.emptyPage,
                { borderColor: theme.ruledLine, backgroundColor: theme.paperElevated },
              ]}
            >
              <NotebookGlyph
                kind="notebook"
                size={40}
                inkColor={theme.primaryInk}
                accentColor={theme.washiYellow}
              />
              <PaperText
                variant="hand"
                centered
                style={[styles.emptyTitle, { color: theme.primaryInk }]}
              >
                Your notebook page is wide open today.
              </PaperText>
              <PaperText
                variant="uiRegular"
                centered
                style={[styles.emptyBody, { color: theme.pencilSecondary }]}
              >
                No feeds to scroll, no eyes judging you. Post a messy photo, a 1-line thought, or a
                quiet check-in whenever you feel like it.
              </PaperText>
            </View>
          ) : (
            <View
              style={[
                styles.cardsStack,
                isTwoCol && activeMemos.length > 1 && styles.cardsGrid,
                isTwoCol && activeMemos.length === 1 && styles.singleCardWideWrap,
              ]}
            >
              {[...activeMemos].reverse().map((memo, index) => {
                const visibleRx = getVisibleReactions(memo.id);
                const totalRxCount = getVisibleReactions(memo.id, true).length;
                const tapePalette = [
                  theme.washiYellow,
                  theme.washiSage,
                  theme.washiBlush,
                  theme.washiSky,
                ];
                return (
                  <Pressable
                    key={memo.id}
                    style={isTwoCol && activeMemos.length > 1 ? styles.cardGridItem : undefined}
                    onPress={() => router.push(`/story/${memo.id}`)}
                  >
                    <PolaroidCard
                      theme={theme}
                      tapeColor={tapePalette[index % tapePalette.length]}
                      caption={
                        memo.mediaUri
                          ? memo.caption || (memo.isBurnMode ? 'Quiet vent page' : undefined)
                          : memo.isBurnMode
                            ? 'Quiet vent page'
                            : undefined
                      }
                      timestampLabel={`${format(memo.createdAt, 'h:mm a')}${
                        memo.isBurnMode ? ' · Release Mode' : ''
                      }`}
                      moodId={memo.mood}
                      rotateDeg={index % 2 === 0 ? -0.6 : 0.6}
                    >
                      {memo.mediaUri ? (
                        <Image
                          source={{ uri: storagePaths.resolveDocumentPath(memo.mediaUri) }}
                          style={styles.cardImage}
                        />
                      ) : (
                        <View
                          style={[
                            styles.textCardPreview,
                            { backgroundColor: memo.cardBackground ?? theme.washiYellow },
                          ]}
                        >
                          <PaperText
                            variant="hand"
                            centered
                            style={[
                              styles.textCardPreviewBody,
                              {
                                color: getContrastInkForCard(
                                  memo.cardBackground ?? theme.washiYellow,
                                ),
                              },
                            ]}
                            numberOfLines={4}
                          >
                            {memo.caption || 'Quiet check-in'}
                          </PaperText>
                        </View>
                      )}

                      <View style={styles.seenStrip}>
                        <View style={styles.avatarStack}>
                          {visibleRx.slice(0, 4).map((rx) => {
                            const bot = botById.get(rx.botId);
                            return (
                              <BotAvatar
                                key={rx.id}
                                styleId={bot?.avatarStyle ?? 'notionists'}
                                seed={bot?.avatarSeed ?? rx.botId}
                                label={bot?.name ?? 'Past Buddy'}
                                bgColor={bot?.avatarBgColor ?? theme.washiYellow}
                                size={24}
                                borderColor={theme.polaroidFrame}
                                style={styles.miniAvatar}
                              />
                            );
                          })}
                        </View>
                        <PaperText
                          variant="uiSemiBold"
                          style={[styles.seenLabel, { color: theme.pencilSecondary }]}
                        >
                          {visibleRx.length > 0
                            ? `${visibleRx.length} squad peeked · tap to open`
                            : totalRxCount > 0
                              ? 'Squad flipping over soon...'
                              : 'Quiet solo page · tap to open'}
                        </PaperText>
                      </View>
                    </PolaroidCard>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingTop: LAYOUT.screenTopPadding,
    paddingBottom: LAYOUT.screenBottomPadding,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandTitle: {
    fontSize: 38,
  },
  dateSub: {
    fontSize: 13,
    marginTop: 2,
  },
  themeChip: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  motto: {
    fontSize: 16,
    marginTop: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  ringsScroll: {
    marginBottom: SPACING.lg,
  },
  ringsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1,
    gap: SPACING.lg,
    paddingHorizontal: SPACING.xxs,
  },
  ringColumn: {
    alignItems: 'center',
  },
  ringImage: {
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  ringPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLabel: {
    marginTop: SPACING.xs,
    fontSize: 14,
  },
  ringMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  quickGrid: {
    gap: SPACING.xs,
    marginBottom: SPACING.lg,
  },
  quickWideMargin: {
    marginBottom: SPACING.lg,
  },
  quickRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: 6,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  quickText: {
    fontSize: 13,
  },
  promptCard: {
    marginBottom: SPACING.lg,
  },
  promptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  promptLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  promptBadge: {
    fontSize: 10,
    letterSpacing: 0.6,
  },
  promptText: {
    fontSize: 19,
    marginBottom: SPACING.sm,
  },
  promptAction: {
    alignSelf: 'flex-start',
    borderBottomWidth: 1,
    paddingBottom: 2,
  },
  promptActionText: {
    fontSize: 13,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sectionTitle: {
    fontSize: 28,
    flex: 1,
  },
  addMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.chipMinHeight,
    gap: 4,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
  },
  addMiniText: {
    color: '#FDFBF7',
    fontSize: 12,
  },
  emptyPage: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyTitle: {
    fontSize: 20,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  cardsStack: {
    gap: SPACING.lg,
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  singleCardWideWrap: {
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  cardGridItem: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%',
    minWidth: 240,
  },
  cardImage: {
    width: '100%',
    height: 220,
    borderRadius: RADIUS.xs,
    resizeMode: 'cover',
  },
  textCardPreview: {
    minHeight: 130,
    padding: SPACING.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: RADIUS.xs,
  },
  textCardPreviewBody: {
    fontSize: 22,
    textAlign: 'center',
  },
  seenStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.sm,
  },
  avatarStack: {
    flexDirection: 'row',
  },
  miniAvatar: {
    marginRight: -6,
  },
  seenLabel: {
    fontSize: 12,
  },
});
