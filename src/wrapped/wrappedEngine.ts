import { format } from 'date-fns';
import { MOOD_OPTIONS } from '@/constants';
import { formatLocalDateKey, getTimeBucketForTimestamp } from '@/storage/database';
import type {
  BotReaction,
  DiaryEntry,
  LanguageVibe,
  MemoRecord,
  MoodId,
  SquadBot,
  TimeOfDayBucket,
  WrappedBuddySpotlight,
  WrappedChapterEra,
  WrappedFeaturedPhoto,
  WrappedMonthBar,
  WrappedMoodSlice,
  WrappedPeriod,
  WrappedPeriodKind,
  WrappedPeriodSummary,
  WrappedReport,
} from '@/types';

const WEEKDAYS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const FULL_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const MOOD_POSIVITY_SCORE: Record<MoodId, number> = {
  happy: 3,
  proud: 3,
  peaceful: 2.5,
  cozy: 2,
  silly: 2,
  hungry: 0.5,
  tired: -1.5,
  anxious: -2,
  heavy: -2.5,
};

export const TIME_BUCKET_LABELS: Record<TimeOfDayBucket, string> = {
  morning: 'Mornings',
  afternoon: 'Afternoons',
  evening: 'Evenings',
  late_night: 'Late Nights',
};

export function countWordsInText(text: string | null | undefined): number {
  if (!text) return 0;
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

/**
 * Excludes burned/release memos and still-sealed future Time Capsules so Wrapped
 * strictly honors Burn Mode and Time Capsule privacy rules.
 */
export function isEligibleWrappedMemo(memo: MemoRecord, nowMs = Date.now()): boolean {
  if (memo.isBurnMode || memo.burnedAt != null) {
    return false;
  }
  if (memo.isTimeCapsule && (memo.capsuleUnlockAt == null || memo.capsuleUnlockAt > nowMs)) {
    return false;
  }
  return true;
}

export function buildWrappedPeriod(
  kind: WrappedPeriodKind,
  year: number,
  monthIndex0?: number,
): WrappedPeriod {
  const safeYear = Number.isInteger(year) && year >= 1970 && year <= 9999 ? year : new Date().getFullYear();

  if (kind === 'year') {
    const startMs = new Date(safeYear, 0, 1, 0, 0, 0, 0).getTime();
    const endMs = new Date(safeYear + 1, 0, 1, 0, 0, 0, 0).getTime();
    return {
      kind: 'year',
      year: safeYear,
      key: String(safeYear),
      label: String(safeYear),
      shortLabel: String(safeYear),
      startMs,
      endMs,
    };
  }

  const safeMonth =
    typeof monthIndex0 === 'number' && Number.isInteger(monthIndex0)
      ? Math.max(0, Math.min(11, monthIndex0))
      : 0;
  const startDate = new Date(safeYear, safeMonth, 1, 0, 0, 0, 0);
  const endMs = new Date(safeYear, safeMonth + 1, 1, 0, 0, 0, 0).getTime();
  return {
    kind: 'month',
    year: safeYear,
    monthIndex0: safeMonth,
    key: `${safeYear}-${String(safeMonth + 1).padStart(2, '0')}`,
    label: format(startDate, 'MMMM yyyy'),
    shortLabel: format(startDate, 'MMM yyyy'),
    startMs: startDate.getTime(),
    endMs,
  };
}

function selectChapterEra(params: {
  dominantMoodId: MoodId | null;
  topTags: { tag: string; count: number }[];
  mostActiveTimeOfDay: TimeOfDayBucket | null;
  totalMoments: number;
  totalDiaryEntries: number;
  totalWordsWritten: number;
  photoCount: number;
}): WrappedChapterEra {
  const {
    dominantMoodId,
    topTags,
    mostActiveTimeOfDay,
    totalMoments,
    totalDiaryEntries,
    totalWordsWritten,
    photoCount,
  } = params;

  const isHeavyDominantMood =
    dominantMoodId === 'heavy' || dominantMoodId === 'anxious' || dominantMoodId === 'tired';
  const topTagSet = new Set(topTags.map((t) => t.tag));
  const hasAnyTag = (candidates: string[]) => candidates.some((tag) => topTagSet.has(tag));
  const hasPrimaryTag = (candidates: string[]) =>
    topTags.slice(0, 2).some((item, idx) => candidates.includes(item.tag) && (idx === 0 || item.count >= 2));

  if (
    dominantMoodId === 'cozy' ||
    dominantMoodId === 'hungry' ||
    (!isHeavyDominantMood && hasPrimaryTag(['coffee', 'cafe', 'matcha', 'tea', 'cozy', 'kape']))
  ) {
    return {
      id: 'warm_cup',
      title: 'The Warm Cup Era',
      subtitle: 'Slower pauses, favorite sips, and soft everyday comforts tucked into your pages.',
      accentKey: 'washiYellow',
    };
  }

  if (mostActiveTimeOfDay === 'late_night') {
    return {
      id: 'midnight_sketchpad',
      title: 'The Midnight Sketchpad Era',
      subtitle: 'Your quietest thoughts arrived after dark, when the rest of the world finally slowed down.',
      accentKey: 'washiSky',
    };
  }

  if (
    dominantMoodId === 'proud' ||
    dominantMoodId === 'happy' ||
    (!isHeavyDominantMood && hasPrimaryTag(['smallwins', 'wins', 'proud', 'milestone', 'gratitude']))
  ) {
    return {
      id: 'small_wins',
      title: 'The Small Wins Era',
      subtitle: 'You kept track of bright pockets of momentum and let even modest progress count.',
      accentKey: 'washiYellow',
    };
  }

  if (isHeavyDominantMood) {
    return {
      id: 'gentle_weathering',
      title: 'The Gentle Weathering Era',
      subtitle: 'You gave honest space to heavier days without forcing a silver lining.',
      accentKey: 'washiBlush',
    };
  }

  if (
    hasAnyTag(['sky', 'sunset', 'rain', 'outdoor', 'walk', 'travel', 'nature']) ||
    (dominantMoodId === 'peaceful' && photoCount > 0)
  ) {
    return {
      id: 'window_gazer',
      title: 'The Window Gazer Era',
      subtitle: 'Noticing shifting light, passing skies, and quiet details others walked right past.',
      accentKey: 'washiSky',
    };
  }

  if (mostActiveTimeOfDay === 'morning') {
    return {
      id: 'soft_morning',
      title: 'The Soft Morning Era',
      subtitle: 'Opening your notebook early to greet the day at your own calm pace.',
      accentKey: 'washiSage',
    };
  }

  if ((totalDiaryEntries >= totalMoments && totalWordsWritten >= 120) || totalWordsWritten >= 400) {
    return {
      id: 'deep_pages',
      title: 'The Deep Pages Era',
      subtitle: 'Unrushed paragraphs and thoughtful ink, turning quiet moments into lasting chapters.',
      accentKey: 'washiSage',
    };
  }

  return {
    id: 'quiet_notebook',
    title: 'The Quiet Notebook Era',
    subtitle: 'Simple, unhurried pages kept strictly for yourself, with zero noise and zero pressure.',
    accentKey: 'washiSage',
  };
}

function sampleFeaturedPhotos(memos: MemoRecord[], maxCount = 4): WrappedFeaturedPhoto[] {
  const photoMemos = memos
    .filter((m): m is MemoRecord & { mediaUri: string } => Boolean(m.mediaUri))
    .sort((a, b) => a.createdAt - b.createdAt);

  if (photoMemos.length <= maxCount) {
    return photoMemos.map((m) => ({
      memoId: m.id,
      mediaUri: m.mediaUri,
      createdAt: m.createdAt,
      mood: m.mood ?? null,
    }));
  }

  const picked: WrappedFeaturedPhoto[] = [];
  const usedIndices = new Set<number>();
  for (let slot = 0; slot < maxCount; slot += 1) {
    const idx = Math.round((slot * (photoMemos.length - 1)) / (maxCount - 1));
    if (!usedIndices.has(idx)) {
      usedIndices.add(idx);
      const m = photoMemos[idx];
      picked.push({
        memoId: m.id,
        mediaUri: m.mediaUri,
        createdAt: m.createdAt,
        mood: m.mood ?? null,
      });
    }
  }
  return picked;
}

function buildBuddyClosingNote(
  languageVibe: LanguageVibe,
  period: WrappedPeriod,
  eraTitle: string,
  totalPages: number,
): string {
  const scope = period.kind === 'year' ? `all of ${period.label}` : period.label;
  const pageWord = totalPages === 1 ? 'page' : 'pages';
  switch (languageVibe) {
    case 'taglish':
      return `Ang dami mong na-survive at na-keep sa ${scope} (${totalPages} ${pageWord}). Proud ako sa ${eraTitle} mo, pahinga rin pag kailangan ha.`;
    case 'minimalist':
      return `${totalPages} ${pageWord} kept in ${period.shortLabel}. ${eraTitle.toLowerCase()}. glad you stayed with yourself.`;
    case 'soft_english':
    default:
      return `Thank you for letting me sit in the margins through ${scope}. Your ${eraTitle} felt honest, gentle, and completely yours.`;
  }
}

export interface BuildWrappedReportInput {
  kind: WrappedPeriodKind;
  year: number;
  monthIndex0?: number;
  memos: MemoRecord[];
  diaryEntries: DiaryEntry[];
  reactions?: BotReaction[];
  bots?: SquadBot[];
  nowMs?: number;
}

export function buildWrappedReport(input: BuildWrappedReportInput): WrappedReport {
  const nowMs = input.nowMs ?? Date.now();
  const period = buildWrappedPeriod(input.kind, input.year, input.monthIndex0);

  const periodMemos = input.memos.filter(
    (m) => isEligibleWrappedMemo(m, nowMs) && m.createdAt >= period.startMs && m.createdAt < period.endMs,
  );
  const periodDiaryEntries = input.diaryEntries.filter(
    (e) => e.createdAt >= period.startMs && e.createdAt < period.endMs,
  );

  const totalMoments = periodMemos.length;
  const totalDiaryEntries = periodDiaryEntries.length;
  const totalPages = totalMoments + totalDiaryEntries;
  const hasContent = totalPages > 0;

  const activeDateKeys = new Set<string>();
  const moodCounts = new Map<MoodId, number>();
  const tagCounts = new Map<string, number>();
  const dayCounts = new Map<string, number>();
  const bucketCounts = new Map<TimeOfDayBucket, number>([
    ['morning', 0],
    ['afternoon', 0],
    ['evening', 0],
    ['late_night', 0],
  ]);
  const daySentiment = new Map<string, { total: number; count: number }>();
  const bucketSentiment = new Map<TimeOfDayBucket, { total: number; count: number }>([
    ['morning', { total: 0, count: 0 }],
    ['afternoon', { total: 0, count: 0 }],
    ['evening', { total: 0, count: 0 }],
    ['late_night', { total: 0, count: 0 }],
  ]);
  const monthCounts = Array.from({ length: 12 }, () => 0);

  let totalWordsWritten = 0;
  let photoCount = 0;

  const recordTimestampStats = (createdAt: number, sentimentValue: number) => {
    activeDateKeys.add(formatLocalDateKey(createdAt));
    const dateObj = new Date(createdAt);
    const dayName = WEEKDAYS[dateObj.getDay()];
    const bucket = getTimeBucketForTimestamp(createdAt);
    monthCounts[dateObj.getMonth()] += 1;

    dayCounts.set(dayName, (dayCounts.get(dayName) ?? 0) + 1);
    bucketCounts.set(bucket, (bucketCounts.get(bucket) ?? 0) + 1);

    const dStat = daySentiment.get(dayName) ?? { total: 0, count: 0 };
    dStat.total += sentimentValue;
    dStat.count += 1;
    daySentiment.set(dayName, dStat);

    const bStat = bucketSentiment.get(bucket)!;
    bStat.total += sentimentValue;
    bStat.count += 1;
  };

  for (const memo of periodMemos) {
    totalWordsWritten += countWordsInText(memo.caption);
    if (memo.mediaUri) {
      photoCount += 1;
    }
    if (memo.mood) {
      moodCounts.set(memo.mood, (moodCounts.get(memo.mood) ?? 0) + 1);
    }
    for (const rawTag of memo.tags) {
      const normalized = rawTag.trim().toLowerCase().replace(/^#/, '');
      if (normalized) {
        tagCounts.set(normalized, (tagCounts.get(normalized) ?? 0) + 1);
      }
    }
    const safeScore = Number.isFinite(memo.sentimentScore)
      ? memo.sentimentScore
      : memo.mood
        ? MOOD_POSIVITY_SCORE[memo.mood]
        : 0;
    recordTimestampStats(memo.createdAt, safeScore);
  }

  for (const entry of periodDiaryEntries) {
    totalWordsWritten += countWordsInText(entry.title) + countWordsInText(entry.body);
    photoCount += entry.mediaUris.length;
    if (entry.mood) {
      moodCounts.set(entry.mood, (moodCounts.get(entry.mood) ?? 0) + 1);
    }
    for (const rawTag of entry.tags) {
      const normalized = rawTag.trim().toLowerCase().replace(/^#/, '');
      if (normalized) {
        tagCounts.set(normalized, (tagCounts.get(normalized) ?? 0) + 1);
      }
    }
    const diaryScore = entry.mood ? MOOD_POSIVITY_SCORE[entry.mood] : 0;
    recordTimestampStats(entry.createdAt, diaryScore);
  }

  const totalMoodTags = Array.from(moodCounts.values()).reduce((sum, c) => sum + c, 0);
  const moodOrder = new Map(MOOD_OPTIONS.map((m, idx) => [m.id, idx]));
  const moodPalette: WrappedMoodSlice[] = Array.from(moodCounts.entries())
    .map(([moodId, count]) => {
      const meta = MOOD_OPTIONS.find((m) => m.id === moodId);
      return {
        moodId,
        label: meta?.label ?? moodId,
        dotColor: meta?.dotColor ?? '#C96B4B',
        count,
        percentage: totalMoodTags > 0 ? Math.round((count / totalMoodTags) * 100) : 0,
      };
    })
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return (moodOrder.get(a.moodId) ?? 99) - (moodOrder.get(b.moodId) ?? 99);
    });

  const dominantMood = moodPalette[0] ?? null;

  const topTags = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => (b.count !== a.count ? b.count - a.count : a.tag.localeCompare(b.tag)))
    .slice(0, 5);

  let mostActiveDayOfWeek: string | null = null;
  let bestDayCount = 0;
  for (const day of WEEKDAYS) {
    const count = dayCounts.get(day) ?? 0;
    if (count > bestDayCount) {
      bestDayCount = count;
      mostActiveDayOfWeek = day;
    }
  }

  let mostActiveTimeOfDay: TimeOfDayBucket | null = null;
  let bestBucketCount = 0;
  for (const [bucket, count] of bucketCounts.entries()) {
    if (count > bestBucketCount) {
      bestBucketCount = count;
      mostActiveTimeOfDay = bucket;
    }
  }

  let lightestDayOfWeek: string | null = null;
  let bestDayAvg = -Infinity;
  for (const day of WEEKDAYS) {
    const stat = daySentiment.get(day);
    if (!stat || stat.count === 0) continue;
    const avg = stat.total / stat.count;
    if (avg > bestDayAvg) {
      bestDayAvg = avg;
      lightestDayOfWeek = day;
    }
  }

  let lightestTimeOfDay: TimeOfDayBucket | null = null;
  let bestBucketAvg = -Infinity;
  for (const [bucket, stat] of bucketSentiment.entries()) {
    if (stat.count === 0) continue;
    const avg = stat.total / stat.count;
    if (avg > bestBucketAvg) {
      bestBucketAvg = avg;
      lightestTimeOfDay = bucket;
    }
  }

  let monthlyActivity: WrappedMonthBar[] = [];
  let peakMonthName: string | null = null;
  if (period.kind === 'year') {
    const maxMonthCount = Math.max(0, ...monthCounts);
    monthlyActivity = monthCounts.map((count, monthIdx) => ({
      monthIndex0: monthIdx,
      shortLabel: SHORT_MONTHS[monthIdx],
      count,
      ratio: maxMonthCount > 0 ? count / maxMonthCount : 0,
    }));
    if (maxMonthCount > 0) {
      const peakIdx = monthCounts.findIndex((c) => c === maxMonthCount);
      peakMonthName = peakIdx >= 0 ? FULL_MONTHS[peakIdx] : null;
    }
  }

  const chapterEra = selectChapterEra({
    dominantMoodId: dominantMood?.moodId ?? null,
    topTags,
    mostActiveTimeOfDay,
    totalMoments,
    totalDiaryEntries,
    totalWordsWritten,
    photoCount,
  });

  const featuredPhotos = sampleFeaturedPhotos(periodMemos, 4);

  let topSquadBuddy: WrappedBuddySpotlight | null = null;
  if (periodMemos.length > 0 && input.reactions && input.reactions.length > 0) {
    const periodMemoIds = new Set(periodMemos.map((m) => m.id));
    const reactionCountsByBot = new Map<string, number>();
    for (const rx of input.reactions) {
      if (periodMemoIds.has(rx.memoId) && rx.viewedAt <= nowMs) {
        reactionCountsByBot.set(rx.botId, (reactionCountsByBot.get(rx.botId) ?? 0) + 1);
      }
    }

    const botById = new Map((input.bots ?? []).map((b) => [b.id, b]));
    const rankedBots = Array.from(reactionCountsByBot.entries()).sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      const sortA = botById.get(a[0])?.sortOrder ?? 999;
      const sortB = botById.get(b[0])?.sortOrder ?? 999;
      if (sortA !== sortB) return sortA - sortB;
      return a[0].localeCompare(b[0]);
    });

    if (rankedBots.length > 0) {
      const [winnerBotId, reactionCount] = rankedBots[0];
      const bot = botById.get(winnerBotId);
      const languageVibe: LanguageVibe = bot?.languageVibe ?? 'soft_english';
      topSquadBuddy = {
        botId: winnerBotId,
        name: bot?.name ?? 'Past Buddy',
        avatarStyle: bot?.avatarStyle ?? 'notionists',
        avatarSeed: bot?.avatarSeed ?? winnerBotId,
        avatarBgColor: bot?.avatarBgColor ?? '#FCE38A',
        languageVibe,
        reactionCount,
        closingNote: buildBuddyClosingNote(languageVibe, period, chapterEra.title, totalPages),
      };
    }
  }

  return {
    period,
    generatedAt: nowMs,
    hasContent,
    totalMoments,
    totalDiaryEntries,
    totalPages,
    activeDaysCount: activeDateKeys.size,
    totalWordsWritten,
    photoCount,
    moodPalette,
    dominantMood,
    topTags,
    chapterEra,
    mostActiveDayOfWeek,
    mostActiveTimeOfDay,
    lightestDayOfWeek,
    lightestTimeOfDay,
    monthlyActivity,
    peakMonthName,
    featuredPhotos,
    topSquadBuddy,
  };
}

export function listAvailableWrappedPeriods(
  memos: MemoRecord[],
  diaryEntries: DiaryEntry[],
  nowMs = Date.now(),
): {
  months: WrappedPeriodSummary[];
  years: WrappedPeriodSummary[];
} {
  const monthBuckets = new Map<
    string,
    { year: number; monthIndex0: number; moments: number; diary: number; days: Set<string> }
  >();
  const yearBuckets = new Map<
    number,
    { year: number; moments: number; diary: number; days: Set<string> }
  >();

  const recordItem = (createdAt: number, isDiary: boolean) => {
    const d = new Date(createdAt);
    const y = d.getFullYear();
    const m = d.getMonth();
    const dateKey = formatLocalDateKey(createdAt);
    const monthKey = `${y}-${String(m + 1).padStart(2, '0')}`;

    const mBucket = monthBuckets.get(monthKey) ?? {
      year: y,
      monthIndex0: m,
      moments: 0,
      diary: 0,
      days: new Set<string>(),
    };
    if (isDiary) mBucket.diary += 1;
    else mBucket.moments += 1;
    mBucket.days.add(dateKey);
    monthBuckets.set(monthKey, mBucket);

    const yBucket = yearBuckets.get(y) ?? {
      year: y,
      moments: 0,
      diary: 0,
      days: new Set<string>(),
    };
    if (isDiary) yBucket.diary += 1;
    else yBucket.moments += 1;
    yBucket.days.add(dateKey);
    yearBuckets.set(y, yBucket);
  };

  for (const memo of memos) {
    if (!isEligibleWrappedMemo(memo, nowMs)) continue;
    recordItem(memo.createdAt, false);
  }
  for (const entry of diaryEntries) {
    recordItem(entry.createdAt, true);
  }

  const months: WrappedPeriodSummary[] = Array.from(monthBuckets.values())
    .sort((a, b) => (b.year !== a.year ? b.year - a.year : b.monthIndex0 - a.monthIndex0))
    .map((b) => ({
      period: buildWrappedPeriod('month', b.year, b.monthIndex0),
      totalPages: b.moments + b.diary,
      totalMoments: b.moments,
      totalDiaryEntries: b.diary,
      activeDaysCount: b.days.size,
    }));

  const years: WrappedPeriodSummary[] = Array.from(yearBuckets.values())
    .sort((a, b) => b.year - a.year)
    .map((b) => ({
      period: buildWrappedPeriod('year', b.year),
      totalPages: b.moments + b.diary,
      totalMoments: b.moments,
      totalDiaryEntries: b.diary,
      activeDaysCount: b.days.size,
    }));

  return { months, years };
}

/**
 * Picks a gentle featured Wrapped recap for the Today rings strip when the user
 * has meaningful saved chapters (prioritizing end-of-year and start-of-month recaps).
 */
export function getFeaturedTodayWrapped(
  memos: MemoRecord[],
  diaryEntries: DiaryEntry[],
  nowMs = Date.now(),
): WrappedPeriodSummary | null {
  const { months, years } = listAvailableWrappedPeriods(memos, diaryEntries, nowMs);
  if (months.length === 0 && years.length === 0) {
    return null;
  }

  const now = new Date(nowMs);
  const nowYear = now.getFullYear();
  const nowMonth = now.getMonth();
  const nowDay = now.getDate();

  // Late December -> feature current Year Wrapped
  if (nowMonth === 11 && nowDay >= 25) {
    const thisYear = years.find((y) => y.period.year === nowYear);
    if (thisYear && thisYear.totalPages > 0) return thisYear;
  }

  // Early January -> feature completed previous Year Wrapped
  if (nowMonth === 0 && nowDay <= 14) {
    const prevYear = years.find((y) => y.period.year === nowYear - 1);
    if (prevYear && prevYear.totalPages > 0) return prevYear;
  }

  // First week of any month -> feature completed previous Month Wrapped
  const prevMonthDate = new Date(nowYear, nowMonth - 1, 1);
  const prevMonthKey = `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`;
  if (nowDay <= 7) {
    const prevMonth = months.find((m) => m.period.key === prevMonthKey);
    if (prevMonth && prevMonth.totalPages > 0) return prevMonth;
  }

  // Otherwise feature current month once the user has at least 3 pages, or most recent completed month
  const currentMonthKey = `${nowYear}-${String(nowMonth + 1).padStart(2, '0')}`;
  const currentMonth = months.find((m) => m.period.key === currentMonthKey);
  if (currentMonth && currentMonth.totalPages >= 3) {
    return currentMonth;
  }

  const currentMonthStart = new Date(nowYear, nowMonth, 1, 0, 0, 0, 0).getTime();
  const latestCompletedMonth = months.find((m) => m.period.startMs < currentMonthStart);
  if (latestCompletedMonth && latestCompletedMonth.totalPages > 0) {
    return latestCompletedMonth;
  }

  return null;
}
