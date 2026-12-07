import { getTimeBucketForTimestamp } from '@/storage/database';
import type {
  EmotionCategory,
  IPatternMemoSource,
  PatternContext,
  PatternTrigger,
} from '@/types';

const HEAVY_EMOTIONS: ReadonlySet<EmotionCategory> = new Set([
  'tired_burnt_out',
  'anxious_venting',
  'heavy_sad',
]);

const DAY_MS = 24 * 60 * 60 * 1000;
const IMPLICIT_TOPICS: ReadonlySet<string> = new Set(['night']);

export async function analyzeUserPatterns(
  source: IPatternMemoSource,
  options: {
    nowMs: number;
    currentEmotion: EmotionCategory;
    currentTopics: string[];
  },
): Promise<PatternContext> {
  const { nowMs, currentEmotion, currentTopics } = options;
  const timeOfDay = getTimeBucketForTimestamp(nowMs);
  const nowDate = new Date(nowMs);

  const countMomentsInMonth = source.countMomentsInMonth as (
    year: number,
    monthIndex0: number,
    nowMs?: number,
  ) => Promise<number>;

  const [recentMemos, latestTimestamp, weeklyTopicCounts, momentsThisMonth] = await Promise.all([
    source.getRecentNonBurnedMemos(5, nowMs),
    source.getLatestMemoTimestamp(nowMs),
    source.countTopicsSince(nowMs - 7 * DAY_MS, nowMs),
    countMomentsInMonth.call(source, nowDate.getFullYear(), nowDate.getMonth(), nowMs),
  ]);

  let consecutiveHeavyMoods = HEAVY_EMOTIONS.has(currentEmotion) ? 1 : 0;
  if (consecutiveHeavyMoods > 0) {
    for (const memo of recentMemos) {
      if (HEAVY_EMOTIONS.has(memo.detectedEmotion)) {
        consecutiveHeavyMoods += 1;
      } else {
        break;
      }
    }
  }

  const daysSinceLastPost =
    latestTimestamp != null ? Math.floor((nowMs - latestTimestamp) / DAY_MS) : 0;

  // Include current topics when checking for a recurring weekly topic era (prototype-safe Map)
  const mergedCountsMap = new Map<string, number>();
  for (const [topic, count] of Object.entries(weeklyTopicCounts)) {
    if (typeof count === 'number' && Number.isFinite(count)) {
      mergedCountsMap.set(topic, count);
    }
  }
  const uniqueCurrentTopics = Array.from(new Set(currentTopics));
  for (const topic of uniqueCurrentTopics) {
    mergedCountsMap.set(topic, (mergedCountsMap.get(topic) ?? 0) + 1);
  }
  const mergedWeeklyCounts: Record<string, number> = Object.fromEntries(mergedCountsMap);

  let recurringTopic: string | null = null;
  let maxTopicCount = 0;
  for (const topic of uniqueCurrentTopics) {
    if (IMPLICIT_TOPICS.has(topic)) continue;
    const count = mergedCountsMap.get(topic) ?? 0;
    if (count >= 3 && count > maxTopicCount) {
      maxTopicCount = count;
      recurringTopic = topic;
    }
  }

  const triggeredInsights: PatternTrigger[] = [];
  if (consecutiveHeavyMoods >= 3) {
    triggeredInsights.push('comfort_streak_support');
  }
  if (daysSinceLastPost >= 4) {
    triggeredInsights.push('welcome_back');
  }
  if (recurringTopic) {
    triggeredInsights.push('topic_era');
  }
  if (timeOfDay === 'late_night') {
    triggeredInsights.push('late_night_soften');
  }

  return {
    timeOfDay,
    consecutiveHeavyMoods,
    daysSinceLastPost,
    weeklyTopicCounts: mergedWeeklyCounts,
    momentsThisMonth,
    triggeredInsights,
    recurringTopic,
  };
}
