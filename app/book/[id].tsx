import React, { useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { format } from 'date-fns';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  ArrowLeft,
  PenLine,
  Pin,
  Search,
  Settings2,
  Trash2,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookFormModal } from '@/components/books/BookFormModal';
import { MoodSticker, NotebookGlyph } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { matchesDiarySearch } from '@/storage/database';
import { storagePaths } from '@/storage/paths';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getBookSpineColor,
  getContrastInkForCard,
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export default function BookDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string }>();
  const {
    theme,
    settings,
    diaryBooks,
    diaryEntries,
    saveDiaryBook,
    removeDiaryBook,
  } = useApp();

  const [searchText, setSearchText] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);

  const book = useMemo(
    () => diaryBooks.find((b) => b.id === params.id) ?? diaryBooks[0] ?? null,
    [diaryBooks, params.id],
  );

  const layout = useResponsiveLayout();
  const activePaperStyle = book?.paperStyle ?? settings.paperStyle;
  const screenPad = getScreenHorizontalPadding(activePaperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });
  const isTwoCol = layout.cardColumns === 2;

  const bookEntries = useMemo(() => {
    if (!book) return [];
    const list = diaryEntries.filter((e) => e.bookId === book.id);
    if (!searchText.trim()) return list;
    return list.filter((e) => matchesDiarySearch(e, searchText));
  }, [book, diaryEntries, searchText]);

  const handleConfirmDeleteBook = () => {
    if (!book) return;
    if (diaryBooks.length <= 1) {
      Alert.alert(
        'Cannot remove last book',
        'Keep at least one diary book on your shelf before deleting this one.',
      );
      return;
    }
    Alert.alert(
      `Delete "${book.title}"?`,
      `This will permanently delete this book and its ${bookEntries.length} diary ${
        bookEntries.length === 1 ? 'entry' : 'entries'
      }.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete Book',
          style: 'destructive',
          onPress: () => {
            if (removeDiaryBook(book.id)) {
              router.back();
            }
          },
        },
      ],
    );
  };

  if (!book) {
    return (
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <SafeAreaView style={styles.emptyWrap} edges={['top', 'bottom', 'left', 'right']}>
          <PaperText variant="display" style={[styles.emptyTitle, { color: theme.primaryInk }]}>
            Book not found
          </PaperText>
          <Pressable
            onPress={() => router.back()}
            style={[styles.backBtn, { backgroundColor: theme.inkAccent }]}
          >
            <PaperText variant="uiBold" style={styles.backBtnText}>
              Back to Shelf
            </PaperText>
          </Pressable>
        </SafeAreaView>
      </PaperBackground>
    );
  }

  const coverInk = getContrastInkForCard(book.coverColor);
  const spineColor = getBookSpineColor(book.coverColor);

  return (
    <PaperBackground
      theme={theme}
      paperStyle={activePaperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        {/* Top Navigation Bar */}
        <View style={[styles.topBar, { borderBottomColor: theme.ruledLine }]}>
          <View style={[styles.topBarInner, { maxWidth: layout.contentMaxWidth }]}>
            <Pressable
              onPress={() => router.back()}
              accessibilityLabel="Back to Books"
              style={styles.iconBtn}
            >
              <ArrowLeft size={22} color={theme.primaryInk} />
            </Pressable>
            <PaperText
              variant="display"
              centered
              style={[styles.topTitle, { color: theme.primaryInk }]}
              numberOfLines={1}
            >
              {book.title}
            </PaperText>
            <View style={styles.topRightActions}>
              <Pressable
                onPress={() => setEditModalOpen(true)}
                accessibilityLabel="Edit book details"
                style={styles.iconBtn}
              >
                <Settings2 size={19} color={theme.primaryInk} />
              </Pressable>
              {diaryBooks.length > 1 ? (
                <Pressable
                  onPress={handleConfirmDeleteBook}
                  accessibilityLabel="Delete book"
                  style={styles.iconBtn}
                >
                  <Trash2 size={18} color={theme.burnEmber} />
                </Pressable>
              ) : null}
            </View>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, screenPad]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Book Cover Banner */}
          <View style={[styles.bookBanner, { backgroundColor: book.coverColor }]}>
            <View style={[styles.bannerSpine, { backgroundColor: spineColor }]} />
            <View style={styles.bannerContent}>
              <View style={styles.bannerTop}>
                <View style={styles.bannerEmblem}>
                  <NotebookGlyph kind={book.coverIcon} size={22} inkColor="#2B303A" />
                </View>
                <View style={styles.bannerTextCol}>
                  <PaperText variant="display" style={[styles.bannerTitle, { color: coverInk }]}>
                    {book.title}
                  </PaperText>
                  <PaperText
                    variant="uiRegular"
                    style={[styles.bannerMeta, { color: coverInk }]}
                  >
                    {bookEntries.length} {bookEntries.length === 1 ? 'page' : 'pages'} ·{' '}
                    {book.paperStyle === 'classic_ruled'
                      ? 'Classic Ruled'
                      : book.paperStyle === 'dot_grid'
                        ? 'Dot Grid'
                        : 'Blank Sketchbook'}
                  </PaperText>
                </View>
              </View>
              {book.description ? (
                <PaperText variant="uiRegular" style={[styles.bannerDesc, { color: coverInk }]}>
                  {book.description}
                </PaperText>
              ) : null}
            </View>
          </View>

          {/* Primary Write Button */}
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/diary/editor',
                params: { bookId: book.id },
              })
            }
            style={[styles.writeBtn, { backgroundColor: theme.inkAccent }]}
          >
            <PenLine size={18} color="#FDFBF7" />
            <PaperText variant="uiBold" style={styles.writeBtnText}>
              Write New Diary Entry
            </PaperText>
          </Pressable>

          {/* Search Within Book */}
          {diaryEntries.some((e) => e.bookId === book.id) ? (
            <View
              style={[
                styles.searchBar,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Search size={16} color={theme.pencilSecondary} />
              <TextInput
                value={searchText}
                onChangeText={setSearchText}
                placeholder={`Search inside ${book.title}...`}
                placeholderTextColor={theme.pencilSecondary}
                style={[
                  styles.searchInput,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              />
              {searchText.length > 0 ? (
                <Pressable onPress={() => setSearchText('')} hitSlop={10}>
                  <X size={16} color={theme.pencilSecondary} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Entries List */}
          {bookEntries.length === 0 ? (
            <View
              style={[
                styles.emptyBox,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <NotebookGlyph kind="pencil" size={34} inkColor={theme.primaryInk} />
              <PaperText
                variant="hand"
                centered
                style={[styles.emptyHeading, { color: theme.primaryInk }]}
              >
                {searchText.trim()
                  ? 'No pages in this book match your search.'
                  : 'This diary book is open and waiting.'}
              </PaperText>
              <PaperText
                variant="uiRegular"
                centered
                style={[styles.emptySub, { color: theme.pencilSecondary }]}
              >
                {searchText.trim()
                  ? 'Try another keyword or clear the search.'
                  : 'Write freely at your own pace. Every page stays private and saved permanently inside this book.'}
              </PaperText>
            </View>
          ) : (
            <View style={[styles.entriesStack, isTwoCol && styles.entriesGrid]}>
              {bookEntries.map((entry) => {
                const words = countWords(entry.body);
                const firstPhoto = entry.mediaUris[0];
                return (
                  <Pressable
                    key={entry.id}
                    style={isTwoCol ? styles.entryGridItem : undefined}
                    onPress={() =>
                      router.push({
                        pathname: '/diary/editor',
                        params: { bookId: book.id, entryId: entry.id },
                      })
                    }
                  >
                    <StickyNote
                      backgroundColor={theme.polaroidFrame}
                      rotateDeg={0}
                      style={styles.entryCard}
                    >
                      <View style={styles.entryHeaderRow}>
                        <View style={styles.entryDateRow}>
                          {entry.isPinned ? <Pin size={13} color={theme.inkAccent} /> : null}
                          <PaperText
                            variant="uiSemiBold"
                            style={[styles.entryDate, { color: theme.pencilSecondary }]}
                          >
                            {format(entry.createdAt, 'EEEE, MMM d, yyyy · h:mm a')}
                          </PaperText>
                        </View>
                        {entry.mood ? (
                          <MoodSticker moodId={entry.mood} size={20} inkColor={theme.primaryInk} />
                        ) : null}
                      </View>

                      {entry.title ? (
                        <PaperText
                          variant="display"
                          style={[styles.entryTitle, { color: theme.primaryInk }]}
                          numberOfLines={2}
                        >
                          {entry.title}
                        </PaperText>
                      ) : null}

                      {entry.body ? (
                        <PaperText
                          variant="hand"
                          style={[styles.entryBody, { color: theme.primaryInk }]}
                          numberOfLines={4}
                        >
                          {entry.body}
                        </PaperText>
                      ) : null}

                      {firstPhoto ? (
                        <Image
                          source={{ uri: storagePaths.resolveDocumentPath(firstPhoto) }}
                          style={styles.entryPhoto}
                        />
                      ) : null}

                      <View style={styles.entryFooter}>
                        <PaperText
                          variant="uiRegular"
                          style={[styles.wordCount, { color: theme.pencilSecondary }]}
                        >
                          {words} {words === 1 ? 'word' : 'words'}
                          {entry.mediaUris.length > 0
                            ? ` · ${entry.mediaUris.length} photo${entry.mediaUris.length === 1 ? '' : 's'}`
                            : ''}
                        </PaperText>
                        {entry.tags.length > 0 ? (
                          <PaperText
                            variant="uiRegular"
                            style={[styles.entryTags, { color: theme.inkAccent }]}
                            numberOfLines={1}
                          >
                            {entry.tags
                              .slice(0, 3)
                              .map((t) => `#${t}`)
                              .join('  ')}
                          </PaperText>
                        ) : null}
                      </View>
                    </StickyNote>
                  </Pressable>
                );
              })}
            </View>
          )}
        </ScrollView>

        <BookFormModal
          visible={editModalOpen}
          editingBook={book}
          onClose={() => setEditModalOpen(false)}
          onSave={(input) => {
            saveDiaryBook(input);
          }}
        />
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  topBar: {
    paddingHorizontal: SPACING.xs,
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
  iconBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    flex: 1,
    fontSize: 24,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scroll: {
    paddingTop: SPACING.md,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.md,
  },
  bookBanner: {
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 3,
  },
  bannerSpine: {
    width: 14,
  },
  bannerContent: {
    flex: 1,
    padding: SPACING.md,
    gap: SPACING.xs,
  },
  bannerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  bannerEmblem: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(253,251,247,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerTextCol: {
    flex: 1,
  },
  bannerTitle: {
    fontSize: 26,
  },
  bannerMeta: {
    fontSize: 12,
    opacity: 0.88,
  },
  bannerDesc: {
    fontSize: 13,
    lineHeight: 19,
    opacity: 0.92,
  },
  writeBtn: {
    minHeight: TOUCH.comfortableTarget,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
  },
  writeBtnText: {
    color: '#FDFBF7',
    fontSize: 15,
  },
  searchBar: {
    minHeight: TOUCH.minTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: SPACING.xs,
  },
  emptyWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  emptyTitle: {
    fontSize: 28,
  },
  backBtn: {
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  emptyBox: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: SPACING.lg,
    alignItems: 'center',
    gap: SPACING.xs,
  },
  emptyHeading: {
    fontSize: 20,
  },
  emptySub: {
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
  },
  entriesStack: {
    gap: SPACING.md,
  },
  entriesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  entryGridItem: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%',
    minWidth: 240,
  },
  entryCard: {
    gap: SPACING.xs,
  },
  entryHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  entryDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  entryDate: {
    fontSize: 12,
  },
  entryTitle: {
    fontSize: 24,
  },
  entryBody: {
    fontSize: 17,
  },
  entryPhoto: {
    width: '100%',
    height: 176,
    borderRadius: RADIUS.xs,
    resizeMode: 'cover',
    marginTop: SPACING.xxs,
  },
  entryFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
    marginTop: SPACING.xxs,
  },
  wordCount: {
    fontSize: 11,
  },
  entryTags: {
    fontSize: 11,
    flexShrink: 1,
  },
});
