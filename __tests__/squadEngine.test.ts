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
  it('renders offline CC0 DiceBear SVG avatars across all 4 styles without viewboxMask, metadata, or mix-blend-mode', () => {
    const styles: DiceBearStyleId[] = ['notionists', 'open-peeps', 'lorelei', 'thumbs'];
    for (const style of styles) {
      for (const seed of [`seed-${style}`, 'a', 'b', 'c', 'milo-sketch-01', 'test-1']) {
        const svg = renderBotAvatarSvg(style, seed, '#FCE38A');
        expect(svg).toContain('<svg');
        expect(svg).toContain('</svg>');
        expect(svg).not.toContain('viewboxMask');
        expect(svg).not.toContain('<metadata');
        expect(svg).not.toContain('mix-blend-mode');
      }
    }
  });

  it('scores distinct moods, Taglish words, curly quotes, negation, and stays safe on prototype keys', () => {
    const tired = analyzeSentimentAndMood({ caption: 'Super pagod and burnt out today' });
    expect(tired.emotion).toBe('tired_burnt_out');
    expect(tired.score).toBeLessThan(0);

    const notBurntOut = analyzeSentimentAndMood({ caption: 'Finally not burnt out anymore' });
    expect(notBurntOut.score).toBeGreaterThan(0);
    expect(notBurntOut.emotion).toBe('peaceful');

    const proud = analyzeSentimentAndMood({ caption: 'Finished my small win today, so proud!' });
    expect(proud.emotion).toBe('excited_proud');
    expect(proud.score).toBe(8); // finished(2) + small win(3, no double-count of 'win') + proud(3)

    const smallWindow = analyzeSentimentAndMood({ caption: 'Sitting by a small window' });
    expect(smallWindow.matchedKeywords).not.toContain('small win');
    expect(smallWindow.score).toBe(0);

    const negated = analyzeSentimentAndMood({ caption: 'not happy today' });
    expect(negated.score).toBeLessThan(0);

    const curlyNegated = analyzeSentimentAndMood({ caption: 'don\u2019t happy today' });
    expect(curlyNegated.score).toBeLessThan(0);

    // Bridged negation ("not feeling happy", "hindi na pagod")
    const bridgedNegated = analyzeSentimentAndMood({ caption: 'not feeling happy today' });
    expect(bridgedNegated.score).toBeLessThan(0);
    const taglishBridged = analyzeSentimentAndMood({ caption: 'hindi na pagod ngayon' });
    expect(taglishBridged.score).toBeGreaterThan(0);
    expect(taglishBridged.emotion).toBe('peaceful');

    // Regression: Object.prototype keys must never produce NaN or "undefined" emotion
    const protoCaption = analyzeSentimentAndMood({
      caption: 'Fixed a constructor toString valueOf __proto__ bug',
      tags: ['constructor', 'toString'],
    });
    expect(Number.isFinite(protoCaption.score)).toBe(true);
    expect(Number.isFinite(protoCaption.energyHint)).toBe(true);
    expect(protoCaption.emotion).not.toBe('undefined');
  });

  it('extracts offline scene tags with word boundaries and ignores internal mediaUri paths', () => {
    const lateNight = new Date(2026, 11, 7, 2, 15, 0).getTime();
    const res = analyzeLocalScene({
      caption: 'Iced coffee while listening to the rain with my cat',
      weatherLabel: 'rainy',
      timestampMs: lateNight,
    });
    expect(res.tags).toEqual(expect.arrayContaining(['coffee', 'rain', 'cat', 'night']));
    expect(res.source).toBe('local_heuristic');

    const afternoon = new Date(2026, 11, 7, 15, 0, 0).getTime();
    const noFalsePositives = analyzeLocalScene({
      caption: 'Gaming at home, running late for me in great weather during vacation',
      mediaUri: 'media/memo-1765100000000-abc123.jpg',
      timestampMs: afternoon,
    });
    expect(noFalsePositives.tags).not.toContain('selfie');
    expect(noFalsePositives.tags).not.toContain('cat');
    expect(noFalsePositives.tags).not.toContain('rain');
    expect(noFalsePositives.tags).not.toContain('food');
    expect(noFalsePositives.tags).not.toContain('night');
  });

  it('triggers pattern memory cleanly while excluding implicit night, sealed capsules, and expired burn memos', async () => {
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
        visionTags: ['coffee', 'night'],
      }),
    );
    store.insertMemo(
      makeMemo({
        id: 'm2',
        createdAt: baseMs - 4 * dayMs - 3600_000,
        detectedEmotion: 'tired_burnt_out',
        tags: ['coffee'],
        visionTags: ['coffee', 'night'],
      }),
    );
    // Sealed future capsule and expired burn memo must NOT pollute pattern memory
    store.insertMemo(
      makeMemo({
        id: 'sealed-cap',
        createdAt: baseMs - 1 * dayMs,
        isTimeCapsule: true,
        capsuleUnlockAt: baseMs + 10 * dayMs,
        detectedEmotion: 'excited_proud',
        tags: ['secret'],
        visionTags: [],
      }),
    );
    store.insertMemo(
      makeMemo({
        id: 'expired-burn',
        createdAt: baseMs - 2 * dayMs,
        expiresAt: baseMs - dayMs,
        isBurnMode: true,
        detectedEmotion: 'excited_proud',
        tags: ['vent'],
        visionTags: [],
      }),
    );

    const pattern = await analyzeUserPatterns(store, {
      nowMs: baseMs,
      currentEmotion: 'anxious_venting',
      currentTopics: ['coffee', 'night', 'constructor'],
    });

    expect(pattern.timeOfDay).toBe('late_night');
    expect(pattern.consecutiveHeavyMoods).toBe(3);
    expect(pattern.daysSinceLastPost).toBeGreaterThanOrEqual(4);
    expect(pattern.recurringTopic).toBe('coffee');
    expect(pattern.weeklyTopicCounts.constructor).toBe(1);
    expect(pattern.triggeredInsights).toEqual(
      expect.arrayContaining([
        'comfort_streak_support',
        'welcome_back',
        'topic_era',
        'late_night_soften',
      ]),
    );

    // Implicit 'night' alone should not become recurringTopic
    const nightOnly = await analyzeUserPatterns(store, {
      nowMs: baseMs,
      currentEmotion: 'peaceful',
      currentTopics: ['night'],
    });
    expect(nightOnly.recurringTopic).toBeNull();
    expect(nightOnly.triggeredInsights).not.toContain('topic_era');
  });

  it('excludes wrong-emotion templates and softens hype_squad on comfort streaks', async () => {
    const store = new InMemoryYourDayStore();
    const nowMs = new Date(2026, 11, 7, 15, 0, 0).getTime();
    const calmPattern = await analyzeUserPatterns(store, {
      nowMs,
      currentEmotion: 'excited_proud',
      currentTopics: [],
    });

    // Mark generic minimalist template as recently used; Pip must NOT fall back to sad/tired templates on a happy memo
    store.recordTemplateUsage('bot-pip', 'min-04', nowMs - 1000);
    const happyMemo = makeMemo({
      id: 'happy-1',
      createdAt: nowMs,
      squadVibe: 'quiet_comfort',
      detectedEmotion: 'excited_proud',
      mood: 'proud',
      tags: [],
      visionTags: [],
    });
    const pipOnly = DEFAULT_SQUAD_BOTS.filter((b) => b.id === 'bot-pip');
    const pipReactions = generateSquadReactions(happyMemo, pipOnly, calmPattern, {
      getRecentTemplateIds: (botId) => store.getRecentTemplateIds(botId, 12),
      randomFn: () => 0.1,
    });
    expect(pipReactions[0]?.templateId).not.toBe('min-01');
    expect(pipReactions[0]?.templateId).not.toBe('min-02');

    // Comfort streak softens hype_squad into quiet_comfort
    const comfortPattern = {
      ...calmPattern,
      consecutiveHeavyMoods: 3,
      triggeredInsights: ['comfort_streak_support' as const],
    };
    const heavyMemo = makeMemo({
      id: 'heavy-1',
      createdAt: nowMs,
      squadVibe: 'hype_squad',
      detectedEmotion: 'heavy_sad',
      tags: [],
      visionTags: [],
    });
    const softened = generateSquadReactions(heavyMemo, DEFAULT_SQUAD_BOTS, comfortPattern, {
      getRecentTemplateIds: () => [],
      randomFn: () => 0.1,
    });
    const usedIds = softened.map((r) => r.templateId).filter(Boolean) as string[];
    expect(usedIds.length).toBeGreaterThan(0);
    expect(usedIds.every((id) => id.startsWith('qc-') || id.startsWith('min-'))).toBe(true);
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

  it('prevents language bleed across Soft English, Taglish, and Minimalist bots and gives top-affinity bot quick first view', async () => {
    const store = new InMemoryYourDayStore();
    const nowMs = new Date(2026, 11, 7, 15, 0, 0).getTime();
    const pattern = await analyzeUserPatterns(store, {
      nowMs,
      currentEmotion: 'tired_burnt_out',
      currentTopics: ['plant'],
    });

    // Exhaust qc-en-01 so a Soft English bot must NOT bleed into Taglish qc-tg-01 or Minimalist min-01
    store.recordTemplateUsage('bot-milo', 'qc-en-01', nowMs - 1000);
    const tiredMemo = makeMemo({
      id: 'tired-1',
      createdAt: nowMs,
      squadVibe: 'quiet_comfort',
      detectedEmotion: 'tired_burnt_out',
      tags: ['plant'],
      visionTags: ['plant'],
    });

    const miloOnly = DEFAULT_SQUAD_BOTS.filter((b) => b.id === 'bot-milo');
    const miloRx = generateSquadReactions(tiredMemo, miloOnly, pattern, {
      getRecentTemplateIds: (botId) => store.getRecentTemplateIds(botId, 12),
      randomFn: () => 0.1,
    });
    expect(miloRx[0]?.templateId).toMatch(/^qc-en-/);

    // Minimalist bot (Pip) prefers minimalist templates and never bleeds into Taglish
    const pipOnly = DEFAULT_SQUAD_BOTS.filter((b) => b.id === 'bot-pip');
    const pipRx = generateSquadReactions(tiredMemo, pipOnly, pattern, {
      getRecentTemplateIds: () => [],
      randomFn: () => 0.1,
    });
    expect(pipRx[0]?.templateId).toMatch(/^min-/);

    // Taglish bot prefers Taglish templates over English ones
    const taglishBot = { ...DEFAULT_SQUAD_BOTS[0], id: 'bot-tg', languageVibe: 'taglish' as const };
    const tgRx = generateSquadReactions(tiredMemo, [taglishBot], pattern, {
      getRecentTemplateIds: () => [],
      randomFn: () => 0.1,
    });
    expect(tgRx[0]?.templateId).toMatch(/^qc-tg-/);

    // Top-affinity bot (Pip for quiet_comfort + plant) should get capped <= 12s first view
    const allRx = generateSquadReactions(tiredMemo, DEFAULT_SQUAD_BOTS, pattern, {
      getRecentTemplateIds: () => [],
      randomFn: () => 0.99,
    });
    const pipEntry = allRx.find((r) => r.botId === 'bot-pip');
    expect(pipEntry).toBeDefined();
    expect((pipEntry!.viewedAt - tiredMemo.createdAt) / 1000).toBeLessThanOrEqual(12);
  });
});
