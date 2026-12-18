import type {
  AppSettings,
  BookCoverIconId,
  CanonicalVisionTag,
  DailyPromptSeed,
  DiaryBook,
  ExpiryDuration,
  LanguageVibeMeta,
  LexiconEntry,
  MoodOptionMeta,
  PaperStyle,
  SquadBot,
  SquadVibeMeta,
  WeatherChipMeta,
} from '../types';

export const CANONICAL_VISION_TAGS: readonly CanonicalVisionTag[] = [
  'coffee',
  'food',
  'cat',
  'dog',
  'sky',
  'sunset',
  'rain',
  'desk',
  'plant',
  'outdoor',
  'selfie',
  'night',
] as const;

export const EXPIRY_DURATIONS_MS: Record<ExpiryDuration, number> = {
  '12h': 12 * 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '48h': 48 * 60 * 60 * 1000,
};

export const EXPIRY_OPTIONS: readonly { id: ExpiryDuration; label: string; description: string }[] = [
  { id: '12h', label: '12 hours', description: 'Half-day quiet ring' },
  { id: '24h', label: '24 hours', description: 'Classic MyDay page' },
  { id: '48h', label: '48 hours', description: 'Slow weekend pace' },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  themeMode: 'day_paper',
  paperStyle: 'classic_ruled',
  defaultExpiry: '24h',
  defaultSquadVibe: 'quiet_comfort',
  biometricEnabled: false,
  pinEnabled: false,
  blurOnBackground: true,
  discreetMode: false,
  capsuleAlertsEnabled: true,
  wrappedAlertsEnabled: false,
  ambientSound: 'off',
  dailyPromptEnabled: true,
  gentleReminderHour: null,
  lastDismissedPromptDate: null,
  defaultAvatarStyle: 'notionists',
  bookshelfView: 'covers',
};

export const PAPER_STYLE_OPTIONS: readonly {
  id: PaperStyle;
  label: string;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: 'classic_ruled',
    label: 'Classic Ruled',
    shortLabel: 'Classic Ruled',
    description: 'Faint blue lines with a soft rose margin rule',
  },
  {
    id: 'dot_grid',
    label: 'Dot Grid',
    shortLabel: 'Dot Grid',
    description: 'Clean bullet-journal dot matrix',
  },
  {
    id: 'blank_sketchbook',
    label: 'Blank Sketchbook',
    shortLabel: 'Blank',
    description: 'Unlined warm paper canvas',
  },
];

export const BOOK_COVER_ICONS: readonly { id: BookCoverIconId; label: string }[] = [
  { id: 'book', label: 'Journal' },
  { id: 'feather', label: 'Writing' },
  { id: 'leaf', label: 'Calm' },
  { id: 'moon', label: 'Night' },
  { id: 'sun', label: 'Day' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'heart', label: 'Heart' },
  { id: 'star', label: 'Wins' },
  { id: 'compass', label: 'Travel' },
];

export const DEFAULT_DIARY_BOOK: DiaryBook = {
  id: 'book-daily-diary',
  title: 'My Daily Diary',
  description: 'A quiet private book for longer thoughts, reflections, and everyday stories.',
  coverColor: '#C96B4B',
  coverIcon: 'book',
  paperStyle: 'classic_ruled',
  isDefault: true,
  createdAt: 1735689600000,
  updatedAt: 1735689600000,
  sortOrder: 0,
};

export const DEFAULT_SQUAD_BOTS: SquadBot[] = [
  {
    id: 'bot-milo',
    name: 'Milo',
    bio: 'Fast warm cheerleader who celebrates tiny wins, coffee runs, and desk progress.',
    avatarStyle: 'notionists',
    avatarSeed: 'milo-sketch-01',
    avatarBgColor: '#FCE38A',
    isActive: true,
    isCustom: false,
    languageVibe: 'soft_english',
    delayRangeSec: [8, 22],
    activeWindowHours: null,
    favoriteTags: ['coffee', 'food', 'desk', 'proud', 'excited_proud'],
    emojiWeights: {
      '☕': 4,
      '✨': 4,
      '🎉': 3,
      '💛': 4,
      '👏': 2,
    },
    vibeAffinity: 'hype_squad',
    sortOrder: 0,
  },
  {
    id: 'bot-luna',
    name: 'Luna',
    bio: 'Night owl & gentle poet who shows up softly for late-night thoughts, rain, and skies.',
    avatarStyle: 'lorelei',
    avatarSeed: 'luna-night-02',
    avatarBgColor: '#D6ECFA',
    isActive: true,
    isCustom: false,
    languageVibe: 'soft_english',
    delayRangeSec: [20, 55],
    activeWindowHours: [20, 4],
    favoriteTags: ['sky', 'sunset', 'rain', 'night'],
    emojiWeights: {
      '🌙': 5,
      '☁️': 3,
      '🤍': 4,
      '🌧️': 3,
      '✨': 2,
    },
    vibeAffinity: 'quiet_comfort',
    sortOrder: 1,
  },
  {
    id: 'bot-boba',
    name: 'Boba',
    bio: 'Playful foodie & pet enthusiast who loves snack breaks, cats, dogs, and silly chaos.',
    avatarStyle: 'thumbs',
    avatarSeed: 'boba-buddy-03',
    avatarBgColor: '#FADADD',
    isActive: true,
    isCustom: false,
    languageVibe: 'soft_english',
    delayRangeSec: [15, 45],
    activeWindowHours: null,
    favoriteTags: ['food', 'coffee', 'cat', 'dog', 'silly'],
    emojiWeights: {
      '🧋': 4,
      '👀': 4,
      '🫶': 3,
      '🐾': 3,
      '😂': 2,
    },
    vibeAffinity: 'playful_besties',
    sortOrder: 2,
  },
  {
    id: 'bot-pip',
    name: 'Pip',
    bio: 'Quiet comfort listener who sits calmly beside heavy days, plants, and rainy afternoons.',
    avatarStyle: 'open-peeps',
    avatarSeed: 'pip-calm-04',
    avatarBgColor: '#D9F2D0',
    isActive: true,
    isCustom: false,
    languageVibe: 'minimalist',
    delayRangeSec: [30, 75],
    activeWindowHours: null,
    favoriteTags: ['plant', 'peaceful', 'rain', 'heavy_sad'],
    emojiWeights: {
      '🫂': 5,
      '🤍': 5,
      '🌿': 3,
      '♡': 4,
    },
    vibeAffinity: 'quiet_comfort',
    sortOrder: 3,
  },
];

export const SQUAD_VIBES: SquadVibeMeta[] = [
  {
    id: 'hype_squad',
    label: 'Hype Squad',
    subtitle: 'Warm cheerleading for small wins, outfits, and good meals',
    emoji: '✨',
  },
  {
    id: 'quiet_comfort',
    label: 'Quiet Comfort',
    subtitle: 'Gentle empathy with zero toxic positivity or unsolicited advice',
    emoji: '🫂',
  },
  {
    id: 'playful_besties',
    label: 'Playful Besties',
    subtitle: 'Lighthearted teasing, snack hype, and cozy banter',
    emoji: '👀',
  },
  {
    id: 'silent_presence',
    label: 'Silent Presence',
    subtitle: 'Views and tiny quiet hearts only, with zero text notes',
    emoji: '🤍',
  },
];

export const LANGUAGE_VIBES: LanguageVibeMeta[] = [
  {
    id: 'soft_english',
    label: 'Soft English',
    description: 'Warm, gentle everyday phrasing',
    sample: 'So glad you paused to notice this.',
  },
  {
    id: 'taglish',
    label: 'Taglish',
    description: 'Cozy Filipino-English comfort banter',
    sample: "Kain na, deserve mo 'yan.",
  },
  {
    id: 'minimalist',
    label: 'Minimalist',
    description: 'Ultra-short 1 to 4 word margin notes',
    sample: 'proud of you.',
  },
];

export const MOOD_OPTIONS: MoodOptionMeta[] = [
  { id: 'peaceful', label: 'Peaceful', emoji: '🌿', emotion: 'peaceful', dotColor: '#8FB996' },
  { id: 'happy', label: 'Happy', emoji: '☀️', emotion: 'excited_proud', dotColor: '#F4C95D' },
  { id: 'cozy', label: 'Cozy', emoji: '☕', emotion: 'peaceful', dotColor: '#D4A373' },
  { id: 'proud', label: 'Proud', emoji: '✨', emotion: 'excited_proud', dotColor: '#E59866' },
  { id: 'silly', label: 'Silly', emoji: '😜', emotion: 'silly', dotColor: '#F29CB8' },
  { id: 'tired', label: 'Tired', emoji: '🥱', emotion: 'tired_burnt_out', dotColor: '#98A8B8' },
  { id: 'anxious', label: 'Anxious', emoji: '🌀', emotion: 'anxious_venting', dotColor: '#A393BF' },
  { id: 'heavy', label: 'Heavy', emoji: '🌧️', emotion: 'heavy_sad', dotColor: '#7B90A8' },
  { id: 'hungry', label: 'Hungry', emoji: '🍜', emotion: 'hungry', dotColor: '#E88D67' },
];

export const WEATHER_CHIPS: WeatherChipMeta[] = [
  { id: 'sunny', label: 'Sunny', emoji: '☀️', tagHint: 'outdoor' },
  { id: 'rainy', label: 'Rainy', emoji: '🌧️', tagHint: 'rain' },
  { id: 'cloudy', label: 'Cloudy', emoji: '☁️', tagHint: 'sky' },
  { id: 'breezy', label: 'Breezy', emoji: '🍃', tagHint: 'outdoor' },
  { id: 'golden_hour', label: 'Golden Hour', emoji: '🌅', tagHint: 'sunset' },
  { id: 'starry_night', label: 'Late Night', emoji: '🌙', tagHint: 'night' },
  { id: 'cozy_indoors', label: 'Cozy Indoors', emoji: '🕯️', tagHint: 'desk' },
];

export const DAILY_PROMPTS: DailyPromptSeed[] = [
  {
    id: 'prompt-cozy-corner',
    text: 'Show one cozy corner of where you are right now.',
    suggestedTag: 'cozy',
    suggestedMood: 'cozy',
  },
  {
    id: 'prompt-tiny-win',
    text: 'What is one small thing you survived or finished today?',
    suggestedTag: 'smallwins',
    suggestedMood: 'proud',
  },
  {
    id: 'prompt-sip-snack',
    text: 'What are you sipping or snacking on today?',
    suggestedTag: 'coffee',
    suggestedMood: 'hungry',
  },
  {
    id: 'prompt-sky-check',
    text: 'Look up for five seconds. What color is the sky right now?',
    suggestedTag: 'sky',
    suggestedMood: 'peaceful',
  },
  {
    id: 'prompt-soundtrack',
    text: 'If today had a quiet background song, what would it be?',
    suggestedTag: 'music',
    suggestedMood: 'cozy',
  },
  {
    id: 'prompt-let-go',
    text: 'Is there a heavy thought you want to set down on paper tonight?',
    suggestedTag: 'latenight',
    suggestedMood: 'heavy',
  },
  {
    id: 'prompt-future-note',
    text: 'Write a 1-sentence encouragement to yourself 6 months from now.',
    suggestedTag: 'futureyou',
    suggestedMood: 'peaceful',
  },
  {
    id: 'prompt-kind-moment',
    text: 'What is one gentle thing you noticed today that no one else saw?',
    suggestedTag: 'quiet',
    suggestedMood: 'happy',
  },
];

export const CUSTOM_MOOD_LEXICON: Record<string, LexiconEntry> = {
  // Tired / Burnt Out
  'burnt out': { score: -3, emotion: 'tired_burnt_out' },
  burnout: { score: -3, emotion: 'tired_burnt_out' },
  pagod: { score: -2.5, emotion: 'tired_burnt_out' },
  antok: { score: -1.5, emotion: 'tired_burnt_out' },
  sleepy: { score: -1, emotion: 'tired_burnt_out' },
  exhausted: { score: -3, emotion: 'tired_burnt_out' },
  drained: { score: -2.5, emotion: 'tired_burnt_out' },
  tired: { score: -2, emotion: 'tired_burnt_out' },
  kapagod: { score: -2.5, emotion: 'tired_burnt_out' },
  nap: { score: 0.5, emotion: 'tired_burnt_out' },

  // Anxious / Venting
  overthinking: { score: -2.5, emotion: 'anxious_venting' },
  anxious: { score: -2.5, emotion: 'anxious_venting' },
  overwhelmed: { score: -3, emotion: 'anxious_venting' },
  spiraling: { score: -3, emotion: 'anxious_venting' },
  kabado: { score: -2, emotion: 'anxious_venting' },
  stressed: { score: -2.5, emotion: 'anxious_venting' },
  panic: { score: -3, emotion: 'anxious_venting' },
  rant: { score: -1.5, emotion: 'anxious_venting' },

  // Heavy / Sad
  heavy: { score: -2.5, emotion: 'heavy_sad' },
  lonely: { score: -2.5, emotion: 'heavy_sad' },
  cry: { score: -2.5, emotion: 'heavy_sad' },
  cried: { score: -2.5, emotion: 'heavy_sad' },
  lungkot: { score: -2.5, emotion: 'heavy_sad' },
  miss: { score: -1.5, emotion: 'heavy_sad' },
  hurt: { score: -2.5, emotion: 'heavy_sad' },
  numb: { score: -2, emotion: 'heavy_sad' },

  // Excited / Proud
  survived: { score: 2, emotion: 'excited_proud' },
  'tiny win': { score: 3, emotion: 'excited_proud' },
  'small win': { score: 3, emotion: 'excited_proud' },
  proud: { score: 3, emotion: 'excited_proud' },
  finished: { score: 2, emotion: 'excited_proud' },
  accomplished: { score: 3, emotion: 'excited_proud' },
  deserve: { score: 2, emotion: 'excited_proud' },
  yay: { score: 2.5, emotion: 'excited_proud' },
  kilig: { score: 3, emotion: 'excited_proud' },

  // Peaceful / Cozy
  cozy: { score: 2.5, emotion: 'peaceful' },
  peaceful: { score: 3, emotion: 'peaceful' },
  calm: { score: 2.5, emotion: 'peaceful' },
  quiet: { score: 1.5, emotion: 'peaceful' },
  pahinga: { score: 1.5, emotion: 'peaceful' },
  healing: { score: 2, emotion: 'peaceful' },
  breeze: { score: 1.5, emotion: 'peaceful' },
  sunlight: { score: 2, emotion: 'peaceful' },

  // Hungry / Food & Coffee
  kape: { score: 1.5, emotion: 'hungry' },
  coffee: { score: 1.5, emotion: 'hungry' },
  matcha: { score: 1.5, emotion: 'hungry' },
  starving: { score: -0.5, emotion: 'hungry' },
  hungry: { score: -0.5, emotion: 'hungry' },
  gutom: { score: -0.5, emotion: 'hungry' },
  snack: { score: 1.5, emotion: 'hungry' },
  dinner: { score: 1, emotion: 'hungry' },
  ramen: { score: 2, emotion: 'hungry' },
  craving: { score: 0.5, emotion: 'hungry' },

  // Silly
  lol: { score: 2, emotion: 'silly' },
  lmao: { score: 2, emotion: 'silly' },
  haha: { score: 2, emotion: 'silly' },
  chaos: { score: 0.5, emotion: 'silly' },
  silly: { score: 2, emotion: 'silly' },
  goofy: { score: 2, emotion: 'silly' },
  unhinged: { score: 0.5, emotion: 'silly' },
  meme: { score: 1.5, emotion: 'silly' },
};

export const NEGATION_WORDS: ReadonlySet<string> = new Set([
  'not',
  'never',
  'hardly',
  'no',
  "don't",
  'dont',
  "didn't",
  'didnt',
  "isn't",
  'isnt',
  "can't",
  'cant',
  'hindi',
  'di',
  'wala',
]);

export const PAPER_CARD_SWATCHES: readonly string[] = [
  '#FDFBF7',
  '#FCE38A',
  '#D9F2D0',
  '#FADADD',
  '#D6ECFA',
  '#EDE4F3',
  '#24221F',
];

export const SECURE_STORE_KEYS = {
  PIN_CREDENTIAL: 'yourday_pin_credential',
} as const;
