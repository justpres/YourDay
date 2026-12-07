import React, { useEffect, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  BarChart3,
  Camera,
  Flame,
  Hourglass,
  Image as ImageIcon,
  Send,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperBackground, PolaroidCard, StickyNote } from '@/components/paper';
import {
  EXPIRY_OPTIONS,
  MOOD_OPTIONS,
  PAPER_CARD_SWATCHES,
  SQUAD_VIBES,
  WEATHER_CHIPS,
} from '@/constants';
import { useApp } from '@/context/AppContext';
import { getContrastInkForCard, PAPER_FONTS } from '@/theme/tokens';
import type {
  ExpiryDuration,
  InteractiveSticker,
  MemoKind,
  MoodId,
  SquadVibe,
} from '@/types';

export default function ComposerScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    mode?: string;
    promptText?: string;
    suggestedTag?: string;
    suggestedMood?: string;
  }>();

  const { theme, settings, createMemo, suppressAutoLock } = useApp();

  const initialKind: MemoKind =
    params.mode === 'photo' ? 'photo' : params.mode === 'checkin' ? 'checkin' : 'text';

  const [kind, setKind] = useState<MemoKind>(initialKind);
  const [caption, setCaption] = useState('');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [cardBg, setCardBg] = useState<string>(PAPER_CARD_SWATCHES[1]);
  const [mood, setMood] = useState<MoodId | null>(
    (params.suggestedMood as MoodId | undefined) ?? 'cozy',
  );
  const [weather, setWeather] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState(params.suggestedTag ? `#${params.suggestedTag}` : '');
  const [squadVibe, setSquadVibe] = useState<SquadVibe>(settings.defaultSquadVibe);
  const [expiry, setExpiry] = useState<ExpiryDuration>(settings.defaultExpiry);
  const [isBurnMode, setIsBurnMode] = useState(false);
  const [isCapsule, setIsCapsule] = useState(false);
  const [capsuleDays, setCapsuleDays] = useState(30);

  // Optional bot-interactive Poll sticker
  const [includePoll, setIncludePoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptA, setPollOptA] = useState('');
  const [pollOptB, setPollOptB] = useState('');
  const [saving, setSaving] = useState(false);

  const contentLeftPad = settings.paperStyle === 'classic_ruled' ? 44 : 20;

  // Recover Android ImagePicker result if MainActivity was destroyed while camera/cropper ran
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (!active || !pending) return;
        if ('canceled' in pending && !pending.canceled && pending.assets?.[0]?.uri) {
          setMediaUri(pending.assets[0].uri);
          setKind('photo');
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const handleSelectKind = (nextKind: MemoKind) => {
    setKind(nextKind);
    if (nextKind !== 'photo') {
      setMediaUri(null);
    }
  };

  const handlePickPhoto = async (fromCamera: boolean) => {
    suppressAutoLock(true);
    try {
      if (fromCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert('Permission needed', 'Allow camera access to capture a photo for YourDay.');
          return;
        }
      }
      const res = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsEditing: true,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            quality: 0.85,
            allowsEditing: true,
          });
      if (!res.canceled && res.assets[0]?.uri) {
        setMediaUri(res.assets[0].uri);
        setKind('photo');
      }
    } catch {
      Alert.alert(
        fromCamera ? 'Camera unavailable' : 'Photo library unavailable',
        fromCamera
          ? 'Try picking an image from your photo library instead.'
          : 'Unable to open your photo library right now. Please try again.',
      );
    } finally {
      suppressAutoLock(false);
    }
  };

  const handlePost = async () => {
    if (saving) return;
    const effectiveMediaUri = kind === 'photo' ? mediaUri : null;
    if (!caption.trim() && !effectiveMediaUri && kind !== 'checkin') {
      Alert.alert('Empty page', 'Write a quick thought, attach a photo, or pick a mood check-in.');
      return;
    }

    if (includePoll && (!pollQuestion.trim() || !pollOptA.trim() || !pollOptB.trim())) {
      Alert.alert(
        'Finish your poll',
        'Enter a poll question plus both Option A and Option B, or switch off the poll sticker.',
      );
      return;
    }

    setSaving(true);
    try {
      const parsedTags = tagInput
        .split(/[\s,]+/)
        .map((t) => t.replace(/^#/, '').trim().toLowerCase())
        .filter(Boolean);

      const stickers: InteractiveSticker[] = [];
      if (includePoll) {
        stickers.push({
          id: `poll-${Date.now()}`,
          kind: 'poll',
          question: pollQuestion.trim(),
          options: [pollOptA.trim(), pollOptB.trim()],
          x: 0.5,
          y: 0.72,
        });
      }

      const finalCaption =
        caption.trim() ||
        (kind === 'checkin' && mood
          ? `Checking in — feeling ${mood}.`
          : '');

      await createMemo({
        kind,
        caption: finalCaption,
        mediaUri: effectiveMediaUri,
        cardBackground: kind === 'photo' ? null : cardBg,
        mood,
        weatherLabel: weather,
        tags: parsedTags,
        stickers,
        squadVibe,
        expiryDuration: expiry,
        isBurnMode: isCapsule ? false : isBurnMode,
        isTimeCapsule: isCapsule,
        capsuleUnlockAt: isCapsule ? Date.now() + capsuleDays * 86_400_000 : null,
      });

      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
        () => undefined,
      );
      router.back();
    } catch {
      Alert.alert(
        'Could not save page',
        'Something went wrong while saving your page locally. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  const cardTextColor = getContrastInkForCard(cardBg);

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {/* Top Bar */}
          <View style={[styles.topBar, { borderBottomColor: theme.ruledLine }]}>
            <Pressable onPress={() => router.back()} hitSlop={12}>
              <X size={22} color={theme.primaryInk} />
            </Pressable>
            <Text
              style={[
                styles.headerTitle,
                { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
              ]}
            >
              New Page
            </Text>
            <Pressable
              disabled={saving}
              onPress={handlePost}
              accessibilityState={{ disabled: saving }}
              style={[
                styles.postBtn,
                { backgroundColor: theme.inkAccent },
                saving && styles.postBtnDisabled,
              ]}
            >
              <Send size={14} color="#FDFBF7" />
              <Text style={[styles.postBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
                {saving ? 'Saving...' : isCapsule ? 'Seal' : 'Post'}
              </Text>
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingLeft: contentLeftPad }]}
            keyboardShouldPersistTaps="handled"
          >
            {/* Format Switcher */}
            <View style={styles.modeRow}>
              {(['text', 'photo', 'checkin'] as MemoKind[]).map((m) => (
                <Pressable
                  key={m}
                  onPress={() => handleSelectKind(m)}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: kind === m ? theme.inkAccent : theme.paperElevated,
                      borderColor: theme.ruledLine,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      {
                        color: kind === m ? '#FDFBF7' : theme.primaryInk,
                        fontFamily: PAPER_FONTS.uiSemiBold,
                      },
                    ]}
                  >
                    {m === 'text' ? 'Text Card' : m === 'photo' ? 'Photo' : 'Mood Check-In'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {params.promptText ? (
              <Text
                style={[
                  styles.promptReminder,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.bodyHand },
                ]}
              >
                Prompt: &ldquo;{params.promptText}&rdquo;
              </Text>
            ) : null}

            {/* Live Canvas Preview */}
            {kind === 'photo' ? (
              <PolaroidCard
                theme={theme}
                tapeColor={theme.washiYellow}
                moodEmoji={MOOD_OPTIONS.find((m) => m.id === mood)?.emoji}
                rotateDeg={-0.5}
              >
                {mediaUri ? (
                  <Image source={{ uri: mediaUri }} style={styles.photoPreview} />
                ) : (
                  <View
                    style={[
                      styles.photoEmpty,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Text
                      style={[
                        styles.photoEmptyText,
                        { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.bodyHand },
                      ]}
                    >
                      Snap a messy moment or pick from gallery
                    </Text>
                  </View>
                )}
                <View style={styles.photoActions}>
                  <Pressable
                    onPress={() => handlePickPhoto(true)}
                    style={[styles.photoActionBtn, { backgroundColor: theme.washiYellow }]}
                  >
                    <Camera size={16} color={theme.primaryInk} />
                    <Text
                      style={[
                        styles.photoActionLabel,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Camera
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handlePickPhoto(false)}
                    style={[styles.photoActionBtn, { backgroundColor: theme.washiSky }]}
                  >
                    <ImageIcon size={16} color={theme.primaryInk} />
                    <Text
                      style={[
                        styles.photoActionLabel,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Gallery
                    </Text>
                  </Pressable>
                </View>
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  multiline
                  textAlignVertical="top"
                  placeholder="Write a quick caption underneath..."
                  placeholderTextColor={theme.pencilSecondary}
                  style={[
                    styles.captionInput,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                  ]}
                />
              </PolaroidCard>
            ) : (
              <StickyNote
                backgroundColor={cardBg}
                tapeColor={theme.washiBlush}
                showTape
                rotateDeg={-0.4}
                style={styles.textCanvas}
              >
                <TextInput
                  value={caption}
                  onChangeText={setCaption}
                  multiline
                  textAlignVertical="top"
                  placeholder={
                    kind === 'checkin'
                      ? 'Optional 1-line note about how today feels...'
                      : "What's on your mind right now? Zero judgment here..."
                  }
                  placeholderTextColor={`${cardTextColor}88`}
                  style={[
                    styles.cardTextInput,
                    { color: cardTextColor, fontFamily: PAPER_FONTS.bodyHand },
                  ]}
                />
              </StickyNote>
            )}

            {/* Paper Color Swatches for Text/Check-In */}
            {kind !== 'photo' ? (
              <View style={styles.swatchRow}>
                {PAPER_CARD_SWATCHES.map((hex) => (
                  <Pressable
                    key={hex}
                    onPress={() => setCardBg(hex)}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: hex,
                        borderColor: cardBg === hex ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  />
                ))}
              </View>
            ) : null}

            {/* Mood Selector */}
            <Text
              style={[
                styles.label,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
              ]}
            >
              HOW DOES THIS MOMENT FEEL?
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalPills}
            >
              {MOOD_OPTIONS.map((m) => {
                const active = mood === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => setMood(active ? null : m.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.washiYellow : theme.paperElevated,
                        borderColor: active ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      {m.emoji} {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Squad Vibe Selector */}
            <Text
              style={[
                styles.label,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
              ]}
            >
              CHOOSE YOUR SQUAD VIBE FOR THIS PAGE
            </Text>
            <View style={styles.vibeGrid}>
              {SQUAD_VIBES.map((v) => {
                const active = squadVibe === v.id;
                return (
                  <Pressable
                    key={v.id}
                    onPress={() => setSquadVibe(v.id)}
                    style={[
                      styles.vibeCard,
                      {
                        backgroundColor: active ? theme.washiYellow : theme.paperElevated,
                        borderColor: active ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.vibeTitle,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                      ]}
                    >
                      {v.emoji} {v.label}
                    </Text>
                    <Text
                      style={[
                        styles.vibeSub,
                        { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                      ]}
                      numberOfLines={2}
                    >
                      {v.subtitle}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Tags & Weather */}
            <Text
              style={[
                styles.label,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
              ]}
            >
              TAGS & WEATHER STAMP
            </Text>
            <TextInput
              value={tagInput}
              onChangeText={setTagInput}
              placeholder="#coffee #latenight #smallwins"
              placeholderTextColor={theme.pencilSecondary}
              style={[
                styles.tagField,
                {
                  color: theme.primaryInk,
                  backgroundColor: theme.paperElevated,
                  borderColor: theme.ruledLine,
                  fontFamily: PAPER_FONTS.uiRegular,
                },
              ]}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalPills}
            >
              {WEATHER_CHIPS.map((w) => {
                const active = weather === w.id;
                return (
                  <Pressable
                    key={w.id}
                    onPress={() => setWeather(active ? null : w.id)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? theme.washiSky : theme.paperElevated,
                        borderColor: active ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiRegular },
                      ]}
                    >
                      {w.emoji} {w.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Optional Bot Poll Sticker */}
            <View
              style={[
                styles.toggleBox,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <View style={styles.toggleRow}>
                <View style={styles.toggleLabelRow}>
                  <BarChart3 size={16} color={theme.inkAccent} />
                  <Text
                    style={[
                      styles.toggleTitle,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                    ]}
                  >
                    Add Bot Poll Sticker
                  </Text>
                </View>
                <Switch
                  value={includePoll}
                  onValueChange={setIncludePoll}
                  trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
                  thumbColor="#FDFBF7"
                />
              </View>
              {includePoll ? (
                <View style={styles.pollInputs}>
                  <TextInput
                    value={pollQuestion}
                    onChangeText={setPollQuestion}
                    placeholder="Ask your squad (e.g., Iced matcha or nap?)"
                    placeholderTextColor={theme.pencilSecondary}
                    style={[
                      styles.tagField,
                      {
                        color: theme.primaryInk,
                        backgroundColor: theme.paperCanvas,
                        borderColor: theme.ruledLine,
                        fontFamily: PAPER_FONTS.uiRegular,
                      },
                    ]}
                  />
                  <View style={styles.pollOptsRow}>
                    <TextInput
                      value={pollOptA}
                      onChangeText={setPollOptA}
                      placeholder="Option A"
                      placeholderTextColor={theme.pencilSecondary}
                      style={[
                        styles.tagField,
                        styles.flex,
                        {
                          color: theme.primaryInk,
                          backgroundColor: theme.paperCanvas,
                          borderColor: theme.ruledLine,
                          fontFamily: PAPER_FONTS.uiRegular,
                        },
                      ]}
                    />
                    <TextInput
                      value={pollOptB}
                      onChangeText={setPollOptB}
                      placeholder="Option B"
                      placeholderTextColor={theme.pencilSecondary}
                      style={[
                        styles.tagField,
                        styles.flex,
                        {
                          color: theme.primaryInk,
                          backgroundColor: theme.paperCanvas,
                          borderColor: theme.ruledLine,
                          fontFamily: PAPER_FONTS.uiRegular,
                        },
                      ]}
                    />
                  </View>
                </View>
              ) : null}
            </View>

            {/* Expiry, Release/Burn Mode & Time Capsule */}
            <Text
              style={[
                styles.label,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
              ]}
            >
              RING DURATION & PRIVACY MODE
            </Text>
            <View style={styles.modeRow}>
              {EXPIRY_OPTIONS.map((opt) => (
                <Pressable
                  key={opt.id}
                  onPress={() => setExpiry(opt.id)}
                  style={[
                    styles.modeTab,
                    {
                      backgroundColor: expiry === opt.id ? theme.washiYellow : theme.paperElevated,
                      borderColor: expiry === opt.id ? theme.inkAccent : theme.ruledLine,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.modeTabText,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <View
              style={[
                styles.toggleBox,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <View style={styles.toggleRow}>
                <View style={styles.toggleLabelRow}>
                  <Flame size={16} color={theme.burnEmber} />
                  <View>
                    <Text
                      style={[
                        styles.toggleTitle,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Release / Burn Mode
                    </Text>
                    <Text
                      style={[
                        styles.toggleSub,
                        { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                      ]}
                    >
                      Shreds permanently after expiry — never saved to archive
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isBurnMode}
                  onValueChange={(v) => {
                    setIsBurnMode(v);
                    if (v) setIsCapsule(false);
                  }}
                  trackColor={{ false: theme.ruledLine, true: theme.burnEmber }}
                  thumbColor="#FDFBF7"
                />
              </View>

              <View style={styles.toggleRow}>
                <View style={styles.toggleLabelRow}>
                  <Hourglass size={16} color={theme.inkAccent} />
                  <View>
                    <Text
                      style={[
                        styles.toggleTitle,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Seal as Time Capsule
                    </Text>
                    <Text
                      style={[
                        styles.toggleSub,
                        { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                      ]}
                    >
                      Locks this page for Future You ({capsuleDays} days)
                    </Text>
                  </View>
                </View>
                <Switch
                  value={isCapsule}
                  onValueChange={(v) => {
                    setIsCapsule(v);
                    if (v) setIsBurnMode(false);
                  }}
                  trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
                  thumbColor="#FDFBF7"
                />
              </View>

              {isCapsule ? (
                <View style={styles.modeRow}>
                  {[7, 30, 180, 365].map((d) => (
                    <Pressable
                      key={d}
                      onPress={() => setCapsuleDays(d)}
                      style={[
                        styles.modeTab,
                        {
                          backgroundColor:
                            capsuleDays === d ? theme.washiYellow : theme.paperCanvas,
                          borderColor: theme.ruledLine,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.modeTabText,
                          { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                        ]}
                      >
                        {d === 365 ? '1 year' : d === 180 ? '6 mos' : `${d}d`}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              ) : null}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  headerTitle: {
    fontSize: 28,
  },
  postBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  postBtnDisabled: {
    opacity: 0.55,
  },
  postBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  scroll: {
    paddingLeft: 44,
    paddingRight: 20,
    paddingTop: 14,
    paddingBottom: 42,
    gap: 14,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modeTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  modeTabText: {
    fontSize: 12,
  },
  promptReminder: {
    fontSize: 16,
  },
  photoPreview: {
    width: '100%',
    height: 220,
    borderRadius: 4,
    resizeMode: 'cover',
  },
  photoEmpty: {
    height: 170,
    borderRadius: 6,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  photoEmptyText: {
    fontSize: 17,
    textAlign: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  photoActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 10,
  },
  photoActionLabel: {
    fontSize: 13,
  },
  captionInput: {
    marginTop: 10,
    fontSize: 19,
    minHeight: 52,
  },
  textCanvas: {
    minHeight: 190,
    justifyContent: 'center',
  },
  cardTextInput: {
    fontSize: 23,
    lineHeight: 30,
    textAlign: 'center',
    minHeight: 140,
    paddingTop: 14,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'center',
  },
  swatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginTop: 4,
  },
  horizontalPills: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
  },
  vibeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  vibeCard: {
    width: '48%',
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  vibeTitle: {
    fontSize: 13,
  },
  vibeSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  tagField: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
  },
  toggleBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    gap: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  toggleLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  toggleTitle: {
    fontSize: 13,
  },
  toggleSub: {
    fontSize: 11,
  },
  pollInputs: {
    gap: 8,
  },
  pollOptsRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
