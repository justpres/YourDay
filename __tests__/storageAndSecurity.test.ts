import { unzipSync } from 'fflate';
import { EXPIRY_DURATIONS_MS } from '@/constants';
import {
  clearUserPin,
  saveUserPin,
  shouldShowLockGate,
  verifyUserPin,
} from '@/security/lockService';
import { InMemoryYourDayStore, SQLiteYourDayStore } from '@/storage/database';
import type { SQLiteDatabase } from 'expo-sqlite';
import { buildLocalExportZipBytes } from '@/storage/exportService';
import {
  DAY_PAPER_THEME,
  MIDNIGHT_SKETCHPAD_THEME,
  resolvePaperTheme,
} from '@/theme/tokens';
import type { MemoRecord } from '@/types';
import { bytesToUtf8 } from '@/utils/bytes';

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
  it('initializes SQLiteYourDayStore on a fresh empty DB without recursing', () => {
    const execSync = jest.fn();
    const runSync = jest.fn(() => ({ changes: 1, lastInsertRowId: 1 }));
    const getFirstSync = jest.fn((sql: string) => {
      if (sql.includes('COUNT(*)')) return { count: 0 };
      return null;
    });
    const fakeDb = {
      execSync,
      runSync,
      getFirstSync,
      getAllSync: jest.fn(() => []),
      withTransactionSync: jest.fn((fn: () => void) => fn()),
      closeSync: jest.fn(),
    } as unknown as SQLiteDatabase;

    const sqliteStore = new SQLiteYourDayStore(fakeDb);
    expect(() => sqliteStore.init()).not.toThrow();
    // Seeds 4 default squad bots + 1 default app_settings row
    expect(runSync).toHaveBeenCalledTimes(5);
  });

  it('handles 12h/24h/48h expiry, Release/Burn permanent purge, On This Day, and search/tag filtering', () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 12, 0, 0).getTime();

    const active12h = createSampleMemo({
      id: 'active-12h',
      createdAt: now - 2 * 3600_000,
      expiresAt: now + 10 * 3600_000,
      expiryDuration: '12h',
      caption: 'Morning iced matcha',
      tags: ['matcha'],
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
    store.insertMemo(expiredBurn);
    store.insertMemo(throwback);

    const active = store.getActiveRingMemos(now);
    expect(active.map((m) => m.id)).toEqual(['active-12h']);
    // Burned expired memo must be permanently removed
    expect(store.getMemoById('burn-expired')).toBeNull();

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

  it('builds a valid local ZIP export containing JSON and readable Markdown', () => {
    const store = new InMemoryYourDayStore();
    const now = new Date(2026, 11, 7, 12, 0, 0).getTime();
    store.insertMemo(createSampleMemo({ id: 'exp-1', createdAt: now, caption: 'Export me safely' }));

    const { zipBytes, memoCount } = buildLocalExportZipBytes(store, now);
    expect(memoCount).toBe(1);
    const files = unzipSync(zipBytes);
    expect(Object.keys(files)).toEqual(
      expect.arrayContaining(['yourday-journal.json', 'yourday-readable.md']),
    );
    const jsonText = bytesToUtf8(files['yourday-journal.json']);
    expect(jsonText).toContain('Export me safely');
    expect(jsonText).toContain('This app belongs to you, and for you only.');
  });

  it('resolves Day Paper and Midnight Sketchpad themes accurately', () => {
    expect(resolvePaperTheme('day_paper', 'dark')).toEqual(DAY_PAPER_THEME);
    expect(resolvePaperTheme('midnight_sketchpad', 'light')).toEqual(MIDNIGHT_SKETCHPAD_THEME);
    expect(resolvePaperTheme('system', 'dark')).toEqual(MIDNIGHT_SKETCHPAD_THEME);
    expect(resolvePaperTheme('system', 'light')).toEqual(DAY_PAPER_THEME);
  });

  it('hashes & verifies PIN securely and enforces lock gating', async () => {
    await clearUserPin();
    await saveUserPin('2468');
    expect(await verifyUserPin('2468')).toBe(true);
    expect(await verifyUserPin('1234')).toBe(false);

    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: true }, false)).toBe(true);
    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: true }, true)).toBe(false);
    expect(shouldShowLockGate({ biometricEnabled: false, pinEnabled: false }, false)).toBe(false);
    await clearUserPin();
  });
});
