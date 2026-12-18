import React, { useEffect, useMemo, useState } from 'react';
import {
  AppState,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import {
  addMonths,
  format,
  getDaysInMonth,
  startOfMonth,
  subMonths,
} from 'date-fns';
import { useRouter } from 'expo-router';
import { ChevronLeft, ChevronRight, Search, Sparkles, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MoodSticker, NotebookGlyph } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { MOOD_OPTIONS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { formatLocalDateKey, matchesMemoSearch } from '@/storage/database';
import { storagePaths } from '@/storage/paths';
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
import type { MemoRecord } from '@/types';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarScreen() {
  const router = useRouter();
  const { theme, settings, archivedMemos } = useApp();
  const [cursorMonth, setCursorMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const year = cursorMonth.getFullYear();
  const monthIndex0 = cursorMonth.getMonth();
  const [todayKey, setTodayKey] = useState(() => formatLocalDateKey(Date.now()));

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        const nextKey = formatLocalDateKey(Date.now());
        setTodayKey((prev) => (prev === nextKey ? prev : nextKey));
      }
    });
    return () => sub.remove();
  }, []);

  const layout = useResponsiveLayout();
  const horizontalPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });

  const monthMemos = useMemo(() => {
    const start = new Date(year, monthIndex0, 1, 0, 0, 0, 0).getTime();
    const end = new Date(year, monthIndex0 + 1, 1, 0, 0, 0, 0).getTime();
    return archivedMemos.filter((m) => m.createdAt >= start && m.createdAt < end);
  }, [year, monthIndex0, archivedMemos]);

  const memosByDate = useMemo(() => {
    const map = new Map<string, MemoRecord[]>();
    for (const memo of monthMemos) {
      const key = formatLocalDateKey(memo.createdAt);
      const list = map.get(key) ?? [];
      list.push(memo);
      map.set(key, list);
    }
    return map;
  }, [monthMemos]);

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const memo of archivedMemos) {
      for (const tag of memo.tags) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([tag]) => tag);
  }, [archivedMemos]);

  const trimmedSearch = searchText.trim();

  const displayedMemos = useMemo(() => {
    if (trimmedSearch.length > 0 || activeTag) {
      let matched = archivedMemos;
      if (activeTag) {
        const normalizedTag = activeTag.trim().toLowerCase().replace(/^#/, '');
        matched = matched.filter(
          (m) =>
            m.tags.some((t) => t.toLowerCase() === normalizedTag) ||
            m.visionTags.some((t) => t.toLowerCase() === normalizedTag),
        );
      }
      if (trimmedSearch.length > 0) {
        matched = matched.filter((m) => matchesMemoSearch(m, trimmedSearch));
      }
      if (selectedDayKey) {
        return matched.filter((m) => formatLocalDateKey(m.createdAt) === selectedDayKey);
      }
      return matched;
    }
    if (selectedDayKey) {
      return memosByDate.get(selectedDayKey) ?? [];
    }
    return monthMemos;
  }, [trimmedSearch, activeTag, selectedDayKey, memosByDate, monthMemos, archivedMemos]);

  const listTitle = useMemo(() => {
    if (selectedDayKey && activeTag && trimmedSearch) {
      return `${selectedDayKey} · #${activeTag} Matches`;
    }
    if (selectedDayKey && activeTag) return `${selectedDayKey} · #${activeTag}`;
    if (selectedDayKey && trimmedSearch) return `Matches on ${selectedDayKey}`;
    if (selectedDayKey) return `Pages on ${selectedDayKey}`;
    if (activeTag && trimmedSearch) return `#${activeTag} Matches`;
    if (activeTag) return `Tagged #${activeTag}`;
    if (trimmedSearch) return 'Search Matches';
    return `${format(cursorMonth, 'MMMM')} Archive`;
  }, [selectedDayKey, activeTag, trimmedSearch, cursorMonth]);

  const hasActiveFilter = Boolean(selectedDayKey || activeTag || trimmedSearch);

  const handlePrevMonth = () => {
    setSelectedDayKey(null);
    setCursorMonth((m) => subMonths(m, 1));
  };

  const handleNextMonth = () => {
    setSelectedDayKey(null);
    setCursorMonth((m) => addMonths(m, 1));
  };

  const firstWeekday = startOfMonth(cursorMonth).getDay();
  const totalDays = getDaysInMonth(cursorMonth);
  const weeks = useMemo(() => {
    const padded: (number | null)[] = [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: totalDays }, (_, idx) => idx + 1),
    ];
    while (padded.length % 7 !== 0) {
      padded.push(null);
    }
    const rows: (number | null)[][] = [];
    for (let i = 0; i < padded.length; i += 7) {
      rows.push(padded.slice(i, i + 7));
    }
    return rows;
  }, [firstWeekday, totalDays]);

  const plannerControls = (
    <View style={styles.plannerColumn}>
      {/* Search Input */}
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
          placeholder="Search captions, moods, or #tags..."
          placeholderTextColor={theme.pencilSecondary}
          style={[
            styles.searchInput,
            { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiRegular },
          ]}
        />
        {searchText.length > 0 ? (
          <Pressable onPress={() => setSearchText('')} hitSlop={8}>
            <X size={16} color={theme.pencilSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Tag Filter Chips */}
      {allTags.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tagsRow}
        >
          {allTags.map((tag) => {
            const selected = activeTag === tag;
            return (
              <Pressable
                key={tag}
                onPress={() => setActiveTag(selected ? null : tag)}
                style={[
                  styles.tagChip,
                  {
                    backgroundColor: selected ? theme.inkAccent : theme.washiYellow,
                  },
                ]}
              >
                <PaperText
                  variant="uiSemiBold"
                  style={[
                    styles.tagText,
                    { color: selected ? '#FDFBF7' : theme.primaryInk },
                  ]}
                >
                  #{tag}
                </PaperText>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* Month Navigation & Grid */}
      <View
        style={[
          styles.calendarCard,
          { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
        ]}
      >
        <View style={styles.calendarGridInner}>
          <View style={styles.monthHeader}>
            <Pressable
              onPress={handlePrevMonth}
              accessibilityLabel="Previous month"
              style={styles.monthNavBtn}
            >
              <ChevronLeft size={20} color={theme.primaryInk} />
            </Pressable>
            <PaperText
              variant="display"
              centered
              style={[styles.monthTitle, { color: theme.primaryInk }]}
            >
              {format(cursorMonth, 'MMMM yyyy')}
            </PaperText>
            <Pressable
              onPress={handleNextMonth}
              accessibilityLabel="Next month"
              style={styles.monthNavBtn}
            >
              <ChevronRight size={20} color={theme.primaryInk} />
            </Pressable>
          </View>

          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((day, idx) => (
              <PaperText
                key={`${day}-${idx}`}
                variant="uiBold"
                centered
                style={[styles.weekdayText, { color: theme.pencilSecondary }]}
              >
                {day}
              </PaperText>
            ))}
          </View>

          <View style={styles.grid}>
            {weeks.map((week, rowIdx) => (
              <View key={`week-${year}-${monthIndex0}-${rowIdx}`} style={styles.weekRow}>
                {week.map((dayNum, colIdx) => {
                  if (!dayNum) {
                    return <View key={`empty-${rowIdx}-${colIdx}`} style={styles.dayCell} />;
                  }
                  const cellDateKey = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(
                    dayNum,
                  ).padStart(2, '0')}`;
                  const dayMemos = memosByDate.get(cellDateKey) ?? [];
                  const isSelected = selectedDayKey === cellDateKey;
                  const isToday = cellDateKey === todayKey;
                  const latestMoodMemo = dayMemos.find((m) => m.mood != null);
                  const latestMood = MOOD_OPTIONS.find((m) => m.id === latestMoodMemo?.mood);

                  return (
                    <Pressable
                      key={cellDateKey}
                      onPress={() => setSelectedDayKey(isSelected ? null : cellDateKey)}
                      style={[
                        styles.dayCell,
                        isSelected && {
                          backgroundColor: theme.washiYellow,
                          borderRadius: RADIUS.sm,
                        },
                        isToday &&
                          !isSelected && {
                            borderWidth: 1,
                            borderColor: theme.inkAccent,
                            borderRadius: RADIUS.sm,
                          },
                      ]}
                    >
                      <PaperText
                        variant={dayMemos.length > 0 ? 'uiBold' : 'uiRegular'}
                        centered
                        style={[styles.dayNumber, { color: theme.primaryInk }]}
                      >
                        {dayNum}
                      </PaperText>
                      {dayMemos.length > 0 ? (
                        <View
                          style={[
                            styles.moodDot,
                            { backgroundColor: latestMood?.dotColor ?? theme.inkAccent },
                          ]}
                        />
                      ) : (
                        <View style={styles.moodDotEmpty} />
                      )}
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Hand-taped YourDay Wrapped Ribbon synced to cursorMonth */}
      <StickyNote
        backgroundColor={theme.washiYellow}
        tapeColor={theme.washiBlush}
        showTape
        rotateDeg={-0.3}
        style={styles.wrappedRibbon}
      >
        <View style={styles.wrappedRibbonHeader}>
          <Sparkles size={15} color={theme.primaryInk} />
          <PaperText
            variant="display"
            style={[styles.wrappedRibbonTitle, { color: theme.primaryInk }]}
          >
            YourDay Wrapped
          </PaperText>
        </View>
        <PaperText
          variant="uiRegular"
          style={[styles.wrappedRibbonSub, { color: theme.primaryInk }]}
        >
          Revisit {format(cursorMonth, 'MMMM')} or all of {year} in a private offline story recap.
        </PaperText>
        <View style={styles.wrappedBtnRow}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/wrapped',
                params: {
                  period: 'month',
                  year: String(year),
                  month: String(monthIndex0),
                },
              })
            }
            accessibilityRole="button"
            style={[styles.wrappedActionBtn, { backgroundColor: theme.inkAccent }]}
          >
            <PaperText variant="uiBold" centered style={styles.wrappedPrimaryText}>
              {format(cursorMonth, 'MMM')} Wrapped
            </PaperText>
          </Pressable>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/wrapped',
                params: {
                  period: 'year',
                  year: String(year),
                },
              })
            }
            accessibilityRole="button"
            style={[
              styles.wrappedActionBtn,
              { backgroundColor: theme.polaroidFrame, borderColor: theme.ruledLine, borderWidth: 1 },
            ]}
          >
            <PaperText
              variant="uiBold"
              centered
              style={[styles.wrappedSecondaryText, { color: theme.primaryInk }]}
            >
              {year} Wrapped
            </PaperText>
          </Pressable>
        </View>
      </StickyNote>
    </View>
  );

  const entriesSection = (
    <View style={styles.entriesColumn}>
      {/* Filtered Entries List */}
      <View style={styles.listHeader}>
        <PaperText variant="display" style={[styles.listTitle, { color: theme.primaryInk }]}>
          {listTitle}
        </PaperText>
        {hasActiveFilter ? (
          <Pressable
            onPress={() => {
              setSelectedDayKey(null);
              setActiveTag(null);
              setSearchText('');
            }}
            hitSlop={10}
          >
            <PaperText
              variant="uiSemiBold"
              style={[styles.clearFilter, { color: theme.inkAccent }]}
            >
              Show all
            </PaperText>
          </Pressable>
        ) : null}
      </View>

      {displayedMemos.length === 0 ? (
        <PaperText
          variant="hand"
          style={[styles.emptyList, { color: theme.pencilSecondary }]}
        >
          No saved pages here yet. Every quiet day is still valid.
        </PaperText>
      ) : (
        <View style={styles.archiveStack}>
          {displayedMemos.map((memo, index) => {
            const moodObj = MOOD_OPTIONS.find((m) => m.id === memo.mood);
            const swatchBg = memo.cardBackground ?? theme.washiYellow;
            const swatchInk = getContrastInkForCard(swatchBg);
            return (
              <Pressable
                key={memo.id}
                onPress={() =>
                  router.push({
                    pathname: '/story/[id]',
                    params: { id: memo.id, source: 'single' },
                  })
                }
              >
                <StickyNote
                  backgroundColor={index % 2 === 0 ? theme.polaroidFrame : theme.paperElevated}
                  rotateDeg={0}
                  style={styles.archiveCard}
                >
                  <View style={styles.archiveRow}>
                    {memo.mediaUri ? (
                      <Image
                        source={{ uri: storagePaths.resolveDocumentPath(memo.mediaUri) }}
                        style={styles.archiveThumb}
                      />
                    ) : (
                      <View style={[styles.archiveSwatch, { backgroundColor: swatchBg }]}>
                        {moodObj ? (
                          <MoodSticker moodId={moodObj.id} size={28} inkColor={swatchInk} />
                        ) : (
                          <NotebookGlyph
                            kind="note"
                            size={26}
                            inkColor={swatchInk}
                            accentColor={theme.polaroidFrame}
                          />
                        )}
                      </View>
                    )}
                    <View style={styles.archiveMeta}>
                      <View style={styles.archiveDateRow}>
                        <PaperText
                          variant="uiSemiBold"
                          style={[styles.archiveDate, { color: theme.pencilSecondary }]}
                        >
                          {format(memo.createdAt, 'MMM d · h:mm a')}
                        </PaperText>
                        {moodObj ? (
                          <View style={styles.archiveMoodInline}>
                            <MoodSticker
                              moodId={moodObj.id}
                              size={14}
                              inkColor={theme.pencilSecondary}
                            />
                            <PaperText
                              variant="uiSemiBold"
                              style={[styles.archiveDate, { color: theme.pencilSecondary }]}
                            >
                              {moodObj.label}
                            </PaperText>
                          </View>
                        ) : null}
                      </View>
                      <PaperText
                        variant="hand"
                        style={[styles.archiveCaption, { color: theme.primaryInk }]}
                        numberOfLines={2}
                      >
                        {memo.caption || 'Visual snapshot'}
                      </PaperText>
                      {memo.tags.length > 0 ? (
                        <PaperText
                          variant="uiRegular"
                          style={[styles.archiveTags, { color: theme.inkAccent }]}
                          numberOfLines={1}
                        >
                          {memo.tags.map((t) => `#${t}`).join('  ')}
                        </PaperText>
                      ) : null}
                    </View>
                  </View>
                </StickyNote>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );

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
          keyboardShouldPersistTaps="handled"
        >
          <PaperText variant="display" style={[styles.heading, { color: theme.primaryInk }]}>
            Memory Calendar
          </PaperText>
          <PaperText
            variant="uiRegular"
            style={[styles.subHeading, { color: theme.pencilSecondary }]}
          >
            {monthMemos.length} gentle moment{monthMemos.length === 1 ? '' : 's'} kept in{' '}
            {format(cursorMonth, 'MMMM')}
          </PaperText>

          <View
            testID={layout.useSplitSpread ? 'calendar-split-spread' : undefined}
            style={layout.useSplitSpread ? styles.splitSpreadRow : styles.stackedSpreadCol}
          >
            <View style={layout.useSplitSpread ? styles.splitLeftCol : styles.fullCol}>
              {plannerControls}
            </View>
            <View style={layout.useSplitSpread ? styles.splitRightCol : styles.fullCol}>
              {entriesSection}
            </View>
          </View>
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
  heading: {
    fontSize: 34,
  },
  subHeading: {
    fontSize: 13,
    marginBottom: SPACING.md,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH.minTarget,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    marginBottom: SPACING.sm,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  tagsRow: {
    gap: SPACING.xs,
    paddingBottom: SPACING.sm,
  },
  tagChip: {
    minHeight: TOUCH.chipMinHeight,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
  },
  tagText: {
    fontSize: 12,
  },
  calendarCard: {
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    marginBottom: SPACING.md,
  },
  calendarGridInner: {
    width: '100%',
    maxWidth: 420,
    alignSelf: 'center',
  },
  plannerColumn: {
    width: '100%',
  },
  entriesColumn: {
    width: '100%',
  },
  stackedSpreadCol: {
    width: '100%',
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
    maxWidth: 400,
  },
  splitRightCol: {
    flex: 1.15,
  },
  wrappedRibbon: {
    marginBottom: SPACING.lg,
    gap: SPACING.xs,
  },
  wrappedRibbonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  wrappedRibbonTitle: {
    fontSize: 22,
  },
  wrappedRibbonSub: {
    fontSize: 12,
    lineHeight: 17,
  },
  wrappedBtnRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
    marginTop: 2,
  },
  wrappedActionBtn: {
    flex: 1,
    minHeight: TOUCH.chipMinHeight,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  wrappedPrimaryText: {
    color: '#FDFBF7',
    fontSize: 12,
  },
  wrappedSecondaryText: {
    fontSize: 12,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  monthNavBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthTitle: {
    fontSize: 24,
    flex: 1,
    textAlign: 'center',
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: SPACING.xxs,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
  },
  grid: {
    gap: 2,
  },
  weekRow: {
    flexDirection: 'row',
  },
  dayCell: {
    flex: 1,
    aspectRatio: 1,
    maxHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  dayNumber: {
    fontSize: 13,
  },
  moodDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  moodDotEmpty: {
    width: 6,
    height: 6,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  listTitle: {
    fontSize: 24,
    flex: 1,
  },
  clearFilter: {
    fontSize: 13,
  },
  emptyList: {
    fontSize: 17,
    paddingVertical: SPACING.sm,
  },
  archiveStack: {
    gap: SPACING.sm,
  },
  archiveCard: {
    padding: SPACING.sm,
  },
  archiveRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    alignItems: 'center',
  },
  archiveThumb: {
    width: 58,
    height: 58,
    borderRadius: RADIUS.xs,
  },
  archiveSwatch: {
    width: 58,
    height: 58,
    borderRadius: RADIUS.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveMeta: {
    flex: 1,
    gap: 2,
  },
  archiveDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  archiveMoodInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  archiveDate: {
    fontSize: 11,
  },
  archiveCaption: {
    fontSize: 17,
  },
  archiveTags: {
    fontSize: 11,
  },
});
