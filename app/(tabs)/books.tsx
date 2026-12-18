import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import { PenLine, Plus, Search, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BookFormModal } from '@/components/books/BookFormModal';
import { BookshelfView, type BookEntryStats } from '@/components/books/BookshelfView';
import { MoodSticker, NotebookGlyph } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { matchesDiarySearch } from '@/storage/database';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import type { BookshelfViewMode } from '@/types';

const SHELF_VIEW_MODES: { id: BookshelfViewMode; label: string }[] = [
  { id: 'covers', label: 'Covers' },
  { id: 'spines', label: 'Spines' },
];

export default function BooksScreen() {
  const router = useRouter();
  const { theme, settings, diaryBooks, diaryEntries, saveDiaryBook, updateSettings } = useApp();
  const [searchText, setSearchText] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const layout = useResponsiveLayout();
  const screenPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });
  const isTwoCol = layout.cardColumns === 2;
  const defaultBook = diaryBooks.find((b) => b.isDefault) ?? diaryBooks[0] ?? null;
  const shelfViewMode: BookshelfViewMode = settings.bookshelfView ?? 'covers';

  const entryStatsByBook = useMemo(() => {
    const map = new Map<string, BookEntryStats>();
    for (const entry of diaryEntries) {
      const prev = map.get(entry.bookId) ?? { count: 0, latestAt: null };
      prev.count += 1;
      if (prev.latestAt === null || entry.createdAt > prev.latestAt) {
        prev.latestAt = entry.createdAt;
      }
      map.set(entry.bookId, prev);
    }
    return map;
  }, [diaryEntries]);

  const bookById = useMemo(() => new Map(diaryBooks.map((b) => [b.id, b])), [diaryBooks]);
  const trimmedSearch = searchText.trim();

  const matchingEntries = useMemo(() => {
    if (!trimmedSearch) return [];
    return diaryEntries.filter((entry) => matchesDiarySearch(entry, trimmedSearch));
  }, [diaryEntries, trimmedSearch]);

  const recentEntries = useMemo(() => diaryEntries.slice(0, 3), [diaryEntries]);

  return (
    <PaperBackground
      theme={theme}
      paperStyle={settings.paperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={[styles.scroll, screenPad]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Compact Header */}
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <PaperText variant="display" style={[styles.heading, { color: theme.primaryInk }]}>
                Your Books
              </PaperText>
              <PaperText
                variant="uiRegular"
                style={[styles.subHeading, { color: theme.pencilSecondary }]}
              >
                {diaryBooks.length} {diaryBooks.length === 1 ? 'book' : 'books'} ·{' '}
                {diaryEntries.length} diary {diaryEntries.length === 1 ? 'entry' : 'entries'}
              </PaperText>
            </View>
            <Pressable
              onPress={() => setModalOpen(true)}
              style={[styles.newBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Plus size={16} color="#FDFBF7" />
              <PaperText variant="uiBold" style={styles.newBtnText}>
                New Book
              </PaperText>
            </Pressable>
          </View>

          {/* Global Diary Search */}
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
              placeholder="Search across all diary books..."
              placeholderTextColor={theme.pencilSecondary}
              style={[
                styles.searchInput,
                { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiRegular },
              ]}
            />
            {searchText.length > 0 ? (
              <Pressable
                onPress={() => setSearchText('')}
                hitSlop={10}
                accessibilityLabel="Clear diary search"
              >
                <X size={16} color={theme.pencilSecondary} />
              </Pressable>
            ) : null}
          </View>

          {trimmedSearch ? (
            <View style={styles.sectionBlock}>
              <PaperText
                variant="display"
                style={[styles.sectionTitle, { color: theme.primaryInk }]}
              >
                Search Results ({matchingEntries.length})
              </PaperText>
              {matchingEntries.length === 0 ? (
                <PaperText
                  variant="hand"
                  centered
                  style={[styles.emptySearch, { color: theme.pencilSecondary }]}
                >
                  No diary pages match &ldquo;{trimmedSearch}&rdquo;.
                </PaperText>
              ) : (
                <View style={[styles.entryList, isTwoCol && styles.entryGrid]}>
                  {matchingEntries.map((entry) => {
                    const book = bookById.get(entry.bookId);
                    return (
                      <Pressable
                        key={entry.id}
                        style={isTwoCol ? styles.entryGridItem : undefined}
                        onPress={() =>
                          router.push({
                            pathname: '/diary/editor',
                            params: { bookId: entry.bookId, entryId: entry.id },
                          })
                        }
                      >
                        <StickyNote
                          backgroundColor={theme.polaroidFrame}
                          rotateDeg={0}
                          style={styles.entryCard}
                        >
                          <View style={styles.entryTopRow}>
                            <View style={styles.entryBookBadgeRow}>
                              <View
                                style={[
                                  styles.bookDot,
                                  { backgroundColor: book?.coverColor ?? theme.inkAccent },
                                ]}
                              />
                              <PaperText
                                variant="uiSemiBold"
                                style={[styles.entryMeta, { color: theme.pencilSecondary }]}
                              >
                                {book?.title ?? 'Diary'} · {format(entry.createdAt, 'MMM d, yyyy')}
                              </PaperText>
                            </View>
                            {entry.mood ? (
                              <MoodSticker
                                moodId={entry.mood}
                                size={18}
                                inkColor={theme.primaryInk}
                              />
                            ) : null}
                          </View>
                          {entry.title ? (
                            <PaperText
                              variant="display"
                              style={[styles.entryTitle, { color: theme.primaryInk }]}
                              numberOfLines={1}
                            >
                              {entry.title}
                            </PaperText>
                          ) : null}
                          <PaperText
                            variant="hand"
                            style={[styles.entryBody, { color: theme.primaryInk }]}
                            numberOfLines={2}
                          >
                            {entry.body || '(Empty page)'}
                          </PaperText>
                        </StickyNote>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ) : (
            <>
              {/* Hero Wooden Bookcase Section */}
              <View style={styles.sectionBlock}>
                <View style={styles.shelfHeaderRow}>
                  <PaperText
                    variant="display"
                    style={[styles.sectionTitle, { color: theme.primaryInk }]}
                  >
                    Bookshelf
                  </PaperText>
                  <View
                    style={[
                      styles.viewToggle,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    {SHELF_VIEW_MODES.map((mode) => {
                      const active = shelfViewMode === mode.id;
                      return (
                        <Pressable
                          key={mode.id}
                          onPress={() => updateSettings({ bookshelfView: mode.id })}
                          hitSlop={4}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                          style={[
                            styles.viewTogglePill,
                            active && { backgroundColor: theme.inkAccent },
                          ]}
                        >
                          <PaperText
                            variant="uiSemiBold"
                            centered
                            style={[
                              styles.viewToggleText,
                              { color: active ? '#FDFBF7' : theme.pencilSecondary },
                            ]}
                          >
                            {mode.label}
                          </PaperText>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                <BookshelfView
                  books={diaryBooks}
                  entryStatsByBook={entryStatsByBook}
                  viewMode={shelfViewMode}
                  theme={theme}
                  onSelectBook={(book) =>
                    router.push({
                      pathname: '/book/[id]',
                      params: { id: book.id },
                    })
                  }
                  onAddBook={() => setModalOpen(true)}
                />
              </View>

              {/* Compact Quick Write Action below Bookshelf */}
              {defaultBook ? (
                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/diary/editor',
                      params: { bookId: defaultBook.id },
                    })
                  }
                  style={[
                    styles.quickWriteBtn,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <View style={styles.quickWriteLeft}>
                    <PenLine size={18} color={theme.inkAccent} />
                    <View style={styles.quickWriteTextCol}>
                      <PaperText
                        variant="uiBold"
                        style={[styles.quickWriteTitle, { color: theme.primaryInk }]}
                      >
                        Write in {defaultBook.title}
                      </PaperText>
                      <PaperText
                        variant="uiRegular"
                        style={[styles.quickWriteSub, { color: theme.pencilSecondary }]}
                      >
                        Open a blank diary page right away
                      </PaperText>
                    </View>
                  </View>
                  <View style={styles.quickWriteBadge}>
                    <NotebookGlyph
                      kind={defaultBook.coverIcon}
                      size={18}
                      inkColor="#2B303A"
                      accentColor={defaultBook.coverColor}
                    />
                  </View>
                </Pressable>
              ) : null}

              {/* Recent Diary Pages */}
              {recentEntries.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <PaperText
                    variant="display"
                    style={[styles.sectionTitle, { color: theme.primaryInk }]}
                  >
                    Recent Pages
                  </PaperText>
                  <View style={[styles.entryList, isTwoCol && styles.entryGrid]}>
                    {recentEntries.map((entry) => {
                      const book = bookById.get(entry.bookId);
                      return (
                        <Pressable
                          key={entry.id}
                          style={isTwoCol ? styles.entryGridItem : undefined}
                          onPress={() =>
                            router.push({
                              pathname: '/diary/editor',
                              params: { bookId: entry.bookId, entryId: entry.id },
                            })
                          }
                        >
                          <StickyNote
                            backgroundColor={theme.polaroidFrame}
                            rotateDeg={0}
                            style={styles.entryCard}
                          >
                            <View style={styles.entryTopRow}>
                              <View style={styles.entryBookBadgeRow}>
                                <View
                                  style={[
                                    styles.bookDot,
                                    { backgroundColor: book?.coverColor ?? theme.inkAccent },
                                  ]}
                                />
                                <PaperText
                                  variant="uiSemiBold"
                                  style={[styles.entryMeta, { color: theme.pencilSecondary }]}
                                >
                                  {book?.title ?? 'Diary'} · {format(entry.createdAt, 'MMM d, h:mm a')}
                                </PaperText>
                              </View>
                              {entry.mood ? (
                                <MoodSticker
                                  moodId={entry.mood}
                                  size={18}
                                  inkColor={theme.primaryInk}
                                />
                              ) : null}
                            </View>
                            {entry.title ? (
                              <PaperText
                                variant="display"
                                style={[styles.entryTitle, { color: theme.primaryInk }]}
                                numberOfLines={1}
                              >
                                {entry.title}
                              </PaperText>
                            ) : null}
                            <PaperText
                              variant="hand"
                              style={[styles.entryBody, { color: theme.primaryInk }]}
                              numberOfLines={2}
                            >
                              {entry.body || '(Empty page)'}
                            </PaperText>
                          </StickyNote>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          )}
        </ScrollView>

        <BookFormModal
          visible={modalOpen}
          onClose={() => setModalOpen(false)}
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
  scroll: {
    paddingTop: LAYOUT.screenTopPadding,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  headerTextCol: {
    flex: 1,
  },
  heading: {
    fontSize: 34,
  },
  subHeading: {
    fontSize: 12,
    marginTop: 2,
  },
  newBtn: {
    minHeight: TOUCH.minTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  newBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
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
  sectionBlock: {
    gap: SPACING.sm,
  },
  shelfHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.sm,
  },
  sectionTitle: {
    fontSize: 26,
    flex: 1,
  },
  viewToggle: {
    flexDirection: 'row',
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    padding: 3,
    gap: 2,
  },
  viewTogglePill: {
    minHeight: 30,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewToggleText: {
    fontSize: 12,
  },
  quickWriteBtn: {
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    gap: SPACING.sm,
  },
  quickWriteLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  quickWriteTextCol: {
    flex: 1,
  },
  quickWriteTitle: {
    fontSize: 14,
  },
  quickWriteSub: {
    fontSize: 12,
    marginTop: 2,
  },
  quickWriteBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(253,251,247,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryList: {
    gap: SPACING.sm,
  },
  entryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  entryGridItem: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%',
    minWidth: 240,
  },
  entryCard: {
    gap: SPACING.xxs,
  },
  entryTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
  },
  entryBookBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  bookDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  entryMeta: {
    fontSize: 11,
  },
  entryTitle: {
    fontSize: 22,
  },
  entryBody: {
    fontSize: 16,
  },
  emptySearch: {
    fontSize: 18,
    paddingVertical: SPACING.lg,
  },
});
