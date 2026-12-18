import { CANONICAL_VISION_TAGS, WEATHER_CHIPS } from '@/constants';
import type { CanonicalVisionTag, VisionAnalysisResult } from '@/types';

const SCENE_KEYWORDS: Record<CanonicalVisionTag, string[]> = {
  coffee: ['coffee', 'kape', 'matcha', 'latte', 'espresso', 'cafe', 'iced', 'tea', 'boba', 'brew'],
  food: ['food', 'lunch', 'dinner', 'breakfast', 'snack', 'ramen', 'pasta', 'cake', 'meal', 'eat', 'kain', 'pizza', 'sushi'],
  cat: ['cat', 'kitty', 'kitten', 'ming', 'meow', 'feline'],
  dog: ['dog', 'puppy', 'doggo', 'pup', 'woof', 'aso'],
  sky: ['sky', 'clouds', 'cloud', 'blue sky', 'moon', 'stars'],
  sunset: ['sunset', 'sunrise', 'golden hour', 'dusk', 'horizon', 'twilight'],
  rain: ['rain', 'rainy', 'drizzle', 'storm', 'ulan', 'umbrella', 'puddle'],
  desk: ['desk', 'laptop', 'work', 'study', 'coding', 'notebook', 'journal', 'notes', 'office', 'homework'],
  plant: ['plant', 'flower', 'leaf', 'garden', 'tree', 'park', 'green', 'bloom'],
  outdoor: ['walk', 'beach', 'street', 'sunny', 'breeze', 'outside', 'hike', 'commute', 'park'],
  selfie: ['selfie', 'fit check', 'outfit', 'ootd', 'mirror', 'portrait', 'smile'],
  night: ['night', 'midnight', '2am', '3am', 'late night', 'staying up late', 'dark', 'lamp', 'bed', 'moonlight'],
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const SCENE_KEYWORD_PATTERNS: Record<CanonicalVisionTag, RegExp[]> = Object.fromEntries(
  CANONICAL_VISION_TAGS.map((tag) => [
    tag,
    SCENE_KEYWORDS[tag].map((kw) => new RegExp(`\\b${escapeRegExp(kw)}\\b`, 'i')),
  ]),
) as Record<CanonicalVisionTag, RegExp[]>;

function getColorInfo(
  tags: CanonicalVisionTag[],
  cardBackground: string | null | undefined,
  hour: number,
): Pick<VisionAnalysisResult, 'dominantColor' | 'brightness' | 'warmth' | 'accentTint'> {
  if (cardBackground && /^#[0-9a-fA-F]{6}$/.test(cardBackground)) {
    const r = parseInt(cardBackground.slice(1, 3), 16);
    const g = parseInt(cardBackground.slice(3, 5), 16);
    const b = parseInt(cardBackground.slice(5, 7), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const brightness = lum < 0.35 ? 'dark' : lum < 0.72 ? 'dim' : 'bright';
    const warmth = r - b > 18 ? 'warm' : b - r > 18 ? 'cool' : 'neutral';
    return {
      dominantColor: cardBackground,
      brightness,
      warmth,
      accentTint: cardBackground,
    };
  }

  if (tags.includes('sunset')) {
    return { dominantColor: '#F3B88C', brightness: 'dim', warmth: 'warm', accentTint: '#FCE38A' };
  }
  if (tags.includes('rain') || tags.includes('sky')) {
    return { dominantColor: '#AFC8DC', brightness: 'dim', warmth: 'cool', accentTint: '#D6ECFA' };
  }
  if (tags.includes('plant')) {
    return { dominantColor: '#B5D6B2', brightness: 'bright', warmth: 'neutral', accentTint: '#D9F2D0' };
  }
  if (tags.includes('coffee') || tags.includes('food')) {
    return { dominantColor: '#D6B898', brightness: 'dim', warmth: 'warm', accentTint: '#FCE38A' };
  }
  if (tags.includes('night') || hour >= 22 || hour < 5) {
    return { dominantColor: '#2B2A28', brightness: 'dark', warmth: 'warm', accentTint: '#4A4128' };
  }
  return { dominantColor: '#F4EFE6', brightness: 'bright', warmth: 'warm', accentTint: '#FCE38A' };
}

export function analyzeLocalScene(input: {
  caption?: string;
  tags?: string[];
  weatherLabel?: string | null;
  mediaUri?: string | null;
  cardBackground?: string | null;
  timestampMs?: number;
}): VisionAnalysisResult {
  const nowMs = input.timestampMs ?? Date.now();
  const hour = new Date(nowMs).getHours();

  const haystack = [
    input.caption ?? '',
    ...(input.tags ?? []),
    input.weatherLabel ?? '',
  ]
    .join(' ')
    .toLowerCase();

  const detected = new Set<CanonicalVisionTag>();

  for (const tag of CANONICAL_VISION_TAGS) {
    const patterns = SCENE_KEYWORD_PATTERNS[tag];
    if (patterns.some((re) => re.test(haystack))) {
      detected.add(tag);
    }
  }

  if (input.weatherLabel) {
    const chip = WEATHER_CHIPS.find(
      (c) =>
        c.id === input.weatherLabel ||
        c.label.toLowerCase() === input.weatherLabel?.toLowerCase(),
    );
    if (chip?.tagHint) {
      detected.add(chip.tagHint);
    }
  }

  if (hour >= 22 || hour < 5) {
    detected.add('night');
  }

  const tagsList = Array.from(detected);
  const colorInfo = getColorInfo(tagsList, input.cardBackground, hour);

  return {
    tags: tagsList,
    ...colorInfo,
    source: 'local_heuristic',
  };
}
