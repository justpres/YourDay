import type {
  BotReaction,
  MemoRecord,
  PatternContext,
  SquadBot,
  SquadVibe,
} from '@/types';
import { DIALOGUE_TEMPLATES, PROMPT_BOX_REPLIES, type DialogueTemplate } from './dialogueTemplates';

export interface SquadEngineDeps {
  getRecentTemplateIds: (botId?: string, limit?: number) => string[];
  randomFn?: () => number;
}

const SILENT_EMOJIS = ['🤍', '♡', '🌿', '🌙'];

function pickWeightedEmoji(
  bot: SquadBot,
  vibe: SquadVibe,
  pattern: PatternContext,
  rand: () => number,
): string {
  if (vibe === 'silent_presence') {
    return SILENT_EMOJIS[Math.floor(rand() * SILENT_EMOJIS.length) % SILENT_EMOJIS.length];
  }

  const entries = Object.entries(bot.emojiWeights);
  if (entries.length === 0) {
    return pattern.timeOfDay === 'late_night' ? '🌙' : '🤍';
  }

  const adjusted = entries.map(([emoji, weight]) => {
    let w = Math.max(0.5, weight);
    if (pattern.timeOfDay === 'late_night' && (emoji === '🌙' || emoji === '🤍')) {
      w *= 1.8;
    }
    if (vibe === 'quiet_comfort' && (emoji === '🫂' || emoji === '🤍' || emoji === '♡')) {
      w *= 1.8;
    }
    return { emoji, w };
  });

  const total = adjusted.reduce((acc, item) => acc + item.w, 0);
  let target = rand() * total;
  for (const item of adjusted) {
    target -= item.w;
    if (target <= 0) return item.emoji;
  }
  return adjusted[0].emoji;
}

function isBotInActiveWindow(bot: SquadBot, hour: number): boolean {
  if (!bot.activeWindowHours) return true;
  const [start, end] = bot.activeWindowHours;
  if (start <= end) {
    return hour >= start && hour <= end;
  }
  // Wraps midnight (e.g. [20, 4])
  return hour >= start || hour <= end;
}

function scoreTemplate(
  template: DialogueTemplate,
  memo: MemoRecord,
  bot: SquadBot,
  effectiveVibe: Exclude<SquadVibe, 'silent_presence'>,
  pattern: PatternContext,
): number {
  let score = 1;
  if (template.vibe === effectiveVibe) score += 8;
  else return -1;

  if (template.language === bot.languageVibe) {
    score += 12;
  } else if (template.language === 'soft_english') {
    score += 1;
  } else {
    // Prevent Taglish or Minimalist phrasing from leaking into bots set to a different tone
    return -1;
  }

  if (template.pattern) {
    if (pattern.triggeredInsights.includes(template.pattern)) {
      score += 10;
    } else {
      return -1;
    }
  }

  if (template.sceneTag) {
    const allTopics = new Set([...memo.visionTags, ...memo.tags]);
    if (allTopics.has(template.sceneTag)) {
      score += 7;
    } else {
      return -1;
    }
  }

  if (template.emotion) {
    if (template.emotion === memo.detectedEmotion) {
      score += 6;
    } else {
      return -1;
    }
  }

  return score;
}

function pickNonRepeatingTemplate(
  memo: MemoRecord,
  bot: SquadBot,
  effectiveVibe: Exclude<SquadVibe, 'silent_presence'>,
  pattern: PatternContext,
  recentTemplateIds: Set<string>,
  usedInThisMemo: Set<string>,
  rand: () => number,
): DialogueTemplate | null {
  const scored = DIALOGUE_TEMPLATES.map((tpl) => ({
    tpl,
    score: scoreTemplate(tpl, memo, bot, effectiveVibe, pattern),
  }))
    .filter((entry) => entry.score > 0 && !usedInThisMemo.has(entry.tpl.id))
    .sort((a, b) => b.score - a.score);

  const fresh = scored.filter((entry) => !recentTemplateIds.has(entry.tpl.id));
  const pool = fresh.length > 0 ? fresh : scored;
  if (pool.length === 0) return null;

  const topScore = pool[0].score;
  const topCandidates = pool.filter((entry) => entry.score >= topScore - 2);
  const chosen = topCandidates[Math.floor(rand() * topCandidates.length) % topCandidates.length];
  return chosen.tpl;
}

function interpolateTemplate(text: string, pattern: PatternContext): string {
  return text.replace(/\{topic\}/g, pattern.recurringTopic ?? 'favorite');
}

export function generateSquadReactions(
  memo: MemoRecord,
  bots: SquadBot[],
  pattern: PatternContext,
  deps: SquadEngineDeps,
): BotReaction[] {
  const rand = deps.randomFn ?? Math.random;
  const activeBots = bots.filter((b) => b.isActive);
  if (activeBots.length === 0) return [];

  const postHour = new Date(memo.createdAt).getHours();

  // Soften vibe automatically if comfort_streak_support triggers on heavy moods unless silent
  const effectiveVibe: SquadVibe =
    memo.squadVibe === 'silent_presence'
      ? 'silent_presence'
      : pattern.triggeredInsights.includes('comfort_streak_support') &&
          (memo.squadVibe === 'playful_besties' || memo.squadVibe === 'hype_squad')
        ? 'quiet_comfort'
        : memo.squadVibe;

  // Pick 1-3 bots who leave a written note (never all bots at once unless <= 2 bots)
  const noteCap = effectiveVibe === 'silent_presence' ? 0 : Math.min(2, activeBots.length);

  // Rank bots by affinity to this memo's topics, vibe, and time window
  const rankedBots = [...activeBots].sort((a, b) => {
    const scoreBot = (bot: SquadBot) => {
      let s = 0;
      if (bot.vibeAffinity === effectiveVibe) s += 4;
      if (isBotInActiveWindow(bot, postHour)) s += 2;
      const memoTopics = new Set([
        ...memo.tags,
        ...memo.visionTags,
        memo.detectedEmotion,
        ...(memo.mood ? [memo.mood] : []),
      ]);
      for (const fav of bot.favoriteTags) {
        if (memoTopics.has(fav)) s += 3;
      }
      return s;
    };
    return scoreBot(b) - scoreBot(a);
  });

  const noteWriterIds = new Set(rankedBots.slice(0, noteCap).map((b) => b.id));
  const firstViewerId = rankedBots[0]?.id ?? activeBots[0]?.id;
  const usedInThisMemo = new Set<string>();

  const pollSticker = memo.stickers.find((s) => s.kind === 'poll');
  const sliderSticker = memo.stickers.find((s) => s.kind === 'slider');
  const promptSticker = memo.stickers.find((s) => s.kind === 'prompt_box');

  const reactions: BotReaction[] = activeBots.map((bot) => {
    const [minSec, maxSec] = bot.delayRangeSec;
    const span = Math.max(1, maxSec - minSec);
    // Keep top-affinity viewer quick so checking right after posting feels alive
    const windowMultiplier = isBotInActiveWindow(bot, postHour) ? 1 : 1.35;
    const rawDelaySec = Math.max(1, Math.round((minSec + rand() * span) * windowMultiplier));
    const delaySec =
      bot.id === firstViewerId ? Math.max(1, Math.min(rawDelaySec, 12)) : rawDelaySec;
    const viewedAt = memo.createdAt + delaySec * 1000;

    const emoji = pickWeightedEmoji(bot, effectiveVibe, pattern, rand);

    let noteText: string | null = null;
    let templateId: string | null = null;

    if (effectiveVibe !== 'silent_presence' && noteWriterIds.has(bot.id)) {
      const recentIds = new Set([
        ...deps.getRecentTemplateIds(bot.id, 12),
        ...deps.getRecentTemplateIds(undefined, 12),
      ]);
      const tpl = pickNonRepeatingTemplate(
        memo,
        bot,
        effectiveVibe,
        pattern,
        recentIds,
        usedInThisMemo,
        rand,
      );
      if (tpl) {
        templateId = tpl.id;
        usedInThisMemo.add(tpl.id);
        noteText = interpolateTemplate(tpl.text, pattern);
      }
    }

    let pollVoteIndex: number | null = null;
    if (pollSticker && pollSticker.kind === 'poll') {
      const optionCount = pollSticker.options.length;
      if (optionCount > 0) {
        const rawBias = bot.sortOrder + Math.floor(rand() * optionCount);
        pollVoteIndex = ((rawBias % optionCount) + optionCount) % optionCount;
      }
    }

    let sliderValue: number | null = null;
    if (sliderSticker && sliderSticker.kind === 'slider') {
      const base =
        effectiveVibe === 'hype_squad'
          ? 0.78
          : effectiveVibe === 'quiet_comfort'
            ? 0.65
            : 0.55;
      sliderValue = Number(Math.max(0.15, Math.min(1, base + (rand() - 0.35) * 0.3)).toFixed(2));
    }

    let promptReply: string | null = null;
    if (
      promptSticker &&
      effectiveVibe !== 'silent_presence' &&
      noteWriterIds.has(bot.id)
    ) {
      const replies = PROMPT_BOX_REPLIES[effectiveVibe];
      promptReply = replies[Math.floor(rand() * replies.length) % replies.length];
    }

    return {
      id: `rx-${memo.id}-${bot.id}`,
      memoId: memo.id,
      botId: bot.id,
      viewedAt,
      emoji,
      noteText,
      templateId,
      pollVoteIndex,
      sliderValue,
      promptReply,
    };
  });

  return reactions.sort((a, b) => a.viewedAt - b.viewedAt);
}
