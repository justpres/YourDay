import * as FileSystem from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { unzipSync, zipSync } from 'fflate';
import { EXPIRY_DURATIONS_MS } from '@/constants';
import {
  clearUserPin,
  getStoredPinLength,
  hasStoredPin,
  inspectStoredPinState,
  promptBiometricUnlock,
  saveUserPin,
  shouldShowLockGate,
  verifyUserPin,
} from '@/security/lockService';
import {
  formatLocalDateKey,
  InMemoryYourDayStore,
  matchesMemoSearch,
  SQLiteYourDayStore,
} from '@/storage/database';
import {
  applyParsedBackupArchive,
  buildLocalExportZipBytes,
  exportLocalBackupZip,
  parseLocalBackupZipBytes,
} from '@/storage/exportService';
import { createStoragePaths, persistMediaLocally } from '@/storage/paths';
import {
  DAY_PAPER_THEME,
  MIDNIGHT_SKETCHPAD_THEME,
  resolvePaperTheme,
} from '@/theme/tokens';
import type { MemoRecord } from '@/types';
import { base64ToBytes, bytesToUtf8, toForwardSlashPath } from '@/utils/bytes';

function createSampleMemo(overrides: Partial<MemoRecord> = {}): MemoRecord {
  const createdAt = new Date(2026, 11, 7, 10, 0, 0).getTime();
  return {
    id: `m-${Math.random().toString(36).slice(2, 7)}`,
    kind: 'text',
    createdAt,
    expiresAt: createdAt + EXPIRY_DURATIONS_MS['24h'],
    expiryDuration: '24h',
    isBurnMode: false,
    isTimeCapsule: false,
    caption: 'Hello quiet notebook',
    canvasElements: [],
    stickers: [],
    tags: ['cozy'],
    squadVibe: 'quiet_comfort',
    visionTags: [],
    sentimentScore: 1,
    detectedEmotion: 'peaceful',
    ...overrides,
  };
}

describe('Local Storage, Expiry/Burn, Time Capsules, Export, Theme & Lock Security', () => {
  it('preserves file:/// and content:// URI schemes and rejects non-ASCII base64 chars', () => {
    expect(toForwardSlashPath('file:///data/user/0//com.yourday/files/')).toBe(
      'file:///data/user/0/com.yourday/files/',
    );
    expect(toForwardSlashPath('content://media/picker//123')).toBe('content://media/picker/123');
    expect(toForwardSlashPath('media\\sub//photo.jpg')).toBe('media/sub/photo.jpg');

    const paths = createStoragePaths();
    expect(paths.documentDir.startsWith('file:///')).toBe(true);
    const resolved = paths.resolveDocumentPath('media/memo-1.jpg');
    expect(resolved.startsWith('file:///')).toBe(true);
    // Calling resolveDocumentPath twice must be idempotent
    expect(paths.resolveDocumentPath(resolved)).toBe(resolved);

    expect(() => base64ToBytes('AB\u0100D')).toThrow('Invalid base64 character');
    expect(() => base64ToBytes('A')).toThrow('Invalid base64 length');
    expect(() => base64ToBytes('AA=A')).toThrow('Invalid base64 padding');
  });

  it('awaits async File.copy with overwrite, falls back to bytes/write on copy failure, and sanitizes filenames', async () => {
    const copySpy = jest.spyOn(FileSystem.File.prototype, 'copy').mockResolvedValue(undefined);
    try {
      const rel = await persistMediaLocally(
        'content://media/picker/0/com.android.providers.media.photopicker/media/123',
        'media',
        'memo-1.photopicker/media/123',
      );
      expect(rel).toBe('media/memo-1.photopicker_media_123');
      expect(copySpy).toHaveBeenCalledWith(expect.anything(), { overwrite: true });
    } finally {
      copySpy.mockRestore();
    }

    // Fallback when copy rejects (e.g. Android SAF content:// provider)
    const failingCopy = jest
      .spyOn(FileSystem.File.prototype, 'copy')
      .mockRejectedValue(new Error('copy failed'));
    const bytesSpy = jest
      .spyOn(FileSystem.File.prototype, 'bytes')
      .mockResolvedValue(new Uint8Array([1, 2, 3, 4]));
    const writeSpy = jest.spyOn(FileSystem.File.prototype, 'write').mockResolvedValue(undefined);
    try {
      const rel = await persistMediaLocally('content://media/picker/99', 'media', 'fallback.jpg');
      expect(rel).toBe('media/fallback.jpg');
      expect(writeSpy).toHaveBeenCalledWith(new Uint8Array([1, 2, 3, 4]));
    } finally {
      failingCopy.mockRestore();
      bytesSpy.mockRestore();
      writeSpy.mockRestore();
    }
  });

  it('initializes SQLiteYourDayStore without recursing, resets on failure, and tracks bots_seeded', () => {
    const execSync = jest.fn();
    const runSync = jest.fn(() => ({ changes: 1, lastInsertRowId: 1 }));
    const getFirstSync = jest.fn((sql: string) => {
      if (sql.includes('COUNT(*)')) return { count: 0 };
      return null;
    });
    const withTransactionSync = jest.fn((fn: () => void) => fn());
    const fakeDb = {
      execSync,
      runSync,
      getFirstSync,
      getAllSync: jest.fn(() => []),
      withTransactionSync,
      closeSync: jest.fn(),
    } as unknown as SQLiteDatabase;

    const sqliteStore = new SQLiteYourDayStore(fakeDb);
    expect(() => sqliteStore.init()).not.toThrow();
    // Seeds 4 default squad bots + 1 bots_seeded flag + 1 default app_settings row + 1 default diary book + 1 books_seeded flag
    expect(runSync).toHaveBeenCalledTimes(8);
    expect(withTransactionSync).toHaveBeenCalled();

    // If SCHEMA_SQL throws on first init, initialized flag resets so retry executes
    const failingDb = {
      execSync: jest.fn((sql: string) => {
        if (sql.includes('CREATE TABLE')) throw new Error('disk full');
      }),
      runSync: jest.fn(),
      getFirstSync: jest.fn(() => null),
      getAllSync: jest.fn(() => []),
      withTransactionSync: jest.fn((fn: () => void) => fn()),
      closeSync: jest.fn(),
    } as unknown as SQLiteDatabase;
    const retryStore = new SQLiteYourDayStore(failingDb);
    expect(() => retryStore.init()).toThrow('disk full');
    expect(() => retryStore.init()).toThrow('disk full');
  });

  it('handles 12h/24h/48h expiry, excludes active burn memos from archive, scrubs highlights, and computes mood insights', () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 12, 0, 0).getTime();

    const active12h = createSampleMemo({
      id: 'active-12h',
      createdAt: now - 2 * 3600_000,
      expiresAt: now + 10 * 3600_000,
      expiryDuration: '12h',
      caption: 'Morning iced matcha',
      tags: ['matcha', 'constructor'],
      sentimentScore: 3,
    });
    const activeBurn = createSampleMemo({
      id: 'burn-active',
      createdAt: now - 1 * 3600_000,
      expiresAt: now + 10 * 3600_000,
      isBurnMode: true,
      caption: 'Active burn note stays out of archive',
    });
    const expiredBurn = createSampleMemo({
      id: 'burn-expired',
      createdAt: now - 30 * 3600_000,
      expiresAt: now - 1000,
      isBurnMode: true,
      caption: 'Temporary 2am vent',
    });
    const throwback = createSampleMemo({
      id: 'last-month-same-day',
      createdAt: new Date(2026, 10, 7, 9, 0, 0).getTime(),
      expiresAt: new Date(2026, 10, 8, 9, 0, 0).getTime(),
      caption: 'Rainy November coffee',
      tags: ['coffee'],
    });

    store.insertMemo(active12h);
    store.insertMemo(activeBurn);
    store.insertMemo(expiredBurn);
    store.insertMemo(throwback);

    store.saveHighlight({
      id: 'hl-1',
      title: 'Favorites',
      coverEmoji: '✨',
      coverMemoId: 'burn-active',
      createdAt: now,
      memoIds: ['burn-active', 'active-12h'],
    });

    const active = store.getActiveRingMemos(now);
    expect(active.map((m) => m.id)).toEqual(['active-12h', 'burn-active']);
    // Burned expired memo must be permanently removed
    expect(store.getMemoById('burn-expired')).toBeNull();
    // Active burn memo must NOT appear in archived memos
    expect(store.getAllArchivedMemos({ nowMs: now }).map((m) => m.id)).not.toContain('burn-active');

    // Burning a memo scrubs it from highlights and updates coverMemoId
    expect(store.burnMemoPermanently('burn-active')).toBe(true);
    const hl = store.getHighlights()[0];
    expect(hl.memoIds).toEqual(['active-12h']);
    expect(hl.coverMemoId).toBe('active-12h');

    // On This Day matches same day-of-month strictly from an earlier month/year (excludes future dates)
    const futureSameDay = createSampleMemo({
      id: 'future-same-day',
      createdAt: new Date(2027, 0, 7, 9, 0, 0).getTime(),
      expiresAt: new Date(2027, 0, 8, 9, 0, 0).getTime(),
      caption: 'Future clock-skew memo',
    });
    store.insertMemo(futureSameDay);
    const onThisDay = store.getOnThisDayMemos(now);
    expect(onThisDay.map((m) => m.id)).toEqual(['last-month-same-day']);

    // Tag & text search filtering (including leading '#' prefix and mood matching)
    expect(store.getAllArchivedMemos({ tag: 'matcha', nowMs: now }).map((m) => m.id)).toEqual([
      'active-12h',
    ]);
    expect(store.getAllArchivedMemos({ search: '#matcha', nowMs: now }).map((m) => m.id)).toEqual([
      'active-12h',
    ]);
    expect(store.getAllArchivedMemos({ search: 'november', nowMs: now }).map((m) => m.id)).toEqual([
      'last-month-same-day',
    ]);
    expect(matchesMemoSearch({ ...active12h, mood: 'peaceful' }, 'peaceful')).toBe(true);

    // Deleting a custom bot cleans up its reaction_history
    store.recordTemplateUsage('bot-temp', 'hs-en-01', now);
    expect(store.getRecentTemplateIds('bot-temp', 5)).toEqual(['hs-en-01']);
    store.deleteSquadBot('bot-temp');
    expect(store.getRecentTemplateIds('bot-temp', 5)).toEqual([]);

    // InMemory mood insights parity & prototype-key safety
    const insights = store.getMoodInsights(2026, 11, now);
    expect(insights.momentsThisMonth).toBe(1);
    expect(insights.lightestDayOfWeek).toBe('Monday');
    expect(insights.lightestTimeOfDay).toBe('morning');
    expect(insights.topTags).toEqual(
      expect.arrayContaining([{ tag: 'constructor', count: 1 }]),
    );
  });

  it('enforces Time Capsule sealing until unlock timestamp', () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 12, 0, 0).getTime();
    const unlockAt = now + 7 * 86_400_000;

    store.insertMemo(
      createSampleMemo({
        id: 'cap-1',
        createdAt: now,
        expiresAt: now + EXPIRY_DURATIONS_MS['24h'],
        isTimeCapsule: true,
        capsuleUnlockAt: unlockAt,
        caption: 'Dear future me, you made it!',
      }),
    );

    expect(store.getSealedTimeCapsules(now)).toHaveLength(1);
    expect(store.getReadyTimeCapsules(now)).toHaveLength(0);
    // Sealed capsule stays hidden from active ring & archive until unlockAt
    expect(store.getActiveRingMemos(now)).toHaveLength(0);
    expect(store.getAllArchivedMemos({ nowMs: now })).toHaveLength(0);

    // After unlockAt passes
    const afterUnlock = unlockAt + 1000;
    expect(store.getSealedTimeCapsules(afterUnlock)).toHaveLength(0);
    expect(store.getReadyTimeCapsules(afterUnlock).map((m) => m.id)).toEqual(['cap-1']);

    store.markCapsuleOpened('cap-1', afterUnlock);
    expect(store.getReadyTimeCapsules(afterUnlock)).toHaveLength(0);
  });

  it('builds a valid local ZIP export excluding burn memos, including sealedCapsules, and awaiting File.write before share', async () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 12, 0, 0).getTime();
    store.insertMemo(
      createSampleMemo({
        id: 'exp-1',
        createdAt: now,
        caption: 'Export me safely',
        mediaUri: 'media/photo.jpg',
      }),
    );
    store.insertMemo(
      createSampleMemo({
        id: 'exp-burn',
        createdAt: now,
        expiresAt: now + 3600_000,
        isBurnMode: true,
        caption: 'Burn secret must not export',
      }),
    );
    store.insertMemo(
      createSampleMemo({
        id: 'exp-cap',
        createdAt: now,
        isTimeCapsule: true,
        capsuleUnlockAt: now + 7 * 86_400_000,
        caption: 'Sealed capsule content stays private',
      }),
    );

    const { zipBytes, memoCount, mediaCount } = buildLocalExportZipBytes(store, now);
    expect(memoCount).toBe(1);
    expect(mediaCount).toBe(0);
    const files = unzipSync(zipBytes);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(['yourday-journal.json', 'yourday-readable.md']),
    );
    const payload = JSON.parse(bytesToUtf8(files['yourday-journal.json'])) as {
      memos: MemoRecord[];
      sealedCapsules: { id: string }[];
      motto: string;
    };
    expect(payload.motto).toBe('This app belongs to you, and for you only.');
    expect(payload.memos.map((m) => m.id)).toEqual(['exp-1']);
    expect(payload.sealedCapsules.map((c) => c.id)).toEqual(['exp-cap']);

    // Ensure exportLocalBackupZip awaits targetFile.write() BEFORE Sharing.shareAsync()
    const callOrder: string[] = [];
    const writeSpy = jest
      .spyOn(FileSystem.File.prototype, 'write')
      .mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 10));
        callOrder.push('write');
      });
    const shareSpy = jest
      .spyOn(Sharing, 'shareAsync')
      .mockImplementation(async () => {
        callOrder.push('share');
      });
    try {
      const res = await exportLocalBackupZip(store, { share: true, nowMs: now });
      expect(callOrder).toEqual(['write', 'share']);
      expect(res.shared).toBe(true);
      expect(res.zipPath).toContain(`YourDay_Backup_${formatLocalDateKey(now)}.zip`);
    } finally {
      writeSpy.mockRestore();
      shareSpy.mockRestore();
    }
  });

  it('resolves Day Paper and Midnight Sketchpad themes accurately', () => {
    expect(resolvePaperTheme('day_paper', 'dark')).toEqual(DAY_PAPER_THEME);
    expect(resolvePaperTheme('midnight_sketchpad', 'light')).toEqual(MIDNIGHT_SKETCHPAD_THEME);
    expect(resolvePaperTheme('system', 'dark')).toEqual(MIDNIGHT_SKETCHPAD_THEME);
    expect(resolvePaperTheme('system', 'light')).toEqual(DAY_PAPER_THEME);
  });

  it('hashes & verifies PIN asynchronously, tracks pinLength, handles SecureStore errors, and configures biometric options', async () => {
    await clearUserPin();
    expect(await getStoredPinLength()).toBeNull();
    expect(await inspectStoredPinState()).toEqual({ status: 'missing' });

    await saveUserPin('246810');
    expect(await hasStoredPin()).toBe(true);
    expect(await getStoredPinLength()).toBe(6);
    expect(await inspectStoredPinState()).toEqual({ status: 'present', pinLength: 6 });
    expect(await verifyUserPin('246810')).toBe(true);
    expect(await verifyUserPin('123456')).toBe(false);

    // SecureStore failure must return status:'error' in inspectStoredPinState and false/null in helpers
    const getSpy = jest
      .spyOn(SecureStore, 'getItemAsync')
      .mockRejectedValueOnce(new Error('KeyStore error'))
      .mockRejectedValueOnce(new Error('KeyStore error'))
      .mockRejectedValueOnce(new Error('KeyStore error'))
      .mockRejectedValueOnce(new Error('KeyStore error'));
    try {
      expect(await inspectStoredPinState()).toEqual({ status: 'error' });
      expect(await hasStoredPin()).toBe(false);
      expect(await getStoredPinLength()).toBeNull();
      expect(await verifyUserPin('246810')).toBe(false);
    } finally {
      getSpy.mockRestore();
    }

    const authSpy = jest.spyOn(LocalAuthentication, 'authenticateAsync');
    await promptBiometricUnlock({ hasAppPinFallback: true });
    expect(authSpy).toHaveBeenLastCalledWith(
      expect.objectContaining({
        disableDeviceFallback: true,
        cancelLabel: 'Use PIN',
      }),
    );

    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: true }, false)).toBe(true);
    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: true }, true)).toBe(false);
    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: false }, false)).toBe(false);
    await clearUserPin();
  });

  it('seeds default Diary Book, supports CRUD, search, pin sorting, last-book protection, and per-book ZIP Markdown export', () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 20, 0, 0).getTime();

    const initialBooks = store.getDiaryBooks();
    expect(initialBooks).toHaveLength(1);
    expect(initialBooks[0].title).toBe('My Daily Diary');
    expect(initialBooks[0].isDefault).toBe(true);

    // Cannot delete the last remaining diary book
    expect(store.deleteDiaryBook(initialBooks[0].id)).toBe(false);

    // Create a second custom book
    store.saveDiaryBook({
      id: 'book-travel',
      title: 'Kyoto Sketches',
      description: 'Quiet notes from trains and tea houses.',
      coverColor: '#7F9C84',
      coverIcon: 'compass',
      paperStyle: 'dot_grid',
      isDefault: false,
      createdAt: now,
      updatedAt: now,
      sortOrder: 1,
    });
    expect(store.getDiaryBooks()).toHaveLength(2);

    // Add entries across both books (one pinned, one newer unpinned)
    store.saveDiaryEntry({
      id: 'entry-1',
      bookId: initialBooks[0].id,
      title: 'Slow Sunday Reset',
      body: 'Brewed pour-over coffee and wrote three long pages without checking notifications.',
      createdAt: now - 3600_000,
      updatedAt: now - 3600_000,
      mood: 'peaceful',
      weatherLabel: 'rainy',
      tags: ['sunday', 'coffee'],
      mediaUris: [],
      isPinned: true,
    });
    store.saveDiaryEntry({
      id: 'entry-2',
      bookId: 'book-travel',
      title: 'Kamogawa Dusk',
      body: 'Watched the river turn amber after a long walk.',
      createdAt: now,
      updatedAt: now,
      mood: 'cozy',
      weatherLabel: 'golden_hour',
      tags: ['kyoto'],
      mediaUris: [],
      isPinned: false,
    });

    // Pinned entry sorts ahead of newer unpinned entry
    const allEntries = store.getDiaryEntries();
    expect(allEntries.map((e) => e.id)).toEqual(['entry-1', 'entry-2']);

    // Search filters by title, body, mood, or #tag
    expect(store.getDiaryEntries({ search: '#kyoto' }).map((e) => e.id)).toEqual(['entry-2']);
    expect(store.getDiaryEntries({ search: 'pour-over' }).map((e) => e.id)).toEqual(['entry-1']);
    expect(
      store.getDiaryEntries({ bookId: 'book-travel', search: 'amber' }).map((e) => e.id),
    ).toEqual(['entry-2']);

    // Export ZIP includes diaryBooks, diaryEntries, and per-book Markdown files
    const { zipBytes, diaryEntryCount } = buildLocalExportZipBytes(store, now);
    expect(diaryEntryCount).toBe(2);
    const files = unzipSync(zipBytes);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining([
        'yourday-journal.json',
        'yourday-readable.md',
        'books/my-daily-diary.md',
        'books/kyoto-sketches.md',
      ]),
    );
    const travelMd = bytesToUtf8(files['books/kyoto-sketches.md']);
    expect(travelMd).toContain('# Kyoto Sketches');
    expect(travelMd).toContain('Kamogawa Dusk');
    expect(travelMd).toContain('#kyoto');

    // Deleting a custom book cascades its entries cleanly
    expect(store.deleteDiaryBook('book-travel')).toBe(true);
    expect(store.getDiaryBooks()).toHaveLength(1);
    expect(store.getDiaryEntries({ bookId: 'book-travel' })).toHaveLength(0);
    expect(store.deleteDiaryEntry('entry-1')).toBe(true);
    expect(store.getDiaryEntries()).toHaveLength(0);
  });

  it('round-trips backup ZIP export/restore safely, preserves device lock safety, rejects invalid ZIPs, and erases all local data cleanly', async () => {
    const sourceStore = new InMemoryYourDayStore();
    const now = Date.now();

    sourceStore.saveSettings({
      themeMode: 'midnight_sketchpad',
      paperStyle: 'dot_grid',
      bookshelfView: 'spines',
      pinEnabled: true,
      biometricEnabled: true,
    });
    sourceStore.insertMemo(
      createSampleMemo({
        id: 'restore-memo-1',
        createdAt: now - 3600_000,
        expiresAt: now + 86_400_000,
        caption: 'Evening tea on the balcony',
        mediaUri: 'media/balcony.jpg',
        tags: ['tea'],
      }),
    );
    sourceStore.saveDiaryBook({
      id: 'book-restore',
      title: 'Autumn Pages',
      description: 'Quiet reflections',
      coverColor: '#7F9C84',
      coverIcon: 'leaf',
      paperStyle: 'dot_grid',
      isDefault: false,
      createdAt: now - 2000,
      updatedAt: now - 1000,
      sortOrder: 1,
    });
    sourceStore.saveDiaryEntry({
      id: 'diary-restore-1',
      bookId: 'book-restore',
      title: 'Crisp Morning',
      body: 'Walked through the park before sunrise.',
      createdAt: now - 1500,
      updatedAt: now - 1000,
      mood: 'peaceful',
      weatherLabel: 'Cool',
      mediaUris: ['media/balcony.jpg'],
      tags: ['autumn'],
      isPinned: true,
    });
    sourceStore.saveHighlight({
      id: 'hl-restore-1',
      title: 'Small Joys',
      coverEmoji: 'chapter',
      coverMemoId: 'restore-memo-1',
      createdAt: now - 500,
      memoIds: ['restore-memo-1'],
    });

    const sampleImgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x01, 0x02]);
    const { zipBytes, mediaCount } = buildLocalExportZipBytes(sourceStore, now, {
      mediaFiles: {
        'media/balcony.jpg': sampleImgBytes,
        '../escape.jpg': sampleImgBytes, // Must be ignored by zip-slip guard
      },
    });
    expect(mediaCount).toBe(1);

    const parsed = parseLocalBackupZipBytes(zipBytes);
    expect(parsed.summary.memoCount).toBe(1);
    expect(parsed.summary.diaryBookCount).toBe(2);
    expect(parsed.summary.diaryEntryCount).toBe(1);
    expect(parsed.summary.highlightCount).toBe(1);
    expect(parsed.summary.mediaCount).toBe(1);
    expect(Object.keys(parsed.mediaFiles)).toEqual(['media/balcony.jpg']);

    // Restoring onto a fresh device with lock disabled must NOT enable lock without a local PIN
    const targetStore = new InMemoryYourDayStore();
    expect(targetStore.getSettings().pinEnabled).toBe(false);
    const restored = await applyParsedBackupArchive(targetStore, parsed);
    expect(restored.memoCount).toBe(1);
    expect(restored.diaryBookCount).toBe(2);
    expect(restored.diaryEntryCount).toBe(1);
    expect(restored.mediaCount).toBe(1);
    expect(targetStore.getMemoById('restore-memo-1')?.caption).toBe('Evening tea on the balcony');
    expect(targetStore.getDiaryEntries({ bookId: 'book-restore' })).toHaveLength(1);
    expect(targetStore.getHighlights().map((h) => h.id)).toEqual(['hl-restore-1']);
    expect(targetStore.getSettings().themeMode).toBe('midnight_sketchpad');
    expect(targetStore.getSettings().bookshelfView).toBe('spines');
    expect(targetStore.getSettings().pinEnabled).toBe(false);
    expect(targetStore.getSettings().biometricEnabled).toBe(false);

    // Invalid archives fail cleanly with descriptive messages
    expect(() => parseLocalBackupZipBytes(new Uint8Array(0))).toThrow(/empty/i);
    const badZip = zipSync({ 'other.txt': new Uint8Array([65, 66]) });
    expect(() => parseLocalBackupZipBytes(badZip)).toThrow(/yourday-journal\.json/i);

    // Erasing all local data wipes user content and cleanly re-seeds defaults
    targetStore.eraseAllLocalData();
    expect(targetStore.getAllArchivedMemos()).toHaveLength(0);
    expect(targetStore.getDiaryEntries()).toHaveLength(0);
    expect(targetStore.getHighlights()).toHaveLength(0);
    expect(targetStore.getDiaryBooks()).toHaveLength(1);
    expect(targetStore.getDiaryBooks()[0].title).toBe('My Daily Diary');
    expect(targetStore.getSquadBots().length).toBeGreaterThanOrEqual(3);
    expect(targetStore.getSettings().themeMode).toBe('day_paper');
  });
});
