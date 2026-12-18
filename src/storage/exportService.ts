import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { unzipSync, zipSync } from 'fflate';
import { DEFAULT_APP_SETTINGS } from '@/constants';
import type {
  AppSettings,
  BackupArchivePayload,
  BotReaction,
  DiaryBook,
  DiaryEntry,
  ExportBundleResult,
  HighlightCollection,
  MemoRecord,
  ParsedBackupArchive,
  RestoreBackupResult,
  SquadBot,
} from '@/types';
import { bytesToUtf8, toForwardSlashPath, utf8ToBytes } from '@/utils/bytes';
import { formatLocalDateKey, type YourDayStore } from './database';
import { storagePaths, writeLocalMediaBytes } from './paths';

const MAX_MEDIA_FILES_PER_BACKUP = 300;
const MAX_SINGLE_MEDIA_BYTES = 20 * 1024 * 1024; // 20 MB guard per image

function slugifyBookTitle(title: string, fallbackId: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || fallbackId;
}

function isSafeRelativeMediaPath(entryPath: string): boolean {
  const normalized = toForwardSlashPath(entryPath).replace(/^\/+/, '');
  if (normalized.includes('..')) return false;
  return /^(media|thumbs|audio)\/[a-zA-Z0-9._-]+$/.test(normalized);
}

function sanitizeExportSettings(settings: AppSettings): Partial<AppSettings> {
  return {
    themeMode: settings.themeMode,
    paperStyle: settings.paperStyle,
    defaultExpiry: settings.defaultExpiry,
    defaultSquadVibe: settings.defaultSquadVibe,
    blurOnBackground: settings.blurOnBackground,
    discreetMode: settings.discreetMode,
    capsuleAlertsEnabled: settings.capsuleAlertsEnabled,
    wrappedAlertsEnabled: settings.wrappedAlertsEnabled,
    dailyPromptEnabled: settings.dailyPromptEnabled,
    defaultAvatarStyle: settings.defaultAvatarStyle,
    bookshelfView: settings.bookshelfView ?? DEFAULT_APP_SETTINGS.bookshelfView,
  };
}

export function buildLocalExportZipBytes(
  store: YourDayStore,
  nowMs = Date.now(),
  options?: { mediaFiles?: Record<string, Uint8Array> },
): {
  zipBytes: Uint8Array;
  memoCount: number;
  diaryEntryCount: number;
  mediaCount: number;
} {
  const memos = store.getAllArchivedMemos({ nowMs }).filter((m) => !m.isBurnMode);
  const sealedCapsules = store.getSealedTimeCapsules(nowMs);
  const bots = store.getSquadBots();
  const highlights = store.getHighlights();
  const diaryBooks = store.getDiaryBooks();
  const diaryEntries = store.getDiaryEntries();
  const settings = sanitizeExportSettings(store.getSettings());
  const reactionsByMemo: Record<string, ReturnType<YourDayStore['getAllReactionsForMemo']>> = {};

  for (const memo of memos) {
    reactionsByMemo[memo.id] = store.getAllReactionsForMemo(memo.id);
  }

  const journalPayload = {
    app: 'YourDay' as const,
    motto: 'This app belongs to you, and for you only.',
    exportedAt: new Date(nowMs).toISOString(),
    memoCount: memos.length,
    diaryBookCount: diaryBooks.length,
    diaryEntryCount: diaryEntries.length,
    sealedCapsuleCount: sealedCapsules.length,
    memos,
    diaryBooks,
    diaryEntries,
    sealedCapsules,
    reactionsByMemo,
    squadBots: bots,
    highlights,
    settings,
  };

  const readableLines = [
    '# YourDay: Private Notebook Export',
    `Exported: ${new Date(nowMs).toLocaleString()}`,
    `Total Moments: ${memos.length}`,
    `Total Diary Entries: ${diaryEntries.length} across ${diaryBooks.length} book${diaryBooks.length === 1 ? '' : 's'}`,
    '',
    ...memos.map((m) => {
      const dateStr = new Date(m.createdAt).toLocaleString();
      const moodStr = m.mood ? ` [${m.mood}]` : '';
      const tagStr = m.tags.length > 0 ? ` (${m.tags.map((t) => `#${t}`).join(' ')})` : '';
      return `## ${dateStr}${moodStr}${tagStr}\n${m.caption || '(Visual moment)'}\n`;
    }),
  ].join('\n');

  const filesMap: Record<string, Uint8Array> = {
    'yourday-journal.json': utf8ToBytes(JSON.stringify(journalPayload, null, 2)),
    'yourday-readable.md': utf8ToBytes(readableLines),
  };

  const usedSlugs = new Set<string>();
  for (const book of diaryBooks) {
    let slug = slugifyBookTitle(book.title, book.id);
    if (usedSlugs.has(slug)) {
      slug = `${slug}-${book.id.slice(-4)}`;
    }
    usedSlugs.add(slug);

    const bookEntries = diaryEntries.filter((e) => e.bookId === book.id);
    const bookMarkdown = [
      `# ${book.title}`,
      ...(book.description ? [book.description, ''] : ['']),
      `Entries: ${bookEntries.length}`,
      '',
      ...bookEntries.map((entry) => {
        const dateStr = new Date(entry.createdAt).toLocaleString();
        const heading = entry.title ? `${entry.title} (${dateStr})` : dateStr;
        const moodStr = entry.mood ? ` [${entry.mood}]` : '';
        const tagStr =
          entry.tags.length > 0 ? `\nTags: ${entry.tags.map((t) => `#${t}`).join(' ')}` : '';
        return `## ${heading}${moodStr}\n${entry.body || '(Empty page)'}${tagStr}\n`;
      }),
    ].join('\n');
    filesMap[`books/${slug}.md`] = utf8ToBytes(bookMarkdown);
  }

  let mediaCount = 0;
  if (options?.mediaFiles) {
    for (const [relPath, bytes] of Object.entries(options.mediaFiles)) {
      if (
        mediaCount < MAX_MEDIA_FILES_PER_BACKUP &&
        isSafeRelativeMediaPath(relPath) &&
        bytes.length > 0 &&
        bytes.length <= MAX_SINGLE_MEDIA_BYTES
      ) {
        filesMap[relPath] = bytes;
        mediaCount += 1;
      }
    }
  }

  const zipBytes = zipSync(filesMap);

  return {
    zipBytes,
    memoCount: memos.length,
    diaryEntryCount: diaryEntries.length,
    mediaCount,
  };
}

async function collectLocalMediaBytesForExport(
  store: YourDayStore,
  nowMs: number,
): Promise<Record<string, Uint8Array>> {
  const candidates = new Set<string>();
  for (const memo of store.getAllArchivedMemos({ nowMs })) {
    if (memo.isBurnMode) continue;
    if (memo.mediaUri) candidates.add(memo.mediaUri);
    if (memo.thumbnailUri) candidates.add(memo.thumbnailUri);
    if (memo.audioUri) candidates.add(memo.audioUri);
  }
  for (const entry of store.getDiaryEntries()) {
    for (const uri of entry.mediaUris) {
      if (uri) candidates.add(uri);
    }
  }

  const mediaFiles: Record<string, Uint8Array> = {};
  let count = 0;
  for (const rawPath of candidates) {
    if (count >= MAX_MEDIA_FILES_PER_BACKUP) break;
    const rel = storagePaths.toRelativeDocumentPath(rawPath);
    if (!isSafeRelativeMediaPath(rel)) continue;
    try {
      const resolved = storagePaths.resolveDocumentPath(rel);
      const file = new File(resolved);
      if (!file.exists) continue;
      const bytes = await file.bytes();
      if (bytes.length > 0 && bytes.length <= MAX_SINGLE_MEDIA_BYTES) {
        mediaFiles[rel] = bytes;
        count += 1;
      }
    } catch {
      // Skip unreadable or missing local media gracefully
    }
  }
  return mediaFiles;
}

export async function exportLocalBackupZip(
  store: YourDayStore,
  options?: { share?: boolean; nowMs?: number },
): Promise<ExportBundleResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const mediaFiles = await collectLocalMediaBytesForExport(store, nowMs);
  const { zipBytes, memoCount, mediaCount } = buildLocalExportZipBytes(store, nowMs, {
    mediaFiles,
  });
  const fileName = `YourDay_Backup_${formatLocalDateKey(nowMs)}.zip`;
  const targetFile = new File(Paths.cache, fileName);
  await targetFile.write(zipBytes);

  let shared = false;
  if (options?.share) {
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(targetFile.uri, {
        mimeType: 'application/zip',
        dialogTitle: 'Export YourDay Private Notebook',
      });
      shared = true;
    }
  }

  return {
    zipPath: targetFile.uri,
    memoCount,
    mediaCount,
    shared,
    createdAt: nowMs,
  };
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === 'string');
}

function normalizeMemoRecord(raw: unknown): MemoRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.createdAt !== 'number') {
    return null;
  }
  return {
    id: r.id,
    kind: (typeof r.kind === 'string' ? r.kind : 'text') as MemoRecord['kind'],
    createdAt: r.createdAt,
    expiresAt: typeof r.expiresAt === 'number' ? r.expiresAt : r.createdAt + 86_400_000,
    expiryDuration: (typeof r.expiryDuration === 'string'
      ? r.expiryDuration
      : '24h') as MemoRecord['expiryDuration'],
    isBurnMode: Boolean(r.isBurnMode),
    burnedAt: typeof r.burnedAt === 'number' ? r.burnedAt : null,
    isTimeCapsule: Boolean(r.isTimeCapsule),
    capsuleUnlockAt: typeof r.capsuleUnlockAt === 'number' ? r.capsuleUnlockAt : null,
    capsuleOpenedAt: typeof r.capsuleOpenedAt === 'number' ? r.capsuleOpenedAt : null,
    caption: typeof r.caption === 'string' ? r.caption : '',
    mediaUri: typeof r.mediaUri === 'string' ? r.mediaUri : null,
    thumbnailUri: typeof r.thumbnailUri === 'string' ? r.thumbnailUri : null,
    audioUri: typeof r.audioUri === 'string' ? r.audioUri : null,
    audioDurationMs: typeof r.audioDurationMs === 'number' ? r.audioDurationMs : null,
    transcript: typeof r.transcript === 'string' ? r.transcript : null,
    cardBackground: typeof r.cardBackground === 'string' ? r.cardBackground : null,
    mood: (typeof r.mood === 'string' ? r.mood : null) as MemoRecord['mood'],
    energyLevel: typeof r.energyLevel === 'number' ? r.energyLevel : null,
    songOrActivityTag: typeof r.songOrActivityTag === 'string' ? r.songOrActivityTag : null,
    weatherLabel: typeof r.weatherLabel === 'string' ? r.weatherLabel : null,
    canvasElements: Array.isArray(r.canvasElements)
      ? (r.canvasElements as MemoRecord['canvasElements'])
      : [],
    stickers: Array.isArray(r.stickers) ? (r.stickers as MemoRecord['stickers']) : [],
    tags: asStringArray(r.tags),
    squadVibe: (typeof r.squadVibe === 'string'
      ? r.squadVibe
      : 'quiet_comfort') as MemoRecord['squadVibe'],
    visionTags: asStringArray(r.visionTags),
    dominantColor: typeof r.dominantColor === 'string' ? r.dominantColor : null,
    brightness: (typeof r.brightness === 'string' ? r.brightness : null) as MemoRecord['brightness'],
    warmth: (typeof r.warmth === 'string' ? r.warmth : null) as MemoRecord['warmth'],
    sentimentScore: typeof r.sentimentScore === 'number' && Number.isFinite(r.sentimentScore)
      ? r.sentimentScore
      : 0,
    detectedEmotion: (typeof r.detectedEmotion === 'string'
      ? r.detectedEmotion
      : 'neutral') as MemoRecord['detectedEmotion'],
  };
}

function normalizeDiaryBook(raw: unknown, idx: number): DiaryBook | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.title !== 'string') {
    return null;
  }
  const nowMs = Date.now();
  return {
    id: r.id,
    title: r.title.trim() || 'Untitled Book',
    description: typeof r.description === 'string' ? r.description : '',
    coverColor: typeof r.coverColor === 'string' ? r.coverColor : '#C96B4B',
    coverIcon: (typeof r.coverIcon === 'string' ? r.coverIcon : 'book') as DiaryBook['coverIcon'],
    paperStyle: (typeof r.paperStyle === 'string'
      ? r.paperStyle
      : 'classic_ruled') as DiaryBook['paperStyle'],
    isDefault: Boolean(r.isDefault),
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : nowMs,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : nowMs,
    sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : idx,
  };
}

function normalizeDiaryEntry(raw: unknown): DiaryEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    !r.id.trim() ||
    typeof r.bookId !== 'string' ||
    !r.bookId.trim()
  ) {
    return null;
  }
  const nowMs = Date.now();
  return {
    id: r.id,
    bookId: r.bookId,
    title: typeof r.title === 'string' ? r.title : '',
    body: typeof r.body === 'string' ? r.body : '',
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : nowMs,
    updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : nowMs,
    mood: (typeof r.mood === 'string' ? r.mood : null) as DiaryEntry['mood'],
    weatherLabel: typeof r.weatherLabel === 'string' ? r.weatherLabel : null,
    mediaUris: asStringArray(r.mediaUris),
    tags: asStringArray(r.tags),
    isPinned: Boolean(r.isPinned),
  };
}

function normalizeSquadBot(raw: unknown, idx: number): SquadBot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.name !== 'string') {
    return null;
  }
  const rawDelay = Array.isArray(r.delayRangeSec) ? r.delayRangeSec : [10, 40];
  const delayMin = typeof rawDelay[0] === 'number' ? rawDelay[0] : 10;
  const delayMax = typeof rawDelay[1] === 'number' ? rawDelay[1] : 40;
  return {
    id: r.id,
    name: r.name,
    bio: typeof r.bio === 'string' ? r.bio : '',
    avatarStyle: (typeof r.avatarStyle === 'string'
      ? r.avatarStyle
      : 'notionists') as SquadBot['avatarStyle'],
    avatarSeed: typeof r.avatarSeed === 'string' ? r.avatarSeed : r.name,
    avatarBgColor: typeof r.avatarBgColor === 'string' ? r.avatarBgColor : '#FCE38A',
    isActive: r.isActive === undefined ? true : Boolean(r.isActive),
    isCustom: Boolean(r.isCustom),
    languageVibe: (typeof r.languageVibe === 'string'
      ? r.languageVibe
      : 'soft_english') as SquadBot['languageVibe'],
    delayRangeSec: [delayMin, delayMax],
    activeWindowHours:
      Array.isArray(r.activeWindowHours) &&
      r.activeWindowHours.length === 2 &&
      typeof r.activeWindowHours[0] === 'number' &&
      typeof r.activeWindowHours[1] === 'number'
        ? [r.activeWindowHours[0], r.activeWindowHours[1]]
        : null,
    favoriteTags: asStringArray(r.favoriteTags),
    emojiWeights:
      r.emojiWeights && typeof r.emojiWeights === 'object' && !Array.isArray(r.emojiWeights)
        ? (r.emojiWeights as Record<string, number>)
        : {},
    vibeAffinity: (typeof r.vibeAffinity === 'string'
      ? r.vibeAffinity
      : 'quiet_comfort') as SquadBot['vibeAffinity'],
    sortOrder: typeof r.sortOrder === 'number' ? r.sortOrder : idx,
  };
}

function normalizeHighlight(raw: unknown): HighlightCollection | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== 'string' || !r.id.trim() || typeof r.title !== 'string') {
    return null;
  }
  return {
    id: r.id,
    title: r.title,
    coverEmoji: typeof r.coverEmoji === 'string' ? r.coverEmoji : 'chapter',
    coverMemoId: typeof r.coverMemoId === 'string' ? r.coverMemoId : null,
    createdAt: typeof r.createdAt === 'number' ? r.createdAt : Date.now(),
    memoIds: asStringArray(r.memoIds),
  };
}

function normalizeReaction(raw: unknown): BotReaction | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (
    typeof r.id !== 'string' ||
    typeof r.memoId !== 'string' ||
    typeof r.botId !== 'string' ||
    typeof r.viewedAt !== 'number'
  ) {
    return null;
  }
  return {
    id: r.id,
    memoId: r.memoId,
    botId: r.botId,
    viewedAt: r.viewedAt,
    emoji: typeof r.emoji === 'string' ? r.emoji : 'sparkle',
    noteText: typeof r.noteText === 'string' ? r.noteText : null,
    templateId: typeof r.templateId === 'string' ? r.templateId : null,
    pollVoteIndex: typeof r.pollVoteIndex === 'number' ? r.pollVoteIndex : null,
    sliderValue: typeof r.sliderValue === 'number' ? r.sliderValue : null,
    promptReply: typeof r.promptReply === 'string' ? r.promptReply : null,
  };
}

export function parseLocalBackupZipBytes(zipBytes: Uint8Array): ParsedBackupArchive {
  if (zipBytes.length === 0) {
    throw new Error('The selected ZIP file is empty.');
  }
  let entries: Record<string, Uint8Array>;
  try {
    entries = unzipSync(zipBytes);
  } catch {
    throw new Error('This file is not a valid ZIP archive.');
  }

  const journalBytes = entries['yourday-journal.json'];
  if (!journalBytes) {
    throw new Error('This ZIP does not contain a YourDay backup (missing yourday-journal.json).');
  }

  let rawJson: unknown;
  try {
    rawJson = JSON.parse(bytesToUtf8(journalBytes));
  } catch {
    throw new Error('The backup data inside this ZIP is unreadable.');
  }

  if (!rawJson || typeof rawJson !== 'object') {
    throw new Error('Invalid YourDay backup format.');
  }

  const doc = rawJson as Record<string, unknown>;
  if (doc.app !== 'YourDay' || !Array.isArray(doc.memos)) {
    throw new Error('This archive does not look like a YourDay backup.');
  }

  const memos = doc.memos
    .map((m) => normalizeMemoRecord(m))
    .filter((m): m is MemoRecord => m !== null);
  const diaryBooks = Array.isArray(doc.diaryBooks)
    ? doc.diaryBooks
        .map((b, idx) => normalizeDiaryBook(b, idx))
        .filter((b): b is DiaryBook => b !== null)
    : [];
  const diaryEntries = Array.isArray(doc.diaryEntries)
    ? doc.diaryEntries
        .map((e) => normalizeDiaryEntry(e))
        .filter((e): e is DiaryEntry => e !== null)
    : [];
  const squadBots = Array.isArray(doc.squadBots)
    ? doc.squadBots
        .map((bot, idx) => normalizeSquadBot(bot, idx))
        .filter((bot): bot is SquadBot => bot !== null)
    : [];
  const highlights = Array.isArray(doc.highlights)
    ? doc.highlights
        .map((hl) => normalizeHighlight(hl))
        .filter((hl): hl is HighlightCollection => hl !== null)
    : [];

  const reactionsByMemo: Record<string, BotReaction[]> = {};
  if (doc.reactionsByMemo && typeof doc.reactionsByMemo === 'object') {
    for (const [memoId, rawList] of Object.entries(doc.reactionsByMemo as Record<string, unknown>)) {
      if (!Array.isArray(rawList)) continue;
      const valid = rawList
        .map((item) => normalizeReaction(item))
        .filter((item): item is BotReaction => item !== null);
      if (valid.length > 0) {
        reactionsByMemo[memoId] = valid;
      }
    }
  }

  const mediaFiles: Record<string, Uint8Array> = {};
  let mediaCount = 0;
  for (const [entryName, bytes] of Object.entries(entries)) {
    if (mediaCount >= MAX_MEDIA_FILES_PER_BACKUP) break;
    if (
      isSafeRelativeMediaPath(entryName) &&
      bytes.length > 0 &&
      bytes.length <= MAX_SINGLE_MEDIA_BYTES
    ) {
      mediaFiles[toForwardSlashPath(entryName).replace(/^\/+/, '')] = bytes;
      mediaCount += 1;
    }
  }

  const rawSettings =
    doc.settings && typeof doc.settings === 'object' && !Array.isArray(doc.settings)
      ? (doc.settings as Partial<AppSettings>)
      : undefined;

  const exportedAt = typeof doc.exportedAt === 'string' ? doc.exportedAt : new Date().toISOString();
  const payload: BackupArchivePayload = {
    app: 'YourDay',
    exportedAt,
    memos,
    diaryBooks,
    diaryEntries,
    reactionsByMemo,
    squadBots,
    highlights,
    settings: rawSettings,
  };

  return {
    payload,
    mediaFiles,
    summary: {
      exportedAt,
      memoCount: memos.length,
      diaryBookCount: Math.max(1, diaryBooks.length),
      diaryEntryCount: diaryEntries.length,
      highlightCount: highlights.length,
      mediaCount,
    },
  };
}

export async function pickAndParseLocalBackupZip(): Promise<ParsedBackupArchive | null> {
  const picked = await File.pickFileAsync({
    multipleFiles: false,
    mimeTypes: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream'],
  });
  if (picked.canceled || !picked.result) {
    return null;
  }
  const file = picked.result;
  let bytes: Uint8Array;
  try {
    bytes = await file.bytes();
  } catch {
    const ab = await file.arrayBuffer();
    bytes = new Uint8Array(ab);
  }
  return parseLocalBackupZipBytes(bytes);
}

export async function applyParsedBackupArchive(
  store: YourDayStore,
  parsed: ParsedBackupArchive,
): Promise<RestoreBackupResult> {
  let restoredMediaCount = 0;
  const writtenPathMap = new Map<string, string>();
  for (const [relPath, bytes] of Object.entries(parsed.mediaFiles)) {
    const savedRel = await writeLocalMediaBytes(relPath, bytes);
    if (savedRel) {
      writtenPathMap.set(relPath, savedRel);
      restoredMediaCount += 1;
    }
  }

  const remapPath = (uri: string | null | undefined): string | null => {
    if (!uri) return null;
    const rel = storagePaths.toRelativeDocumentPath(uri);
    return writtenPathMap.get(rel) ?? uri;
  };

  const remappedPayload: BackupArchivePayload = {
    ...parsed.payload,
    memos: parsed.payload.memos.map((m) => ({
      ...m,
      mediaUri: remapPath(m.mediaUri),
      thumbnailUri: remapPath(m.thumbnailUri),
      audioUri: remapPath(m.audioUri),
    })),
    diaryEntries: parsed.payload.diaryEntries.map((e) => ({
      ...e,
      mediaUris: e.mediaUris
        .map((u) => remapPath(u))
        .filter((u): u is string => Boolean(u)),
    })),
  };

  store.restoreFromBackup(remappedPayload);

  return {
    memoCount: remappedPayload.memos.length,
    diaryBookCount: store.getDiaryBooks().length,
    diaryEntryCount: remappedPayload.diaryEntries.length,
    mediaCount: restoredMediaCount,
    restoredAt: Date.now(),
  };
}
