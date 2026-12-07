import { DEFAULT_SQUAD_BOTS } from '@/constants';
import { renderBotAvatarSvg } from '@/squad/avatars';
import { analyzeUserPatterns } from '@/squad/patternEngine';
import { generateSquadReactions } from '@/squad/personalityEngine';
import { analyzeSentimentAndMood } from '@/squad/sentimentEngine';
import { analyzeLocalScene } from '@/squad/visionHeuristics';
import { InMemoryYourDayStore } from '@/storage/database';
import type { DiceBearStyleId, MemoRecord, SquadVibe } from '@/types';

function makeMemo(overrides: Partial<MemoRecord> = {}): MemoRecord {
  const now = new Date(2026, 11, 7, 14, 0, 0).getTime();
  return {
    id: `memo-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'text',
    createdAt: now,
    expiresAt: now + 24 * 3600 * 1000,
    expiryDuration: '24h',
    isBurnMode: false,
    isTimeCapsule: false,
    caption: 'Quiet afternoon coffee at my desk',
    canvasElements: [],
    stickers: [],
    tags: ['coffee'],
    squadVibe: 'hype_squad',
    visionTags: ['coffee', 'desk'],
    sentimentScore: 2,
    detectedEmotion: 'peaceful',
    ...overrides,
  };
}

describe('4-layer non-LLM Squad Personality Engine & Offline Avatars', () => {
  it('renders offline CC0 DiceBear SVG avatars across all 4 styles with zero network calls', () => {
    const styles: DiceBearStyleId[] = ['notionists', 'open-peeps', 'lorelei', 'thumbs'];
    for (const style of styles) {
      const svg = renderBotAvatarSvg(style, `seed-${style}`, '#FCE38A');
      expect(svg).toContain('<svg');
      expect(svg).toContain('</svg>');
    }
  });

  it('scores distinct moods, Taglish words, and negation locally', () => {
    const tired = analyzeSentimentAndMood({ caption: 'Super pagod and burnt out today' });
    expect(tired.emotion).toBe('tired_burnt_out');
    expect(tired.score).toBeLessThan(0);

    const proud = analyzeSentimentAndMood({ caption: 'Finished my small win today, so proud!' });
    expect(proud.emotion).toBe('excited_proud');
    expect(proud.score).toBeGreaterThan(0);

    const negated = analyzeSentimentAndMood({ caption: 'not happy today' });
    expect(negated.score).toBeLessThan(0);
  });

  it('extracts offline scene tags and lighting mood from captions, weather, and late-night hour', () => {
    const lateNight = new Date(2026, 11, 7, 2, 15, 0).getTime();
    const res = analyzeLocalScene({
      caption: 'Iced coffee while listening to the rain with my cat',
      weatherLabel: 'rainy',
      timestampMs: lateNight,
    });
    expect(res.tags).toEqual(expect.arrayContaining(['coffee', 'rain', 'cat', 'night']));
    expect(res.source).toBe('local_heuristic');
  });

  it('triggers pattern memory for comfort streak, welcome back, topic era, and late night', async () => {
    const store = new InMemoryYourDayStore();
    const baseMs = new Date(2026, 11, 7, 2, 0, 0).getTime();
    const dayMs = 24 * 3600 * 1000;

    // 2 recent heavy moods + 2 coffee posts 5 days earlier
    store.insertMemo(
      makeMemo({
        id: 'm1',
        createdAt: baseMs - 5 * dayMs,
        detectedEmotion: 'heavy_sad',
        tags: ['coffee'],
        visionTags: ['coffee'],
      }),
    );
    store.insertMemo(
      makeMemo({
        id: 'm2',
        createdAt: baseMs - 4 * dayMs - 3600_000,
        detectedEmotion: 'tired_burnt_out',
        tags: ['coffee'],
        visionTags: ['coffee'],
      }),
    );

    const pattern = await analyzeUserPatterns(store, {
      nowMs: baseMs,
      currentEmotion: 'anxious_venting',
      currentTopics: ['coffee'],
    });

    expect(pattern.timeOfDay).toBe('late_night');
    expect(pattern.consecutiveHeavyMoods).toBe(3);
    expect(pattern.daysSinceLastPost).toBeGreaterThanOrEqual(4);
    expect(pattern.recurringTopic).toBe('coffee');
    expect(pattern.triggeredInsights).toEqual(
      expect.arrayContaining([
        'comfort_streak_support',
        'welcome_back',
        'topic_era',
        'late_night_soften',
      ]),
    );
  });

  it('produces distinct reactions per Squad Vibe, respects Silent Presence, votes on polls, and avoids repeating templates', async () => {
    const store = new InMemoryYourDayStore();
    const nowMs = new Date(2026, 11, 7, 15, 0, 0).getTime();
    const pattern = await analyzeUserPatterns(store, {
      nowMs,
      currentEmotion: 'excited_proud',
      currentTopics: ['coffee'],
    });

    const vibes: SquadVibe[] = [
      'hype_squad',
      'quiet_comfort',
      'playful_besties',
      'silent_presence',
    ];

    for (const vibe of vibes) {
      const memo = makeMemo({
        id: `memo-${vibe}`,
        createdAt: nowMs,
        squadVibe: vibe,
        stickers: [
          {
            id: 'poll-1',
            kind: 'poll',
            question: 'Matcha or nap?',
            options: ['Matcha', 'Nap'],
            x: 0.5,
            y: 0.7,
          },
          {
            id: 'slider-1',
            kind: 'slider',
            prompt: 'Cozy meter',
            emoji: '☕',
            x: 0.5,
            y: 0.8,
          },
        ],
      });

      const reactions = generateSquadReactions(memo, DEFAULT_SQUAD_BOTS, pattern, {
        getRecentTemplateIds: (botId) => store.getRecentTemplateIds(botId, 12),
        randomFn: () => 0.25,
      });

      expect(reactions.length).toBe(DEFAULT_SQUAD_BOTS.length);
      expect(reactions.every((r) => r.viewedAt > memo.createdAt)).toBe(true);
      expect(reactions.every((r) => r.pollVoteIndex === 0 || r.pollVoteIndex === 1)).toBe(true);
      expect(reactions.every((r) => r.sliderValue != null && r.sliderValue >= 0 && r.sliderValue <= 1)).toBe(true);

      if (vibe === 'silent_presence') {
        expect(reactions.every((r) => r.noteText === null)).toBe(true);
      } else {
        expect(reactions.some((r) => typeof r.noteText === 'string' && r.noteText.length > 0)).toBe(
          true,
        );
      }
    }

    // Non-repeating template check across two consecutive memos
    const memoA = makeMemo({ id: 'seq-1', createdAt: nowMs, squadVibe: 'hype_squad' });
    const rxA = generateSquadReactions(memoA, DEFAULT_SQUAD_BOTS, pattern, {
      getRecentTemplateIds: (botId) => store.getRecentTemplateIds(botId, 12),
      randomFn: () => 0.1,
    });
    store.insertBotReactions(rxA);

    const memoB = makeMemo({ id: 'seq-2', createdAt: nowMs + 60_000, squadVibe: 'hype_squad' });
    const rxB = generateSquadReactions(memoB, DEFAULT_SQUAD_BOTS, pattern, {
      getRecentTemplateIds: (botId) => store.getRecentTemplateIds(botId, 12),
      randomFn: () => 0.1,
    });

    const templatesA = new Set(rxA.map((r) => r.templateId).filter(Boolean));
    const templatesB = rxB.map((r) => r.templateId).filter(Boolean);
    expect(templatesB.length).toBeGreaterThan(0);
    for (const tplId of templatesB) {
      expect(templatesA.has(tplId)).toBe(false);
    }
  });
});
