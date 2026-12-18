import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { format } from 'date-fns';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Camera,
  Check,
  ChevronDown,
  Image as ImageIcon,
  Pin,
  Trash2,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  MoodSticker,
  NotebookGlyph,
  WeatherSticker,
} from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText } from '@/components/paper';
import { MOOD_OPTIONS, WEATHER_CHIPS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { storagePaths } from '@/storage/paths';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import type { MoodId } from '@/types';

export default function DiaryEditorScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ bookId?: string; entryId?: string }>();
  const {
    theme,
    settings,
    diaryBooks,
    diaryEntries,
    saveDiaryEntry,
    removeDiaryEntry,
    suppressAutoLock,
  } = useApp();

  const existingEntry = useMemo(
    () => (params.entryId ? diaryEntries.find((e) => e.id === params.entryId) ?? null : null),
    [diaryEntries, params.entryId],
  );

  const initialBookId =
    existingEntry?.bookId ??
    (params.bookId && diaryBooks.some((b) => b.id === params.bookId)
      ? params.bookId
      : diaryBooks.find((b) => b.isDefault)?.id ?? diaryBooks[0]?.id ?? '');

  const [bookId, setBookId] = useState(initialBookId);
  const [showBookPicker, setShowBookPicker] = useState(false);
  const [title, setTitle] = useState(existingEntry?.title ?? '');
  const [body, setBody] = useState(existingEntry?.body ?? '');
  const [mood, setMood] = useState<MoodId | null>(existingEntry?.mood ?? null);
  const [weather, setWeather] = useState<string | null>(existingEntry?.weatherLabel ?? null);
  const [mediaUris, setMediaUris] = useState<string[]>(existingEntry?.mediaUris ?? []);
  const [tagInput, setTagInput] = useState(
    existingEntry && existingEntry.tags.length > 0
      ? existingEntry.tags.map((t) => `#${t}`).join(' ')
      : '',
  );
  const [isPinned, setIsPinned] = useState(existingEntry?.isPinned ?? false);
  const [saving, setSaving] = useState(false);
  const [draftStartedAt] = useState(() => Date.now());

  const layout = useResponsiveLayout();
  const selectedBook =
    diaryBooks.find((b) => b.id === bookId) ?? diaryBooks[0] ?? null;
  const activePaperStyle = selectedBook?.paperStyle ?? settings.paperStyle;
  const screenPad = getScreenHorizontalPadding(activePaperStyle, {
    maxWidth: layout.readingMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });

  // Recover Android ImagePicker result if MainActivity was destroyed on low-RAM Android 9-11 devices
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    let active = true;
    ImagePicker.getPendingResultAsync()
      .then((pending) => {
        if (!active || !pending) return;
        const resolvedList = Array.isArray(pending) ? pending : [pending];
        const recoveredUris: string[] = [];
        for (const item of resolvedList) {
          if (item && 'canceled' in item && !item.canceled && Array.isArray(item.assets)) {
            for (const asset of item.assets) {
              if (asset?.uri) {
                recoveredUris.push(asset.uri);
              }
            }
          }
        }
        if (recoveredUris.length > 0) {
          setMediaUris((prev) => {
            const existingSet = new Set(prev);
            const next = [...prev];
            for (const uri of recoveredUris) {
              if (!existingSet.has(uri)) {
                existingSet.add(uri);
                next.push(uri);
              }
            }
            return next;
          });
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  const wordCount = useMemo(() => {
    const trimmed = body.trim();
    return trimmed ? trimmed.split(/\s+/).length : 0;
  }, [body]);

  const entryDateLabel = format(
    existingEntry?.createdAt ?? draftStartedAt,
    'EEEE, MMMM d, yyyy · h:mm a',
  );

  const handlePickPhoto = async (useCamera: boolean) => {
    suppressAutoLock(true);
    try {
      if (useCamera) {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          Alert.alert(
            'Permission needed',
            'Camera access lets you add photos to your private diary.',
          );
          return;
        }
      }
      const res = useCamera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.85 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.85 });

      if (!res.canceled && res.assets[0]?.uri) {
        setMediaUris((prev) => [...prev, res.assets[0].uri]);
      }
    } catch {
      Alert.alert(
        useCamera ? 'Camera unavailable' : 'Photo library unavailable',
        useCamera
          ? 'Try picking an image from your photo library instead.'
          : 'Unable to open your photo library right now. Please try again.',
      );
    } finally {
      suppressAutoLock(false);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setMediaUris((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async () => {
    if (saving || !selectedBook) return;
    if (!title.trim() && !body.trim() && mediaUris.length === 0) {
      Alert.alert('Empty page', 'Write a few words or attach a photo before saving.');
      return;
    }
    setSaving(true);
    try {
      const parsedTags = tagInput
        .split(/[\s,]+/)
        .map((t) => t.trim().replace(/^#/, '').toLowerCase())
        .filter(Boolean);

      await saveDiaryEntry({
        id: existingEntry?.id,
        bookId: selectedBook.id,
        title,
        body,
        mood,
        weatherLabel: weather,
        mediaUris,
        tags: parsedTags,
        isPinned,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      router.back();
    } catch {
      Alert.alert('Could not save page', 'Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = () => {
    if (!existingEntry) return;
    Alert.alert(
      'Delete this diary page?',
      'This entry and its attached photos will be permanently removed from your book.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            removeDiaryEntry(existingEntry.id);
            router.back();
          },
        },
      ],
    );
  };

  return (
    <PaperBackground
      theme={theme}
      paperStyle={activePaperStyle}
      canvasMaxWidth={layout.readingMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          {/* Top Bar with Book Switcher */}
          <View style={[styles.topBar, { borderBottomColor: theme.ruledLine }]}>
            <View style={[styles.topBarInner, { maxWidth: layout.readingMaxWidth }]}>
              <Pressable
                onPress={() => router.back()}
                accessibilityLabel="Close diary editor"
                style={styles.iconBtn}
              >
                <X size={22} color={theme.primaryInk} />
              </Pressable>

              <Pressable
                onPress={() => setShowBookPicker((prev) => !prev)}
                style={[
                  styles.bookSwitcher,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <View
                  style={[
                    styles.switcherDot,
                    { backgroundColor: selectedBook?.coverColor ?? theme.inkAccent },
                  ]}
                />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.switcherText, { color: theme.primaryInk }]}
                  numberOfLines={1}
                >
                  {selectedBook?.title ?? 'Diary'}
                </PaperText>
                <ChevronDown size={14} color={theme.pencilSecondary} />
              </Pressable>

              <Pressable
                disabled={saving}
                onPress={handleSave}
                style={[
                  styles.saveBtn,
                  { backgroundColor: theme.inkAccent },
                  saving && styles.saveBtnDisabled,
                ]}
              >
                <Check size={15} color="#FDFBF7" />
                <PaperText variant="uiBold" style={styles.saveBtnText}>
                  {saving ? 'Saving' : 'Save'}
                </PaperText>
              </Pressable>
            </View>
          </View>

          {/* Optional Inline Book Switcher Drawer */}
          {showBookPicker ? (
            <View
              style={[
                styles.bookPickerTray,
                { backgroundColor: theme.paperElevated, borderBottomColor: theme.ruledLine },
              ]}
            >
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.bookPickerRow}
              >
                {diaryBooks.map((b) => {
                  const active = b.id === selectedBook?.id;
                  return (
                    <Pressable
                      key={b.id}
                      onPress={() => {
                        setBookId(b.id);
                        setShowBookPicker(false);
                      }}
                      style={[
                        styles.bookPickerChip,
                        {
                          backgroundColor: active ? theme.washiYellow : theme.paperCanvas,
                          borderColor: active ? theme.inkAccent : theme.ruledLine,
                        },
                      ]}
                    >
                      <NotebookGlyph kind={b.coverIcon} size={16} inkColor={theme.primaryInk} />
                      <PaperText
                        variant="uiSemiBold"
                        style={[styles.bookPickerText, { color: theme.primaryInk }]}
                      >
                        {b.title}
                      </PaperText>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <ScrollView
            contentContainerStyle={[styles.scroll, screenPad]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Date, Word Count, Pin & Delete */}
            <View style={styles.metaBar}>
              <View style={styles.metaTextCol}>
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.dateText, { color: theme.pencilSecondary }]}
                >
                  {entryDateLabel}
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  style={[styles.wordCountText, { color: theme.pencilSecondary }]}
                >
                  {wordCount} {wordCount === 1 ? 'word' : 'words'} · Private page
                </PaperText>
              </View>
              <View style={styles.metaActions}>
                <Pressable
                  onPress={() => setIsPinned((p) => !p)}
                  accessibilityLabel={isPinned ? 'Unpin entry' : 'Pin entry'}
                  style={[
                    styles.miniIconBtn,
                    {
                      backgroundColor: isPinned ? theme.washiYellow : theme.paperElevated,
                      borderColor: isPinned ? theme.inkAccent : theme.ruledLine,
                    },
                  ]}
                >
                  <Pin size={16} color={isPinned ? theme.inkAccent : theme.pencilSecondary} />
                </Pressable>
                {existingEntry ? (
                  <Pressable
                    onPress={handleConfirmDelete}
                    accessibilityLabel="Delete entry"
                    style={[
                      styles.miniIconBtn,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Trash2 size={16} color={theme.burnEmber} />
                  </Pressable>
                ) : null}
              </View>
            </View>

            {/* Title Input */}
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Give this page a title (optional)"
              placeholderTextColor={theme.pencilSecondary}
              maxLength={80}
              style={[
                styles.titleInput,
                {
                  color: theme.primaryInk,
                  fontFamily: PAPER_FONTS.displayHand,
                  borderBottomColor: theme.ruledLine,
                },
              ]}
            />

            {/* Long-Form Diary Canvas */}
            <TextInput
              value={body}
              onChangeText={setBody}
              multiline
              textAlignVertical="top"
              placeholder="Begin writing here. No audience, no expiry, just your own quiet pages..."
              placeholderTextColor={theme.pencilSecondary}
              style={[
                styles.bodyInput,
                {
                  color: theme.primaryInk,
                  fontFamily: PAPER_FONTS.bodyHand,
                },
              ]}
            />

            {/* Attached Photos */}
            {mediaUris.length > 0 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.photosRow}
              >
                {mediaUris.map((uri, idx) => (
                  <View
                    key={`${uri}-${idx}`}
                    style={[
                      styles.photoFrame,
                      { backgroundColor: theme.polaroidFrame, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Image
                      source={{ uri: storagePaths.resolveDocumentPath(uri) }}
                      style={styles.photoThumb}
                    />
                    <Pressable
                      onPress={() => handleRemovePhoto(idx)}
                      accessibilityLabel="Remove attached photo"
                      hitSlop={8}
                      style={styles.removePhotoBtn}
                    >
                      <X size={13} color="#FDFBF7" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            ) : null}

            {/* Photo Buttons */}
            <View style={styles.photoActionRow}>
              <Pressable
                onPress={() => handlePickPhoto(true)}
                style={[
                  styles.photoBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <Camera size={16} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.photoBtnText, { color: theme.primaryInk }]}
                >
                  Add Camera Photo
                </PaperText>
              </Pressable>
              <Pressable
                onPress={() => handlePickPhoto(false)}
                style={[
                  styles.photoBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                ]}
              >
                <ImageIcon size={16} color={theme.inkAccent} />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.photoBtnText, { color: theme.primaryInk }]}
                >
                  From Gallery
                </PaperText>
              </Pressable>
            </View>

            {/* Mood Stamp Selector */}
            <PaperText variant="uiBold" style={[styles.sectionLabel, { color: theme.pencilSecondary }]}>
              MOOD STAMP
            </PaperText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRow}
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
                    <MoodSticker moodId={m.id} size={18} inkColor={theme.primaryInk} />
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

            {/* Weather Stamp Selector */}
            <PaperText variant="uiBold" style={[styles.sectionLabel, { color: theme.pencilSecondary }]}>
              WEATHER STAMP
            </PaperText>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.horizontalRow}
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
                      variant="uiSemiBold"
                      style={[styles.chipText, { color: theme.primaryInk }]}
                    >
                      {w.label}
                    </PaperText>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Tags */}
            <PaperText variant="uiBold" style={[styles.sectionLabel, { color: theme.pencilSecondary }]}>
              TAGS (OPTIONAL)
            </PaperText>
            <TextInput
              value={tagInput}
              onChangeText={setTagInput}
              placeholder="#gratitude #reflection #travel"
              placeholderTextColor={theme.pencilSecondary}
              style={[
                styles.tagInput,
                {
                  color: theme.primaryInk,
                  backgroundColor: theme.paperElevated,
                  borderColor: theme.ruledLine,
                  fontFamily: PAPER_FONTS.uiRegular,
                },
              ]}
            />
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
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
  },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    width: '100%',
    alignSelf: 'center',
  },
  iconBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookSwitcher: {
    flex: 1,
    maxWidth: 200,
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  switcherDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  switcherText: {
    fontSize: 13,
    flexShrink: 1,
  },
  saveBtn: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  saveBtnDisabled: {
    opacity: 0.55,
  },
  saveBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  bookPickerTray: {
    borderBottomWidth: 1,
    paddingVertical: SPACING.xs,
  },
  bookPickerRow: {
    paddingHorizontal: SPACING.md,
    gap: SPACING.xs,
  },
  bookPickerChip: {
    minHeight: TOUCH.chipMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  bookPickerText: {
    fontSize: 12,
  },
  scroll: {
    paddingTop: SPACING.md,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.md,
  },
  metaBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  metaTextCol: {
    flex: 1,
  },
  dateText: {
    fontSize: 12,
  },
  wordCountText: {
    fontSize: 11,
    marginTop: 2,
  },
  metaActions: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  miniIconBtn: {
    width: 40,
    height: 40,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleInput: {
    fontSize: 28,
    lineHeight: 36,
    paddingVertical: SPACING.xs,
    paddingRight: SPACING.sm,
    borderBottomWidth: 1,
  },
  bodyInput: {
    fontSize: 20,
    lineHeight: 32,
    minHeight: 220,
    paddingTop: SPACING.xs,
    paddingBottom: SPACING.md,
    paddingRight: SPACING.xs,
  },
  photosRow: {
    gap: SPACING.sm,
  },
  photoFrame: {
    padding: 6,
    borderRadius: RADIUS.xs,
    borderWidth: 1,
    position: 'relative',
  },
  photoThumb: {
    width: 116,
    height: 116,
    borderRadius: 4,
    resizeMode: 'cover',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(28,27,25,0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  photoBtn: {
    flex: 1,
    minHeight: TOUCH.minTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
  },
  photoBtnText: {
    fontSize: 13,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 0.7,
    marginTop: SPACING.xxs,
  },
  horizontalRow: {
    gap: SPACING.xs,
    paddingRight: SPACING.md,
  },
  chip: {
    minHeight: TOUCH.chipMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
  },
  tagInput: {
    minHeight: TOUCH.minTarget,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    fontSize: 14,
  },
});
