import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
import { ChevronLeft, ChevronRight, Search, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperBackground, StickyNote } from '@/components/paper';
import { MOOD_OPTIONS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { formatLocalDateKey } from '@/storage/database';
import { storagePaths } from '@/storage/paths';
import { PAPER_FONTS } from '@/theme/tokens';
import type { MemoRecord } from '@/types';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

export default function CalendarScreen() {
  const router = useRouter();
  const { theme, settings, store, archivedMemos } = useApp();
  const [cursorMonth, setCursorMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [searchText, setSearchText] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const year = cursorMonth.getFullYear();
  const monthIndex0 = cursorMonth.getMonth();
  const [todayKey] = useState(() => formatLocalDateKey(Date.now()));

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

  const displayedMemos = useMemo(() => {
    if (searchText.trim().length > 0 || activeTag) {
      return store.getAllArchivedMemos({
        search: searchText,
        tag: activeTag ?? undefined,
      });
    }
    if (selectedDayKey) {
      return memosByDate.get(selectedDayKey) ?? [];
    }
    return monthMemos;
  }, [searchText, activeTag, selectedDayKey, memosByDate, monthMemos, store]);

  const firstWeekday = startOfMonth(cursorMonth).getDay();
  const totalDays = getDaysInMonth(cursorMonth);
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: totalDays }, (_, idx) => idx + 1),
  ];

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text
            style={[
              styles.heading,
              { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
            ]}
          >
            Memory Calendar
          </Text>
          <Text
            style={[
              styles.subHeading,
              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
            ]}
          >
            {monthMemos.length} gentle moment{monthMemos.length === 1 ? '' : 's'} kept in{' '}
            {format(cursorMonth, 'MMMM')}
          </Text>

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
              <Pressable onPress={() => setSearchText('')}>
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
                    <Text
                      style={[
                        styles.tagText,
                        {
                          color: selected ? '#FDFBF7' : theme.primaryInk,
                          fontFamily: PAPER_FONTS.uiSemiBold,
                        },
                      ]}
                    >
                      #{tag}
                    </Text>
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
            <View style={styles.monthHeader}>
              <Pressable onPress={() => setCursorMonth((m) => subMonths(m, 1))} hitSlop={10}>
                <ChevronLeft size={20} color={theme.primaryInk} />
              </Pressable>
              <Text
                style={[
                  styles.monthTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                {format(cursorMonth, 'MMMM yyyy')}
              </Text>
              <Pressable onPress={() => setCursorMonth((m) => addMonths(m, 1))} hitSlop={10}>
                <ChevronRight size={20} color={theme.primaryInk} />
              </Pressable>
            </View>

            <View style={styles.weekdayRow}>
              {WEEKDAYS.map((day, idx) => (
                <Text
                  key={`${day}-${idx}`}
                  style={[
                    styles.weekdayText,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.grid}>
              {cells.map((dayNum, idx) => {
                if (!dayNum) {
                  return <View key={`empty-${idx}`} style={styles.dayCell} />;
                }
                const cellDateKey = `${year}-${String(monthIndex0 + 1).padStart(2, '0')}-${String(
                  dayNum,
                ).padStart(2, '0')}`;
                const dayMemos = memosByDate.get(cellDateKey) ?? [];
                const isSelected = selectedDayKey === cellDateKey;
                const isToday = cellDateKey === todayKey;
                const latestMood = MOOD_OPTIONS.find((m) => m.id === dayMemos[0]?.mood);

                return (
                  <Pressable
                    key={cellDateKey}
                    onPress={() =>
                      setSelectedDayKey(isSelected ? null : cellDateKey)
                    }
                    style={[
                      styles.dayCell,
                      isSelected && {
                        backgroundColor: theme.washiYellow,
                        borderRadius: 10,
                      },
                      isToday &&
                        !isSelected && {
                          borderWidth: 1,
                          borderColor: theme.inkAccent,
                          borderRadius: 10,
                        },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        {
                          color: theme.primaryInk,
                          fontFamily:
                            dayMemos.length > 0 ? PAPER_FONTS.uiBold : PAPER_FONTS.uiRegular,
                        },
                      ]}
                    >
                      {dayNum}
                    </Text>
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
          </View>

          {/* Filtered Entries List */}
          <View style={styles.listHeader}>
            <Text
              style={[
                styles.listTitle,
                { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
              ]}
            >
              {selectedDayKey
                ? `Pages on ${selectedDayKey}`
                : activeTag
                  ? `Tagged #${activeTag}`
                  : searchText.trim()
                    ? 'Search Matches'
                    : `${format(cursorMonth, 'MMMM')} Archive`}
            </Text>
            {selectedDayKey ? (
              <Pressable onPress={() => setSelectedDayKey(null)}>
                <Text
                  style={[
                    styles.clearFilter,
                    { color: theme.inkAccent, fontFamily: PAPER_FONTS.uiSemiBold },
                  ]}
                >
                  Show all
                </Text>
              </Pressable>
            ) : null}
          </View>

          {displayedMemos.length === 0 ? (
            <Text
              style={[
                styles.emptyList,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.bodyHand },
              ]}
            >
              No saved pages here yet — every quiet day is still valid.
            </Text>
          ) : (
            <View style={styles.archiveStack}>
              {displayedMemos.map((memo, index) => {
                const moodObj = MOOD_OPTIONS.find((m) => m.id === memo.mood);
                return (
                  <Pressable
                    key={memo.id}
                    onPress={() => router.push(`/story/${memo.id}`)}
                  >
                    <StickyNote
                      backgroundColor={
                        index % 2 === 0 ? theme.polaroidFrame : theme.paperElevated
                      }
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
                          <View
                            style={[
                              styles.archiveSwatch,
                              { backgroundColor: memo.cardBackground ?? theme.washiYellow },
                            ]}
                          >
                            <Text style={styles.archiveSwatchEmoji}>
                              {moodObj?.emoji ?? '📝'}
                            </Text>
                          </View>
                        )}
                        <View style={styles.archiveMeta}>
                          <Text
                            style={[
                              styles.archiveDate,
                              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiSemiBold },
                            ]}
                          >
                            {format(memo.createdAt, 'MMM d · h:mm a')}
                            {moodObj ? ` · ${moodObj.emoji} ${moodObj.label}` : ''}
                          </Text>
                          <Text
                            style={[
                              styles.archiveCaption,
                              { color: theme.primaryInk, fontFamily: PAPER_FONTS.bodyHand },
                            ]}
                            numberOfLines={2}
                          >
                            {memo.caption || 'Visual snapshot'}
                          </Text>
                          {memo.tags.length > 0 ? (
                            <Text
                              style={[
                                styles.archiveTags,
                                { color: theme.inkAccent, fontFamily: PAPER_FONTS.uiRegular },
                              ]}
                              numberOfLines={1}
                            >
                              {memo.tags.map((t) => `#${t}`).join('  ')}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    </StickyNote>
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
    paddingBottom: 40,
  },
  heading: {
    fontSize: 34,
  },
  subHeading: {
    fontSize: 13,
    marginBottom: 14,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
  },
  tagsRow: {
    gap: 8,
    paddingBottom: 12,
  },
  tagChip: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 12,
  },
  tagText: {
    fontSize: 12,
  },
  calendarCard: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 12,
    marginBottom: 20,
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthTitle: {
    fontSize: 24,
  },
  weekdayRow: {
    flexDirection: 'row',
    marginBottom: 6,
  },
  weekdayText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    aspectRatio: 1,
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
    marginBottom: 10,
  },
  listTitle: {
    fontSize: 24,
  },
  clearFilter: {
    fontSize: 13,
  },
  emptyList: {
    fontSize: 17,
    paddingVertical: 14,
  },
  archiveStack: {
    gap: 12,
  },
  archiveCard: {
    padding: 10,
  },
  archiveRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  archiveThumb: {
    width: 58,
    height: 58,
    borderRadius: 6,
  },
  archiveSwatch: {
    width: 58,
    height: 58,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archiveSwatchEmoji: {
    fontSize: 24,
  },
  archiveMeta: {
    flex: 1,
    gap: 2,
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
