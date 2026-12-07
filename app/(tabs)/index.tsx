import React, { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import {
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
import {
  HandDrawnRing,
  PaperBackground,
  PolaroidCard,
  StickyNote,
} from '@/components/paper';
import { DAILY_PROMPTS, MOOD_OPTIONS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { formatLocalDateKey } from '@/storage/database';
import { storagePaths } from '@/storage/paths';
import { getContrastInkForCard, PAPER_FONTS } from '@/theme/tokens';

export default function TodayScreen() {
  const router = useRouter();
  const {
    theme,
    settings,
    activeMemos,
    onThisDayMemos,
    readyCapsules,
    squadBots,
    getVisibleReactions,
    updateSettings,
    openCapsule,
  } = useApp();

  // Softly tick every 5s so staggered bot views appear live on the home screen
  const [, setTick] = useState(0);
  useEffect(() => {
    if (activeMemos.length === 0) return;
    const id = setInterval(() => setTick((t) => t + 1), 5000);
    return () => clearInterval(id);
  }, [activeMemos.length]);

  const [todayKey] = useState(() => formatLocalDateKey(Date.now()));
  const promptOfDay = useMemo(() => {
    const dayNum = new Date().getDate();
    return DAILY_PROMPTS[dayNum % DAILY_PROMPTS.length];
  }, []);

  const showPrompt =
    settings.dailyPromptEnabled && settings.lastDismissedPromptDate !== todayKey;

  const latestActive = activeMemos[activeMemos.length - 1] ?? null;
  const botById = useMemo(() => new Map(squadBots.map((b) => [b.id, b])), [squadBots]);

  const toggleQuickTheme = () => {
    updateSettings({
      themeMode: theme.mode === 'midnight_sketchpad' ? 'day_paper' : 'midnight_sketchpad',
    });
  };

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.headerRow}>
            <View>
              <Text
                style={[
                  styles.brandTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                YourDay
              </Text>
              <Text
                style={[
                  styles.dateSub,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                {format(new Date(), 'EEEE, MMM d')} · Yours only
              </Text>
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
                <Sun size={18} color={theme.inkAccent} />
              ) : (
                <Moon size={18} color={theme.primaryInk} />
              )}
            </Pressable>
          </View>

          {/* Motto Strip */}
          <Text
            style={[
              styles.motto,
              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.bodyHand },
            ]}
          >
            &ldquo;This app belongs to you, and for you only.&rdquo;
          </Text>

          {/* Your Ring Only + Optional Past-You Rings */}
          <View style={styles.ringsRow}>
            <Pressable
              onPress={() => {
                if (latestActive) {
                  router.push(`/story/${latestActive.id}`);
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
                  <View
                    style={[
                      styles.ringPlaceholder,
                      {
                        backgroundColor:
                          latestActive?.cardBackground ?? theme.paperElevated,
                      },
                    ]}
                  >
                    <Text style={styles.ringEmoji}>
                      {latestActive?.mood
                        ? MOOD_OPTIONS.find((m) => m.id === latestActive.mood)?.emoji ?? '📖'
                        : '✏️'}
                    </Text>
                  </View>
                )}
              </HandDrawnRing>
              <Text
                style={[
                  styles.ringLabel,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                ]}
              >
                Your Day
              </Text>
              <Text
                style={[
                  styles.ringMeta,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              >
                {activeMemos.length > 0
                  ? `${activeMemos.length} active page${activeMemos.length > 1 ? 's' : ''}`
                  : 'Tap to begin'}
              </Text>
            </Pressable>

            {onThisDayMemos.length > 0 ? (
              <Pressable
                onPress={() => router.push(`/story/${onThisDayMemos[0].id}`)}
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
                <Text
                  style={[
                    styles.ringLabel,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                  ]}
                >
                  On This Day
                </Text>
                <Text
                  style={[
                    styles.ringMeta,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                  ]}
                >
                  {onThisDayMemos.length} throwback
                </Text>
              </Pressable>
            ) : null}

            {readyCapsules.length > 0 ? (
              <Pressable
                onPress={() => {
                  const first = readyCapsules[0];
                  openCapsule(first.id);
                  router.push(`/story/${first.id}`);
                }}
                style={styles.ringColumn}
              >
                <HandDrawnRing size={92} active strokeColor={theme.washiYellow}>
                  <View style={[styles.ringPlaceholder, { backgroundColor: theme.washiYellow }]}>
                    <Hourglass size={24} color={theme.primaryInk} />
                  </View>
                </HandDrawnRing>
                <Text
                  style={[
                    styles.ringLabel,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                  ]}
                >
                  Capsule Ready
                </Text>
                <Text
                  style={[
                    styles.ringMeta,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                  ]}
                >
                  Tap to open
                </Text>
              </Pressable>
            ) : null}
          </View>

          {/* Quick-Capture Strip */}
          <View style={styles.quickRow}>
            <Pressable
              onPress={() => router.push({ pathname: '/composer', params: { mode: 'photo' } })}
              style={[
                styles.quickBtn,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Camera size={18} color={theme.inkAccent} />
              <Text
                style={[
                  styles.quickText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Photo
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/composer', params: { mode: 'text' } })}
              style={[
                styles.quickBtn,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Feather size={18} color={theme.inkAccent} />
              <Text
                style={[
                  styles.quickText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Text Note
              </Text>
            </Pressable>
            <Pressable
              onPress={() => router.push({ pathname: '/composer', params: { mode: 'checkin' } })}
              style={[
                styles.quickBtn,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Smile size={18} color={theme.inkAccent} />
              <Text
                style={[
                  styles.quickText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Check-In
              </Text>
            </Pressable>
          </View>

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
                  <Text
                    style={[
                      styles.promptBadge,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                    ]}
                  >
                    GENTLE SPARK (OPTIONAL)
                  </Text>
                </View>
                <Pressable
                  hitSlop={10}
                  onPress={() => updateSettings({ lastDismissedPromptDate: todayKey })}
                >
                  <X size={16} color={theme.primaryInk} />
                </Pressable>
              </View>
              <Text
                style={[
                  styles.promptText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                ]}
              >
                {promptOfDay.text}
              </Text>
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
                <Text
                  style={[
                    styles.promptActionText,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  Answer on a page →
                </Text>
              </Pressable>
            </StickyNote>
          ) : null}

          {/* Active Today Pages */}
          <View style={styles.sectionHeader}>
            <Text
              style={[
                styles.sectionTitle,
                { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
              ]}
            >
              Today&apos;s Pages
            </Text>
            <Pressable
              onPress={() => router.push('/composer')}
              style={[styles.addMiniBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Plus size={14} color="#FDFBF7" />
              <Text style={[styles.addMiniText, { fontFamily: PAPER_FONTS.uiBold }]}>
                New MyDay
              </Text>
            </Pressable>
          </View>

          {activeMemos.length === 0 ? (
            <View
              style={[
                styles.emptyPage,
                { borderColor: theme.ruledLine, backgroundColor: theme.paperElevated },
              ]}
            >
              <Text style={styles.emptyEmoji}>📓</Text>
              <Text
                style={[
                  styles.emptyTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                ]}
              >
                Your notebook page is wide open today.
              </Text>
              <Text
                style={[
                  styles.emptyBody,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              >
                No feeds to scroll, no eyes judging you. Post a messy photo, a 1-line thought, or a
                quiet check-in whenever you feel like it.
              </Text>
            </View>
          ) : (
            <View style={styles.cardsStack}>
              {[...activeMemos].reverse().map((memo, index) => {
                const visibleRx = getVisibleReactions(memo.id);
                const moodObj = MOOD_OPTIONS.find((m) => m.id === memo.mood);
                const tapePalette = [
                  theme.washiYellow,
                  theme.washiSage,
                  theme.washiBlush,
                  theme.washiSky,
                ];
                return (
                  <Pressable
                    key={memo.id}
                    onPress={() => router.push(`/story/${memo.id}`)}
                  >
                    <PolaroidCard
                      theme={theme}
                      tapeColor={tapePalette[index % tapePalette.length]}
                      caption={memo.caption || (memo.isBurnMode ? 'Quiet vent page 🔥' : undefined)}
                      timestampLabel={`${format(memo.createdAt, 'h:mm a')}${
                        memo.isBurnMode ? ' · Release Mode' : ''
                      }`}
                      moodEmoji={moodObj?.emoji}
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
                          <Text
                            style={[
                              styles.textCardPreviewBody,
                              {
                                color: getContrastInkForCard(
                                  memo.cardBackground ?? theme.washiYellow,
                                ),
                                fontFamily: PAPER_FONTS.bodyHand,
                              },
                            ]}
                            numberOfLines={4}
                          >
                            {memo.caption || 'Quiet check-in'}
                          </Text>
                        </View>
                      )}

                      <View style={styles.seenStrip}>
                        <View style={styles.avatarStack}>
                          {visibleRx.slice(0, 4).map((rx) => {
                            const bot = botById.get(rx.botId);
                            if (!bot) return null;
                            return (
                              <BotAvatar
                                key={rx.id}
                                styleId={bot.avatarStyle}
                                seed={bot.avatarSeed}
                                bgColor={bot.avatarBgColor}
                                size={24}
                                borderColor={theme.polaroidFrame}
                                style={styles.miniAvatar}
                              />
                            );
                          })}
                        </View>
                        <Text
                          style={[
                            styles.seenLabel,
                            { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiSemiBold },
                          ]}
                        >
                          {visibleRx.length > 0
                            ? `${visibleRx.length} squad peeked · tap to open`
                            : 'Squad flipping over soon...'}
                        </Text>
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
    paddingLeft: 44,
    paddingRight: 20,
    paddingTop: 10,
    paddingBottom: 42,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandTitle: {
    fontSize: 38,
    lineHeight: 42,
  },
  dateSub: {
    fontSize: 13,
    marginTop: 2,
  },
  themeChip: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  motto: {
    fontSize: 16,
    marginTop: 6,
    marginBottom: 20,
  },
  ringsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 22,
    marginBottom: 22,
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
  ringEmoji: {
    fontSize: 34,
  },
  ringLabel: {
    marginTop: 8,
    fontSize: 14,
  },
  ringMeta: {
    fontSize: 11,
    marginTop: 1,
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 22,
  },
  quickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
  },
  quickText: {
    fontSize: 13,
  },
  promptCard: {
    marginBottom: 24,
  },
  promptHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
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
    lineHeight: 24,
    marginBottom: 10,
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
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 28,
  },
  addMiniBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  addMiniText: {
    color: '#FDFBF7',
    fontSize: 12,
  },
  emptyPage: {
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    gap: 8,
  },
  emptyEmoji: {
    fontSize: 32,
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
    gap: 24,
  },
  cardImage: {
    width: '100%',
    height: 220,
    borderRadius: 4,
    resizeMode: 'cover',
  },
  textCardPreview: {
    minHeight: 130,
    padding: 18,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 4,
  },
  textCardPreviewBody: {
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
  },
  seenStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  avatarStack: {
    flexDirection: 'row',
  },
  miniAvatar: {
    marginRight: -6,
  },
  seenLabel: {
    fontSize: 12,
    marginLeft: 6,
  },
});
