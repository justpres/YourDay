import { afinn165 } from 'afinn-165';
import { CUSTOM_MOOD_LEXICON, MOOD_OPTIONS, NEGATION_WORDS } from '@/constants';
import type { EmotionCategory, MoodId, SentimentResult } from '@/types';

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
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

  const lowerText = combinedText.toLowerCase();
  const tokens = tokenize(combinedText);

  let score = 0;
  const matchedKeywords: string[] = [];
  const emotionVotes: Partial<Record<EmotionCategory, number>> = {};

  const voteEmotion = (emotion: EmotionCategory, weight = 1) => {
    emotionVotes[emotion] = (emotionVotes[emotion] ?? 0) + weight;
  };

  // Multi-word phrases in CUSTOM_MOOD_LEXICON
  for (const [phrase, entry] of Object.entries(CUSTOM_MOOD_LEXICON)) {
    if (phrase.includes(' ') && lowerText.includes(phrase)) {
      score += entry.score;
      matchedKeywords.push(phrase);
      voteEmotion(entry.emotion, 2);
    }
  }

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const prev = i > 0 ? tokens[i - 1] : '';
    const isNegated = NEGATION_WORDS.has(prev);
    const mult = isNegated ? -1 : 1;

    const custom = CUSTOM_MOOD_LEXICON[token];
    if (custom) {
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

    const afinnScore = afinn165[token];
    if (typeof afinnScore === 'number') {
      score += afinnScore * mult;
      matchedKeywords.push(token);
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
  for (const [emotion, weight] of Object.entries(emotionVotes) as [EmotionCategory, number][]) {
    if (weight > bestWeight) {
      bestWeight = weight;
      detectedEmotion = emotion;
    }
  }

  if (detectedEmotion === 'neutral') {
    if (score >= 3) detectedEmotion = 'excited_proud';
    else if (score >= 1) detectedEmotion = 'peaceful';
    else if (score <= -3) detectedEmotion = 'heavy_sad';
    else if (score <= -1) detectedEmotion = 'tired_burnt_out';
  }

  const comparative = tokens.length > 0 ? Number((score / tokens.length).toFixed(3)) : 0;
  const clampedEnergy = Math.max(1, Math.min(5, Math.round(3 + score / 3)));

  return {
    score: Number(score.toFixed(2)),
    comparative,
    emotion: detectedEmotion,
    matchedKeywords: Array.from(new Set(matchedKeywords)),
    energyHint: clampedEnergy,
  };
}
