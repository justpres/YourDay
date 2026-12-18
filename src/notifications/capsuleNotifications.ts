import { Platform } from 'react-native';
import { format } from 'date-fns';
import * as Notifications from 'expo-notifications';
import type {
  AppSettings,
  NotificationPermissionStatus,
  SealedTimeCapsuleSummary,
} from '@/types';

export const CAPSULE_CHANNEL_ID = 'time-capsules';
export const CAPSULE_NOTIFICATION_PREFIX = 'yourday:capsule:';
export const CAPSULE_NOTIFICATION_KIND = 'time_capsule_unlock';
export const MAX_SCHEDULED_CAPSULES = 48;

const MIN_FUTURE_LEAD_MS = 1000;
const ANDROID_ACCENT_COLOR = '#C96B4B';

export type NotificationSettingsSlice = Pick<
  AppSettings,
  'capsuleAlertsEnabled' | 'discreetMode' | 'pinEnabled' | 'biometricEnabled'
>;

export type DiscreetSettingsSlice = Pick<
  AppSettings,
  'discreetMode' | 'pinEnabled' | 'biometricEnabled'
>;

export type PermissionRequestMode = 'never' | 'if_undetermined' | 'always';

export interface SyncCapsuleNotificationsOptions {
  nowMs?: number;
  requestPermission?: PermissionRequestMode;
}

export interface SyncCapsuleNotificationsResult {
  scheduledCount: number;
  permissionStatus: NotificationPermissionStatus;
}

let opQueue: Promise<unknown> = Promise.resolve();
let handlerConfigured = false;
let androidChannelReady = false;

function enqueueNotificationOp<T>(task: () => Promise<T>): Promise<T> {
  const next = opQueue.then(task, task);
  opQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function normalizePermissionResponse(
  res: Notifications.NotificationPermissionsStatus | null | undefined,
): NotificationPermissionStatus {
  if (!res) return 'unavailable';
  const iosStatus = res.ios?.status;
  if (
    res.granted ||
    res.status === 'granted' ||
    iosStatus === 3 || // PROVISIONAL
    iosStatus === 4 // EPHEMERAL
  ) {
    return 'granted';
  }
  if (res.status === 'undetermined') {
    return 'undetermined';
  }
  return 'denied';
}

export function isSmartDiscreetActive(settings: DiscreetSettingsSlice): boolean {
  return Boolean(settings.discreetMode || settings.pinEnabled || settings.biometricEnabled);
}

export function getCapsuleNotificationId(memoId: string): string {
  return `${CAPSULE_NOTIFICATION_PREFIX}${memoId}`;
}

export function buildCapsuleNotificationContent(
  capsule: Pick<SealedTimeCapsuleSummary, 'id' | 'createdAt' | 'capsuleUnlockAt'>,
  settings: DiscreetSettingsSlice,
): Notifications.NotificationContentInput {
  const discreet = isSmartDiscreetActive(settings);
  const title = discreet ? 'YourDay' : 'Time Capsule Ready';
  const body = discreet
    ? 'You have a quiet note waiting for you.'
    : `A sealed page from ${format(capsule.createdAt, 'MMM d, yyyy')} is ready to open.`;

  return {
    title,
    body,
    sound: true,
    color: ANDROID_ACCENT_COLOR,
    data: {
      kind: CAPSULE_NOTIFICATION_KIND,
      memoId: capsule.id,
      unlockAt: capsule.capsuleUnlockAt,
    },
  };
}

export function extractCapsuleIdFromResponse(
  response: Notifications.NotificationResponse | null | undefined,
): string | null {
  const rawData = response?.notification?.request?.content?.data;
  if (!rawData || typeof rawData !== 'object') {
    return null;
  }
  const data = rawData as Record<string, unknown>;
  if (data.kind !== CAPSULE_NOTIFICATION_KIND) {
    return null;
  }
  if (typeof data.memoId !== 'string' || data.memoId.trim().length === 0) {
    return null;
  }
  return data.memoId;
}

export function configureNotificationHandler(): void {
  if (handlerConfigured || Platform.OS === 'web') return;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch {
    // Ignore when native notifications module is unavailable
  }
}

export async function ensureCapsuleNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android' || androidChannelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(CAPSULE_CHANNEL_ID, {
      name: 'Time Capsules',
      description: 'Local alerts when a sealed Time Capsule is ready to open',
      importance: Notifications.AndroidImportance.HIGH,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      lightColor: ANDROID_ACCENT_COLOR,
      showBadge: false,
    });
    androidChannelReady = true;
  } catch {
    // Ignore if Android channel setup is unavailable
  }
}

export async function getNotificationPermissionStatus(): Promise<NotificationPermissionStatus> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    const res = await Notifications.getPermissionsAsync();
    return normalizePermissionResponse(res);
  } catch {
    return 'unavailable';
  }
}

export async function requestNotificationPermission(): Promise<NotificationPermissionStatus> {
  if (Platform.OS === 'web') return 'unavailable';
  try {
    await ensureCapsuleNotificationChannel();
    const res = await Notifications.requestPermissionsAsync({
      ios: {
        allowAlert: true,
        allowBadge: false,
        allowSound: true,
      },
    });
    return normalizePermissionResponse(res);
  } catch {
    return 'unavailable';
  }
}

function doesScheduledRequestMatch(
  existing: Notifications.NotificationRequest,
  desiredContent: Notifications.NotificationContentInput,
  capsule: SealedTimeCapsuleSummary,
): boolean {
  const existingData = existing.content.data as Record<string, unknown> | undefined;
  return (
    existing.content.title === desiredContent.title &&
    existing.content.body === desiredContent.body &&
    existingData?.kind === CAPSULE_NOTIFICATION_KIND &&
    existingData?.memoId === capsule.id &&
    existingData?.unlockAt === capsule.capsuleUnlockAt
  );
}

export function syncTimeCapsuleNotifications(
  sealedCapsules: SealedTimeCapsuleSummary[],
  settings: NotificationSettingsSlice,
  options?: SyncCapsuleNotificationsOptions,
): Promise<SyncCapsuleNotificationsResult> {
  return enqueueNotificationOp(async () => {
    if (Platform.OS === 'web') {
      return { scheduledCount: 0, permissionStatus: 'unavailable' };
    }

    const nowMs = options?.nowMs ?? Date.now();
    const requestMode: PermissionRequestMode = options?.requestPermission ?? 'never';

    let permissionStatus = await getNotificationPermissionStatus();
    if (
      settings.capsuleAlertsEnabled &&
      permissionStatus !== 'granted' &&
      permissionStatus !== 'unavailable'
    ) {
      if (
        requestMode === 'always' ||
        (requestMode === 'if_undetermined' && permissionStatus === 'undetermined')
      ) {
        permissionStatus = await requestNotificationPermission();
      }
    }

    let existingRequests: Notifications.NotificationRequest[] = [];
    try {
      const all = await Notifications.getAllScheduledNotificationsAsync();
      existingRequests = all.filter((req) =>
        req.identifier.startsWith(CAPSULE_NOTIFICATION_PREFIX),
      );
    } catch {
      return { scheduledCount: 0, permissionStatus };
    }

    if (!settings.capsuleAlertsEnabled || permissionStatus !== 'granted') {
      for (const req of existingRequests) {
        try {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        } catch {
          // Continue cleaning up remaining requests
        }
      }
      return { scheduledCount: 0, permissionStatus };
    }

    await ensureCapsuleNotificationChannel();

    const targets = [...sealedCapsules]
      .filter((cap) => cap.capsuleUnlockAt > nowMs + MIN_FUTURE_LEAD_MS)
      .sort((a, b) => a.capsuleUnlockAt - b.capsuleUnlockAt)
      .slice(0, MAX_SCHEDULED_CAPSULES);

    const targetById = new Map<string, SealedTimeCapsuleSummary>(
      targets.map((cap) => [getCapsuleNotificationId(cap.id), cap]),
    );
    const existingById = new Map<string, Notifications.NotificationRequest>(
      existingRequests.map((req) => [req.identifier, req]),
    );

    // Cancel stale or evicted capsule alerts
    for (const req of existingRequests) {
      if (!targetById.has(req.identifier)) {
        try {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        } catch {
          // Continue reconciling remaining targets
        }
      }
    }

    let scheduledCount = 0;
    for (const [identifier, capsule] of targetById.entries()) {
      const desiredContent = buildCapsuleNotificationContent(capsule, settings);
      const existing = existingById.get(identifier);

      if (existing && doesScheduledRequestMatch(existing, desiredContent, capsule)) {
        scheduledCount += 1;
        continue;
      }

      if (existing) {
        try {
          await Notifications.cancelScheduledNotificationAsync(identifier);
        } catch {
          // Attempt rescheduling even if prior cancellation failed
        }
      }

      try {
        await Notifications.scheduleNotificationAsync({
          identifier,
          content: desiredContent,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DATE,
            date: new Date(capsule.capsuleUnlockAt),
            channelId: CAPSULE_CHANNEL_ID,
            delivery: 'bestEffort',
          },
        });
        scheduledCount += 1;
      } catch {
        // Never fail caller if the OS rejects an individual schedule request
      }
    }

    return { scheduledCount, permissionStatus };
  });
}

export function cancelCapsuleNotification(memoId: string): Promise<void> {
  return enqueueNotificationOp(async () => {
    if (Platform.OS === 'web') return;
    const identifier = getCapsuleNotificationId(memoId);
    try {
      await Notifications.cancelScheduledNotificationAsync(identifier);
    } catch {
      // Ignore if not scheduled or native module unavailable
    }
    try {
      await Notifications.dismissNotificationAsync(identifier);
    } catch {
      // Ignore if not present in notification tray
    }
  });
}

export function clearAllCapsuleNotifications(): Promise<void> {
  return enqueueNotificationOp(async () => {
    if (Platform.OS === 'web') return;
    try {
      const all = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of all) {
        if (req.identifier.startsWith(CAPSULE_NOTIFICATION_PREFIX)) {
          try {
            await Notifications.cancelScheduledNotificationAsync(req.identifier);
          } catch {
            // Continue cancelling remaining alerts
          }
        }
      }
    } catch {
      // Ignore if native module unavailable
    }
    try {
      await Notifications.dismissAllNotificationsAsync();
    } catch {
      // Ignore if tray cleanup unavailable
    }
  });
}

export function getInitialNotificationResponse(): Notifications.NotificationResponse | null {
  if (Platform.OS === 'web') return null;
  try {
    return Notifications.getLastNotificationResponse();
  } catch {
    return null;
  }
}

export function clearHandledNotificationResponse(): void {
  if (Platform.OS === 'web') return;
  try {
    Notifications.clearLastNotificationResponse();
  } catch {
    // Ignore if unsupported
  }
}

export function resetCapsuleNotificationStateForTests(): void {
  handlerConfigured = false;
  androidChannelReady = false;
  opQueue = Promise.resolve();
}
