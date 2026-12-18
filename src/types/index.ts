export type MemoKind = 'photo' | 'video' | 'text' | 'voice' | 'checkin';
export type ExpiryDuration = '12h' | '24h' | '48h';
export type SquadVibe = 'hype_squad' | 'quiet_comfort' | 'playful_besties' | 'silent_presence';
export type LanguageVibe = 'soft_english' | 'taglish' | 'minimalist';
export type PaperThemeMode = 'day_paper' | 'midnight_sketchpad' | 'system';
export type PaperStyle = 'classic_ruled' | 'dot_grid' | 'blank_sketchbook';
export type DiceBearStyleId = 'notionists' | 'open-peeps' | 'lorelei' | 'thumbs';
export type AmbientSoundId = 'off' | 'rain' | 'lofi';
export type BookshelfViewMode = 'covers' | 'spines';

export type MoodId =
  | 'peaceful'
  | 'happy'
  | 'cozy'
  | 'proud'
  | 'silly'
  | 'tired'
  | 'anxious'
  | 'heavy'
  | 'hungry';

export type BookCoverIconId =
  | 'book'
  | 'feather'
  | 'leaf'
  | 'moon'
  | 'sun'
  | 'coffee'
  | 'heart'
  | 'star'
  | 'compass';

export interface DiaryBook {
  id: string;
  title: string;
  description: string;
  coverColor: string;
  coverIcon: BookCoverIconId;
  paperStyle: PaperStyle;
  isDefault: boolean;
  createdAt: number;
  updatedAt: number;
  sortOrder: number;
}

export interface DiaryEntry {
  id: string;
  bookId: string;
  title: string;
  body: string;
  createdAt: number;
  updatedAt: number;
  mood?: MoodId | null;
  weatherLabel?: string | null;
  mediaUris: string[];
  tags: string[];
  isPinned: boolean;
}

export type EmotionCategory =
  | 'tired_burnt_out'
  | 'excited_proud'
  | 'anxious_venting'
  | 'peaceful'
  | 'hungry'
  | 'silly'
  | 'heavy_sad'
  | 'neutral';

export type TimeOfDayBucket = 'late_night' | 'morning' | 'afternoon' | 'evening';

export type CanonicalVisionTag =
  | 'coffee'
  | 'food'
  | 'cat'
  | 'dog'
  | 'sky'
  | 'sunset'
  | 'rain'
  | 'desk'
  | 'plant'
  | 'outdoor'
  | 'selfie'
  | 'night';

export interface CanvasElement {
  id: string;
  type: 'text' | 'sticker' | 'doodle' | 'stamp';
  x: number; // normalized 0..1 relative to card width
  y: number; // normalized 0..1 relative to card height
  rotation: number; // degrees
  scale: number;
  content: string; // text string, sticker emoji/id, SVG path data, or stamp text
  color?: string;
}

export type InteractiveSticker =
  | {
      id: string;
      kind: 'poll';
      question: string;
      options: [string, string] | [string, string, string];
      x: number;
      y: number;
    }
  | {
      id: string;
      kind: 'slider';
      prompt: string;
      emoji: string;
      userValue?: number; // 0..1
      x: number;
      y: number;
    }
  | {
      id: string;
      kind: 'prompt_box';
      prompt: string;
      x: number;
      y: number;
    };

export interface MemoRecord {
  id: string;
  kind: MemoKind;
  createdAt: number; // epoch ms
  expiresAt: number; // epoch ms (controls story ring visibility)
  expiryDuration: ExpiryDuration;
  isBurnMode: boolean; // if true, permanently deleted when released or upon burn expiry
  burnedAt?: number | null;
  isTimeCapsule: boolean;
  capsuleUnlockAt?: number | null; // epoch ms; locked until <= now
  capsuleOpenedAt?: number | null;
  caption: string;
  mediaUri?: string | null; // relative path under Paths.document (e.g. 'media/<id>.jpg'), resolved to file:// URI on read
  thumbnailUri?: string | null; // relative path (e.g. 'thumbs/<id>.jpg')
  audioUri?: string | null; // relative path (e.g. 'audio/<id>.m4a')
  audioDurationMs?: number | null;
  transcript?: string | null; // optional on-device STT or manual transcript
  cardBackground?: string | null; // hex or paper preset for text/checkin cards
  mood?: MoodId | null;
  energyLevel?: number | null; // 1..5
  songOrActivityTag?: string | null;
  weatherLabel?: string | null; // offline selectable weather stamp chip (zero weather network calls)
  canvasElements: CanvasElement[];
  stickers: InteractiveSticker[];
  tags: string[]; // normalized lowercase without '#'
  squadVibe: SquadVibe;
  visionTags: string[];
  dominantColor?: string | null;
  brightness?: 'dark' | 'dim' | 'bright' | null;
  warmth?: 'warm' | 'cool' | 'neutral' | null;
  sentimentScore: number;
  detectedEmotion: EmotionCategory;
}

export interface SealedTimeCapsuleSummary {
  id: string;
  createdAt: number;
  capsuleUnlockAt: number;
  mood?: MoodId | null;
  isLocked: true;
}

export interface SquadBot {
  id: string;
  name: string;
  bio: string;
  avatarStyle: DiceBearStyleId;
  avatarSeed: string;
  avatarBgColor: string;
  isActive: boolean;
  isCustom: boolean;
  languageVibe: LanguageVibe;
  delayRangeSec: [number, number]; // e.g., [8, 22] for Milo
  activeWindowHours?: [number, number] | null; // e.g., Luna night-owl preference
  favoriteTags: string[]; // vision/topic tags that boost reaction affinity
  emojiWeights: Record<string, number>; // weighted emoji affinity map
  vibeAffinity: SquadVibe;
  sortOrder: number;
}

export interface BotReaction {
  id: string;
  memoId: string;
  botId: string;
  viewedAt: number; // createdAt + staggered delay
  emoji: string;
  noteText?: string | null; // null in Silent Presence mode
  templateId?: string | null; // tracked for zero-repetition
  pollVoteIndex?: number | null; // 0..2 if memo has poll sticker
  sliderValue?: number | null; // 0..1 if memo has slider sticker
  promptReply?: string | null; // short note if memo has prompt_box sticker
}

export interface HighlightCollection {
  id: string;
  title: string;
  coverEmoji: string;
  coverMemoId?: string | null;
  createdAt: number;
  memoIds: string[];
}

export type NotificationPermissionStatus = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export interface AppSettings {
  themeMode: PaperThemeMode;
  paperStyle: PaperStyle;
  defaultExpiry: ExpiryDuration;
  defaultSquadVibe: SquadVibe;
  biometricEnabled: boolean;
  pinEnabled: boolean;
  blurOnBackground: boolean;
  discreetMode: boolean;
  capsuleAlertsEnabled: boolean;
  wrappedAlertsEnabled: boolean;
  ambientSound: AmbientSoundId;
  dailyPromptEnabled: boolean;
  gentleReminderHour?: number | null; // null = off
  lastDismissedPromptDate?: string | null; // YYYY-MM-DD
  defaultAvatarStyle: DiceBearStyleId;
  bookshelfView?: BookshelfViewMode;
}

export interface VisionAnalysisResult {
  tags: string[]; // subset of canonical everyday scenes: coffee, food, cat, dog, sky, sunset, rain, desk, plant, outdoor, selfie, night
  dominantColor: string; // #RRGGBB
  brightness: 'dark' | 'dim' | 'bright';
  warmth: 'warm' | 'cool' | 'neutral';
  accentTint: string; // pastel UI highlight derived from dominantColor
  source: 'tflite' | 'local_heuristic';
}

export interface SentimentResult {
  score: number; // AFINN score
  comparative: number;
  emotion: EmotionCategory;
  matchedKeywords: string[];
  energyHint: number; // 1..5
}

export type PatternTrigger =
  | 'comfort_streak_support'
  | 'welcome_back'
  | 'topic_era'
  | 'late_night_soften';

export interface PatternContext {
  timeOfDay: TimeOfDayBucket;
  consecutiveHeavyMoods: number;
  daysSinceLastPost: number;
  weeklyTopicCounts: Record<string, number>;
  momentsThisMonth: number;
  triggeredInsights: PatternTrigger[];
  recurringTopic?: string | null;
}

export interface MoodInsightSummary {
  momentsThisMonth: number;
  lightestDayOfWeek?: string | null;
  lightestTimeOfDay?: TimeOfDayBucket | null;
  topTags: { tag: string; count: number }[];
  moodDistribution: Record<string, number>;
}

export interface ExportBundleResult {
  zipPath: string;
  pdfPath?: string;
  memoCount: number;
  mediaCount: number;
  shared?: boolean;
  createdAt: number;
}

export interface BackupArchivePayload {
  app: 'YourDay';
  exportedAt: string;
  memos: MemoRecord[];
  diaryBooks: DiaryBook[];
  diaryEntries: DiaryEntry[];
  reactionsByMemo: Record<string, BotReaction[]>;
  squadBots: SquadBot[];
  highlights: HighlightCollection[];
  settings?: Partial<AppSettings>;
}

export interface ParsedBackupArchive {
  payload: BackupArchivePayload;
  mediaFiles: Record<string, Uint8Array>;
  summary: {
    exportedAt: string;
    memoCount: number;
    diaryBookCount: number;
    diaryEntryCount: number;
    highlightCount: number;
    mediaCount: number;
  };
}

export interface RestoreBackupResult {
  memoCount: number;
  diaryBookCount: number;
  diaryEntryCount: number;
  mediaCount: number;
  restoredAt: number;
}

export interface ReelExportResult {
  monthKey: string; // YYYY-MM
  htmlReelPath: string;
  pdfScrapbookPath?: string;
  savedFramePaths: string[]; // frames saved locally or via expo-media-library
  videoPath?: string; // populated only when optional native OS IReelVideoEncoder is present
  frameCount: number;
  createdAt: number;
}

export interface IReelVideoEncoder {
  isAvailable(): boolean;
  encodeReelMp4?(manifest: {
    monthKey: string;
    frames: { uri?: string; text: string; durationMs: number; background: string }[];
    audioUri?: string | null;
  }): Promise<string>;
}

/** Minimal read-only contract passed from M1 repository to M2 patternEngine so M2 compiles independently */
export interface IPatternMemoSource {
  getRecentNonBurnedMemos(limit: number, beforeMs: number): Promise<MemoRecord[]>;
  getLatestMemoTimestamp(beforeMs: number): Promise<number | null>;
  countTopicsSince(sinceMs: number, beforeMs: number): Promise<Record<string, number>>;
  countMomentsInMonth(year: number, monthIndex0: number, nowMs?: number): Promise<number>;
}

/** Shared avatar SVG provider contract (implemented in M2, consumed cleanly by M3/M4) */
export interface IAvatarSvgProvider {
  renderBotSvg(style: DiceBearStyleId, seed: string, bgColor?: string): string;
}

/** Local document/cache storage path resolver contract (implemented in M1, consumed by export & UI) */
export interface IStoragePaths {
  documentDir: string;
  cacheDir: string;
  resolveDocumentPath(relativePath: string): string;
  toRelativeDocumentPath(uriOrPath: string): string;
}

/** Encrypted backup envelope persisted as .yourday-backup.enc */
export interface YourDayBackupEnvelopeV1 {
  version: 1;
  kdf: 'pbkdf2-sha256';
  iterations: number;
  saltB64: string;
  ivB64: string;
  cipher: 'aes-256-gcm';
  ciphertextB64: string;
}

export interface PaperThemeTokens {
  mode: 'day_paper' | 'midnight_sketchpad';
  paperCanvas: string;
  paperElevated: string;
  ruledLine: string;
  marginLine: string;
  primaryInk: string;
  pencilSecondary: string;
  washiYellow: string;
  washiSage: string;
  washiBlush: string;
  washiSky: string;
  inkAccent: string;
  burnEmber: string;
  polaroidFrame: string;
}

export interface SquadVibeMeta {
  id: SquadVibe;
  label: string;
  subtitle: string;
  emoji: string;
}

export interface LanguageVibeMeta {
  id: LanguageVibe;
  label: string;
  description: string;
  sample: string;
}

export interface MoodOptionMeta {
  id: MoodId;
  label: string;
  emoji: string;
  emotion: EmotionCategory;
  dotColor: string;
}

export interface WeatherChipMeta {
  id: string;
  label: string;
  emoji: string;
  tagHint?: CanonicalVisionTag;
}

export interface DailyPromptSeed {
  id: string;
  text: string;
  suggestedTag: string;
  suggestedMood: MoodId;
}

export interface LexiconEntry {
  score: number;
  emotion: EmotionCategory;
}

export type WrappedPeriodKind = 'month' | 'year';

export interface WrappedPeriod {
  kind: WrappedPeriodKind;
  year: number;
  monthIndex0?: number;
  key: string; // 'YYYY-MM' for month, 'YYYY' for year
  label: string; // e.g. 'December 2026' or '2026'
  shortLabel: string; // e.g. 'Dec 2026' or '2026'
  startMs: number;
  endMs: number;
}

export interface WrappedMoodSlice {
  moodId: MoodId;
  label: string;
  dotColor: string;
  count: number;
  percentage: number;
}

export interface WrappedMonthBar {
  monthIndex0: number;
  shortLabel: string;
  count: number;
  ratio: number;
}

export interface WrappedFeaturedPhoto {
  memoId: string;
  mediaUri: string;
  createdAt: number;
  mood?: MoodId | null;
}

export interface WrappedBuddySpotlight {
  botId: string;
  name: string;
  avatarStyle: DiceBearStyleId;
  avatarSeed: string;
  avatarBgColor: string;
  languageVibe: LanguageVibe;
  reactionCount: number;
  closingNote: string;
}

export interface WrappedChapterEra {
  id: string;
  title: string;
  subtitle: string;
  accentKey: 'washiYellow' | 'washiSage' | 'washiBlush' | 'washiSky';
}

export interface WrappedPeriodSummary {
  period: WrappedPeriod;
  totalPages: number;
  totalMoments: number;
  totalDiaryEntries: number;
  activeDaysCount: number;
}

export interface WrappedReport {
  period: WrappedPeriod;
  generatedAt: number;
  hasContent: boolean;
  totalMoments: number;
  totalDiaryEntries: number;
  totalPages: number;
  activeDaysCount: number;
  totalWordsWritten: number;
  photoCount: number;
  moodPalette: WrappedMoodSlice[];
  dominantMood: WrappedMoodSlice | null;
  topTags: { tag: string; count: number }[];
  chapterEra: WrappedChapterEra;
  mostActiveDayOfWeek: string | null;
  mostActiveTimeOfDay: TimeOfDayBucket | null;
  lightestDayOfWeek: string | null;
  lightestTimeOfDay: TimeOfDayBucket | null;
  monthlyActivity: WrappedMonthBar[];
  peakMonthName: string | null;
  featuredPhotos: WrappedFeaturedPhoto[];
  topSquadBuddy: WrappedBuddySpotlight | null;
}

export interface AnonymizedWrappedSummary {
  periodKey: string;
  periodKind: WrappedPeriodKind;
  periodLabel: string;
  totalMoments: number;
  totalDiaryEntries: number;
  totalPages: number;
  activeDaysCount: number;
  totalWordsWritten: number;
  photoCount: number;
  dominantMoodLabel: string | null;
  moodPalette: {
    label: string;
    dotColor: string;
    percentage: number;
    count: number;
  }[];
  topTags: { tag: string; count: number }[];
  chapterEraTitle: string;
  chapterEraSubtitle: string;
  mostActiveDayOfWeek: string | null;
  mostActiveTimeOfDay: TimeOfDayBucket | null;
  lightestDayOfWeek: string | null;
  lightestTimeOfDay: TimeOfDayBucket | null;
  peakMonthName: string | null;
  monthlyActivity: WrappedMonthBar[];
  topBuddyName: string | null;
  topBuddyReactionCount: number;
}
