import React from 'react';
import { Text } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { DEFAULT_APP_SETTINGS } from '@/constants';
import { AppProvider, useApp } from '@/context/AppContext';
import {
  buildCapsuleNotificationContent,
  CAPSULE_CHANNEL_ID,
  CAPSULE_NOTIFICATION_KIND,
  CAPSULE_NOTIFICATION_PREFIX,
  extractCapsuleIdFromResponse,
  getCapsuleNotificationId,
  isSmartDiscreetActive,
  MAX_SCHEDULED_CAPSULES,
  resetCapsuleNotificationStateForTests,
  syncTimeCapsuleNotifications,
} from '@/notifications/capsuleNotifications';
import { saveUserPin } from '@/security/lockService';
import { fallbackToInMemoryStore, resetYourDayStore } from '@/storage/database';
import type { AppSettings, SealedTimeCapsuleSummary } from '@/types';
import VaultScreen from '../app/(tabs)/vault';
import { RootNavigator } from '../app/_layout';

const mockRouterPush = jest.fn();
const mockRouterReplace = jest.fn();
const mockRouterBack = jest.fn();

jest.mock('expo-router', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      push: mockRouterPush,
      replace: mockRouterReplace,
      back: mockRouterBack,
    }),
    useLocalSearchParams: () => ({}),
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

type AnyMockFn = ReturnType<typeof jest.fn>;

function asMock(fn: unknown): AnyMockFn {
  return fn as AnyMockFn;
}

const mockNotifications = Notifications as MockNotificationsExt;

function makeCapsuleSummary(
  id: string,
  createdAt: number,
  capsuleUnlockAt: number,
): SealedTimeCapsuleSummary {
  return {
    id,
    createdAt,
    capsuleUnlockAt,
    mood: 'peaceful',
    isLocked: true,
  };
}

function makePermissionResponse(status: 'granted' | 'denied' | 'undetermined') {
  return {
    status,
    granted: status === 'granted',
    canAskAgain: status === 'undetermined',
    expires: 'never' as const,
  };
}

function makeTapResponse(
  memoId: string,
  kind: string = CAPSULE_NOTIFICATION_KIND,
): Notifications.NotificationResponse {
  return {
    actionIdentifier: Notifications.DEFAULT_ACTION_IDENTIFIER,
    notification: {
      date: Date.now(),
      request: {
        identifier: getCapsuleNotificationId(memoId),
        content: {
          title: 'YourDay',
          subtitle: null,
          body: 'You have a quiet note waiting for you.',
          data: { kind, memoId },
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

describe('Time Capsule Local Notifications', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockNotifications.__resetMockStore?.();
    resetCapsuleNotificationStateForTests();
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

  test('Smart Discreet wording switches automatically for lock or discreet mode and never leaks content', () => {
    const capsule = makeCapsuleSummary('memo-cap-1', new Date(2026, 11, 18, 9, 0).getTime(), 9999999999999);
    const unlockedSettings: AppSettings = {
      ...DEFAULT_APP_SETTINGS,
      discreetMode: false,
      pinEnabled: false,
      biometricEnabled: false,
    };

    expect(isSmartDiscreetActive(unlockedSettings)).toBe(false);
    const warm = buildCapsuleNotificationContent(capsule, unlockedSettings);
    expect(warm.title).toBe('Time Capsule Ready');
    expect(warm.body).toBe('A sealed page from Dec 18, 2026 is ready to open.');
    expect(warm.body).not.toContain('\u2014');
    expect(warm.data).toEqual({
      kind: CAPSULE_NOTIFICATION_KIND,
      memoId: 'memo-cap-1',
      unlockAt: capsule.capsuleUnlockAt,
    });

    const cases: Partial<AppSettings>[] = [
      { discreetMode: true },
      { pinEnabled: true },
      { biometricEnabled: true },
    ];
    for (const override of cases) {
      const discreetSettings = { ...unlockedSettings, ...override };
      expect(isSmartDiscreetActive(discreetSettings)).toBe(true);
      const content = buildCapsuleNotificationContent(capsule, discreetSettings);
      expect(content.title).toBe('YourDay');
      expect(content.body).toBe('You have a quiet note waiting for you.');
      expect(content.body).not.toContain('Dec 18');
      expect(content.body).not.toContain('Capsule');
    }
  });

  test('extractCapsuleIdFromResponse validates kind and memoId strictly', () => {
    expect(extractCapsuleIdFromResponse(makeTapResponse('memo-123'))).toBe('memo-123');
    expect(extractCapsuleIdFromResponse(makeTapResponse('', CAPSULE_NOTIFICATION_KIND))).toBeNull();
    expect(extractCapsuleIdFromResponse(makeTapResponse('memo-123', 'other_kind'))).toBeNull();
    expect(extractCapsuleIdFromResponse(null)).toBeNull();
  });

  test('syncTimeCapsuleNotifications reconciles future capsules, caps at 48 soonest, and stays idempotent', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );
    const nowMs = new Date(2026, 11, 18, 12, 0).getTime();
    const capsules: SealedTimeCapsuleSummary[] = [
      // Past capsule should be skipped
      makeCapsuleSummary('past-cap', nowMs - 86_400_000, nowMs - 1000),
      // 55 future capsules in reverse order to verify ascending sort before slicing to 48
      ...Array.from({ length: 55 }, (_, i) => {
        const order = 55 - i;
        return makeCapsuleSummary(
          `cap-${String(order).padStart(2, '0')}`,
          nowMs,
          nowMs + order * 86_400_000,
        );
      }),
    ];

    const first = await syncTimeCapsuleNotifications(capsules, DEFAULT_APP_SETTINGS, {
      nowMs,
      requestPermission: 'never',
    });
    expect(first).toEqual({
      scheduledCount: MAX_SCHEDULED_CAPSULES,
      permissionStatus: 'granted',
    });
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(scheduled).toHaveLength(MAX_SCHEDULED_CAPSULES);
    expect(scheduled.some((r) => r.identifier === `${CAPSULE_NOTIFICATION_PREFIX}cap-01`)).toBe(true);
    expect(scheduled.some((r) => r.identifier === `${CAPSULE_NOTIFICATION_PREFIX}cap-48`)).toBe(true);
    expect(scheduled.some((r) => r.identifier === `${CAPSULE_NOTIFICATION_PREFIX}cap-49`)).toBe(false);
    expect(scheduled.some((r) => r.identifier === `${CAPSULE_NOTIFICATION_PREFIX}past-cap`)).toBe(false);

    const sampleScheduleCall = asMock(Notifications.scheduleNotificationAsync).mock.calls[0][0] as {
      trigger: Record<string, unknown>;
    };
    expect(sampleScheduleCall.trigger).toMatchObject({
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      channelId: CAPSULE_CHANNEL_ID,
      delivery: 'bestEffort',
    });

    // Second sync with identical state must not cancel or reschedule anything
    asMock(Notifications.scheduleNotificationAsync).mockClear();
    asMock(Notifications.cancelScheduledNotificationAsync).mockClear();

    const second = await syncTimeCapsuleNotifications(capsules, DEFAULT_APP_SETTINGS, {
      nowMs,
      requestPermission: 'never',
    });
    expect(second.scheduledCount).toBe(MAX_SCHEDULED_CAPSULES);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(Notifications.cancelScheduledNotificationAsync).not.toHaveBeenCalled();
  });

  test('syncTimeCapsuleNotifications retroactively updates copy when PIN/discreet toggles and clears when disabled', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('granted'),
    );
    const nowMs = new Date(2026, 11, 18, 12, 0).getTime();
    const capsule = makeCapsuleSummary('cap-retro', nowMs, nowMs + 7 * 86_400_000);

    await syncTimeCapsuleNotifications([capsule], DEFAULT_APP_SETTINGS, { nowMs });
    let scheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(scheduled[0].content.title).toBe('Time Capsule Ready');

    // Turning on PIN lock retroactively switches scheduled alert to discreet wording
    await syncTimeCapsuleNotifications(
      [capsule],
      { ...DEFAULT_APP_SETTINGS, pinEnabled: true },
      { nowMs },
    );
    scheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(scheduled).toHaveLength(1);
    expect(scheduled[0].content.title).toBe('YourDay');
    expect(scheduled[0].content.body).toBe('You have a quiet note waiting for you.');

    // Turning alerts off cancels all scheduled capsule alerts
    const offResult = await syncTimeCapsuleNotifications(
      [capsule],
      { ...DEFAULT_APP_SETTINGS, capsuleAlertsEnabled: false },
      { nowMs },
    );
    expect(offResult.scheduledCount).toBe(0);
    scheduled = await Notifications.getAllScheduledNotificationsAsync();
    expect(scheduled).toHaveLength(0);
  });

  test('AppProvider requests permission contextually only on Time Capsule seal and cleans up on open, burn, and erase', async () => {
    const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
    function Harness() {
      ctxBox.current = useApp();
      return <Text testID="perm">{ctxBox.current.notificationPermission}</Text>;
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

      // Boot never prompts for notification permission
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();

      // Creating a normal memo never prompts or schedules a notification
      await act(async () => {
        await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'Regular page',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
        });
      });
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();

      // Sealing a Time Capsule requests permission contextually and schedules an unlock alert
      let sealedId = '';
      await act(async () => {
        const memo = await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'Private note for future me',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
          isTimeCapsule: true,
          capsuleUnlockAt: Date.now() + 7 * 86_400_000,
        });
        sealedId = memo.id;
      });

      expect(Notifications.requestPermissionsAsync).toHaveBeenCalledTimes(1);
      let scheduled = await Notifications.getAllScheduledNotificationsAsync();
      expect(scheduled.map((s) => s.identifier)).toEqual([getCapsuleNotificationId(sealedId)]);
      expect(scheduled[0].content.body).not.toContain('Private note for future me');

      // Enabling PIN retroactively updates the already-scheduled capsule notification to discreet wording
      asMock(Notifications.getPermissionsAsync).mockResolvedValue(
        makePermissionResponse('granted'),
      );
      await act(async () => {
        await ctxBox.current!.setPinAndEnable('1234');
      });
      await waitFor(async () => {
        const updated = await Notifications.getAllScheduledNotificationsAsync();
        expect(updated[0]?.content.title).toBe('YourDay');
      });

      // Opening the capsule cancels its scheduled alert
      await act(async () => {
        ctxBox.current!.openCapsule(sealedId);
      });
      await waitFor(async () => {
        scheduled = await Notifications.getAllScheduledNotificationsAsync();
        expect(scheduled).toHaveLength(0);
      });

      // Burning a sealed capsule also cancels its scheduled alert
      let burnId = '';
      await act(async () => {
        const memo = await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'Capsule to delete',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
          isTimeCapsule: true,
          capsuleUnlockAt: Date.now() + 14 * 86_400_000,
        });
        burnId = memo.id;
      });
      expect((await Notifications.getAllScheduledNotificationsAsync()).length).toBe(1);

      await act(async () => {
        ctxBox.current!.burnMemo(burnId);
      });
      await waitFor(async () => {
        expect((await Notifications.getAllScheduledNotificationsAsync()).length).toBe(0);
      });

      // Sealing another capsule then erasing all local data clears scheduled alerts and notification tray
      await act(async () => {
        await ctxBox.current!.createMemo({
          kind: 'text',
          caption: 'Another sealed page',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
          isTimeCapsule: true,
          capsuleUnlockAt: Date.now() + 30 * 86_400_000,
        });
      });
      expect((await Notifications.getAllScheduledNotificationsAsync()).length).toBe(1);

      await act(async () => {
        await ctxBox.current!.eraseAllLocalData();
      });
      expect((await Notifications.getAllScheduledNotificationsAsync()).length).toBe(0);
      expect(Notifications.dismissAllNotificationsAsync).toHaveBeenCalled();
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('Sealing a Time Capsule still succeeds cleanly when OS notification permission is denied', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );
    asMock(Notifications.requestPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );

    const ctxBox: { current: ReturnType<typeof useApp> | null } = { current: null };
    function Harness() {
      ctxBox.current = useApp();
      return <Text>{ctxBox.current.sealedCapsules.length}</Text>;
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
          caption: 'Saved even without notification permission',
          squadVibe: 'quiet_comfort',
          expiryDuration: '24h',
          isTimeCapsule: true,
          capsuleUnlockAt: Date.now() + 7 * 86_400_000,
        });
      });

      expect(ctxBox.current!.sealedCapsules).toHaveLength(1);
      // Should not re-prompt when already denied during composer seal
      expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
      expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('VaultScreen exposes Unlock Alerts, Discreet Notification Text, and Open Device Settings when denied', async () => {
    asMock(Notifications.getPermissionsAsync).mockResolvedValue(
      makePermissionResponse('denied'),
    );

    const view = await render(
      <AppProvider>
        <VaultScreen />
      </AppProvider>,
    );

    try {
      await waitFor(() => {
        expect(view.getByText('Unlock Alerts')).toBeTruthy();
        expect(view.getByText('Discreet Notification Text')).toBeTruthy();
        expect(view.getByText('Open Device Settings')).toBeTruthy();
      });

      const alertsSwitch = view.getByLabelText('Toggle Time Capsule unlock alerts');
      await act(async () => {
        fireEvent(alertsSwitch, 'valueChange', false);
      });

      await waitFor(() => {
        expect(
          view.getByText('Off. Sealed capsules still unlock quietly inside YourDay.'),
        ).toBeTruthy();
      });
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('RootNavigator waits until PIN unlock before opening a tapped Time Capsule notification', async () => {
    const store = fallbackToInMemoryStore();
    await saveUserPin('1234');
    store.saveSettings({ pinEnabled: true });

    const unlockedAt = Date.now() - 5000;
    const capsuleId = 'memo-ready-locked';
    store.insertMemo({
      id: capsuleId,
      kind: 'text',
      createdAt: unlockedAt - 7 * 86_400_000,
      expiresAt: unlockedAt + 86_400_000,
      expiryDuration: '24h',
      isBurnMode: false,
      burnedAt: null,
      isTimeCapsule: true,
      capsuleUnlockAt: unlockedAt,
      capsuleOpenedAt: null,
      caption: 'Hello future me',
      mediaUri: null,
      thumbnailUri: null,
      audioUri: null,
      audioDurationMs: null,
      transcript: null,
      cardBackground: '#FCE38A',
      mood: 'peaceful',
      energyLevel: 3,
      songOrActivityTag: null,
      weatherLabel: null,
      canvasElements: [],
      stickers: [],
      tags: [],
      squadVibe: 'quiet_comfort',
      visionTags: [],
      dominantColor: null,
      brightness: null,
      warmth: null,
      sentimentScore: 0,
      detectedEmotion: 'peaceful',
    });

    asMock(Notifications.getLastNotificationResponse).mockReturnValue(
      makeTapResponse(capsuleId),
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

      // While locked: must NOT mark capsule opened or navigate yet
      expect(ctxBox.current?.isLocked).toBe(true);
      expect(mockRouterPush).not.toHaveBeenCalled();
      expect(store.getMemoById(capsuleId)?.capsuleOpenedAt).toBeNull();

      // Once user unlocks with PIN, capsule opens and navigates cleanly
      await act(async () => {
        const ok = await ctxBox.current!.unlockWithPin('1234');
        expect(ok).toBe(true);
      });

      await waitFor(() => {
        expect(mockRouterPush).toHaveBeenCalledWith({
          pathname: '/story/[id]',
          params: { id: capsuleId, source: 'single' },
        });
      });
      expect(store.getMemoById(capsuleId)?.capsuleOpenedAt).not.toBeNull();
      expect(Notifications.clearLastNotificationResponse).toHaveBeenCalled();
    } finally {
      await view.unmount();
    }
  }, 15000);
});
