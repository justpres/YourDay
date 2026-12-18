import { afinn165 } from 'afinn-165';
import { CUSTOM_MOOD_LEXICON, MOOD_OPTIONS, NEGATION_WORDS } from '@/constants';
import type { EmotionCategory, LexiconEntry, MoodId, SentimentResult } from '@/types';

const hasOwn = Object.prototype.hasOwnProperty;

const NEGATION_BRIDGE_WORDS: ReadonlySet<string> = new Set([
  'feel',
  'feeling',
  'very',
  'really',
  'so',
  'too',
  'super',
  'that',
  'even',
  'quite',
  'na',
  'naman',
  'pa',
]);

const PHRASE_LEXICON: { phrase: string; words: string[]; entry: LexiconEntry }[] = Object.entries(
  CUSTOM_MOOD_LEXICON,
)
  .filter(([key]) => key.includes(' '))
  .map(([phrase, entry]) => ({
    phrase,
    words: phrase.toLowerCase().split(/\s+/).filter(Boolean),
    entry,
  }))
  .sort((a, b) => b.words.length - a.words.length);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[^a-z0-9'\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function analyzeSentimentAndMood(input: {
  caption: string;
  transcript?: string | null;
  explicitMood?: MoodId | null;
  tags?: string[];
}): SentimentResult {
  const combinedText = [
    input.caption ?? '',
    input.transcript ?? '',
    ...(input.tags ?? []),
  ]
    .join(' ')
    .trim();

  const tokens = tokenize(combinedText);

  let score = 0;
  const matchedKeywords: string[] = [];
  const emotionVotes = new Map<EmotionCategory, number>();

  const voteEmotion = (emotion: EmotionCategory, weight = 1) => {
    emotionVotes.set(emotion, (emotionVotes.get(emotion) ?? 0) + weight);
  };

  for (let i = 0; i < tokens.length; i += 1) {
    const prev1 = i > 0 ? tokens[i - 1] : '';
    const prev2 = i > 1 ? tokens[i - 2] : '';
    const isNegated =
      NEGATION_WORDS.has(prev1) ||
      (NEGATION_BRIDGE_WORDS.has(prev1) && NEGATION_WORDS.has(prev2));
    const mult = isNegated ? -1 : 1;

    // Check multi-word phrases first (enforces word boundaries, negation, and prevents double-counting)
    let matchedPhrase: (typeof PHRASE_LEXICON)[number] | null = null;
    for (const candidate of PHRASE_LEXICON) {
      if (i + candidate.words.length > tokens.length) continue;
      let allMatch = true;
      for (let k = 0; k < candidate.words.length; k += 1) {
        if (tokens[i + k] !== candidate.words[k]) {
          allMatch = false;
          break;
        }
      }
      if (allMatch) {
        matchedPhrase = candidate;
        break;
      }
    }

    if (matchedPhrase) {
      const { phrase, words, entry } = matchedPhrase;
      score += entry.score * mult;
      matchedKeywords.push(phrase);
      if (isNegated && entry.score > 0) {
        voteEmotion('heavy_sad', 1.5);
      } else if (isNegated && entry.score < 0) {
        voteEmotion('peaceful', 1);
      } else {
        voteEmotion(entry.emotion, 2);
      }
      i += words.length - 1;
      continue;
    }

    const token = tokens[i];
    if (hasOwn.call(CUSTOM_MOOD_LEXICON, token)) {
      const custom = CUSTOM_MOOD_LEXICON[token];
      score += custom.score * mult;
      matchedKeywords.push(token);
      if (isNegated && custom.score > 0) {
        voteEmotion('heavy_sad', 1.5);
      } else if (isNegated && custom.score < 0) {
        voteEmotion('peaceful', 1);
      } else {
        voteEmotion(custom.emotion, 1.8);
      }
      continue;
    }

    if (hasOwn.call(afinn165, token)) {
      const afinnScore = afinn165[token];
      if (typeof afinnScore === 'number') {
        score += afinnScore * mult;
        matchedKeywords.push(token);
      }
    }
  }

  if (input.explicitMood) {
    const moodMeta = MOOD_OPTIONS.find((m) => m.id === input.explicitMood);
    if (moodMeta) {
      voteEmotion(moodMeta.emotion, 3);
      if (moodMeta.emotion === 'excited_proud' || moodMeta.emotion === 'peaceful') {
        score += 1.5;
      } else if (
        moodMeta.emotion === 'heavy_sad' ||
        moodMeta.emotion === 'anxious_venting' ||
        moodMeta.emotion === 'tired_burnt_out'
      ) {
        score -= 1.5;
      }
    }
  }

  let detectedEmotion: EmotionCategory = 'neutral';
  let bestWeight = 0;
  for (const [emotion, weight] of emotionVotes.entries()) {
    if (weight > bestWeight) {
      bestWeight = weight;
      detectedEmotion = emotion;
    }
  }

  const safeScore = Number.isFinite(score) ? score : 0;

  if (detectedEmotion === 'neutral') {
    if (safeScore >= 3) detectedEmotion = 'excited_proud';
    else if (safeScore >= 1) detectedEmotion = 'peaceful';
    else if (safeScore <= -3) detectedEmotion = 'heavy_sad';
    else if (safeScore <= -1) detectedEmotion = 'tired_burnt_out';
  }

  const comparative = tokens.length > 0 ? Number((safeScore / tokens.length).toFixed(3)) : 0;
  const clampedEnergy = Math.max(1, Math.min(5, Math.round(3 + safeScore / 3)));

  return {
    score: Number(safeScore.toFixed(2)),
    comparative,
    emotion: detectedEmotion,
    matchedKeywords: Array.from(new Set(matchedKeywords)),
    energyHint: clampedEnergy,
  };
}
