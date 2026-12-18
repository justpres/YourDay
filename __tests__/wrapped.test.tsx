import React from 'react';
import { Animated, AppState, Share, useWindowDimensions, type AppStateStatus } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { DEFAULT_APP_SETTINGS, DEFAULT_DIARY_BOOK, DEFAULT_SQUAD_BOTS } from '@/constants';
import { AppProvider, useApp } from '@/context/AppContext';
import {
  CAPSULE_NOTIFICATION_PREFIX,
  getCapsuleNotificationId,
  resetCapsuleNotificationStateForTests,
  syncTimeCapsuleNotifications,
} from '@/notifications/capsuleNotifications';
import {
  buildWrappedNotificationContent,
  computeUpcomingWrappedTargets,
  extractWrappedTargetFromResponse,
  getWrappedNotificationId,
  resetWrappedNotificationStateForTests,
  syncWrappedNotifications,
  WRAPPED_CHANNEL_ID,
  WRAPPED_NOTIFICATION_KIND,
} from '@/notifications/wrappedNotifications';
import { saveUserPin } from '@/security/lockService';
import {
  fallbackToInMemoryStore,
  resetYourDayStore,
  SQLiteYourDayStore,
} from '@/storage/database';
import type { AppSettings, BotReaction, DiaryEntry, MemoRecord } from '@/types';
import {
  buildWrappedReport,
  getFeaturedTodayWrapped,
  listAvailableWrappedPeriods,
} from '@/wrapped/wrappedEngine';
import {
  buildWrappedScrapbookHtml,
  buildWrappedShareText,
  exportWrappedScrapbookHtml,
} from '@/wrapped/wrappedExport';
import TodayScreen from '../app/(tabs)/index';
import CalendarScreen from '../app/(tabs)/calendar';
import VaultScreen from '../app/(tabs)/vault';
import { RootNavigator } from '../app/_layout';
import WrappedScreen from '../app/wrapped';

const mockRouterPush = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterBack = jest.fn();
let mockRouteParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      push: mockRouterPush,
      replace: mockRouterReplace,
      back: mockRouterBack,
    }),
    useLocalSearchParams: () => mockRouteParams,
    useFocusEffect: (cb: () => void) => {
      ReactLib.useEffect(() => cb(), [cb]);
    },
    useIsFocused: () => true,
    Stack: Object.assign(({ children }: { children?: React.ReactNode }) => children ?? null, {
      Screen: () => null,
    }),
  };
});

jest.mock('react-native-safe-area-context', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    SafeAreaProvider: ({ children }: { children?: React.ReactNode }) =>
      ReactLib.createElement('View', null, children),
    SafeAreaView: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactLib.createElement('View', props, children),
    useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
  };
});

jest.mock('expo-blur', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    BlurView: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactLib.createElement('View', props, children),
  };
});

type MockNotificationsExt = typeof Notifications & {
  __resetMockStore?: () => void;
};
const mockNotifications = Notifications as MockNotificationsExt;

function asMock(fn: unknown): ReturnType<typeof jest.fn> {
  return fn as ReturnType<typeof jest.fn>;
}

function makePermissionResponse(status: 'granted' | 'denied' | 'undetermined') {
  return {
    status,
    granted: status === 'granted',
    canAskAgain: status === 'undetermined',
    expires: 'never' as const,
  };
}

function makeMemo(overrides: Partial<MemoRecord> & { id: string; createdAt: number }): MemoRecord {
  return {
    kind: 'text',
    expiresAt: overrides.createdAt + 86_400_000,
    expiryDuration: '24h',
    isBurnMode: false,
    burnedAt: null,
    isTimeCapsule: false,
    capsuleUnlockAt: null,
    capsuleOpenedAt: null,
    caption: 'Quiet reflection note',
    mediaUri: null,
    thumbnailUri: null,
    audioUri: null,
    audioDurationMs: null,
    transcript: null,
    cardBackground: '#FCE38A',
    mood: 'cozy',
    energyLevel: 3,
    songOrActivityTag: null,
    weatherLabel: null,
    canvasElements: [],
    stickers: [],
    tags: [],
    squadVibe: 'quiet_comfort',
    visionTags: [],
    dominantColor: '#FCE38A',
    brightness: 'bright',
    warmth: 'warm',
    sentimentScore: 2,
    detectedEmotion: 'peaceful',
    ...overrides,
  };
}

function makeDiaryEntry(
  overrides: Partial<DiaryEntry> & { id: string; createdAt: number },
): DiaryEntry {
  return {
    bookId: DEFAULT_DIARY_BOOK.id,
    title: 'Evening entry',
    body: 'Writing a calm paragraph for myself.',
    updatedAt: overrides.createdAt,
    mood: 'peaceful',
    weatherLabel: null,
    mediaUris: [],
    tags: [],
    isPinned: false,
    ...overrides,
  };
}

function makeReaction(overrides: Partial<BotReaction> & { id: string; memoId: string; botId: string }): BotReaction {
  return {
    viewedAt: Date.now() - 10_000,
    emoji: '☕',
    noteText: 'Warm margin note',
    templateId: 'tpl-1',
    pollVoteIndex: null,
    sliderValue: null,
    promptReply: null,
    ...overrides,
  };
}

function makeWrappedTapResponse(
  periodKind: 'month' | 'year',
  year: number,
  monthIndex0?: number,
): Notifications.NotificationResponse {
  const periodKey =
    periodKind === 'month'
      ? `${year}-${String((monthIndex0 ?? 0) + 1).padStart(2, '0')}`
      : String(year);
  return {
    actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER,
    notification: {
      date: Date.now(),
      request: {
        identifier: getWrappedNotificationId(periodKind, periodKey),
        content: {
          title: 'YourDay',
          subtitle: null,
          body: 'A new chapter reflection is ready in your notebook.',
          data: {
            kind: WRAPPED_NOTIFICATION_KIND,
            periodKind,
            year,
            ...(periodKind === 'month' ? { monthIndex0: monthIndex0 ?? 0 } : {}),
            periodKey,
          },
          sound: 'default',
          image: null,
          launchImageName: null,
          badge: null,
          attachments: [],
          summaryArgument: null,
          summaryArgumentCount: 0,
          categoryIdentifier: null,
          threadIdentifier: null,
        },
        trigger: { type: 'unknown' },
      },
    },
  };
}

describe('Phase 2: YourDay Wrapped (Engine, Export, Notifications, Viewer & Entry Points)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    mockNotifications.__resetMockStore?.();
    resetCapsuleNotificationStateForTests();
    resetWrappedNotificationStateForTests();
    resetYourDayStore();
    fallbackToInMemoryStore();

    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('undetermined'),
    );
    asMock(Notifications.requestPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );
    asMock(Notifications.getLastNotificationResponse).mockReturnValue(null);
    asMock(Notifications.addNotificationResponseReceivedListener).mockReturnValue({
      remove: jest.fn(),
    });
  });

  test('wrappedEngine aggregates Month & Year pages, excludes burned/sealed items, samples photos, and builds language-matched buddy notes', () => {
    const nowMs = new Date(2026, 11, 20, 14, 0).getTime(); // Dec 20, 2026
    const memos: MemoRecord[] = [
      // 6 eligible photo/text memos in Dec 2026 (tests photo sampling to 4)
      ...Array.from({ length: 6 }, (_, i) =>
        makeMemo({
          id: `dec-memo-${i + 1}`,
          kind: 'photo',
          createdAt: new Date(2026, 11, 2 + i * 2, 10, 0).getTime(),
          caption: `Morning coffee number ${i + 1}`,
          mediaUri: `media/dec-${i + 1}.jpg`,
          mood: i < 4 ? 'cozy' : 'happy',
          tags: ['coffee', 'morning'],
          sentimentScore: 2.5,
        }),
      ),
      // Unlocked time capsule in March 2026 -> SHOULD be included in 2026 Year Wrapped
      makeMemo({
        id: 'mar-unlocked-cap',
        createdAt: new Date(2026, 2, 10, 23, 30).getTime(),
        caption: 'Note to future me',
        isTimeCapsule: true,
        capsuleUnlockAt: nowMs - 86_400_000,
        mood: 'peaceful',
        tags: ['future'],
      }),
      // Still-sealed future time capsule in Dec 2026 -> MUST be excluded
      makeMemo({
        id: 'dec-sealed-cap',
        createdAt: new Date(2026, 11, 15, 11, 0).getTime(),
        caption: 'TOP SECRET FUTURE CAPSULE',
        isTimeCapsule: true,
        capsuleUnlockAt: nowMs + 10 * 86_400_000,
        mood: 'anxious',
        tags: ['sealedsecret'],
      }),
      // Burn mode memo -> MUST be excluded
      makeMemo({
        id: 'dec-burn-memo',
        createdAt: new Date(2026, 11, 16, 11, 0).getTime(),
        caption: 'BURN MODE SECRET VENT',
        isBurnMode: true,
        mood: 'heavy',
        tags: ['burnsecret'],
      }),
      // Already burned memo -> MUST be excluded
      makeMemo({
        id: 'dec-burned-at',
        createdAt: new Date(2026, 11, 17, 11, 0).getTime(),
        caption: 'ALREADY BURNED',
        burnedAt: nowMs - 1000,
        mood: 'heavy',
        tags: ['burnedtag'],
      }),
    ];

    const diaryEntries: DiaryEntry[] = [
      makeDiaryEntry({
        id: 'diary-dec-1',
        createdAt: new Date(2026, 11, 18, 9, 0).getTime(),
        title: 'Winter Reflections',
        body: 'Slow warm morning writing with tea and quiet music.',
        mood: 'cozy',
        tags: ['coffee', 'reflection'],
        mediaUris: ['media/diary-1.jpg'],
      }),
    ];

    const taglishBot = {
      ...DEFAULT_SQUAD_BOTS[0],
      id: 'bot-milo',
      languageVibe: 'taglish' as const,
    };
    const reactions: BotReaction[] = [
      makeReaction({ id: 'r1', memoId: 'dec-memo-1', botId: 'bot-milo', viewedAt: nowMs - 5000 }),
      makeReaction({ id: 'r2', memoId: 'dec-memo-2', botId: 'bot-milo', viewedAt: nowMs - 4000 }),
      makeReaction({ id: 'r3', memoId: 'dec-memo-3', botId: 'bot-luna', viewedAt: nowMs - 3000 }),
      // Future reaction not viewed yet -> excluded
      makeReaction({ id: 'r4', memoId: 'dec-memo-4', botId: 'bot-luna', viewedAt: nowMs + 60_000 }),
      // Reaction on burned memo -> excluded
      makeReaction({ id: 'r5', memoId: 'dec-burn-memo', botId: 'bot-luna', viewedAt: nowMs - 2000 }),
    ];

    const monthReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 11,
      memos,
      diaryEntries,
      reactions,
      bots: [taglishBot, DEFAULT_SQUAD_BOTS[1]],
      nowMs,
    });

    expect(monthReport.hasContent).toBe(true);
    expect(monthReport.totalMoments).toBe(6);
    expect(monthReport.totalDiaryEntries).toBe(1);
    expect(monthReport.totalPages).toBe(7);
    expect(monthReport.photoCount).toBe(7); // 6 memo photos + 1 diary photo
    expect(monthReport.featuredPhotos).toHaveLength(4);
    expect(monthReport.featuredPhotos[0].memoId).toBe('dec-memo-1');
    expect(monthReport.featuredPhotos[3].memoId).toBe('dec-memo-6');
    expect(monthReport.dominantMood?.moodId).toBe('cozy');
    expect(monthReport.chapterEra.title).toBe('The Warm Cup Era');
    expect(monthReport.topTags.map((t) => t.tag)).toContain('coffee');
    expect(monthReport.topTags.map((t) => t.tag)).not.toContain('sealedsecret');
    expect(monthReport.topTags.map((t) => t.tag)).not.toContain('burnsecret');
    expect(monthReport.topSquadBuddy?.botId).toBe('bot-milo');
    expect(monthReport.topSquadBuddy?.reactionCount).toBe(2);
    expect(monthReport.topSquadBuddy?.closingNote).toContain('Proud ako');
    expect(monthReport.topSquadBuddy?.closingNote).not.toContain('\u2014');

    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    expect(emojiRegex.test(monthReport.topSquadBuddy!.closingNote)).toBe(false);
    expect(emojiRegex.test(monthReport.chapterEra.subtitle)).toBe(false);

    // Yearly report includes March unlocked capsule + Dec entries and builds 12-month sparkline
    const yearReport = buildWrappedReport({
      kind: 'year',
      year: 2026,
      memos,
      diaryEntries,
      reactions,
      bots: [taglishBot, DEFAULT_SQUAD_BOTS[1]],
      nowMs,
    });
    expect(yearReport.totalMoments).toBe(7);
    expect(yearReport.totalPages).toBe(8);
    expect(yearReport.monthlyActivity).toHaveLength(12);
    expect(yearReport.monthlyActivity[2].count).toBe(1); // March
    expect(yearReport.monthlyActivity[11].count).toBe(7); // December
    expect(yearReport.peakMonthName).toBe('December');

    // Discovery helpers
    const periods = listAvailableWrappedPeriods(memos, diaryEntries, nowMs);
    expect(periods.months.map((m) => m.period.key)).toEqual(['2026-12', '2026-03']);
    expect(periods.years.map((y) => y.period.key)).toEqual(['2026']);

    const dec28Featured = getFeaturedTodayWrapped(
      memos,
      diaryEntries,
      new Date(2026, 11, 28, 12, 0).getTime(),
    );
    expect(dec28Featured?.period.kind).toBe('year');
    expect(dec28Featured?.period.key).toBe('2026');
  });

  test('SQLiteYourDayStore.getReactionsForMemos chunks large memo ID lists cleanly', () => {
    const getAllSync = jest.fn(() => []);
    const fakeDb = {
      execSync: jest.fn(),
      runSync: jest.fn(),
      getFirstSync: jest.fn(() => ({ value_json: 'true' })),
      getAllSync,
      withTransactionSync: jest.fn((fn: () => void) => fn()),
    } as unknown as SQLiteDatabase;

    const sqliteStore = new SQLiteYourDayStore(fakeDb);
    const ids = Array.from({ length: 450 }, (_, i) => `memo-${i}`);
    sqliteStore.getReactionsForMemos(ids, 1700000000000);
    // 450 IDs with chunk size 400 -> 2 batched IN (...) queries
    expect(getAllSync).toHaveBeenCalledTimes(2);
  });

  test('wrappedExport strictly excludes all captions, diary titles, diary bodies, and photo paths from text & HTML exports', async () => {
    const nowMs = new Date(2026, 10, 20, 12, 0).getTime();
    const SECRET_CAPTION = 'SUPER_PRIVATE_CAPTION_991_DO_NOT_SHARE';
    const SECRET_DIARY_TITLE = 'SECRET_DIARY_TITLE_772';
    const SECRET_DIARY_BODY = 'SECRET_DIARY_BODY_883_CONFIDENTIAL';
    const SECRET_PHOTO_URI = 'media/secret_photo_445.jpg';

    const report = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 10,
      memos: [
        makeMemo({
          id: 'm-secret',
          kind: 'photo',
          createdAt: new Date(2026, 10, 5, 22, 30).getTime(),
          caption: SECRET_CAPTION,
          mediaUri: SECRET_PHOTO_URI,
          mood: 'peaceful',
          tags: ['cozy', '<script>alert(1)</script>'],
        }),
      ],
      diaryEntries: [
        makeDiaryEntry({
          id: 'd-secret',
          createdAt: new Date(2026, 10, 6, 23, 0).getTime(),
          title: SECRET_DIARY_TITLE,
          body: SECRET_DIARY_BODY,
          mood: 'cozy',
          mediaUris: [SECRET_PHOTO_URI],
        }),
      ],
      nowMs,
    });

    const shareText = buildWrappedShareText(report);
    const dayHtml = buildWrappedScrapbookHtml(report, 'day_paper');
    const darkHtml = buildWrappedScrapbookHtml(report, 'midnight_sketchpad');

    for (const output of [shareText, dayHtml, darkHtml]) {
      expect(output).not.toContain(SECRET_CAPTION);
      expect(output).not.toContain(SECRET_DIARY_TITLE);
      expect(output).not.toContain(SECRET_DIARY_BODY);
      expect(output).not.toContain(SECRET_PHOTO_URI);
      expect(output).not.toContain('\u2014');
    }

    // Tag HTML injection must be escaped
    expect(dayHtml).not.toContain('<script>alert(1)</script>');
    expect(dayHtml).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(darkHtml).toContain('#1C1B19');

    const exported = await exportWrappedScrapbookHtml(report, 'day_paper', { share: true });
    expect(exported.shared).toBe(true);
    expect(exported.filePath).toContain('YourDay_Wrapped_2026-11.html');
    expect(Sharing.shareAsync).toHaveBeenCalledWith(
      expect.stringContaining('YourDay_Wrapped_2026-11.html'),
      expect.objectContaining({ mimeType: 'text/html' }),
    );
  });

  test('wrappedNotifications respects Smart Discreet copy, schedules Monthly/Yearly cleanly, and never touches capsule alerts', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );

    const nowMs = new Date(2026, 11, 18, 12, 0).getTime(); // Dec 18, 2026 (before Dec 28)
    const memos = [
      makeMemo({
        id: 'm-dec',
        createdAt: new Date(2026, 11, 10, 9, 0).getTime(),
        caption: 'Private text never shown in alert',
      }),
    ];

    const targets = computeUpcomingWrappedTargets(memos, [], nowMs);
    expect(targets).toHaveLength(2);
    expect(targets[0].periodKind).toBe('month');
    expect(targets[1].periodKind).toBe('year');

    // Warm wording when unlocked & discreet off
    const warmMonthly = buildWrappedNotificationContent(targets[0], DEFAULT_APP_SETTINGS);
    const warmYearly = buildWrappedNotificationContent(targets[1], DEFAULT_APP_SETTINGS);
    expect(warmMonthly.title).toBe('YourMonth Wrapped');
    expect(warmMonthly.body).toBe('Your December 2026 chapter is ready to revisit.');
    expect(warmYearly.title).toBe('YourYear Wrapped');
    expect(warmYearly.body).toBe('Your 2026 Year in Review is ready inside YourDay.');

    // Discreet wording when PIN/biometric/discreet enabled
    const discreetMonthly = buildWrappedNotificationContent(targets[0], {
      ...DEFAULT_APP_SETTINGS,
      pinEnabled: true,
    });
    expect(discreetMonthly.title).toBe('YourDay');
    expect(discreetMonthly.body).toBe('A new chapter reflection is ready in your notebook.');

    // Schedule an existing Time Capsule alert first so we verify Wrapped sync never cancels it
    await syncTimeCapsuleNotifications(
      [{ id: 'cap-keep', createdAt: nowMs, capsuleUnlockAt: nowMs + 7 * 86_400_000, isLocked: true }],
      DEFAULT_APP_SETTINGS,
      { nowMs },
    );

    const enabledSettings: AppSettings = { ...DEFAULT_APP_SETTINGS, wrappedAlertsEnabled: true };
    const firstSync = await syncWrappedNotifications(memos, [], enabledSettings, { nowMs });
    expect(firstSync).toEqual({ scheduledCount: 2, permissionStatus: 'granted' });

    const allScheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(allScheduled.some((r) => r.identifier === getCapsuleNotificationId('cap-keep'))).toBe(true);
    expect(allScheduled.some((r) => r.identifier === getWrappedNotificationId('month', '2026-12'))).toBe(true);
    expect(allScheduled.some((r) => r.identifier === getWrappedNotificationId('year', '2026'))).toBe(true);

    const wrappedCall = asMock(Notifications.scheduleNotificationAsync).mock.calls.find(
      (call) => (call[0] as { identifier: string }).identifier.startsWith('yourday:wrapped:'),
    );
    expect((wrappedCall![0] as { trigger: Record<string, unknown> }).trigger).toMatchObject({
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      channelId: WRAPPED_CHANNEL_ID,
      delivery: 'bestEffort',
    });

    // Retroactive update to discreet copy when PIN lock turns on
    await syncWrappedNotifications(
      memos,
      [],
      { ...enabledSettings, pinEnabled: true },
      { nowMs },
    );
    const updatedWrapped = (await Notifications.getAllScheduledNotificationsAsync()).filter((r) =>
      r.identifier.startsWith('yourday:wrapped:'),
    );
    expect(updatedWrapped).toHaveLength(2);
    expect(updatedWrapped.every((r) => r.content.title === 'YourDay')).toBe(true);

    // Turning Wrapped alerts off removes ONLY wrapped notifications, keeping capsule alert intact
    await syncWrappedNotifications(
      memos,
      [],
      { ...enabledSettings, wrappedAlertsEnabled: false },
      { nowMs },
    );
    const afterOff = await Notifications.getAllScheduledNotificationsAsync();
    expect(afterOff.filter((r) => r.identifier.startsWith('yourday:wrapped:'))).toHaveLength(0);
    expect(afterOff.filter((r) => r.identifier.startsWith(CAPSULE_NOTIFICATION_PREFIX))).toHaveLength(1);

    // Tap response parser validation
    const parsed = extractWrappedTargetFromResponse(makeWrappedTapResponse('month', 2026, 11));
    expect(parsed).toEqual({ periodKind: 'month', year: 2026, monthIndex0: 11 });
    expect(extractWrappedTargetFromResponse(null)).toBeNull();

    // After Dec 28 (e.g. Dec 29), only next month's monthly alert is scheduled (yearly Dec 28 skipped)
    const dec29Ms = new Date(2026, 11, 29, 12, 0).getTime();
    const lateDecTargets = computeUpcomingWrappedTargets(memos, [], dec29Ms);
    expect(lateDecTargets).toHaveLength(1);
    expect(lateDecTargets[0].periodKind).toBe('month');
  });

  test('wrappedEngine handles empty periods, diary-only chapters, and all language vibes cleanly', () => {
    const emptyReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 5,
      memos: [],
      diaryEntries: [],
    });
    expect(emptyReport.hasContent).toBe(false);
    expect(emptyReport.totalPages).toBe(0);
    expect(emptyReport.chapterEra.title).toBe('The Quiet Notebook Era');
    expect(emptyReport.dominantMood).toBeNull();
    expect(emptyReport.topSquadBuddy).toBeNull();

    const nowMs = new Date(2026, 6, 20, 12, 0).getTime();
    const longBody = Array.from({ length: 140 }, () => 'reflection').join(' ');
    const diaryOnlyReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 6,
      memos: [],
      diaryEntries: [
        makeDiaryEntry({
          id: 'diary-only-1',
          createdAt: new Date(2026, 6, 10, 15, 0).getTime(),
          title: 'Deep Afternoon Writing',
          body: longBody,
          mood: 'peaceful',
          tags: ['journal'],
        }),
      ],
      nowMs,
    });
    expect(diaryOnlyReport.hasContent).toBe(true);
    expect(diaryOnlyReport.totalMoments).toBe(0);
    expect(diaryOnlyReport.totalDiaryEntries).toBe(1);
    expect(diaryOnlyReport.chapterEra.title).toBe('The Deep Pages Era');
    expect(diaryOnlyReport.dominantMood?.moodId).toBe('peaceful');

    const minMemo = makeMemo({
      id: 'm-min',
      createdAt: new Date(2026, 6, 11, 23, 30).getTime(),
      mood: 'peaceful',
    });
    const minReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 6,
      memos: [minMemo],
      diaryEntries: [],
      reactions: [makeReaction({ id: 'rx-pip', memoId: 'm-min', botId: 'bot-pip', viewedAt: nowMs - 1000 })],
      bots: DEFAULT_SQUAD_BOTS,
      nowMs,
    });
    expect(minReport.chapterEra.title).toBe('The Midnight Sketchpad Era');
    expect(minReport.topSquadBuddy?.languageVibe).toBe('minimalist');
    expect(minReport.topSquadBuddy?.closingNote).toContain('glad you stayed with yourself');
  });

  test('AppProvider.eraseAllLocalData clears scheduled Wrapped Ready notifications', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );
    const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
    function Harness() {
      ctxBox.current = useApp();
      return null;
    }

    const view = await render(
      <AppProvider>
        <Harness />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(ctxBox.current?.ready).toBe(true);
      });

      await act(async () => {
        await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'A saved page this month',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
        });
        await ctxBox.current!.setWrappedAlertsEnabled(true);
      });

      const beforeErase = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
        n.identifier.startsWith('yourday:wrapped:'),
      );
      expect(beforeErase.length).toBeGreaterThanOrEqual(1);

      await act(async () => {
        await ctxBox.current!.eraseAllLocalData();
      });

      const afterErase = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
        n.identifier.startsWith('yourday:wrapped:'),
      );
      expect(afterErase).toHaveLength(0);
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('RootNavigator waits for PIN unlock before opening a tapped Wrapped Ready notification', async () => {
    const store = fallbackToInMemoryStore();
    await saveUserPin('1234');
    store.saveSettings({ pinEnabled: true, wrappedAlertsEnabled: true });

    asMock(Notifications.getLastNotificationResponse).mockReturnValue(
      makeWrappedTapResponse('month', 2026, 11),
    );

    const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
    function UnlockProbe() {
      ctxBox.current = useApp();
      return null;
    }

    const view = await render(
      <AppProvider>
        <UnlockProbe />
        <RootNavigator />
      </AppProvider>,
    );

    try {
      await waitFor(() => {
        expect(ctxBox.current?.ready).toBe(true);
      });
      expect(ctxBox.current?.isLocked).toBe(true);
      expect(mockRouterPush).not.toHaveBeenCalled();

      await act(async () => {
        const ok = await ctxBox.current!.unlockWithPin('1234');
        expect(ok).toBe(true);
      });

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith({
          pathname: '/wrapped',
          params: { period: 'month', year: '2026', month: '11' },
        });
      });
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('WrappedScreen renders Month, Year, empty state, slide navigation, and share actions cleanly', async () => {
    const shareSpy = jest
      .spyOn(Share, 'share')
      .mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    try {
      // 1. Empty state
      mockRouteParams = { period: 'month', year: '2024', month: '0' };
      const emptyView = await render(
        <AppProvider>
          <WrappedScreen />
        </AppProvider>,
      );
      await waitFor(() => {
        expect(emptyView.getByText('No pages in January 2024 yet')).toBeTruthy();
      });
      await emptyView.unmount();

      // 2. Populated Month & Year Wrapped
      const store = fallbackToInMemoryStore();
      const decMemo = makeMemo({
        id: 'wrapped-dec-1',
        createdAt: new Date(2026, 11, 12, 10, 0).getTime(),
        caption: 'Warm cozy coffee page',
        mood: 'cozy',
        tags: ['coffee'],
      });
      store.insertMemo(decMemo);
      store.insertBotReactions([
        makeReaction({
          id: 'rx-w1',
          memoId: decMemo.id,
          botId: 'bot-milo',
          viewedAt: Date.now() - 5000,
        }),
      ]);

      mockRouteParams = { period: 'month', year: '2026', month: '11' };
      const view = await render(
        <AppProvider>
          <WrappedScreen />
        </AppProvider>,
      );

      try {
        await waitFor(() => {
          expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(view.getByText('December 2026')).toBeTruthy();
        });

        // Step forward then back to verify Prev & Next controls
        await act(async () => {
          fireEvent.press(view.getByLabelText('Next Wrapped card'));
        });
        await waitFor(() => {
          expect(view.getByText('PAGES KEPT')).toBeTruthy();
        });

        await act(async () => {
          fireEvent.press(view.getByLabelText('Previous Wrapped card'));
        });
        await waitFor(() => {
          expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        });

        // Step through all remaining slides to the final keepsake card
        for (let step = 0; step < 7; step += 1) {
          const nextBtn = view.queryByLabelText('Next Wrapped card');
          if (!nextBtn) break;
          await act(async () => {
            fireEvent.press(nextBtn);
          });
        }

        await waitFor(() => {
          expect(view.getByText('Share Vibe Card')).toBeTruthy();
          expect(view.getByText('Share Text Summary')).toBeTruthy();
        });

        await act(async () => {
          fireEvent.press(view.getByText('Share Text Summary'));
        });
        expect(shareSpy).toHaveBeenCalledTimes(1);

        await act(async () => {
          fireEvent.press(view.getByText('Share Vibe Card'));
        });
        expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);

        // Switch to Year mode and verify cover + 12-month sparkline on Rhythm slide
        await act(async () => {
          fireEvent.press(view.getByText('Year'));
        });
        await waitFor(() => {
          expect(view.getByText('YOURYEAR WRAPPED')).toBeTruthy();
        });

        for (let step = 0; step < 4; step += 1) {
          await act(async () => {
            fireEvent.press(view.getByLabelText('Next Wrapped card'));
          });
        }
        await waitFor(() => {
          expect(view.getByTestId('wrapped-yearly-chart')).toBeTruthy();
        });
      } finally {
        await view.unmount();
      }
    } finally {
      timingSpy.mockRestore();
      shareSpy.mockRestore();
    }
  }, 20000);

  test('CalendarScreen, TodayScreen, and VaultScreen expose Wrapped entry points and Wrapped Ready Alerts toggle', async () => {
    const store = fallbackToInMemoryStore();
    const now = new Date();
    // Seed 3 memos in current month so Today's featured Wrapped ring appears
    for (let i = 0; i < 3; i += 1) {
      store.insertMemo(
        makeMemo({
          id: `today-wrap-${i}`,
          createdAt: new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - i), 9, 0).getTime(),
          caption: `Memory ${i + 1}`,
          mood: 'cozy',
        }),
      );
    }

    // Calendar entry point
    const calView = await render(
      <AppProvider>
        <CalendarScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(calView.getByText('YourDay Wrapped')).toBeTruthy();
    });
    await act(async () => {
      fireEvent.press(calView.getByText(`${now.getFullYear()} Wrapped`));
    });
    expect(mockRouterPush).toHaveBeenCalledWith({
      pathname: '/wrapped',
      params: { period: 'year', year: String(now.getFullYear()) },
    });
    await calView.unmount();

    // Today featured ring
    mockRouterPush.mockClear();
    const todayView = await render(
      <AppProvider>
        <TodayScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(todayView.getByTestId('today-wrapped-ring')).toBeTruthy();
    });
    await act(async () => {
      fireEvent.press(todayView.getByTestId('today-wrapped-ring'));
    });
    expect(mockRouterPush).toHaveBeenCalledWith(
      expect.objectContaining({ pathname: '/wrapped' }),
    );
    await todayView.unmount();

    // Vault Wrapped card + Wrapped Ready Alerts toggle
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );
    asMock(Notifications.requestPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );
    const vaultView = await render(
      <AppProvider>
        <VaultScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(vaultView.getByText('YourDay Wrapped')).toBeTruthy();
        expect(vaultView.getByText('Wrapped Ready Alerts')).toBeTruthy();
      });

      const wrappedSwitch = vaultView.getByLabelText('Toggle YourDay Wrapped ready alerts');
      await act(async () => {
        fireEvent(wrappedSwitch, 'valueChange', true);
      });

      await waitFor(() => {
        expect(vaultView.getAllByText('Open Device Settings').length).toBeGreaterThanOrEqual(1);
      });
    } finally {
      await vaultView.unmount();
    }
  }, 20000);

  test('wrappedEngine guards heavy dominant mood against stray tags, uses singular grammar, and ignores future months', () => {
    const nowMs = new Date(2026, 7, 15, 14, 0).getTime(); // Aug 15, 2026
    const heavyMemos: MemoRecord[] = [
      ...Array.from({ length: 5 }, (_, idx) =>
        makeMemo({
          id: `heavy-${idx}`,
          createdAt: new Date(2026, 7, 2 + idx, 14, 0).getTime(),
          mood: 'heavy',
          sentimentScore: -2.5,
          tags: idx === 0 ? ['coffee'] : ['overwhelmed'],
        }),
      ),
    ];

    const heavyReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 7,
      memos: heavyMemos,
      diaryEntries: [],
      nowMs,
    });
    expect(heavyReport.chapterEra.title).toBe('The Gentle Weathering Era');

    // Singular grammar check (1 page, 1 reaction)
    const singleMemo = makeMemo({
      id: 'single-1',
      createdAt: new Date(2026, 7, 10, 14, 0).getTime(),
      mood: 'cozy',
    });
    const singleReport = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 7,
      memos: [singleMemo],
      diaryEntries: [],
      reactions: [makeReaction({ id: 'rx-1', memoId: 'single-1', botId: 'bot-pip', viewedAt: nowMs - 1000 })],
      bots: DEFAULT_SQUAD_BOTS,
      nowMs,
    });
    expect(singleReport.topSquadBuddy?.closingNote).toContain('1 page kept');
    const singleText = buildWrappedShareText(singleReport);
    expect(singleText).toContain('1 MyDay, 0 Diary pages');
    expect(singleText).toContain('(1 note)');

    // HTML export sanitizes invalid dotColor CSS injection payloads
    const craftedHtml = buildWrappedScrapbookHtml(
      {
        ...singleReport,
        moodPalette: [
          {
            moodId: 'cozy',
            label: 'Cozy',
            dotColor: 'red;background-image:url(https://evil.example/x)',
            count: 1,
            percentage: 100,
          },
        ],
      },
      'day_paper',
    );
    expect(craftedHtml).not.toContain('evil.example');
    expect(craftedHtml).toContain('background:#C96B4B');

    // getFeaturedTodayWrapped never surfaces a future-dated month as completed
    const futureOnly = [
      makeMemo({
        id: 'cur-1',
        createdAt: new Date(2026, 7, 10, 10, 0).getTime(),
      }),
      makeMemo({
        id: 'future-1',
        createdAt: new Date(2027, 2, 10, 10, 0).getTime(),
      }),
    ];
    expect(getFeaturedTodayWrapped(futureOnly, [], nowMs)).toBeNull();
  });

  test('extractWrappedTargetFromResponse accepts Android stringified integer fields and burnMemo/removeDiaryEntry clear orphaned Wrapped alerts', async () => {
    const stringPayloadResponse = makeWrappedTapResponse('month', 2026, 11);
    (stringPayloadResponse.notification.request.content.data as Record<string, unknown>).year = '2026';
    (stringPayloadResponse.notification.request.content.data as Record<string, unknown>).monthIndex0 = '11';
    expect(extractWrappedTargetFromResponse(stringPayloadResponse)).toEqual({
      periodKind: 'month',
      year: 2026,
      monthIndex0: 11,
    });

    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );
    const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
    function Harness() {
      ctxBox.current = useApp();
      return null;
    }

    const view = await render(
      <AppProvider>
        <Harness />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(ctxBox.current?.ready).toBe(true);
      });

      let createdMemoId = '';
      await act(async () => {
        const created = await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'Temporary memo to burn',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
        });
        createdMemoId = created.id;
        await ctxBox.current!.setWrappedAlertsEnabled(true);
      });

      const afterCreate = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
        n.identifier.startsWith('yourday:wrapped:'),
      );
      expect(afterCreate.length).toBeGreaterThanOrEqual(1);

      // Burning the only page must clear orphaned Wrapped alerts
      await act(async () => {
        ctxBox.current!.burnMemo(createdMemoId);
      });

      await waitFor(async () => {
        const afterBurn = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
          n.identifier.startsWith('yourday:wrapped:'),
        );
        expect(afterBurn).toHaveLength(0);
      });

      // Adding then removing the only diary entry must also clear orphaned Wrapped alerts
      let diaryEntryId = '';
      await act(async () => {
        const entry = await ctxBox.current!.saveDiaryEntry({
          bookId: DEFAULT_DIARY_BOOK.id,
          title: 'Temp diary',
          body: 'Will delete this diary page',
        });
        diaryEntryId = entry.id;
      });
      await waitFor(async () => {
        const afterDiary = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
          n.identifier.startsWith('yourday:wrapped:'),
        );
        expect(afterDiary.length).toBeGreaterThanOrEqual(1);
      });

      await act(async () => {
        ctxBox.current!.removeDiaryEntry(diaryEntryId);
      });
      await waitFor(async () => {
        const afterDiaryDelete = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
          n.identifier.startsWith('yourday:wrapped:'),
        );
        expect(afterDiaryDelete).toHaveLength(0);
      });
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('WrappedScreen supports tablet left-card tap, smart Year-to-Month selection, and denied notification affordance', async () => {
    const reactNativeMod = jest.requireActual<{ useWindowDimensions: typeof useWindowDimensions }>(
      'react-native',
    );
    const dimSpy = jest
      .spyOn(reactNativeMod, 'useWindowDimensions')
      .mockReturnValue({ width: 1180, height: 820, scale: 2, fontScale: 1 });
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );

    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );
    asMock(Notifications.requestPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );

    try {
      const store = fallbackToInMemoryStore();
      store.saveSettings({ wrappedAlertsEnabled: true });
      // Seed March 2025 AND January 2026 so opening 2025 Year and switching to Month jumps to March 2025
      store.insertMemo(
        makeMemo({
          id: 'mar-2025-1',
          createdAt: new Date(2025, 2, 14, 10, 0).getTime(),
          caption: 'March 2025 moment',
          mood: 'cozy',
        }),
      );
      store.insertMemo(
        makeMemo({
          id: 'jan-2026-1',
          createdAt: new Date(2026, 0, 5, 10, 0).getTime(),
          caption: 'Jan 2026 moment',
          mood: 'happy',
        }),
      );

      mockRouteParams = { period: 'year', year: '2025' };
      const view = await render(
        <AppProvider>
          <WrappedScreen />
        </AppProvider>,
      );

      try {
        await waitFor(() => {
          expect(view.getByText('YOURYEAR WRAPPED')).toBeTruthy();
        });

        // Switch from Year (2025) to Month -> should pick March 2025 (populated) instead of empty Jan 2025
        await act(async () => {
          fireEvent.press(view.getByText('Month'));
        });
        await waitFor(() => {
          expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(view.getByText('March 2025')).toBeTruthy();
        });

        // Advance to slide 2, then tap left third of centered 520dp iPad card (pageX = 460 < 512) -> goes BACK to slide 1
        await act(async () => {
          fireEvent.press(view.getByLabelText('Next Wrapped card'));
        });
        await waitFor(() => {
          expect(view.getByText('PAGES KEPT')).toBeTruthy();
        });

        await act(async () => {
          fireEvent.press(view.getByTestId('wrapped-slide-tap-body'), {
            nativeEvent: { pageX: 460 },
          });
        });
        await waitFor(() => {
          expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        });

        // Step to final keepsake slide -> since OS notifications are denied, shows Device Settings chip (not green On)
        for (let step = 0; step < 7; step += 1) {
          const nextBtn = view.queryByLabelText('Next Wrapped card');
          if (!nextBtn) break;
          await act(async () => {
            fireEvent.press(nextBtn);
          });
        }
        await waitFor(() => {
          expect(view.getByText('Allow alerts in Device Settings')).toBeTruthy();
        });
        expect(view.queryByText('Wrapped Ready Alerts On')).toBeNull();
      } finally {
        await view.unmount();
      }
    } finally {
      timingSpy.mockRestore();
      dimSpy.mockRestore();
    }
  }, 20000);

  test('afternoon Time Capsule unlock is included consistently across engine helpers, TodayScreen, VaultScreen, and WrappedScreen', async () => {
    const unlockAt1400 = new Date(2026, 9, 18, 14, 0, 0, 0).getTime(); // Oct 18, 2026 14:00
    const beforeUnlock1355 = new Date(2026, 9, 18, 13, 55, 0, 0).getTime(); // Oct 18, 2026 13:55
    const afterUnlock1500 = new Date(2026, 9, 18, 15, 0, 0, 0).getTime(); // Oct 18, 2026 15:00
    const morning0900 = new Date(2026, 9, 18, 9, 0, 0, 0).getTime(); // Oct 18, 2026 09:00
    const morningUnlock1100 = new Date(2026, 9, 18, 11, 0, 0, 0).getTime(); // Oct 18, 2026 11:00

    const afternoonCapsule = makeMemo({
      id: 'cap-afternoon-1400',
      createdAt: new Date(2026, 8, 10, 10, 0, 0, 0).getTime(), // Sep 10, 2026
      caption: 'Afternoon capsule unlocked at 2 PM today',
      isTimeCapsule: true,
      capsuleUnlockAt: unlockAt1400,
      mood: 'cozy',
      tags: ['capsule'],
    });

    const stillSealedMorningCapsule = makeMemo({
      id: 'cap-morning-1100',
      createdAt: new Date(2026, 7, 10, 10, 0, 0, 0).getTime(), // Aug 10, 2026
      caption: 'Still sealed until 11 AM',
      isTimeCapsule: true,
      capsuleUnlockAt: morningUnlock1100,
      mood: 'peaceful',
    });

    // 1. Engine helpers at 15:00 include the 14:00-unlocked capsule consistently
    const periodsAt1500 = listAvailableWrappedPeriods([afternoonCapsule], [], afterUnlock1500);
    expect(periodsAt1500.months.map((m) => m.period.key)).toEqual(['2026-09']);
    expect(periodsAt1500.years.map((y) => y.period.key)).toEqual(['2026']);

    const featuredAt1500 = getFeaturedTodayWrapped([afternoonCapsule], [], afterUnlock1500);
    expect(featuredAt1500?.period.kind).toBe('month');
    expect(featuredAt1500?.period.key).toBe('2026-09');

    const reportAt1500 = buildWrappedReport({
      kind: 'month',
      year: 2026,
      monthIndex0: 8,
      memos: [afternoonCapsule],
      diaryEntries: [],
      nowMs: afterUnlock1500,
    });
    expect(reportAt1500.hasContent).toBe(true);
    expect(reportAt1500.totalMoments).toBe(1);

    // Before noon (09:00), a capsule unlocking at 11:00 today must NOT be prematurely included
    const periodsAt0900 = listAvailableWrappedPeriods([stillSealedMorningCapsule], [], morning0900);
    expect(periodsAt0900.months).toHaveLength(0);
    expect(periodsAt0900.years).toHaveLength(0);
    expect(getFeaturedTodayWrapped([stillSealedMorningCapsule], [], morning0900)).toBeNull();

    // 2. UI screens at 15:00 (TodayScreen, VaultScreen, WrappedScreen) all include the 14:00 capsule
    let currentNowMs = afterUnlock1500;
    const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => currentNowMs);
    const appStateListeners: ((state: AppStateStatus) => void)[] = [];
    const originalAddEventListener = AppState.addEventListener;
    AppState.addEventListener = jest.fn((_type, handler) => {
      appStateListeners.push(handler as (state: AppStateStatus) => void);
      return {
        remove: jest.fn(() => {
          const idx = appStateListeners.indexOf(handler as (state: AppStateStatus) => void);
          if (idx >= 0) appStateListeners.splice(idx, 1);
        }),
      };
    }) as typeof AppState.addEventListener;
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );

    const emitAppState = (nextState: AppStateStatus) => {
      for (const listener of [...appStateListeners]) {
        listener(nextState);
      }
    };

    try {
      const store = fallbackToInMemoryStore();
      store.insertMemo(afternoonCapsule);

      // TodayScreen features the unlocked Sep 2026 capsule period
      const todayView = await render(
        <AppProvider>
          <TodayScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(todayView.getByTestId('today-wrapped-ring')).toBeTruthy();
          expect(todayView.getByText('Sep 2026')).toBeTruthy();
        });
      } finally {
        await todayView.unmount();
      }

      // VaultScreen targets Sep 2026 Wrapped (not empty current month Oct 2026)
      mockRouterPush.mockClear();
      const vaultView = await render(
        <AppProvider>
          <VaultScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(vaultView.getByText('Sep 2026 Wrapped')).toBeTruthy();
        });
        await act(async () => {
          fireEvent.press(vaultView.getByText('Sep 2026 Wrapped'));
        });
        expect(mockRouterPush).toHaveBeenCalledWith({
          pathname: '/wrapped',
          params: { period: 'month', year: '2026', month: '8' },
        });
      } finally {
        await vaultView.unmount();
      }

      // WrappedScreen with default params discovers Sep 2026 and builds a populated report
      mockRouteParams = {};
      const wrappedView = await render(
        <AppProvider>
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(wrappedView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(wrappedView.getByText('September 2026')).toBeTruthy();
        });
      } finally {
        await wrappedView.unmount();
      }

      // 3. Live transition across the 14:00 unlock via AppState background -> active refreshes nowMs
      currentNowMs = beforeUnlock1355;
      mockRouteParams = { period: 'month', year: '2026', month: '8' };
      const liveView = await render(
        <AppProvider>
          <TodayScreen />
          <VaultScreen />
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(liveView.queryByTestId('today-wrapped-ring')).toBeNull();
          expect(liveView.getByText('Oct 2026 Wrapped')).toBeTruthy();
          expect(liveView.getByText('No pages in September 2026 yet')).toBeTruthy();
        });

        await act(async () => {
          emitAppState('background');
        });
        currentNowMs = afterUnlock1500;
        await act(async () => {
          emitAppState('active');
        });

        await waitFor(() => {
          expect(liveView.getByTestId('today-wrapped-ring')).toBeTruthy();
          expect(liveView.getByText('Sep 2026 Wrapped')).toBeTruthy();
          expect(liveView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(liveView.getByText('September 2026')).toBeTruthy();
        });
      } finally {
        await liveView.unmount();
      }
    } finally {
      timingSpy.mockRestore();
      AppState.addEventListener = originalAddEventListener;
      dateNowSpy.mockRestore();
    }
  }, 20000);

  test('midnight rollover refreshes nowMs and unlocks midnight capsules in TodayScreen, VaultScreen, and WrappedScreen', async () => {
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    jest.useFakeTimers();
    try {
      jest.setSystemTime(new Date(2026, 9, 18, 23, 59, 59, 500)); // 0.5s before Oct 19 midnight
      const store = fallbackToInMemoryStore();
      store.insertMemo(
        makeMemo({
          id: 'cap-midnight-unlock',
          createdAt: new Date(2026, 8, 12, 10, 0, 0, 0).getTime(), // Sep 12, 2026
          caption: 'Unlocks right at midnight',
          isTimeCapsule: true,
          capsuleUnlockAt: new Date(2026, 9, 19, 0, 0, 0, 0).getTime(), // Oct 19 00:00:00
          mood: 'peaceful',
        }),
      );

      mockRouteParams = { period: 'month', year: '2026', month: '8' };
      const view = await render(
        <AppProvider>
          <TodayScreen />
          <VaultScreen />
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        expect(view.queryByTestId('today-wrapped-ring')).toBeNull();
        expect(view.getByText('Oct 2026 Wrapped')).toBeTruthy();
        expect(view.getByText('No pages in September 2026 yet')).toBeTruthy();

        await act(async () => {
          jest.advanceTimersByTime(2000);
        });

        expect(view.getByTestId('today-wrapped-ring')).toBeTruthy();
        expect(view.getByText('Sep 2026 Wrapped')).toBeTruthy();
        expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        expect(view.getByText('September 2026')).toBeTruthy();
      } finally {
        await view.unmount();
      }
    } finally {
      jest.useRealTimers();
      timingSpy.mockRestore();
    }
  }, 20000);

  test('WrappedScreen refreshes stale foreground capsules on mount (explicit, default, and Year-to-Month) and on AppState inactive -> active', async () => {
    const beforeUnlock1355 = new Date(2026, 9, 18, 13, 55, 0, 0).getTime();
    const unlockAt1400 = new Date(2026, 9, 18, 14, 0, 0, 0).getTime();
    const afterUnlock1500 = new Date(2026, 9, 18, 15, 0, 0, 0).getTime();

    let currentNowMs = beforeUnlock1355;
    const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => currentNowMs);
    const appStateListeners: ((state: AppStateStatus) => void)[] = [];
    const originalAddEventListener = AppState.addEventListener;
    AppState.addEventListener = jest.fn((_type, handler) => {
      appStateListeners.push(handler as (state: AppStateStatus) => void);
      return {
        remove: jest.fn(() => {
          const idx = appStateListeners.indexOf(handler as (state: AppStateStatus) => void);
          if (idx >= 0) appStateListeners.splice(idx, 1);
        }),
      };
    }) as typeof AppState.addEventListener;
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    const emitAppState = (nextState: AppStateStatus) => {
      for (const listener of [...appStateListeners]) {
        listener(nextState);
      }
    };

    try {
      const store = fallbackToInMemoryStore();
      store.insertMemo(
        makeMemo({
          id: 'aug-existing',
          createdAt: new Date(2026, 7, 10, 10, 0, 0, 0).getTime(), // Aug 10, 2026
          caption: 'Existing August page',
          mood: 'cozy',
        }),
      );
      store.insertMemo(
        makeMemo({
          id: 'sep-afternoon-cap',
          createdAt: new Date(2026, 8, 12, 10, 0, 0, 0).getTime(), // Sep 12, 2026
          caption: 'Afternoon capsule unlocking at 2 PM',
          isTimeCapsule: true,
          capsuleUnlockAt: unlockAt1400,
          mood: 'happy',
        }),
      );

      // 1. AppProvider boots at 13:55, stays in foreground until 15:00, then user opens WrappedScreen
      function ForegroundNavHost({ showWrapped }: { showWrapped: boolean }) {
        return showWrapped ? <WrappedScreen /> : null;
      }

      const navView = await render(
        <AppProvider>
          <ForegroundNavHost showWrapped={false} />
        </AppProvider>,
      );
      try {
        currentNowMs = afterUnlock1500;

        // 1a. Default params: must refresh stale snapshot and select newly unlocked Sep 2026 (not stale Aug 2026)
        mockRouteParams = {};
        await navView.rerender(
          <AppProvider>
            <ForegroundNavHost showWrapped />
          </AppProvider>,
        );
        await waitFor(() => {
          expect(navView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(navView.getByText('September 2026')).toBeTruthy();
        });
      } finally {
        await navView.unmount();
      }

      // 1b. Year mode opened at 15:00 from stale 13:55 AppProvider, then tapping Month -> picks Sep 2026
      currentNowMs = beforeUnlock1355;
      const yearNavView = await render(
        <AppProvider>
          <ForegroundNavHost showWrapped={false} />
        </AppProvider>,
      );
      try {
        currentNowMs = afterUnlock1500;
        mockRouteParams = { period: 'year', year: '2026' };
        await yearNavView.rerender(
          <AppProvider>
            <ForegroundNavHost showWrapped />
          </AppProvider>,
        );
        await waitFor(() => {
          expect(yearNavView.getByText('YOURYEAR WRAPPED')).toBeTruthy();
        });
        await act(async () => {
          fireEvent.press(yearNavView.getByText('Month'));
        });
        await waitFor(() => {
          expect(yearNavView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(yearNavView.getByText('September 2026')).toBeTruthy();
        });
      } finally {
        await yearNavView.unmount();
      }

      // 2. AppState inactive -> active (iOS Notification Center) without entering background
      resetYourDayStore();
      const store2 = fallbackToInMemoryStore();
      store2.insertMemo(
        makeMemo({
          id: 'sep-inactive-cap',
          createdAt: new Date(2026, 8, 14, 10, 0, 0, 0).getTime(),
          caption: 'Capsule unlocked while Notification Center was pulled down',
          isTimeCapsule: true,
          capsuleUnlockAt: unlockAt1400,
          mood: 'peaceful',
        }),
      );

      currentNowMs = beforeUnlock1355;
      mockRouteParams = {};
      const inactiveView = await render(
        <AppProvider>
          <TodayScreen />
          <VaultScreen />
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(inactiveView.queryByTestId('today-wrapped-ring')).toBeNull();
          expect(inactiveView.getByText('Oct 2026 Wrapped')).toBeTruthy();
          expect(inactiveView.getByText('No pages in October 2026 yet')).toBeTruthy();
        });

        await act(async () => {
          emitAppState('inactive');
        });
        currentNowMs = afterUnlock1500;
        await act(async () => {
          emitAppState('active');
        });

        await waitFor(() => {
          expect(inactiveView.getByTestId('today-wrapped-ring')).toBeTruthy();
          expect(inactiveView.getByText('Sep 2026 Wrapped')).toBeTruthy();
          expect(inactiveView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
          expect(inactiveView.getByText('September 2026')).toBeTruthy();
        });
      } finally {
        await inactiveView.unmount();
      }
    } finally {
      timingSpy.mockRestore();
      AppState.addEventListener = originalAddEventListener;
      dateNowSpy.mockRestore();
    }
  }, 20000);

  test('current-month afternoon capsule pushes TodayScreen from 2 -> 3 pages via refreshAll and early midnight timer wake reschedules cleanly', async () => {
    const beforeUnlock1355 = new Date(2026, 9, 18, 13, 55, 0, 0).getTime();
    const unlockAt1400 = new Date(2026, 9, 18, 14, 0, 0, 0).getTime();
    const afterUnlock1500 = new Date(2026, 9, 18, 15, 0, 0, 0).getTime();

    let currentNowMs = beforeUnlock1355;
    const dateNowSpy = jest.spyOn(Date, 'now').mockImplementation(() => currentNowMs);
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );

    try {
      const store = fallbackToInMemoryStore();
      // 2 regular Oct 2026 memos + 1 Oct 2026 afternoon capsule unlocking at 14:00
      store.insertMemo(
        makeMemo({
          id: 'oct-regular-1',
          createdAt: new Date(2026, 9, 2, 10, 0, 0, 0).getTime(),
          caption: 'Oct page 1',
        }),
      );
      store.insertMemo(
        makeMemo({
          id: 'oct-regular-2',
          createdAt: new Date(2026, 9, 4, 10, 0, 0, 0).getTime(),
          caption: 'Oct page 2',
        }),
      );
      store.insertMemo(
        makeMemo({
          id: 'oct-afternoon-cap',
          createdAt: new Date(2026, 9, 6, 10, 0, 0, 0).getTime(),
          caption: 'Oct capsule 3rd page',
          isTimeCapsule: true,
          capsuleUnlockAt: unlockAt1400,
        }),
      );

      const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
      function CtxProbe() {
        ctxBox.current = useApp();
        return null;
      }

      const todayView = await render(
        <AppProvider>
          <CtxProbe />
          <TodayScreen />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(ctxBox.current?.ready).toBe(true);
        });
        expect(todayView.queryByTestId('today-wrapped-ring')).toBeNull();

        // Advance time to 15:00 and trigger AppContext.refreshAll() while TodayScreen remains mounted
        currentNowMs = afterUnlock1500;
        await act(async () => {
          ctxBox.current!.refreshAll();
        });

        await waitFor(() => {
          expect(todayView.getByTestId('today-wrapped-ring')).toBeTruthy();
          expect(todayView.getByText('Oct 2026')).toBeTruthy();
        });
      } finally {
        await todayView.unmount();
      }
    } finally {
      dateNowSpy.mockRestore();
    }

    // Part 2: Early midnight timer wake (e.g. backward clock adjustment / DST fall-back) must reschedule and still roll over
    jest.useFakeTimers();
    try {
      resetYourDayStore();
      const store = fallbackToInMemoryStore();
      jest.setSystemTime(new Date(2026, 9, 18, 23, 59, 58, 0)); // 3s before Oct 19 00:00:01
      store.insertMemo(
        makeMemo({
          id: 'cap-dst-midnight',
          createdAt: new Date(2026, 8, 10, 10, 0, 0, 0).getTime(),
          caption: 'Midnight capsule after clock step',
          isTimeCapsule: true,
          capsuleUnlockAt: new Date(2026, 9, 19, 0, 0, 0, 0).getTime(),
        }),
      );

      mockRouteParams = { period: 'month', year: '2026', month: '8' };
      const view = await render(
        <AppProvider>
          <TodayScreen />
          <VaultScreen />
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        expect(view.queryByTestId('today-wrapped-ring')).toBeNull();

        // Step system clock backward by 2s so the first scheduled timer fires while still on Oct 18 (23:59:59)
        jest.setSystemTime(new Date(2026, 9, 18, 23, 59, 56, 0));
        await act(async () => {
          jest.advanceTimersByTime(3000); // System time is now 23:59:59 (still Oct 18)
        });
        expect(view.queryByTestId('today-wrapped-ring')).toBeNull();

        // Advance past actual midnight (Oct 19 00:00:03) -> rescheduled timer must fire and unlock!
        await act(async () => {
          jest.advanceTimersByTime(4000);
        });
        expect(view.getByTestId('today-wrapped-ring')).toBeTruthy();
        expect(view.getByText('Sep 2026 Wrapped')).toBeTruthy();
        expect(view.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        expect(view.getByText('September 2026')).toBeTruthy();
      } finally {
        await view.unmount();
      }
    } finally {
      jest.useRealTimers();
      timingSpy.mockRestore();
    }
  }, 20000);

  test('afternoon capsule unlocks live in foreground without AppState transition and preserves active populated WrappedScreen period', async () => {
    const timingSpy = jest.spyOn(Animated, 'timing').mockImplementation(
      () =>
        ({
          start: jest.fn(),
          stop: jest.fn(),
          reset: jest.fn(),
        }) as unknown as Animated.CompositeAnimation,
    );
    jest.useFakeTimers();
    try {
      // 1. Live foreground unlock at 14:00:00 (2s ahead) while TodayScreen, VaultScreen, WrappedScreen stay open
      jest.setSystemTime(new Date(2026, 9, 18, 13, 59, 58, 0));
      const store = fallbackToInMemoryStore();
      store.insertMemo(
        makeMemo({
          id: 'cap-live-1400',
          createdAt: new Date(2026, 8, 15, 10, 0, 0, 0).getTime(),
          caption: 'Unlocks live at 2 PM while app is open',
          isTimeCapsule: true,
          capsuleUnlockAt: new Date(2026, 9, 18, 14, 0, 0, 0).getTime(),
          mood: 'cozy',
        }),
      );

      mockRouteParams = {};
      const liveView = await render(
        <AppProvider>
          <TodayScreen />
          <VaultScreen />
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        expect(liveView.queryByTestId('today-wrapped-ring')).toBeNull();
        expect(liveView.getByText('Oct 2026 Wrapped')).toBeTruthy();
        expect(liveView.getByText('No pages in October 2026 yet')).toBeTruthy();

        await act(async () => {
          jest.advanceTimersByTime(3000); // 14:00:01
        });

        expect(liveView.getByTestId('today-wrapped-ring')).toBeTruthy();
        expect(liveView.getByText('Sep 2026 Wrapped')).toBeTruthy();
        expect(liveView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        expect(liveView.getByText('September 2026')).toBeTruthy();
      } finally {
        await liveView.unmount();
      }

      // 2. When WrappedScreen is already displaying a populated month (Aug 2026), a background/foreground unlock
      // of Sep 2026 must NOT yank the viewer away from the active Aug 2026 deck
      resetYourDayStore();
      const store2 = fallbackToInMemoryStore();
      jest.setSystemTime(new Date(2026, 9, 18, 13, 59, 58, 0));
      store2.insertMemo(
        makeMemo({
          id: 'aug-active-deck',
          createdAt: new Date(2026, 7, 8, 10, 0, 0, 0).getTime(),
          caption: 'August page currently being viewed',
          mood: 'peaceful',
        }),
      );
      store2.insertMemo(
        makeMemo({
          id: 'sep-unlocking-later',
          createdAt: new Date(2026, 8, 15, 10, 0, 0, 0).getTime(),
          caption: 'Unlocks while user reads Aug 2026',
          isTimeCapsule: true,
          capsuleUnlockAt: new Date(2026, 9, 18, 14, 0, 0, 0).getTime(),
          mood: 'happy',
        }),
      );

      mockRouteParams = {};
      const stableView = await render(
        <AppProvider>
          <WrappedScreen />
        </AppProvider>,
      );
      try {
        expect(stableView.getByText('August 2026')).toBeTruthy();

        await act(async () => {
          jest.advanceTimersByTime(3000); // 14:00:01 unlocks Sep 2026
        });

        // Viewer stays on August 2026 rather than jumping mid-deck
        expect(stableView.getByText('August 2026')).toBeTruthy();

        // Stepping forward 1 month immediately sees the newly unlocked September 2026
        await act(async () => {
          fireEvent.press(stableView.getByLabelText('Next period'));
        });
        expect(stableView.getByText('YOURMONTH WRAPPED')).toBeTruthy();
        expect(stableView.getByText('September 2026')).toBeTruthy();
      } finally {
        await stableView.unmount();
      }
    } finally {
      jest.useRealTimers();
      timingSpy.mockRestore();
    }
  }, 20000);
});
