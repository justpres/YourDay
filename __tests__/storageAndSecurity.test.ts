import * as FileSystem from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { unzipSync } from 'fflate';
import { EXPIRY_DURATIONS_MS } from '@/constants';
import {
  clearUserPin,
  getStoredPinLength,
  hasStoredPin,
  promptBiometricUnlock,
  saveUserPin,
  shouldShowLockGate,
  verifyUserPin,
} from '@/security/lockService';
import { InMemoryYourDayStore, SQLiteYourDayStore } from '@/storage/database';
import { buildLocalExportZipBytes, exportLocalBackupZip } from '@/storage/exportService';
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
  });

  it('awaits async File.copy with overwrite and sanitizes filenames in persistMediaLocally', async () => {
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
    // Seeds 4 default squad bots + 1 bots_seeded flag + 1 default app_settings row
    expect(runSync).toHaveBeenCalledTimes(6);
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

    // On This Day matches same day-of-month from a prior month/year
    const onThisDay = store.getOnThisDayMemos(now);
    expect(onThisDay.map((m) => m.id)).toEqual(['last-month-same-day']);

    // Tag & text search filtering
    expect(store.getAllArchivedMemos({ tag: 'matcha', nowMs: now }).map((m) => m.id)).toEqual([
      'active-12h',
    ]);
    expect(store.getAllArchivedMemos({ search: 'november', nowMs: now }).map((m) => m.id)).toEqual([
      'last-month-same-day',
    ]);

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
      await exportLocalBackupZip(store, { share: true, nowMs: now });
      expect(callOrder).toEqual(['write', 'share']);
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

    await saveUserPin('246810');
    expect(await hasStoredPin()).toBe(true);
    expect(await getStoredPinLength()).toBe(6);
    expect(await verifyUserPin('246810')).toBe(true);
    expect(await verifyUserPin('123456')).toBe(false);

    // SecureStore failure must return false/null rather than reject unhandled
    const getSpy = jest
      .spyOn(SecureStore, 'getItemAsync')
      .mockRejectedValueOnce(new Error('KeyStore error'))
      .mockRejectedValueOnce(new Error('KeyStore error'))
      .mockRejectedValueOnce(new Error('KeyStore error'));
    try {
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
});
