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
import { MoodSticker, VibeSticker, WeatherSticker } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, PolaroidCard, StickyNote } from '@/components/paper';
import {
  EXPIRY_OPTIONS,
  MOOD_OPTIONS,
  PAPER_CARD_SWATCHES,
  SQUAD_VIBES,
  WEATHER_CHIPS,
} from '@/constants';
import { useApp } from '@/context/AppContext';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getContrastInkForCard,
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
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

  const { theme, settings, notificationPermission, createMemo, suppressAutoLock } = useApp();

  const initialKind: MemoKind =
    params.mode === 'photo' ? 'photo' : params.mode === 'checkin' ? 'checkin' : 'text';

  const initialMood: MoodId =
    MOOD_OPTIONS.find((m) => m.id === params.suggestedMood)?.id ?? 'cozy';

  const [kind, setKind] = useState<MemoKind>(initialKind);
  const [caption, setCaption] = useState('');
  const [mediaUri, setMediaUri] = useState<string | null>(null);
  const [cardBg, setCardBg] = useState<string>(PAPER_CARD_SWATCHES[1]);
  const [mood, setMood] = useState<MoodId | null>(initialMood);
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

  const layout = useResponsiveLayout();
  const horizontalPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });
  const photoPreviewHeight = layout.isShortHeight ? 150 : 220;
  const useSingleColumnVibe = layout.width < 340;

  // Recover Android ImagePicker result if MainActivity was destroyed while camera/cropper ran
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (!active || !pending) return;
        const resolved = Array.isArray(pending) ? pending[0] : pending;
        if (resolved && 'canceled' in resolved && !resolved.canceled && resolved.assets?.[0]?.uri) {
          setMediaUri(resolved.assets[0].uri);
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
    if (kind === 'checkin' && !caption.trim() && !mood) {
      Alert.alert('Pick a mood', 'Select how this moment feels or write a quick check-in note.');
      return;
    }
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
        caption.trim() || (kind === 'checkin' && mood ? `Checking in, feeling ${mood}.` : '');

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

  const canvasSection = (
    <View style={styles.columnBlock}>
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
                borderColor: kind === m ? theme.inkAccent : theme.ruledLine,
              },
            ]}
          >
            <PaperText
              variant="uiSemiBold"
              centered
              style={[
                styles.modeTabText,
                { color: kind === m ? '#FDFBF7' : theme.primaryInk },
              ]}
            >
              {m === 'text' ? 'Text Card' : m === 'photo' ? 'Photo' : 'Mood'}
            </PaperText>
          </Pressable>
        ))}
      </View>

      {params.promptText ? (
        <PaperText
          variant="hand"
          style={[styles.promptReminder, { color: theme.pencilSecondary }]}
        >
          Prompt: &ldquo;{params.promptText}&rdquo;
        </PaperText>
      ) : null}

      {/* Live Canvas Preview */}
      {kind === 'photo' ? (
        <PolaroidCard
          theme={theme}
          tapeColor={theme.washiYellow}
          moodId={mood}
          rotateDeg={-0.5}
        >
          {mediaUri ? (
            <View style={styles.photoPreviewWrap}>
              <Image
                source={{ uri: mediaUri }}
                style={[styles.photoPreview, { height: photoPreviewHeight }]}
              />
              <Pressable
                onPress={() => setMediaUri(null)}
                accessibilityLabel="Remove photo"
                hitSlop={8}
                style={styles.removePhotoBtn}
              >
                <X size={14} color="#FDFBF7" />
              </Pressable>
            </View>
          ) : (
            <View
              style={[
                styles.photoEmpty,
                {
                  height: layout.isShortHeight ? 130 : 170,
                  backgroundColor: theme.paperElevated,
                  borderColor: theme.ruledLine,
                },
              ]}
            >
              <PaperText
                variant="hand"
                centered
                style={[styles.photoEmptyText, { color: theme.pencilSecondary }]}
              >
                Snap a messy moment or pick from gallery
              </PaperText>
            </View>
          )}
          <View style={styles.photoActions}>
            <Pressable
              onPress={() => handlePickPhoto(true)}
              style={[styles.photoActionBtn, { backgroundColor: theme.washiYellow }]}
            >
              <Camera size={16} color={theme.primaryInk} />
              <PaperText
                variant="uiSemiBold"
                style={[styles.photoActionLabel, { color: theme.primaryInk }]}
              >
                Camera
              </PaperText>
            </Pressable>
            <Pressable
              onPress={() => handlePickPhoto(false)}
              style={[styles.photoActionBtn, { backgroundColor: theme.washiSky }]}
            >
              <ImageIcon size={16} color={theme.primaryInk} />
              <PaperText
                variant="uiSemiBold"
                style={[styles.photoActionLabel, { color: theme.primaryInk }]}
              >
                Gallery
              </PaperText>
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
              accessibilityLabel={`Select card color ${hex}`}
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
    </View>
  );

  const controlsSection = (
    <View style={styles.columnBlock}>
      {/* Mood Selector */}
      <PaperText variant="uiBold" style={[styles.label, { color: theme.pencilSecondary }]}>
        HOW DOES THIS MOMENT FEEL?
      </PaperText>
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
              <MoodSticker moodId={m.id} size={17} inkColor={theme.primaryInk} />
              <PaperText
                variant="uiSemiBold"
                style={[styles.chipText, { color: theme.primaryInk }]}
              >
                {m.label}
              </PaperText>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Squad Vibe Selector */}
      <PaperText variant="uiBold" style={[styles.label, { color: theme.pencilSecondary }]}>
        CHOOSE YOUR SQUAD VIBE FOR THIS PAGE
      </PaperText>
      <View style={styles.vibeGrid}>
        {SQUAD_VIBES.map((v) => {
          const active = squadVibe === v.id;
          return (
            <Pressable
              key={v.id}
              onPress={() => setSquadVibe(v.id)}
              style={[
                styles.vibeCard,
                useSingleColumnVibe && styles.vibeCardFull,
                {
                  backgroundColor: active ? theme.washiYellow : theme.paperElevated,
                  borderColor: active ? theme.inkAccent : theme.ruledLine,
                },
              ]}
            >
              <View style={styles.vibeTitleRow}>
                <VibeSticker vibeId={v.id} size={17} inkColor={theme.primaryInk} />
                <PaperText
                  variant="uiBold"
                  numberOfLines={1}
                  style={[styles.vibeTitle, { color: theme.primaryInk }]}
                >
                  {v.label}
                </PaperText>
              </View>
              <PaperText
                variant="uiRegular"
                style={[styles.vibeSub, { color: theme.pencilSecondary }]}
                numberOfLines={2}
              >
                {v.subtitle}
              </PaperText>
            </Pressable>
          );
        })}
      </View>

      {/* Tags & Weather */}
      <PaperText variant="uiBold" style={[styles.label, { color: theme.pencilSecondary }]}>
        TAGS &amp; WEATHER STAMP
      </PaperText>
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
              <WeatherSticker weatherId={w.id} size={17} inkColor={theme.primaryInk} />
              <PaperText
                variant="uiRegular"
                style={[styles.chipText, { color: theme.primaryInk }]}
              >
                {w.label}
              </PaperText>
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
            <PaperText
              variant="uiSemiBold"
              style={[styles.toggleTitle, { color: theme.primaryInk }]}
            >
              Add Bot Poll Sticker
            </PaperText>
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
      <PaperText variant="uiBold" style={[styles.label, { color: theme.pencilSecondary }]}>
        RING DURATION &amp; PRIVACY MODE
      </PaperText>
      {isCapsule ? (
        <PaperText
          variant="uiRegular"
          style={[styles.capsuleDurationHint, { color: theme.pencilSecondary }]}
        >
          Sealed immediately and stays locked until its unlock date arrives.
        </PaperText>
      ) : (
        <View style={styles.modeRow}>
          {EXPIRY_OPTIONS.map((opt) => (
            <Pressable
              key={opt.id}
              onPress={() => setExpiry(opt.id)}
              style={[
                styles.modeTab,
                {
                  backgroundColor:
                    expiry === opt.id ? theme.washiYellow : theme.paperElevated,
                  borderColor: expiry === opt.id ? theme.inkAccent : theme.ruledLine,
                },
              ]}
            >
              <PaperText
                variant="uiSemiBold"
                centered
                style={[styles.modeTabText, { color: theme.primaryInk }]}
              >
                {opt.label}
              </PaperText>
            </Pressable>
          ))}
        </View>
      )}

      <View
        style={[
          styles.toggleBox,
          { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
        ]}
      >
        <View style={styles.toggleRow}>
          <View style={styles.toggleLabelRow}>
            <Flame size={16} color={theme.burnEmber} />
            <View style={styles.toggleTextCol}>
              <PaperText
                variant="uiSemiBold"
                style={[styles.toggleTitle, { color: theme.primaryInk }]}
              >
                Release / Burn Mode
              </PaperText>
              <PaperText
                variant="uiRegular"
                style={[styles.toggleSub, { color: theme.pencilSecondary }]}
              >
                Shreds permanently after expiry, never saved to archive.
              </PaperText>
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
            <View style={styles.toggleTextCol}>
              <PaperText
                variant="uiSemiBold"
                style={[styles.toggleTitle, { color: theme.primaryInk }]}
              >
                Seal as Time Capsule
              </PaperText>
              <PaperText
                variant="uiRegular"
                style={[styles.toggleSub, { color: theme.pencilSecondary }]}
              >
                Locks this page for Future You ({capsuleDays} days)
              </PaperText>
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
          <>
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
                      borderColor: capsuleDays === d ? theme.inkAccent : theme.ruledLine,
                    },
                  ]}
                >
                  <PaperText
                    variant="uiSemiBold"
                    centered
                    style={[styles.modeTabText, { color: theme.primaryInk }]}
                  >
                    {d === 365 ? '1 year' : d === 180 ? '6 mos' : `${d}d`}
                  </PaperText>
                </Pressable>
              ))}
            </View>
            <PaperText
              variant="uiRegular"
              style={[styles.toggleSub, { color: theme.pencilSecondary }]}
            >
              {!settings.capsuleAlertsEnabled
                ? 'Unlocks quietly in Vault. Turn on alerts anytime in Vault.'
                : notificationPermission === 'denied'
                  ? 'Unlocks quietly in Vault (device notifications are off).'
                  : 'A local alert on this phone will let you know when it unlocks.'}
            </PaperText>
          </>
        ) : null}
      </View>
    </View>
  );

  return (
    <PaperBackground
      theme={theme}
      paperStyle={settings.paperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {/* Top Bar */}
          <View style={[styles.topBar, { borderBottomColor: theme.ruledLine }]}>
            <View style={[styles.topBarInner, { maxWidth: layout.contentMaxWidth }]}>
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Close composer"
                style={styles.closeBtn}
              >
                <X size={22} color={theme.primaryInk} />
              </Pressable>
              <PaperText
                variant="display"
                centered
                style={[styles.headerTitle, { color: theme.primaryInk }]}
              >
                New Page
              </PaperText>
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
                <PaperText variant="uiBold" style={styles.postBtnText}>
                  {saving ? 'Saving...' : isCapsule ? 'Seal' : 'Post'}
                </PaperText>
              </Pressable>
            </View>
          </View>

          <ScrollView
            contentContainerStyle={[styles.scroll, horizontalPad]}
            keyboardShouldPersistTaps="handled"
          >
            <View
              testID={layout.useSplitSpread ? 'composer-split-spread' : undefined}
              style={layout.useSplitSpread ? styles.splitSpreadRow : styles.stackedSpreadCol}
            >
              <View style={layout.useSplitSpread ? styles.splitLeftCol : styles.fullCol}>
                {canvasSection}
              </View>
              <View style={layout.useSplitSpread ? styles.splitRightCol : styles.fullCol}>
                {controlsSection}
              </View>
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
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
  },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    alignSelf: 'center',
  },
  columnBlock: {
    gap: SPACING.md,
  },
  stackedSpreadCol: {
    width: '100%',
    gap: SPACING.md,
  },
  fullCol: {
    width: '100%',
  },
  splitSpreadRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.lg,
  },
  splitLeftCol: {
    flex: 1,
    maxWidth: 440,
  },
  splitRightCol: {
    flex: 1,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 28,
    flex: 1,
    textAlign: 'center',
  },
  postBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: 5,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  postBtnDisabled: {
    opacity: 0.55,
  },
  postBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  scroll: {
    paddingTop: SPACING.md,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.md,
  },
  modeRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  modeTab: {
    flex: 1,
    minHeight: TOUCH.minTarget,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
  },
  modeTabText: {
    fontSize: 12,
  },
  promptReminder: {
    fontSize: 16,
  },
  photoPreviewWrap: {
    position: 'relative',
  },
  photoPreview: {
    width: '100%',
    height: 220,
    borderRadius: RADIUS.xs,
    resizeMode: 'cover',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(28,27,25,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  capsuleDurationHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  photoEmpty: {
    height: 170,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.md,
  },
  photoEmptyText: {
    fontSize: 17,
    textAlign: 'center',
  },
  photoActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  photoActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: 6,
    borderRadius: RADIUS.sm,
  },
  photoActionLabel: {
    fontSize: 13,
  },
  captionInput: {
    marginTop: SPACING.sm,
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
    paddingTop: SPACING.sm,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    justifyContent: 'center',
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
  },
  label: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginTop: SPACING.xxs,
  },
  horizontalPills: {
    gap: SPACING.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TOUCH.chipMinHeight,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
  },
  vibeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  vibeCard: {
    flexBasis: '48%',
    flexGrow: 1,
    padding: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    gap: 4,
  },
  vibeCardFull: {
    flexBasis: '100%',
    width: '100%',
  },
  vibeTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  vibeTitle: {
    flex: 1,
    fontSize: 13,
  },
  vibeSub: {
    fontSize: 11,
    lineHeight: 15,
  },
  tagField: {
    minHeight: TOUCH.minTarget,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    fontSize: 13,
  },
  toggleBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.sm,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  toggleLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    flex: 1,
  },
  toggleTextCol: {
    flex: 1,
  },
  toggleTitle: {
    fontSize: 13,
  },
  toggleSub: {
    fontSize: 11,
    lineHeight: 16,
  },
  pollInputs: {
    gap: SPACING.xs,
  },
  pollOptsRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
});
