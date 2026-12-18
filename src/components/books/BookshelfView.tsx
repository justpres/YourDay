import React, { useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { format } from 'date-fns';
import { Plus } from 'lucide-react-native';
import { NotebookGlyph } from '@/components/icons/PaperStickers';
import {
  BrassBookendProp,
  CeramicMugProp,
  PottedPlantProp,
  StackedNotesProp,
} from '@/components/icons/ShelfProps';
import { PaperText } from '@/components/paper';
import { computeResponsiveMetrics, type SizeClass } from '@/theme/responsive';
import {
  getBookshelfPalette,
  getBookSpineColor,
  getContrastInkForCard,
  RADIUS,
  SPACING,
  type BookshelfPalette,
} from '@/theme/tokens';
import type { BookshelfViewMode, DiaryBook, PaperThemeTokens } from '@/types';

export interface BookEntryStats {
  count: number;
  latestAt: number | null;
}

interface BookshelfViewProps {
  books: DiaryBook[];
  entryStatsByBook: Map<string, BookEntryStats>;
  viewMode: BookshelfViewMode;
  theme: PaperThemeTokens;
  onSelectBook: (book: DiaryBook) => void;
  onAddBook: () => void;
}

type ShelfSlot = { type: 'book'; book: DiaryBook } | { type: 'add' };

function hashString(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function chunkSlots(items: ShelfSlot[], perShelf: number): ShelfSlot[][] {
  const rows: ShelfSlot[][] = [];
  for (let i = 0; i < items.length; i += perShelf) {
    rows.push(items.slice(i, i + perShelf));
  }
  return rows;
}

function getRibbonColor(coverHex: string): string {
  const lower = coverHex.toLowerCase();
  if (lower === '#d4a553') return '#C96B4B';
  if (lower === '#c96b4b') return '#FCE38A';
  if (lower === '#c98a92') return '#FAF5E8';
  return '#E8C574';
}

function ShelfPlank({
  shelf,
  isLast,
}: {
  shelf: BookshelfPalette;
  isLast: boolean;
}) {
  return (
    <View style={styles.plankWrap}>
      {/* Horizontal wood ledge surface where books physically rest */}
      <View style={[styles.plankTop, { backgroundColor: shelf.plankTop }]}>
        <View style={[styles.plankBackSeam, { backgroundColor: shelf.backboardShadow }]} />
      </View>
      {/* Front beveled wood lip with subtle grain lines */}
      <View
        style={[
          styles.plankFront,
          {
            backgroundColor: shelf.plankFront,
            borderTopColor: shelf.plankHighlight,
          },
        ]}
      >
        <View style={[styles.grainLong, { backgroundColor: shelf.plankGrain }]} />
        <View style={[styles.grainShort, { backgroundColor: shelf.plankGrain }]} />
      </View>
      {/* Cast drop shadow onto alcove below */}
      {!isLast ? (
        <View style={[styles.plankShadow, { backgroundColor: shelf.plankShadow }]} />
      ) : null}
    </View>
  );
}

function HardcoverBook({
  book,
  stats,
  shelf,
  compact,
  onPress,
}: {
  book: DiaryBook;
  stats: BookEntryStats;
  shelf: BookshelfPalette;
  compact: boolean;
  onPress: () => void;
}) {
  const coverInk = getContrastInkForCard(book.coverColor);
  const spineColor = getBookSpineColor(book.coverColor);
  const ribbonColor = getRibbonColor(book.coverColor);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open diary book ${book.title}`}
      style={[styles.hardcoverWrap, compact && styles.hardcoverWrapCompact]}
    >
      {/* Top 3D cream page-edge block */}
      <View
        style={[
          styles.pageTopBlock,
          {
            backgroundColor: shelf.pageEdge,
            borderColor: shelf.pageEdgeLine,
          },
        ]}
      >
        <View style={[styles.pageTopRule, { backgroundColor: shelf.pageEdgeLine }]} />
      </View>

      {/* Main hardcover body + right page edges */}
      <View style={styles.hardcoverBodyRow}>
        <View style={[styles.hardcoverCloth, { backgroundColor: book.coverColor }]}>
          {/* Bound cloth spine strip (uses alignSelf: stretch, never height: '100%') */}
          <View style={[styles.hardcoverSpine, { backgroundColor: spineColor }]}>
            <View style={styles.spineSheen} />
            <View style={styles.spineHingeShadow} />
          </View>

          {/* Front cover layout */}
          <View style={styles.hardcoverFace}>
            <View style={styles.hardcoverTopRow}>
              <View style={styles.countStamp}>
                <PaperText variant="uiBold" centered style={styles.countStampText}>
                  {stats.count}
                </PaperText>
              </View>
            </View>

            {/* Pasted cream paper title plate for guaranteed contrast */}
            <View
              style={[
                styles.paperPlate,
                {
                  backgroundColor: shelf.paperPlate,
                  borderColor: shelf.paperPlateBorder,
                },
              ]}
            >
              <NotebookGlyph
                kind={book.coverIcon}
                size={16}
                inkColor="#2B303A"
                accentColor={book.coverColor}
              />
              <PaperText
                variant="display"
                centered
                numberOfLines={2}
                style={styles.plateTitle}
              >
                {book.title}
              </PaperText>
            </View>

            <PaperText
              variant="uiRegular"
              centered
              numberOfLines={1}
              style={[styles.hardcoverMeta, { color: coverInk }]}
            >
              {stats.latestAt ? format(stats.latestAt, 'MMM d') : 'Ready'}
            </PaperText>
          </View>
        </View>

        {/* Right 3D cream page-edge strip */}
        <View
          style={[
            styles.pageRightStrip,
            {
              backgroundColor: shelf.pageEdge,
              borderLeftColor: shelf.pageEdgeLine,
            },
          ]}
        />
      </View>

      {/* Hanging woven ribbon bookmark tail */}
      <View style={[styles.ribbonTail, { backgroundColor: ribbonColor }]} />
    </Pressable>
  );
}

function AddBookGhostSlot({
  shelf,
  theme,
  compact,
  onPress,
}: {
  shelf: BookshelfPalette;
  theme: PaperThemeTokens;
  compact: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Bind a new diary book"
      style={[
        styles.ghostBook,
        compact && styles.ghostBookCompact,
        {
          backgroundColor: shelf.ghostBg,
          borderColor: shelf.ghostBorder,
        },
      ]}
    >
      <View style={[styles.ghostSpineRule, { backgroundColor: shelf.ghostBorder }]} />
      <View style={styles.ghostContent}>
        <View
          style={[
            styles.ghostPlusCircle,
            {
              backgroundColor: theme.paperCanvas,
              borderColor: shelf.ghostBorder,
            },
          ]}
        >
          <Plus size={18} color={theme.inkAccent} />
        </View>
        <PaperText
          variant="display"
          centered
          style={[styles.ghostTitle, { color: theme.primaryInk }]}
        >
          New Book
        </PaperText>
        <PaperText
          variant="uiRegular"
          centered
          style={[styles.ghostSub, { color: theme.pencilSecondary }]}
        >
          Add to shelf
        </PaperText>
      </View>
    </Pressable>
  );
}

function BookSpineItem({
  book,
  stats,
  sizeClass,
  onPress,
}: {
  book: DiaryBook;
  stats: BookEntryStats;
  sizeClass: SizeClass;
  onPress: () => void;
}) {
  const coverInk = getContrastInkForCard(book.coverColor);
  const spineWidth =
    sizeClass === 'compact'
      ? Math.min(44, 34 + Math.min(stats.count, 5) * 2)
      : sizeClass === 'phone'
        ? Math.min(46, 36 + Math.min(stats.count, 5) * 2)
        : Math.min(54, 40 + Math.min(stats.count, 7) * 2);
  const spineHeight = 136 + (hashString(book.id) % 5) * 4;
  const bandColor =
    coverInk === '#F5F1E8' ? 'rgba(250,245,232,0.38)' : 'rgba(43,48,58,0.28)';

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Open diary book ${book.title}`}
      style={[
        styles.spineBook,
        {
          width: spineWidth,
          height: spineHeight,
          backgroundColor: book.coverColor,
        },
      ]}
    >
      {/* Subtle cylindrical spine highlight & edge shade */}
      <View style={styles.spineLeftHighlight} />
      <View style={styles.spineRightShade} />

      {/* Top double foil bands */}
      <View style={styles.spineBandGroup}>
        <View style={[styles.spineBand, { backgroundColor: bandColor }]} />
        <View style={[styles.spineBandThin, { backgroundColor: bandColor }]} />
      </View>

      {/* Mini cover emblem badge */}
      <View style={styles.spineEmblem}>
        <NotebookGlyph
          kind={book.coverIcon}
          size={13}
          inkColor="#2B303A"
          accentColor={book.coverColor}
        />
      </View>

      {/* Vertical rotated title inside fixed box */}
      <View style={styles.spineTitleBox}>
        <PaperText
          variant="uiBold"
          centered
          numberOfLines={1}
          style={[styles.spineVerticalTitle, { color: coverInk }]}
        >
          {book.title}
        </PaperText>
      </View>

      {/* Entry count + bottom decorative band */}
      <View style={styles.spineFooter}>
        <PaperText variant="uiBold" centered style={[styles.spineCount, { color: coverInk }]}>
          {stats.count}
        </PaperText>
        <View style={[styles.spineBand, { backgroundColor: bandColor }]} />
      </View>
    </Pressable>
  );
}

function AddSpineSlot({
  shelf,
  theme,
  onPress,
}: {
  shelf: BookshelfPalette;
  theme: PaperThemeTokens;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Bind a new diary book"
      style={[
        styles.addSpineSlot,
        {
          backgroundColor: shelf.ghostBg,
          borderColor: shelf.ghostBorder,
        },
      ]}
    >
      <Plus size={16} color={theme.inkAccent} />
    </Pressable>
  );
}

/**
 * Tactile multi-tier wooden bookcase displaying diary books in either
 * Front-Cover hardcover mode or side-by-side Library Spines mode,
 * with custom hand-drawn shelf props resting in open shelf spaces.
 */
export function BookshelfView({
  books,
  entryStatsByBook,
  viewMode,
  theme,
  onSelectBook,
  onAddBook,
}: BookshelfViewProps) {
  const { width, height } = useWindowDimensions();
  const metrics = useMemo(() => computeResponsiveMetrics(width, height), [width, height]);
  const isDark = theme.mode === 'midnight_sketchpad';
  const shelf = getBookshelfPalette(theme.mode);

  const allSlots: ShelfSlot[] = [
    ...books.map((book): ShelfSlot => ({ type: 'book', book })),
    { type: 'add' },
  ];

  const perShelf =
    viewMode === 'covers' ? metrics.booksPerCoverShelf : metrics.booksPerSpineShelf;
  const rows = chunkSlots(allSlots, perShelf);

  // Always show at least 2 wooden shelf tiers so the bookcase silhouette feels complete from Day 1
  const renderDecorativeSecondShelf = rows.length === 1;
  const totalTiers = renderDecorativeSecondShelf ? 2 : rows.length;

  return (
    <View
      testID="wooden-bookcase"
      style={[
        styles.bookcaseFrame,
        {
          backgroundColor: shelf.frameOuter,
          borderColor: shelf.frameInner,
        },
      ]}
    >
      <View
        style={[
          styles.bookcaseInterior,
          {
            backgroundColor: shelf.backboard,
            borderColor: shelf.frameInner,
          },
        ]}
      >
        {rows.map((row, rowIndex) => {
          const isLastTier = !renderDecorativeSecondShelf && rowIndex === totalTiers - 1;
          const remainingCoverSlots = perShelf - row.length;
          const remainingSpineSlots = perShelf - row.length;

          return (
            <View
              key={`shelf-tier-${rowIndex}`}
              testID={`shelf-tier-${rowIndex}`}
              style={styles.tierBlock}
            >
              {rowIndex > 0 ? (
                <View style={[styles.alcoveTopShadow, { backgroundColor: shelf.backboardShadow }]} />
              ) : null}

              {viewMode === 'covers' ? (
                <View style={[styles.coversRow, metrics.isCompact && styles.coversRowCompact]}>
                  {row.map((slot) => {
                    if (slot.type === 'add') {
                      return (
                        <AddBookGhostSlot
                          key="add-book-slot"
                          shelf={shelf}
                          theme={theme}
                          compact={metrics.isCompact}
                          onPress={onAddBook}
                        />
                      );
                    }
                    const stats = entryStatsByBook.get(slot.book.id) ?? {
                      count: 0,
                      latestAt: null,
                    };
                    return (
                      <HardcoverBook
                        key={slot.book.id}
                        book={slot.book}
                        stats={stats}
                        shelf={shelf}
                        compact={metrics.isCompact}
                        onPress={() => onSelectBook(slot.book)}
                      />
                    );
                  })}

                  {/* Balance partially filled cover shelves with a cozy shelf prop */}
                  {remainingCoverSlots >= 1 ? (
                    <View style={styles.singleSlotPropCluster}>
                      <PottedPlantProp dark={isDark} scale={metrics.isCompact ? 0.9 : 1.05} />
                      {!metrics.isCompact ? <CeramicMugProp dark={isDark} scale={0.95} /> : null}
                    </View>
                  ) : null}
                </View>
              ) : (
                <View
                  style={[
                    styles.spinesRow,
                    !metrics.isTabletWidth && styles.spinesRowNarrow,
                  ]}
                >
                  <View style={styles.spinesGroup}>
                    {row.map((slot) => {
                      if (slot.type === 'add') {
                        return (
                          <AddSpineSlot
                            key="add-spine-slot"
                            shelf={shelf}
                            theme={theme}
                            onPress={onAddBook}
                          />
                        );
                      }
                      const stats = entryStatsByBook.get(slot.book.id) ?? {
                        count: 0,
                        latestAt: null,
                      };
                      return (
                        <BookSpineItem
                          key={slot.book.id}
                          book={slot.book}
                          stats={stats}
                          sizeClass={metrics.sizeClass}
                          onPress={() => onSelectBook(slot.book)}
                        />
                      );
                    })}
                    <BrassBookendProp dark={isDark} scale={metrics.isCompact ? 0.85 : 1} />
                  </View>

                  {remainingSpineSlots >= 2 ? (
                    <View style={styles.spineShelfAccentProp}>
                      {rowIndex % 2 === 0 ? (
                        <PottedPlantProp dark={isDark} scale={0.92} />
                      ) : (
                        <CeramicMugProp dark={isDark} scale={0.92} />
                      )}
                    </View>
                  ) : null}
                </View>
              )}

              <ShelfPlank shelf={shelf} isLast={isLastTier} />
            </View>
          );
        })}

        {/* Cozy second open shelf when user currently has 1 shelf of books */}
        {renderDecorativeSecondShelf ? (
          <View style={styles.tierBlock}>
            <View style={[styles.alcoveTopShadow, { backgroundColor: shelf.backboardShadow }]} />
            <View style={styles.openShelfRow}>
              <StackedNotesProp dark={isDark} />
              <View style={styles.openShelfNoteWrap}>
                <PaperText
                  variant="hand"
                  centered
                  style={[styles.openShelfCaption, { color: theme.pencilSecondary }]}
                >
                  Room for new chapters
                </PaperText>
              </View>
              <View style={styles.openShelfRightProps}>
                {!metrics.isCompact ? <CeramicMugProp dark={isDark} scale={0.9} /> : null}
                <PottedPlantProp dark={isDark} scale={metrics.isCompact ? 0.88 : 0.96} />
              </View>
            </View>
            <ShelfPlank shelf={shelf} isLast />
          </View>
        ) : null}
      </View>

      {/* Bottom wooden plinth trim */}
      <View style={[styles.basePlinth, { backgroundColor: shelf.frameInner }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bookcaseFrame: {
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
    paddingTop: 8,
    paddingHorizontal: 8,
    paddingBottom: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
    overflow: 'hidden',
  },
  bookcaseInterior: {
    borderTopLeftRadius: RADIUS.xs,
    borderTopRightRadius: RADIUS.xs,
    borderWidth: 1,
    borderBottomWidth: 0,
    overflow: 'hidden',
  },
  tierBlock: {
    width: '100%',
  },
  alcoveTopShadow: {
    height: 6,
    width: '100%',
  },
  coversRow: {
    minHeight: 174,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-evenly',
    paddingHorizontal: SPACING.sm,
    paddingTop: 14,
    gap: SPACING.sm,
    marginBottom: -4,
    zIndex: 2,
  },
  coversRowCompact: {
    paddingHorizontal: SPACING.xs,
    gap: SPACING.xs,
  },
  spinesRow: {
    minHeight: 164,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.sm,
    paddingTop: 14,
    marginBottom: -4,
    zIndex: 2,
  },
  spinesRowNarrow: {
    paddingHorizontal: SPACING.xs,
  },
  spinesGroup: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
  },
  spineShelfAccentProp: {
    marginLeft: SPACING.xs,
    alignItems: 'flex-end',
  },
  singleSlotPropCluster: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.xs,
    paddingBottom: 1,
  },
  openShelfRow: {
    minHeight: 90,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
    marginBottom: -4,
    zIndex: 2,
  },
  openShelfNoteWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: SPACING.md,
    paddingHorizontal: SPACING.xs,
  },
  openShelfCaption: {
    fontSize: 14,
    opacity: 0.72,
  },
  openShelfRightProps: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 2,
  },
  plankWrap: {
    width: '100%',
    zIndex: 1,
  },
  plankTop: {
    height: 11,
    width: '100%',
  },
  plankBackSeam: {
    height: 2,
    width: '100%',
    opacity: 0.45,
  },
  plankFront: {
    height: 13,
    width: '100%',
    borderTopWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    gap: 2,
  },
  grainLong: {
    height: 1.2,
    width: '62%',
    borderRadius: 1,
  },
  grainShort: {
    height: 1,
    width: '28%',
    alignSelf: 'flex-end',
    borderRadius: 1,
  },
  plankShadow: {
    height: 7,
    width: '100%',
  },
  basePlinth: {
    height: 8,
    marginHorizontal: -8,
  },

  /* Tactile 3D Hardcover Book (explicit numeric height, zero percentage heights) */
  hardcoverWrap: {
    width: 120,
    height: 158,
    position: 'relative',
    paddingBottom: 4,
  },
  hardcoverWrapCompact: {
    width: 102,
  },
  pageTopBlock: {
    height: 6,
    marginLeft: 10,
    marginRight: 2,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 4,
    borderWidth: 0.8,
    borderBottomWidth: 0,
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  pageTopRule: {
    height: 0.8,
    width: '100%',
  },
  hardcoverBodyRow: {
    flexDirection: 'row',
    height: 148,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 5,
    elevation: 4,
  },
  hardcoverCloth: {
    flex: 1,
    flexDirection: 'row',
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    borderTopRightRadius: 7,
    borderBottomRightRadius: 7,
    overflow: 'hidden',
  },
  hardcoverSpine: {
    width: 13,
    alignSelf: 'stretch',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  spineSheen: {
    width: 2,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255,255,255,0.16)',
    marginLeft: 2,
  },
  spineHingeShadow: {
    width: 1.5,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(0,0,0,0.24)',
  },
  hardcoverFace: {
    flex: 1,
    paddingHorizontal: 7,
    paddingVertical: 7,
    justifyContent: 'space-between',
  },
  hardcoverTopRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  countStamp: {
    backgroundColor: 'rgba(28,27,25,0.28)',
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
  },
  countStampText: {
    color: '#FDFBF7',
    fontSize: 10,
  },
  paperPlate: {
    borderRadius: 5,
    borderWidth: 1,
    paddingHorizontal: 5,
    paddingVertical: 6,
    alignItems: 'center',
    gap: 2,
  },
  plateTitle: {
    fontSize: 17,
    color: '#2B303A',
  },
  hardcoverMeta: {
    fontSize: 10,
    opacity: 0.88,
  },
  pageRightStrip: {
    width: 4,
    marginVertical: 4,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    borderLeftWidth: 1,
  },
  ribbonTail: {
    position: 'absolute',
    bottom: -1,
    right: 22,
    width: 9,
    height: 10,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  },

  /* Ghost "New Book" Standing Slot */
  ghostBook: {
    width: 112,
    height: 146,
    marginBottom: 4,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  ghostBookCompact: {
    width: 102,
  },
  ghostSpineRule: {
    width: 1.5,
    marginLeft: 11,
    alignSelf: 'stretch',
    opacity: 0.45,
  },
  ghostContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xs,
    gap: 4,
  },
  ghostPlusCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostTitle: {
    fontSize: 19,
  },
  ghostSub: {
    fontSize: 10,
  },

  /* Library Spine Item */
  spineBook: {
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 1, height: 3 },
    shadowOpacity: 0.28,
    shadowRadius: 4,
    elevation: 3,
  },
  spineLeftHighlight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 3,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  spineRightShade: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: 3,
    backgroundColor: 'rgba(0,0,0,0.2)',
  },
  spineBandGroup: {
    width: '100%',
    gap: 2,
    paddingHorizontal: 3,
  },
  spineBand: {
    width: '100%',
    height: 2,
    borderRadius: 1,
  },
  spineBandThin: {
    width: '100%',
    height: 1,
    borderRadius: 1,
  },
  spineEmblem: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(250,245,232,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  spineTitleBox: {
    width: 74,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spineVerticalTitle: {
    width: 72,
    fontSize: 11,
    transform: [{ rotate: '-90deg' }],
  },
  spineFooter: {
    width: '100%',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 3,
  },
  spineCount: {
    fontSize: 10,
    opacity: 0.9,
  },
  addSpineSlot: {
    width: 34,
    height: 132,
    borderRadius: 4,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
