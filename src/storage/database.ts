import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_APP_SETTINGS, DEFAULT_DIARY_BOOK, DEFAULT_SQUAD_BOTS } from '@/constants';
import type {
  AppSettings,
  BackupArchivePayload,
  BotReaction,
  DiaryBook,
  DiaryEntry,
  HighlightCollection,
  IPatternMemoSource,
  MemoRecord,
  MoodInsightSummary,
  SealedTimeCapsuleSummary,
  SquadBot,
  TimeOfDayBucket,
} from '@/types';
import { clearAllLocalMediaDirs, deleteLocalMediaFile } from './paths';

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS memos (
  id TEXT PRIMARY KEY NOT NULL,
  kind TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  expiry_duration TEXT NOT NULL,
  is_burn_mode INTEGER NOT NULL DEFAULT 0,
  burned_at INTEGER,
  is_time_capsule INTEGER NOT NULL DEFAULT 0,
  capsule_unlock_at INTEGER,
  capsule_opened_at INTEGER,
  caption TEXT NOT NULL DEFAULT '',
  media_uri TEXT,
  thumbnail_uri TEXT,
  audio_uri TEXT,
  audio_duration_ms INTEGER,
  transcript TEXT,
  card_background TEXT,
  mood TEXT,
  energy_level INTEGER,
  song_or_activity_tag TEXT,
  weather_label TEXT,
  canvas_elements_json TEXT NOT NULL DEFAULT '[]',
  stickers_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  squad_vibe TEXT NOT NULL DEFAULT 'quiet_comfort',
  vision_tags_json TEXT NOT NULL DEFAULT '[]',
  dominant_color TEXT,
  brightness TEXT,
  warmth TEXT,
  sentiment_score REAL NOT NULL DEFAULT 0,
  detected_emotion TEXT NOT NULL DEFAULT 'neutral'
);

CREATE INDEX IF NOT EXISTS idx_memos_created_at ON memos (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_memos_expires_at ON memos (expires_at);

CREATE TABLE IF NOT EXISTS squad_bots (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  bio TEXT NOT NULL DEFAULT '',
  avatar_style TEXT NOT NULL,
  avatar_seed TEXT NOT NULL,
  avatar_bg_color TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_custom INTEGER NOT NULL DEFAULT 0,
  language_vibe TEXT NOT NULL DEFAULT 'soft_english',
  delay_min_sec INTEGER NOT NULL DEFAULT 10,
  delay_max_sec INTEGER NOT NULL DEFAULT 40,
  active_window_json TEXT,
  favorite_tags_json TEXT NOT NULL DEFAULT '[]',
  emoji_weights_json TEXT NOT NULL DEFAULT '{}',
  vibe_affinity TEXT NOT NULL DEFAULT 'quiet_comfort',
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS bot_reactions (
  id TEXT PRIMARY KEY NOT NULL,
  memo_id TEXT NOT NULL,
  bot_id TEXT NOT NULL,
  viewed_at INTEGER NOT NULL,
  emoji TEXT NOT NULL,
  note_text TEXT,
  template_id TEXT,
  poll_vote_index INTEGER,
  slider_value REAL,
  prompt_reply TEXT
);

CREATE INDEX IF NOT EXISTS idx_reactions_memo_id ON bot_reactions (memo_id);

CREATE TABLE IF NOT EXISTS reaction_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bot_id TEXT NOT NULL,
  template_id TEXT NOT NULL,
  used_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reaction_history_bot_used ON reaction_history (bot_id, used_at DESC);
CREATE INDEX IF NOT EXISTS idx_reaction_history_used ON reaction_history (used_at DESC);

CREATE TABLE IF NOT EXISTS highlights (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  cover_emoji TEXT NOT NULL DEFAULT '✨',
  cover_memo_id TEXT,
  created_at INTEGER NOT NULL,
  memo_ids_json TEXT NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS diary_books (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_color TEXT NOT NULL DEFAULT '#C96B4B',
  cover_icon TEXT NOT NULL DEFAULT 'book',
  paper_style TEXT NOT NULL DEFAULT 'classic_ruled',
  is_default INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS diary_entries (
  id TEXT PRIMARY KEY NOT NULL,
  book_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  mood TEXT,
  weather_label TEXT,
  media_uris_json TEXT NOT NULL DEFAULT '[]',
  tags_json TEXT NOT NULL DEFAULT '[]',
  is_pinned INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_diary_entries_book_created ON diary_entries (book_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_diary_entries_created ON diary_entries (created_at DESC);
`;

interface MemoRow {
  id: string;
  kind: MemoRecord['kind'];
  created_at: number;
  expires_at: number;
  expiry_duration: MemoRecord['expiryDuration'];
  is_burn_mode: number;
  burned_at: number | null;
  is_time_capsule: number;
  capsule_unlock_at: number | null;
  capsule_opened_at: number | null;
  caption: string;
  media_uri: string | null;
  thumbnail_uri: string | null;
  audio_uri: string | null;
  audio_duration_ms: number | null;
  transcript: string | null;
  card_background: string | null;
  mood: MemoRecord['mood'];
  energy_level: number | null;
  song_or_activity_tag: string | null;
  weather_label: string | null;
  canvas_elements_json: string;
  stickers_json: string;
  tags_json: string;
  squad_vibe: MemoRecord['squadVibe'];
  vision_tags_json: string;
  dominant_color: string | null;
  brightness: MemoRecord['brightness'];
  warmth: MemoRecord['warmth'];
  sentiment_score: number;
  detected_emotion: MemoRecord['detectedEmotion'];
}

interface BotRow {
  id: string;
  name: string;
  bio: string;
  avatar_style: SquadBot['avatarStyle'];
  avatar_seed: string;
  avatar_bg_color: string;
  is_active: number;
  is_custom: number;
  language_vibe: SquadBot['languageVibe'];
  delay_min_sec: number;
  delay_max_sec: number;
  active_window_json: string | null;
  favorite_tags_json: string;
  emoji_weights_json: string;
  vibe_affinity: SquadBot['vibeAffinity'];
  sort_order: number;
}

interface ReactionRow {
  id: string;
  memo_id: string;
  bot_id: string;
  viewed_at: number;
  emoji: string;
  note_text: string | null;
  template_id: string | null;
  poll_vote_index: number | null;
  slider_value: number | null;
  prompt_reply: string | null;
}

interface HighlightRow {
  id: string;
  title: string;
  cover_emoji: string;
  cover_memo_id: string | null;
  created_at: number;
  memo_ids_json: string;
}

interface DiaryBookRow {
  id: string;
  title: string;
  description: string;
  cover_color: string;
  cover_icon: DiaryBook['coverIcon'];
  paper_style: DiaryBook['paperStyle'];
  is_default: number;
  created_at: number;
  updated_at: number;
  sort_order: number;
}

interface DiaryEntryRow {
  id: string;
  book_id: string;
  title: string;
  body: string;
  created_at: number;
  updated_at: number;
  mood: DiaryEntry['mood'];
  weather_label: string | null;
  media_uris_json: string;
  tags_json: string;
  is_pinned: number;
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function rowToMemo(row: MemoRow): MemoRecord {
  return {
    id: row.id,
    kind: row.kind,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    expiryDuration: row.expiry_duration,
    isBurnMode: row.is_burn_mode === 1,
    burnedAt: row.burned_at,
    isTimeCapsule: row.is_time_capsule === 1,
    capsuleUnlockAt: row.capsule_unlock_at,
    capsuleOpenedAt: row.capsule_opened_at,
    caption: row.caption,
    mediaUri: row.media_uri,
    thumbnailUri: row.thumbnail_uri,
    audioUri: row.audio_uri,
    audioDurationMs: row.audio_duration_ms,
    transcript: row.transcript,
    cardBackground: row.card_background,
    mood: row.mood,
    energyLevel: row.energy_level,
    songOrActivityTag: row.song_or_activity_tag,
    weatherLabel: row.weather_label,
    canvasElements: safeJsonParse(row.canvas_elements_json, []),
    stickers: safeJsonParse(row.stickers_json, []),
    tags: safeJsonParse(row.tags_json, []),
    squadVibe: row.squad_vibe,
    visionTags: safeJsonParse(row.vision_tags_json, []),
    dominantColor: row.dominant_color,
    brightness: row.brightness,
    warmth: row.warmth,
    sentimentScore: row.sentiment_score,
    detectedEmotion: row.detected_emotion,
  };
}

function rowToBot(row: BotRow): SquadBot {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    avatarStyle: row.avatar_style,
    avatarSeed: row.avatar_seed,
    avatarBgColor: row.avatar_bg_color,
    isActive: row.is_active === 1,
    isCustom: row.is_custom === 1,
    languageVibe: row.language_vibe,
    delayRangeSec: [row.delay_min_sec, row.delay_max_sec],
    activeWindowHours: safeJsonParse<[number, number] | null>(row.active_window_json, null),
    favoriteTags: safeJsonParse<string[]>(row.favorite_tags_json, []),
    emojiWeights: safeJsonParse<Record<string, number>>(row.emoji_weights_json, {}),
    vibeAffinity: row.vibe_affinity,
    sortOrder: row.sort_order,
  };
}

function rowToReaction(row: ReactionRow): BotReaction {
  return {
    id: row.id,
    memoId: row.memo_id,
    botId: row.bot_id,
    viewedAt: row.viewed_at,
    emoji: row.emoji,
    noteText: row.note_text,
    templateId: row.template_id,
    pollVoteIndex: row.poll_vote_index,
    sliderValue: row.slider_value,
    promptReply: row.prompt_reply,
  };
}

function rowToHighlight(row: HighlightRow): HighlightCollection {
  return {
    id: row.id,
    title: row.title,
    coverEmoji: row.cover_emoji,
    coverMemoId: row.cover_memo_id,
    createdAt: row.created_at,
    memoIds: safeJsonParse<string[]>(row.memo_ids_json, []),
  };
}

function rowToDiaryBook(row: DiaryBookRow): DiaryBook {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    coverColor: row.cover_color,
    coverIcon: row.cover_icon,
    paperStyle: row.paper_style,
    isDefault: row.is_default === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    sortOrder: row.sort_order,
  };
}

function rowToDiaryEntry(row: DiaryEntryRow): DiaryEntry {
  return {
    id: row.id,
    bookId: row.book_id,
    title: row.title,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    mood: row.mood,
    weatherLabel: row.weather_label,
    mediaUris: safeJsonParse<string[]>(row.media_uris_json, []),
    tags: safeJsonParse<string[]>(row.tags_json, []),
    isPinned: row.is_pinned === 1,
  };
}

export function matchesDiarySearch(entry: DiaryEntry, rawQuery: string): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;
  const tagQuery = trimmed.replace(/^#+/, '');
  return (
    entry.title.toLowerCase().includes(trimmed) ||
    entry.body.toLowerCase().includes(trimmed) ||
    (entry.mood ?? '').toLowerCase().includes(trimmed) ||
    (tagQuery.length > 0 && entry.tags.some((t) => t.toLowerCase().includes(tagQuery)))
  );
}

export function getTimeBucketForTimestamp(timestampMs: number): TimeOfDayBucket {
  const hour = new Date(timestampMs).getHours();
  if (hour >= 0 && hour < 5) return 'late_night';
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 22) return 'evening';
  return 'late_night';
}

export function formatLocalDateKey(timestampMs: number): string {
  const d = new Date(timestampMs);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function matchesMemoSearch(memo: MemoRecord, rawQuery: string): boolean {
  const trimmed = rawQuery.trim().toLowerCase();
  if (!trimmed) return true;
  const tagQuery = trimmed.replace(/^#+/, '');
  return (
    memo.caption.toLowerCase().includes(trimmed) ||
    (memo.mood ?? '').toLowerCase().includes(trimmed) ||
    (memo.transcript ?? '').toLowerCase().includes(trimmed) ||
    (memo.songOrActivityTag ?? '').toLowerCase().includes(trimmed) ||
    (tagQuery.length > 0 &&
      (memo.tags.some((t) => t.toLowerCase().includes(tagQuery)) ||
        memo.visionTags.some((t) => t.toLowerCase().includes(tagQuery))))
  );
}

function computeMoodInsights(memos: MemoRecord[]): MoodInsightSummary {
  const tagCounts = new Map<string, number>();
  const moodDistributionMap = new Map<string, number>();
  const dayScores = new Map<string, { total: number; count: number }>();
  const bucketScores = new Map<TimeOfDayBucket, { total: number; count: number }>([
    ['morning', { total: 0, count: 0 }],
    ['afternoon', { total: 0, count: 0 }],
    ['evening', { total: 0, count: 0 }],
    ['late_night', { total: 0, count: 0 }],
  ]);

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  for (const memo of memos) {
    for (const tag of memo.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    if (memo.mood) {
      moodDistributionMap.set(memo.mood, (moodDistributionMap.get(memo.mood) ?? 0) + 1);
    }
    const safeScore = Number.isFinite(memo.sentimentScore) ? memo.sentimentScore : 0;
    const dayName = weekdays[new Date(memo.createdAt).getDay()];
    const dayStat = dayScores.get(dayName) ?? { total: 0, count: 0 };
    dayStat.total += safeScore;
    dayStat.count += 1;
    dayScores.set(dayName, dayStat);

    const bucket = getTimeBucketForTimestamp(memo.createdAt);
    const bucketStat = bucketScores.get(bucket)!;
    bucketStat.total += safeScore;
    bucketStat.count += 1;
  }

  let lightestDayOfWeek: string | null = null;
  let bestDayAvg = -Infinity;
  for (const [day, stats] of dayScores.entries()) {
    const avg = stats.total / stats.count;
    if (avg > bestDayAvg) {
      bestDayAvg = avg;
      lightestDayOfWeek = day;
    }
  }

  let lightestTimeOfDay: TimeOfDayBucket | null = null;
  let bestBucketAvg = -Infinity;
  for (const [bucket, stats] of bucketScores.entries()) {
    if (stats.count === 0) continue;
    const avg = stats.total / stats.count;
    if (avg > bestBucketAvg) {
      bestBucketAvg = avg;
      lightestTimeOfDay = bucket;
    }
  }

  const topTags = Array.from(tagCounts.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);

  return {
    momentsThisMonth: memos.length,
    lightestDayOfWeek,
    lightestTimeOfDay,
    topTags,
    moodDistribution: Object.fromEntries(moodDistributionMap),
  };
}

export interface YourDayStore extends IPatternMemoSource {
  init(): void;
  insertMemo(memo: MemoRecord): void;
  getMemoById(id: string): MemoRecord | null;
  getActiveRingMemos(nowMs?: number): MemoRecord[];
  getAllArchivedMemos(options?: { search?: string; tag?: string; nowMs?: number }): MemoRecord[];
  getMemosInMonth(year: number, monthIndex0: number, nowMs?: number): MemoRecord[];
  getOnThisDayMemos(nowMs?: number): MemoRecord[];
  getSealedTimeCapsules(nowMs?: number): SealedTimeCapsuleSummary[];
  getReadyTimeCapsules(nowMs?: number): MemoRecord[];
  markCapsuleOpened(memoId: string, nowMs?: number): void;
  burnMemoPermanently(memoId: string): boolean;
  purgeExpiredBurnMemos(nowMs?: number): number;
  getSquadBots(): SquadBot[];
  upsertSquadBot(bot: SquadBot): void;
  deleteSquadBot(botId: string): void;
  insertBotReactions(reactions: BotReaction[]): void;
  getReactionsForMemo(memoId: string, nowMs?: number): BotReaction[];
  getReactionsForMemos(memoIds: string[], nowMs?: number): BotReaction[];
  getAllReactionsForMemo(memoId: string): BotReaction[];
  getRecentTemplateIds(botId?: string, limit?: number): string[];
  recordTemplateUsage(botId: string, templateId: string, usedAt: number): void;
  getHighlights(): HighlightCollection[];
  saveHighlight(highlight: HighlightCollection): void;
  deleteHighlight(highlightId: string): void;
  getSettings(): AppSettings;
  saveSettings(partial: Partial<AppSettings>): AppSettings;
  getMoodInsights(year: number, monthIndex0: number, nowMs?: number): MoodInsightSummary;
  getDiaryBooks(): DiaryBook[];
  getDiaryBookById(id: string): DiaryBook | null;
  saveDiaryBook(book: DiaryBook): void;
  deleteDiaryBook(bookId: string): boolean;
  getDiaryEntries(options?: { bookId?: string; search?: string }): DiaryEntry[];
  getDiaryEntryById(id: string): DiaryEntry | null;
  saveDiaryEntry(entry: DiaryEntry): void;
  deleteDiaryEntry(entryId: string): boolean;
  restoreFromBackup(payload: BackupArchivePayload): void;
  eraseAllLocalData(): void;
}

export class SQLiteYourDayStore implements YourDayStore {
  private db: SQLiteDatabase;
  private initialized = false;

  constructor(db?: SQLiteDatabase) {
    this.db = db ?? openDatabaseSync('yourday.db');
  }

  init(): void {
    if (this.initialized) return;
    this.initialized = true;
    try {
      try {
        this.db.execSync('PRAGMA journal_mode = WAL;');
      } catch {
        // Some Android filesystems ignore WAL pragma; continue safely
      }
      this.db.execSync(SCHEMA_SQL);
      const seededRow = this.db.getFirstSync<{ value_json: string }>(
        "SELECT value_json FROM app_settings WHERE key = 'bots_seeded'",
      );
      if (!seededRow) {
        const botCount = this.db.getFirstSync<{ count: number }>(
          'SELECT COUNT(*) as count FROM squad_bots',
        );
        if (!botCount || botCount.count === 0) {
          this.db.withTransactionSync(() => {
            for (const bot of DEFAULT_SQUAD_BOTS) {
              this.upsertSquadBot(bot);
            }
          });
        }
        this.db.runSync(
          "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('bots_seeded', ?)",
          JSON.stringify(true),
        );
      }
      const settingsRow = this.db.getFirstSync<{ value_json: string }>(
        "SELECT value_json FROM app_settings WHERE key = 'settings'",
      );
      if (!settingsRow) {
        this.db.runSync(
          "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('settings', ?)",
          JSON.stringify(DEFAULT_APP_SETTINGS),
        );
      }
      const booksSeededRow = this.db.getFirstSync<{ value_json: string }>(
        "SELECT value_json FROM app_settings WHERE key = 'books_seeded'",
      );
      if (!booksSeededRow) {
        const bookCount = this.db.getFirstSync<{ count: number }>(
          'SELECT COUNT(*) as count FROM diary_books',
        );
        if (!bookCount || bookCount.count === 0) {
          this.saveDiaryBook({
            ...DEFAULT_DIARY_BOOK,
            createdAt: Date.now(),
            updatedAt: Date.now(),
          });
        }
        this.db.runSync(
          "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('books_seeded', ?)",
          JSON.stringify(true),
        );
      }
    } catch (error) {
      this.initialized = false;
      throw error;
    }
  }

  insertMemo(memo: MemoRecord): void {
    this.init();
    this.db.runSync(
      `INSERT OR REPLACE INTO memos (
        id, kind, created_at, expires_at, expiry_duration,
        is_burn_mode, burned_at, is_time_capsule, capsule_unlock_at, capsule_opened_at,
        caption, media_uri, thumbnail_uri, audio_uri, audio_duration_ms, transcript,
        card_background, mood, energy_level, song_or_activity_tag, weather_label,
        canvas_elements_json, stickers_json, tags_json, squad_vibe, vision_tags_json,
        dominant_color, brightness, warmth, sentiment_score, detected_emotion
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      memo.id,
      memo.kind,
      memo.createdAt,
      memo.expiresAt,
      memo.expiryDuration,
      memo.isBurnMode ? 1 : 0,
      memo.burnedAt ?? null,
      memo.isTimeCapsule ? 1 : 0,
      memo.capsuleUnlockAt ?? null,
      memo.capsuleOpenedAt ?? null,
      memo.caption,
      memo.mediaUri ?? null,
      memo.thumbnailUri ?? null,
      memo.audioUri ?? null,
      memo.audioDurationMs ?? null,
      memo.transcript ?? null,
      memo.cardBackground ?? null,
      memo.mood ?? null,
      memo.energyLevel ?? null,
      memo.songOrActivityTag ?? null,
      memo.weatherLabel ?? null,
      JSON.stringify(memo.canvasElements ?? []),
      JSON.stringify(memo.stickers ?? []),
      JSON.stringify(memo.tags ?? []),
      memo.squadVibe,
      JSON.stringify(memo.visionTags ?? []),
      memo.dominantColor ?? null,
      memo.brightness ?? null,
      memo.warmth ?? null,
      Number.isFinite(memo.sentimentScore) ? memo.sentimentScore : 0,
      memo.detectedEmotion || 'neutral',
    );
  }

  getMemoById(id: string): MemoRecord | null {
    this.init();
    const row = this.db.getFirstSync<MemoRow>('SELECT * FROM memos WHERE id = ?', id);
    return row ? rowToMemo(row) : null;
  }

  getActiveRingMemos(nowMs = Date.now()): MemoRecord[] {
    this.init();
    this.purgeExpiredBurnMemos(nowMs);
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE expires_at > ?
         AND burned_at IS NULL
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))
       ORDER BY created_at ASC`,
      nowMs,
      nowMs,
    );
    return rows.map(rowToMemo);
  }

  getAllArchivedMemos(options?: {
    search?: string;
    tag?: string;
    nowMs?: number;
  }): MemoRecord[] {
    this.init();
    const nowMs = options?.nowMs ?? Date.now();
    this.purgeExpiredBurnMemos(nowMs);
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE burned_at IS NULL
         AND is_burn_mode = 0
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))
       ORDER BY created_at DESC`,
      nowMs,
    );
    let memos = rows.map(rowToMemo);
    if (options?.tag) {
      const normalizedTag = options.tag.trim().toLowerCase().replace(/^#/, '');
      memos = memos.filter(
        (m) =>
          m.tags.some((t) => t.toLowerCase() === normalizedTag) ||
          m.visionTags.some((t) => t.toLowerCase() === normalizedTag),
      );
    }
    if (options?.search && options.search.trim().length > 0) {
      const search = options.search;
      memos = memos.filter((m) => matchesMemoSearch(m, search));
    }
    return memos;
  }

  getMemosInMonth(year: number, monthIndex0: number, nowMs = Date.now()): MemoRecord[] {
    this.init();
    this.purgeExpiredBurnMemos(nowMs);
    const start = new Date(year, monthIndex0, 1, 0, 0, 0, 0).getTime();
    const end = new Date(year, monthIndex0 + 1, 1, 0, 0, 0, 0).getTime();
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE burned_at IS NULL
         AND is_burn_mode = 0
         AND created_at >= ?
         AND created_at < ?
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))
       ORDER BY created_at DESC`,
      start,
      end,
      nowMs,
    );
    return rows.map(rowToMemo);
  }

  getOnThisDayMemos(nowMs = Date.now()): MemoRecord[] {
    const today = new Date(nowMs);
    const todayDay = today.getDate();
    const todayMonth = today.getMonth();
    const todayYear = today.getFullYear();

    return this.getAllArchivedMemos({ nowMs }).filter((memo) => {
      if (memo.isBurnMode) return false;
      const d = new Date(memo.createdAt);
      const isEarlierMonthOrYear =
        d.getFullYear() < todayYear ||
        (d.getFullYear() === todayYear && d.getMonth() < todayMonth);
      return isEarlierMonthOrYear && d.getDate() === todayDay;
    });
  }

  getSealedTimeCapsules(nowMs = Date.now()): SealedTimeCapsuleSummary[] {
    this.init();
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE is_time_capsule = 1
         AND is_burn_mode = 0
         AND capsule_unlock_at IS NOT NULL
         AND capsule_unlock_at > ?
         AND capsule_opened_at IS NULL
         AND burned_at IS NULL
       ORDER BY capsule_unlock_at ASC`,
      nowMs,
    );
    return rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      capsuleUnlockAt: row.capsule_unlock_at ?? nowMs,
      mood: row.mood,
      isLocked: true,
    }));
  }

  getReadyTimeCapsules(nowMs = Date.now()): MemoRecord[] {
    this.init();
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE is_time_capsule = 1
         AND is_burn_mode = 0
         AND capsule_unlock_at IS NOT NULL
         AND capsule_unlock_at <= ?
         AND capsule_opened_at IS NULL
         AND burned_at IS NULL
       ORDER BY capsule_unlock_at ASC`,
      nowMs,
    );
    return rows.map(rowToMemo);
  }

  markCapsuleOpened(memoId: string, nowMs = Date.now()): void {
    this.init();
    this.db.runSync(
      'UPDATE memos SET capsule_opened_at = ? WHERE id = ?',
      nowMs,
      memoId,
    );
  }

  burnMemoPermanently(memoId: string): boolean {
    this.init();
    const existing = this.getMemoById(memoId);
    if (!existing) return false;
    this.db.withTransactionSync(() => {
      this.db.runSync('DELETE FROM bot_reactions WHERE memo_id = ?', memoId);
      this.db.runSync('DELETE FROM memos WHERE id = ?', memoId);
      const highlightRows = this.db.getAllSync<HighlightRow>('SELECT * FROM highlights');
      for (const row of highlightRows) {
        const memoIds = safeJsonParse<string[]>(row.memo_ids_json, []);
        const filtered = memoIds.filter((id) => id !== memoId);
        const coverChanged = row.cover_memo_id === memoId;
        if (filtered.length !== memoIds.length || coverChanged) {
          const nextCover = coverChanged ? (filtered[0] ?? null) : row.cover_memo_id;
          this.db.runSync(
            'UPDATE highlights SET memo_ids_json = ?, cover_memo_id = ? WHERE id = ?',
            JSON.stringify(filtered),
            nextCover,
            row.id,
          );
        }
      }
    });
    deleteLocalMediaFile(existing.mediaUri);
    deleteLocalMediaFile(existing.thumbnailUri);
    deleteLocalMediaFile(existing.audioUri);
    return true;
  }

  purgeExpiredBurnMemos(nowMs = Date.now()): number {
    this.init();
    const expired = this.db.getAllSync<MemoRow>(
      'SELECT * FROM memos WHERE is_burn_mode = 1 AND expires_at <= ?',
      nowMs,
    );
    let removed = 0;
    for (const row of expired) {
      if (this.burnMemoPermanently(row.id)) {
        removed += 1;
      }
    }
    return removed;
  }

  getSquadBots(): SquadBot[] {
    this.init();
    const rows = this.db.getAllSync<BotRow>('SELECT * FROM squad_bots ORDER BY sort_order ASC');
    return rows.map(rowToBot);
  }

  upsertSquadBot(bot: SquadBot): void {
    this.init();
    this.db.runSync(
      `INSERT OR REPLACE INTO squad_bots (
        id, name, bio, avatar_style, avatar_seed, avatar_bg_color,
        is_active, is_custom, language_vibe, delay_min_sec, delay_max_sec,
        active_window_json, favorite_tags_json, emoji_weights_json, vibe_affinity, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      bot.id,
      bot.name,
      bot.bio,
      bot.avatarStyle,
      bot.avatarSeed,
      bot.avatarBgColor,
      bot.isActive ? 1 : 0,
      bot.isCustom ? 1 : 0,
      bot.languageVibe,
      bot.delayRangeSec[0],
      bot.delayRangeSec[1],
      JSON.stringify(bot.activeWindowHours ?? null),
      JSON.stringify(bot.favoriteTags ?? []),
      JSON.stringify(bot.emojiWeights ?? {}),
      bot.vibeAffinity,
      bot.sortOrder,
    );
  }

  deleteSquadBot(botId: string): void {
    this.init();
    this.db.withTransactionSync(() => {
      this.db.runSync('DELETE FROM squad_bots WHERE id = ?', botId);
      this.db.runSync('DELETE FROM reaction_history WHERE bot_id = ?', botId);
    });
  }

  insertBotReactions(reactions: BotReaction[]): void {
    this.init();
    if (reactions.length === 0) return;
    this.db.withTransactionSync(() => {
      for (const r of reactions) {
        this.db.runSync(
          `INSERT OR REPLACE INTO bot_reactions (
            id, memo_id, bot_id, viewed_at, emoji, note_text, template_id,
            poll_vote_index, slider_value, prompt_reply
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          r.id,
          r.memoId,
          r.botId,
          r.viewedAt,
          r.emoji,
          r.noteText ?? null,
          r.templateId ?? null,
          r.pollVoteIndex ?? null,
          r.sliderValue ?? null,
          r.promptReply ?? null,
        );
        if (r.templateId) {
          this.recordTemplateUsage(r.botId, r.templateId, r.viewedAt);
        }
      }
    });
  }

  getReactionsForMemo(memoId: string, nowMs = Date.now()): BotReaction[] {
    this.init();
    const rows = this.db.getAllSync<ReactionRow>(
      'SELECT * FROM bot_reactions WHERE memo_id = ? AND viewed_at <= ? ORDER BY viewed_at ASC',
      memoId,
      nowMs,
    );
    return rows.map(rowToReaction);
  }

  getReactionsForMemos(memoIds: string[], nowMs = Date.now()): BotReaction[] {
    this.init();
    const uniqueIds = Array.from(new Set(memoIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    const CHUNK_SIZE = 400;
    const results: BotReaction[] = [];
    for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
      const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
      const placeholders = chunk.map(() => '?').join(', ');
      const rows = this.db.getAllSync<ReactionRow>(
        `SELECT * FROM bot_reactions WHERE memo_id IN (${placeholders}) AND viewed_at <= ? ORDER BY viewed_at ASC`,
        ...chunk,
        nowMs,
      );
      for (const row of rows) {
        results.push(rowToReaction(row));
      }
    }
    return results.sort((a, b) => a.viewedAt - b.viewedAt);
  }

  getAllReactionsForMemo(memoId: string): BotReaction[] {
    this.init();
    const rows = this.db.getAllSync<ReactionRow>(
      'SELECT * FROM bot_reactions WHERE memo_id = ? ORDER BY viewed_at ASC',
      memoId,
    );
    return rows.map(rowToReaction);
  }

  getRecentTemplateIds(botId?: string, limit = 12): string[] {
    this.init();
    const rows = botId
      ? this.db.getAllSync<{ template_id: string }>(
          'SELECT template_id FROM reaction_history WHERE bot_id = ? ORDER BY used_at DESC LIMIT ?',
          botId,
          limit,
        )
      : this.db.getAllSync<{ template_id: string }>(
          'SELECT template_id FROM reaction_history ORDER BY used_at DESC LIMIT ?',
          limit,
        );
    return rows.map((r) => r.template_id);
  }

  recordTemplateUsage(botId: string, templateId: string, usedAt: number): void {
    this.init();
    this.db.runSync(
      'INSERT INTO reaction_history (bot_id, template_id, used_at) VALUES (?, ?, ?)',
      botId,
      templateId,
      usedAt,
    );
  }

  getHighlights(): HighlightCollection[] {
    this.init();
    const rows = this.db.getAllSync<HighlightRow>(
      'SELECT * FROM highlights ORDER BY created_at DESC',
    );
    return rows.map(rowToHighlight);
  }

  saveHighlight(highlight: HighlightCollection): void {
    this.init();
    this.db.runSync(
      `INSERT OR REPLACE INTO highlights (
        id, title, cover_emoji, cover_memo_id, created_at, memo_ids_json
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      highlight.id,
      highlight.title,
      highlight.coverEmoji,
      highlight.coverMemoId ?? null,
      highlight.createdAt,
      JSON.stringify(highlight.memoIds),
    );
  }

  deleteHighlight(highlightId: string): void {
    this.init();
    this.db.runSync('DELETE FROM highlights WHERE id = ?', highlightId);
  }

  getSettings(): AppSettings {
    this.init();
    const row = this.db.getFirstSync<{ value_json: string }>(
      "SELECT value_json FROM app_settings WHERE key = 'settings'",
    );
    return {
      ...DEFAULT_APP_SETTINGS,
      ...safeJsonParse<Partial<AppSettings>>(row?.value_json, {}),
    };
  }

  saveSettings(partial: Partial<AppSettings>): AppSettings {
    const merged: AppSettings = {
      ...this.getSettings(),
      ...partial,
    };
    this.db.runSync(
      "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('settings', ?)",
      JSON.stringify(merged),
    );
    return merged;
  }

  async getRecentNonBurnedMemos(limit: number, beforeMs: number): Promise<MemoRecord[]> {
    this.init();
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE burned_at IS NULL
         AND created_at < ?
         AND (is_burn_mode = 0 OR expires_at > ?)
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))
       ORDER BY created_at DESC LIMIT ?`,
      beforeMs,
      beforeMs,
      beforeMs,
      limit,
    );
    return rows.map(rowToMemo);
  }

  async getLatestMemoTimestamp(beforeMs: number): Promise<number | null> {
    this.init();
    const row = this.db.getFirstSync<{ created_at: number }>(
      `SELECT created_at FROM memos
       WHERE burned_at IS NULL
         AND created_at < ?
         AND (is_burn_mode = 0 OR expires_at > ?)
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))
       ORDER BY created_at DESC LIMIT 1`,
      beforeMs,
      beforeMs,
      beforeMs,
    );
    return row ? row.created_at : null;
  }

  async countTopicsSince(sinceMs: number, beforeMs: number): Promise<Record<string, number>> {
    this.init();
    const rows = this.db.getAllSync<MemoRow>(
      `SELECT * FROM memos
       WHERE burned_at IS NULL
         AND created_at >= ?
         AND created_at < ?
         AND (is_burn_mode = 0 OR expires_at > ?)
         AND (is_time_capsule = 0 OR (capsule_unlock_at IS NOT NULL AND capsule_unlock_at <= ?))`,
      sinceMs,
      beforeMs,
      beforeMs,
      beforeMs,
    );
    const counts = new Map<string, number>();
    for (const row of rows) {
      const memo = rowToMemo(row);
      const uniqueTopics = new Set([...memo.tags, ...memo.visionTags]);
      for (const topic of uniqueTopics) {
        counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
    return Object.fromEntries(counts);
  }

  async countMomentsInMonth(year: number, monthIndex0: number, nowMs?: number): Promise<number> {
    return this.getMemosInMonth(year, monthIndex0, nowMs).length;
  }

  getMoodInsights(year: number, monthIndex0: number, nowMs = Date.now()): MoodInsightSummary {
    const memos = this.getMemosInMonth(year, monthIndex0, nowMs);
    return computeMoodInsights(memos);
  }

  getDiaryBooks(): DiaryBook[] {
    this.init();
    const rows = this.db.getAllSync<DiaryBookRow>(
      'SELECT * FROM diary_books ORDER BY is_default DESC, sort_order ASC, created_at ASC',
    );
    return rows.map(rowToDiaryBook);
  }

  getDiaryBookById(id: string): DiaryBook | null {
    this.init();
    const row = this.db.getFirstSync<DiaryBookRow>('SELECT * FROM diary_books WHERE id = ?', id);
    return row ? rowToDiaryBook(row) : null;
  }

  saveDiaryBook(book: DiaryBook): void {
    this.init();
    this.db.runSync(
      `INSERT OR REPLACE INTO diary_books (
        id, title, description, cover_color, cover_icon, paper_style,
        is_default, created_at, updated_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      book.id,
      book.title,
      book.description,
      book.coverColor,
      book.coverIcon,
      book.paperStyle,
      book.isDefault ? 1 : 0,
      book.createdAt,
      book.updatedAt,
      book.sortOrder,
    );
  }

  deleteDiaryBook(bookId: string): boolean {
    this.init();
    const books = this.getDiaryBooks();
    const target = books.find((b) => b.id === bookId);
    if (!target || books.length <= 1) return false;
    const entries = this.getDiaryEntries({ bookId });
    const mediaToDelete = entries.flatMap((e) => e.mediaUris);
    this.db.withTransactionSync(() => {
      this.db.runSync('DELETE FROM diary_entries WHERE book_id = ?', bookId);
      this.db.runSync('DELETE FROM diary_books WHERE id = ?', bookId);
      if (target.isDefault) {
        const nextDefault = books.find((b) => b.id !== bookId);
        if (nextDefault) {
          this.db.runSync('UPDATE diary_books SET is_default = 1 WHERE id = ?', nextDefault.id);
        }
      }
    });
    for (const uri of mediaToDelete) {
      deleteLocalMediaFile(uri);
    }
    return true;
  }

  getDiaryEntries(options?: { bookId?: string; search?: string }): DiaryEntry[] {
    this.init();
    const rows = options?.bookId
      ? this.db.getAllSync<DiaryEntryRow>(
          'SELECT * FROM diary_entries WHERE book_id = ? ORDER BY is_pinned DESC, created_at DESC',
          options.bookId,
        )
      : this.db.getAllSync<DiaryEntryRow>(
          'SELECT * FROM diary_entries ORDER BY is_pinned DESC, created_at DESC',
        );
    let entries = rows.map(rowToDiaryEntry);
    if (options?.search && options.search.trim().length > 0) {
      const q = options.search;
      entries = entries.filter((e) => matchesDiarySearch(e, q));
    }
    return entries;
  }

  getDiaryEntryById(id: string): DiaryEntry | null {
    this.init();
    const row = this.db.getFirstSync<DiaryEntryRow>('SELECT * FROM diary_entries WHERE id = ?', id);
    return row ? rowToDiaryEntry(row) : null;
  }

  saveDiaryEntry(entry: DiaryEntry): void {
    this.init();
    this.db.withTransactionSync(() => {
      this.db.runSync(
        `INSERT OR REPLACE INTO diary_entries (
          id, book_id, title, body, created_at, updated_at,
          mood, weather_label, media_uris_json, tags_json, is_pinned
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        entry.id,
        entry.bookId,
        entry.title,
        entry.body,
        entry.createdAt,
        entry.updatedAt,
        entry.mood ?? null,
        entry.weatherLabel ?? null,
        JSON.stringify(entry.mediaUris ?? []),
        JSON.stringify(entry.tags ?? []),
        entry.isPinned ? 1 : 0,
      );
      this.db.runSync(
        'UPDATE diary_books SET updated_at = ? WHERE id = ?',
        entry.updatedAt,
        entry.bookId,
      );
    });
  }

  deleteDiaryEntry(entryId: string): boolean {
    this.init();
    const existing = this.getDiaryEntryById(entryId);
    if (!existing) return false;
    this.db.runSync('DELETE FROM diary_entries WHERE id = ?', entryId);
    for (const uri of existing.mediaUris) {
      deleteLocalMediaFile(uri);
    }
    return true;
  }

  restoreFromBackup(payload: BackupArchivePayload): void {
    this.init();
    const currentSettings = this.getSettings();
    const nowMs = Date.now();
    const restoredBots =
      payload.squadBots.length > 0 ? payload.squadBots : DEFAULT_SQUAD_BOTS;
    const rawBooks =
      payload.diaryBooks.length > 0
        ? payload.diaryBooks
        : [{ ...DEFAULT_DIARY_BOOK, createdAt: nowMs, updatedAt: nowMs }];
    const hasDefaultBook = rawBooks.some((b) => b.isDefault);
    const restoredBooks = rawBooks.map((b, idx) =>
      !hasDefaultBook && idx === 0 ? { ...b, isDefault: true } : b,
    );
    const validBookIds = new Set(restoredBooks.map((b) => b.id));
    const fallbackBookId = restoredBooks.find((b) => b.isDefault)?.id ?? restoredBooks[0].id;

    // Never import lock flags from another device without a local SecureStore PIN
    const safeRestoredSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      ...(payload.settings ?? {}),
      pinEnabled: currentSettings.pinEnabled,
      biometricEnabled: currentSettings.biometricEnabled,
    };

    this.db.withTransactionSync(() => {
      this.db.runSync('DELETE FROM bot_reactions');
      this.db.runSync('DELETE FROM reaction_history');
      this.db.runSync('DELETE FROM memos');
      this.db.runSync('DELETE FROM highlights');
      this.db.runSync('DELETE FROM diary_entries');
      this.db.runSync('DELETE FROM diary_books');
      this.db.runSync('DELETE FROM squad_bots');

      for (const bot of restoredBots) {
        this.upsertSquadBot(bot);
      }
      for (const book of restoredBooks) {
        this.saveDiaryBook(book);
      }
      for (const entry of payload.diaryEntries) {
        const targetBookId = validBookIds.has(entry.bookId) ? entry.bookId : fallbackBookId;
        this.saveDiaryEntry({ ...entry, bookId: targetBookId });
      }
      for (const memo of payload.memos) {
        this.insertMemo(memo);
      }
      for (const reactions of Object.values(payload.reactionsByMemo ?? {})) {
        if (Array.isArray(reactions) && reactions.length > 0) {
          this.insertBotReactions(reactions);
        }
      }
      for (const highlight of payload.highlights) {
        this.saveHighlight(highlight);
      }
      this.db.runSync(
        "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('settings', ?)",
        JSON.stringify(safeRestoredSettings),
      );
      this.db.runSync(
        "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('bots_seeded', ?)",
        JSON.stringify(true),
      );
      this.db.runSync(
        "INSERT OR REPLACE INTO app_settings (key, value_json) VALUES ('books_seeded', ?)",
        JSON.stringify(true),
      );
    });
  }

  eraseAllLocalData(): void {
    this.init();
    const memoRows = this.db.getAllSync<MemoRow>('SELECT * FROM memos');
    const diaryRows = this.db.getAllSync<DiaryEntryRow>('SELECT * FROM diary_entries');

    this.db.withTransactionSync(() => {
      this.db.runSync('DELETE FROM bot_reactions');
      this.db.runSync('DELETE FROM reaction_history');
      this.db.runSync('DELETE FROM memos');
      this.db.runSync('DELETE FROM highlights');
      this.db.runSync('DELETE FROM diary_entries');
      this.db.runSync('DELETE FROM diary_books');
      this.db.runSync('DELETE FROM squad_bots');
      this.db.runSync('DELETE FROM app_settings');
    });

    for (const row of memoRows) {
      deleteLocalMediaFile(row.media_uri);
      deleteLocalMediaFile(row.thumbnail_uri);
      deleteLocalMediaFile(row.audio_uri);
    }
    for (const row of diaryRows) {
      const uris = safeJsonParse<string[]>(row.media_uris_json, []);
      for (const uri of uris) {
        deleteLocalMediaFile(uri);
      }
    }
    clearAllLocalMediaDirs();

    this.initialized = false;
    this.init();
  }
}

/**
 * Pure TypeScript in-memory implementation of YourDayStore used by unit tests
 * and fallback environments so all persistence rules can be verified deterministically.
 */
export class InMemoryYourDayStore implements YourDayStore {
  private memos = new Map<string, MemoRecord>();
  private bots = new Map<string, SquadBot>();
  private botsSeeded = false;
  private reactions = new Map<string, BotReaction[]>();
  private history: { botId: string; templateId: string; usedAt: number }[] = [];
  private highlights = new Map<string, HighlightCollection>();
  private settings: AppSettings = { ...DEFAULT_APP_SETTINGS };
  private diaryBooks = new Map<string, DiaryBook>();
  private booksSeeded = false;
  private diaryEntries = new Map<string, DiaryEntry>();

  constructor() {
    this.init();
  }

  init(): void {
    if (!this.botsSeeded && this.bots.size === 0) {
      for (const bot of DEFAULT_SQUAD_BOTS) {
        this.bots.set(bot.id, { ...bot });
      }
      this.botsSeeded = true;
    }
    if (!this.booksSeeded && this.diaryBooks.size === 0) {
      this.diaryBooks.set(DEFAULT_DIARY_BOOK.id, { ...DEFAULT_DIARY_BOOK });
      this.booksSeeded = true;
    }
  }

  insertMemo(memo: MemoRecord): void {
    this.memos.set(memo.id, { ...memo });
  }

  getMemoById(id: string): MemoRecord | null {
    return this.memos.get(id) ?? null;
  }

  getActiveRingMemos(nowMs = Date.now()): MemoRecord[] {
    this.purgeExpiredBurnMemos(nowMs);
    return Array.from(this.memos.values())
      .filter(
        (m) =>
          m.expiresAt > nowMs &&
          !m.burnedAt &&
          (!m.isTimeCapsule || (m.capsuleUnlockAt != null && m.capsuleUnlockAt <= nowMs)),
      )
      .sort((a, b) => a.createdAt - b.createdAt);
  }

  getAllArchivedMemos(options?: { search?: string; tag?: string; nowMs?: number }): MemoRecord[] {
    const nowMs = options?.nowMs ?? Date.now();
    this.purgeExpiredBurnMemos(nowMs);
    let list = Array.from(this.memos.values())
      .filter(
        (m) =>
          !m.burnedAt &&
          !m.isBurnMode &&
          (!m.isTimeCapsule || (m.capsuleUnlockAt != null && m.capsuleUnlockAt <= nowMs)),
      )
      .sort((a, b) => b.createdAt - a.createdAt);

    if (options?.tag) {
      const normalized = options.tag.trim().toLowerCase().replace(/^#/, '');
      list = list.filter(
        (m) =>
          m.tags.some((t) => t.toLowerCase() === normalized) ||
          m.visionTags.some((t) => t.toLowerCase() === normalized),
      );
    }
    if (options?.search && options.search.trim().length > 0) {
      const search = options.search;
      list = list.filter((m) => matchesMemoSearch(m, search));
    }
    return list;
  }

  getMemosInMonth(year: number, monthIndex0: number, nowMs = Date.now()): MemoRecord[] {
    const start = new Date(year, monthIndex0, 1, 0, 0, 0, 0).getTime();
    const end = new Date(year, monthIndex0 + 1, 1, 0, 0, 0, 0).getTime();
    return this.getAllArchivedMemos({ nowMs }).filter(
      (m) => m.createdAt >= start && m.createdAt < end,
    );
  }

  getOnThisDayMemos(nowMs = Date.now()): MemoRecord[] {
    const today = new Date(nowMs);
    const todayYear = today.getFullYear();
    const todayMonth = today.getMonth();
    const todayDay = today.getDate();
    return this.getAllArchivedMemos({ nowMs }).filter((m) => {
      if (m.isBurnMode) return false;
      const d = new Date(m.createdAt);
      const isEarlierMonthOrYear =
        d.getFullYear() < todayYear ||
        (d.getFullYear() === todayYear && d.getMonth() < todayMonth);
      return isEarlierMonthOrYear && d.getDate() === todayDay;
    });
  }

  getSealedTimeCapsules(nowMs = Date.now()): SealedTimeCapsuleSummary[] {
    return Array.from(this.memos.values())
      .filter(
        (m) =>
          m.isTimeCapsule &&
          !m.isBurnMode &&
          m.capsuleUnlockAt != null &&
          m.capsuleUnlockAt > nowMs &&
          m.capsuleOpenedAt == null &&
          !m.burnedAt,
      )
      .sort((a, b) => (a.capsuleUnlockAt ?? 0) - (b.capsuleUnlockAt ?? 0))
      .map((m) => ({
        id: m.id,
        createdAt: m.createdAt,
        capsuleUnlockAt: m.capsuleUnlockAt ?? nowMs,
        mood: m.mood,
        isLocked: true,
      }));
  }

  getReadyTimeCapsules(nowMs = Date.now()): MemoRecord[] {
    return Array.from(this.memos.values())
      .filter(
        (m) =>
          m.isTimeCapsule &&
          !m.isBurnMode &&
          m.capsuleUnlockAt != null &&
          m.capsuleUnlockAt <= nowMs &&
          m.capsuleOpenedAt == null &&
          !m.burnedAt,
      )
      .sort((a, b) => (a.capsuleUnlockAt ?? 0) - (b.capsuleUnlockAt ?? 0));
  }

  markCapsuleOpened(memoId: string, nowMs = Date.now()): void {
    const existing = this.memos.get(memoId);
    if (existing) {
      this.memos.set(memoId, { ...existing, capsuleOpenedAt: nowMs });
    }
  }

  burnMemoPermanently(memoId: string): boolean {
    const existed = this.memos.delete(memoId);
    this.reactions.delete(memoId);
    if (existed) {
      for (const [hlId, hl] of this.highlights.entries()) {
        const filtered = hl.memoIds.filter((id) => id !== memoId);
        const coverChanged = hl.coverMemoId === memoId;
        if (filtered.length !== hl.memoIds.length || coverChanged) {
          this.highlights.set(hlId, {
            ...hl,
            memoIds: filtered,
            coverMemoId: coverChanged ? (filtered[0] ?? null) : hl.coverMemoId,
          });
        }
      }
    }
    return existed;
  }

  purgeExpiredBurnMemos(nowMs = Date.now()): number {
    let removed = 0;
    for (const memo of Array.from(this.memos.values())) {
      if (memo.isBurnMode && memo.expiresAt <= nowMs) {
        if (this.burnMemoPermanently(memo.id)) removed += 1;
      }
    }
    return removed;
  }

  getSquadBots(): SquadBot[] {
    return Array.from(this.bots.values()).sort((a, b) => a.sortOrder - b.sortOrder);
  }

  upsertSquadBot(bot: SquadBot): void {
    this.bots.set(bot.id, { ...bot });
  }

  deleteSquadBot(botId: string): void {
    this.bots.delete(botId);
    this.history = this.history.filter((h) => h.botId !== botId);
  }

  insertBotReactions(reactions: BotReaction[]): void {
    for (const r of reactions) {
      const existing = this.reactions.get(r.memoId) ?? [];
      this.reactions.set(r.memoId, [...existing.filter((e) => e.id !== r.id), r]);
      if (r.templateId) {
        this.recordTemplateUsage(r.botId, r.templateId, r.viewedAt);
      }
    }
  }

  getReactionsForMemo(memoId: string, nowMs = Date.now()): BotReaction[] {
    return (this.reactions.get(memoId) ?? [])
      .filter((r) => r.viewedAt <= nowMs)
      .sort((a, b) => a.viewedAt - b.viewedAt);
  }

  getReactionsForMemos(memoIds: string[], nowMs = Date.now()): BotReaction[] {
    const uniqueIds = Array.from(new Set(memoIds.filter(Boolean)));
    if (uniqueIds.length === 0) return [];
    const results: BotReaction[] = [];
    for (const memoId of uniqueIds) {
      const list = this.reactions.get(memoId);
      if (!list) continue;
      for (const reaction of list) {
        if (reaction.viewedAt <= nowMs) {
          results.push(reaction);
        }
      }
    }
    return results.sort((a, b) => a.viewedAt - b.viewedAt);
  }

  getAllReactionsForMemo(memoId: string): BotReaction[] {
    return (this.reactions.get(memoId) ?? []).sort((a, b) => a.viewedAt - b.viewedAt);
  }

  getRecentTemplateIds(botId?: string, limit = 12): string[] {
    return this.history
      .filter((h) => (botId ? h.botId === botId : true))
      .sort((a, b) => b.usedAt - a.usedAt)
      .slice(0, limit)
      .map((h) => h.templateId);
  }

  recordTemplateUsage(botId: string, templateId: string, usedAt: number): void {
    this.history.push({ botId, templateId, usedAt });
  }

  getHighlights(): HighlightCollection[] {
    return Array.from(this.highlights.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  saveHighlight(highlight: HighlightCollection): void {
    this.highlights.set(highlight.id, { ...highlight });
  }

  deleteHighlight(highlightId: string): void {
    this.highlights.delete(highlightId);
  }

  getSettings(): AppSettings {
    return { ...this.settings };
  }

  saveSettings(partial: Partial<AppSettings>): AppSettings {
    this.settings = { ...this.settings, ...partial };
    return { ...this.settings };
  }

  async getRecentNonBurnedMemos(limit: number, beforeMs: number): Promise<MemoRecord[]> {
    return Array.from(this.memos.values())
      .filter(
        (m) =>
          !m.burnedAt &&
          m.createdAt < beforeMs &&
          (!m.isBurnMode || m.expiresAt > beforeMs) &&
          (!m.isTimeCapsule || (m.capsuleUnlockAt != null && m.capsuleUnlockAt <= beforeMs)),
      )
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  async getLatestMemoTimestamp(beforeMs: number): Promise<number | null> {
    const list = await this.getRecentNonBurnedMemos(1, beforeMs);
    return list[0]?.createdAt ?? null;
  }

  async countTopicsSince(sinceMs: number, beforeMs: number): Promise<Record<string, number>> {
    const counts = new Map<string, number>();
    for (const memo of this.memos.values()) {
      if (
        memo.burnedAt ||
        memo.createdAt < sinceMs ||
        memo.createdAt >= beforeMs ||
        (memo.isBurnMode && memo.expiresAt <= beforeMs) ||
        (memo.isTimeCapsule && (memo.capsuleUnlockAt == null || memo.capsuleUnlockAt > beforeMs))
      ) {
        continue;
      }
      for (const topic of new Set([...memo.tags, ...memo.visionTags])) {
        counts.set(topic, (counts.get(topic) ?? 0) + 1);
      }
    }
    return Object.fromEntries(counts);
  }

  async countMomentsInMonth(year: number, monthIndex0: number, nowMs?: number): Promise<number> {
    return this.getMemosInMonth(year, monthIndex0, nowMs).length;
  }

  getMoodInsights(year: number, monthIndex0: number, nowMs = Date.now()): MoodInsightSummary {
    const memos = this.getMemosInMonth(year, monthIndex0, nowMs);
    return computeMoodInsights(memos);
  }

  getDiaryBooks(): DiaryBook[] {
    return Array.from(this.diaryBooks.values()).sort((a, b) => {
      if (a.isDefault !== b.isDefault) return a.isDefault ? -1 : 1;
      if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
      return a.createdAt - b.createdAt;
    });
  }

  getDiaryBookById(id: string): DiaryBook | null {
    return this.diaryBooks.get(id) ?? null;
  }

  saveDiaryBook(book: DiaryBook): void {
    this.diaryBooks.set(book.id, { ...book });
  }

  deleteDiaryBook(bookId: string): boolean {
    const target = this.diaryBooks.get(bookId);
    if (!target || this.diaryBooks.size <= 1) return false;
    this.diaryBooks.delete(bookId);
    for (const [entryId, entry] of Array.from(this.diaryEntries.entries())) {
      if (entry.bookId === bookId) {
        this.diaryEntries.delete(entryId);
      }
    }
    if (target.isDefault) {
      const next = this.getDiaryBooks()[0];
      if (next) {
        this.diaryBooks.set(next.id, { ...next, isDefault: true });
      }
    }
    return true;
  }

  getDiaryEntries(options?: { bookId?: string; search?: string }): DiaryEntry[] {
    let list = Array.from(this.diaryEntries.values());
    if (options?.bookId) {
      list = list.filter((e) => e.bookId === options.bookId);
    }
    if (options?.search && options.search.trim().length > 0) {
      const q = options.search;
      list = list.filter((e) => matchesDiarySearch(e, q));
    }
    return list.sort((a, b) => {
      if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
      return b.createdAt - a.createdAt;
    });
  }

  getDiaryEntryById(id: string): DiaryEntry | null {
    return this.diaryEntries.get(id) ?? null;
  }

  saveDiaryEntry(entry: DiaryEntry): void {
    this.diaryEntries.set(entry.id, {
      ...entry,
      mediaUris: [...(entry.mediaUris ?? [])],
      tags: [...(entry.tags ?? [])],
    });
    const parent = this.diaryBooks.get(entry.bookId);
    if (parent) {
      this.diaryBooks.set(entry.bookId, { ...parent, updatedAt: entry.updatedAt });
    }
  }

  deleteDiaryEntry(entryId: string): boolean {
    return this.diaryEntries.delete(entryId);
  }

  restoreFromBackup(payload: BackupArchivePayload): void {
    const currentSettings = this.getSettings();
    const nowMs = Date.now();
    this.memos.clear();
    this.reactions.clear();
    this.history = [];
    this.highlights.clear();
    this.diaryEntries.clear();
    this.diaryBooks.clear();
    this.bots.clear();

    const restoredBots =
      payload.squadBots.length > 0 ? payload.squadBots : DEFAULT_SQUAD_BOTS;
    for (const bot of restoredBots) {
      this.bots.set(bot.id, { ...bot });
    }
    this.botsSeeded = true;

    const rawBooks =
      payload.diaryBooks.length > 0
        ? payload.diaryBooks
        : [{ ...DEFAULT_DIARY_BOOK, createdAt: nowMs, updatedAt: nowMs }];
    const hasDefaultBook = rawBooks.some((b) => b.isDefault);
    const restoredBooks = rawBooks.map((b, idx) =>
      !hasDefaultBook && idx === 0 ? { ...b, isDefault: true } : b,
    );
    for (const book of restoredBooks) {
      this.diaryBooks.set(book.id, { ...book });
    }
    this.booksSeeded = true;

    const validBookIds = new Set(restoredBooks.map((b) => b.id));
    const fallbackBookId = restoredBooks.find((b) => b.isDefault)?.id ?? restoredBooks[0].id;
    for (const entry of payload.diaryEntries) {
      const targetBookId = validBookIds.has(entry.bookId) ? entry.bookId : fallbackBookId;
      this.saveDiaryEntry({ ...entry, bookId: targetBookId });
    }
    for (const memo of payload.memos) {
      this.insertMemo(memo);
    }
    for (const reactions of Object.values(payload.reactionsByMemo ?? {})) {
      if (Array.isArray(reactions) && reactions.length > 0) {
        this.insertBotReactions(reactions);
      }
    }
    for (const highlight of payload.highlights) {
      this.saveHighlight(highlight);
    }

    this.settings = {
      ...DEFAULT_APP_SETTINGS,
      ...(payload.settings ?? {}),
      pinEnabled: currentSettings.pinEnabled,
      biometricEnabled: currentSettings.biometricEnabled,
    };
  }

  eraseAllLocalData(): void {
    this.memos.clear();
    this.reactions.clear();
    this.history = [];
    this.highlights.clear();
    this.diaryEntries.clear();
    this.diaryBooks.clear();
    this.bots.clear();
    this.botsSeeded = false;
    this.booksSeeded = false;
    this.settings = { ...DEFAULT_APP_SETTINGS };
    clearAllLocalMediaDirs();
    this.init();
  }
}

let singletonStore: YourDayStore | null = null;

export function getYourDayStore(): YourDayStore {
  if (!singletonStore) {
    try {
      const sqliteStore = new SQLiteYourDayStore();
      sqliteStore.init();
      sqliteStore.getSettings();
      singletonStore = sqliteStore;
    } catch (error) {
      console.error(
        '[YourDayStore] SQLite initialization failed; falling back to volatile in-memory store:',
        error,
      );
      singletonStore = new InMemoryYourDayStore();
    }
  }
  return singletonStore;
}

export function fallbackToInMemoryStore(reason?: unknown): YourDayStore {
  if (reason !== undefined) {
    console.error(
      '[YourDayStore] Runtime SQLite startup query failed; falling back to volatile in-memory store:',
      reason,
    );
  }
  if (!(singletonStore instanceof InMemoryYourDayStore)) {
    singletonStore = new InMemoryYourDayStore();
  }
  return singletonStore;
}

export function resetYourDayStore(): void {
  singletonStore = null;
}
