import { Platform } from 'react-native';
import { format } from 'date-fns';
import * as Notifications from 'expo-notifications';
import {
  getNotificationPermissionStatus,
  isSmartDiscreetActive,
  requestNotificationPermission,
  type DiscreetSettingsSlice,
  type PermissionRequestMode,
} from '@/notifications/capsuleNotifications';
import type {
  AppSettings,
  DiaryEntry,
  MemoRecord,
  NotificationPermissionStatus,
  WrappedPeriodKind,
} from '@/types';
import { isEligibleWrappedMemo } from '@/wrapped/wrappedEngine';

export const WRAPPED_CHANNEL_ID = 'wrapped-recaps';
export const WRAPPED_NOTIFICATION_PREFIX = 'yourday:wrapped:';
export const WRAPPED_NOTIFICATION_KIND = 'wrapped_ready';

const MIN_FUTURE_LEAD_MS = 1000;
const ANDROID_ACCENT_COLOR = '#C96B4B';

export type WrappedNotificationSettingsSlice = Pick<
  AppSettings,
  'wrappedAlertsEnabled' | 'discreetMode' | 'pinEnabled' | 'biometricEnabled'
>;

export interface WrappedNotificationTarget {
  periodKind: WrappedPeriodKind;
  year: number;
  monthIndex0?: number;
  periodKey: string;
  periodLabel: string;
  fireAtMs: number;
}

export interface SyncWrappedNotificationsOptions {
  nowMs?: number;
  requestPermission?: PermissionRequestMode;
}

export interface SyncWrappedNotificationsResult {
  scheduledCount: number;
  permissionStatus: NotificationPermissionStatus;
}

let wrappedOpQueue: Promise<unknown> = Promise.resolve();
let wrappedChannelReady = false;

function enqueueWrappedNotificationOp<T>(task: () => Promise<T>): Promise<T> {
  const next = wrappedOpQueue.then(task, task);
  wrappedOpQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

export function getWrappedNotificationId(periodKind: WrappedPeriodKind, periodKey: string): string {
  return `${WRAPPED_NOTIFICATION_PREFIX}${periodKind}:${periodKey}`;
}

export function buildWrappedNotificationContent(
  target: WrappedNotificationTarget,
  settings: DiscreetSettingsSlice,
): Notifications.NotificationContentInput {
  const discreet = isSmartDiscreetActive(settings);
  const title = discreet
    ? 'YourDay'
    : target.periodKind === 'year'
      ? 'YourYear Wrapped'
      : 'YourMonth Wrapped';
  const body = discreet
    ? 'A new chapter reflection is ready in your notebook.'
    : target.periodKind === 'year'
      ? `Your ${target.year} Year in Review is ready inside YourDay.`
      : `Your ${target.periodLabel} chapter is ready to revisit.`;

  return {
    title,
    body,
    sound: true,
    color: ANDROID_ACCENT_COLOR,
    data: {
      kind: WRAPPED_NOTIFICATION_KIND,
      periodKind: target.periodKind,
      year: target.year,
      ...(target.periodKind === 'month' ? { monthIndex0: target.monthIndex0 ?? 0 } : {}),
      periodKey: target.periodKey,
      fireAtMs: target.fireAtMs,
    },
  };
}

function parseSafeInteger(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) ? value : null;
  }
  if (typeof value === 'string' && /^\d{1,4}$/.test(value.trim())) {
    const parsed = Number.parseInt(value.trim(), 10);
    return Number.isInteger(parsed) ? parsed : null;
  }
  return null;
}

export function extractWrappedTargetFromResponse(
  response: Notifications.NotificationResponse | null | undefined,
): { periodKind: WrappedPeriodKind; year: number; monthIndex0?: number } | null {
  const rawData = response?.notification?.request?.content?.data;
  if (!rawData || typeof rawData !== 'object') {
    return null;
  }
  const data = rawData as Record<string, unknown>;
  if (data.kind !== WRAPPED_NOTIFICATION_KIND) {
    return null;
  }
  const periodKind = data.periodKind;
  if (periodKind !== 'month' && periodKind !== 'year') {
    return null;
  }
  const year = parseSafeInteger(data.year);
  if (year === null || year < 1970 || year > 9999) {
    return null;
  }
  if (periodKind === 'month') {
    const monthIndex0 = parseSafeInteger(data.monthIndex0);
    if (monthIndex0 === null || monthIndex0 < 0 || monthIndex0 > 11) {
      return null;
    }
    return { periodKind, year, monthIndex0 };
  }
  return { periodKind, year };
}

export async function ensureWrappedNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android' || wrappedChannelReady) return;
  try {
    await Notifications.setNotificationChannelAsync(WRAPPED_CHANNEL_ID, {
      name: 'YourDay Wrapped Recaps',
      description: 'Optional local alerts when your Monthly or Yearly Wrapped is ready',
      importance: Notifications.AndroidImportance.DEFAULT,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
      lightColor: ANDROID_ACCENT_COLOR,
      showBadge: false,
    });
    wrappedChannelReady = true;
  } catch {
    // Ignore if Android channel setup is unavailable
  }
}

/**
 * Computes at most 2 upcoming Wrapped Ready local alerts:
 * - Monthly alert on the 1st of next month at 10:00 AM if the current month has >= 1 saved page.
 * - Yearly alert on Dec 28 at 10:00 AM if the current year has >= 1 saved page and Dec 28 is still ahead.
 */
export function computeUpcomingWrappedTargets(
  memos: MemoRecord[],
  diaryEntries: DiaryEntry[],
  nowMs = Date.now(),
): WrappedNotificationTarget[] {
  const now = new Date(nowMs);
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth();

  const monthStart = new Date(currentYear, currentMonth, 1, 0, 0, 0, 0).getTime();
  const monthEnd = new Date(currentYear, currentMonth + 1, 1, 0, 0, 0, 0).getTime();
  const yearStart = new Date(currentYear, 0, 1, 0, 0, 0, 0).getTime();
  const yearEnd = new Date(currentYear + 1, 0, 1, 0, 0, 0, 0).getTime();

  let hasCurrentMonthPage = false;
  let hasCurrentYearPage = false;

  for (const memo of memos) {
    if (!isEligibleWrappedMemo(memo, nowMs)) continue;
    if (memo.createdAt >= monthStart && memo.createdAt < monthEnd) {
      hasCurrentMonthPage = true;
    }
    if (memo.createdAt >= yearStart && memo.createdAt < yearEnd) {
      hasCurrentYearPage = true;
    }
    if (hasCurrentMonthPage && hasCurrentYearPage) break;
  }

  if (!hasCurrentMonthPage || !hasCurrentYearPage) {
    for (const entry of diaryEntries) {
      if (entry.createdAt >= monthStart && entry.createdAt < monthEnd) {
        hasCurrentMonthPage = true;
      }
      if (entry.createdAt >= yearStart && entry.createdAt < yearEnd) {
        hasCurrentYearPage = true;
      }
      if (hasCurrentMonthPage && hasCurrentYearPage) break;
    }
  }

  const targets: WrappedNotificationTarget[] = [];

  if (hasCurrentMonthPage) {
    const nextMonthFirstAt10 = new Date(currentYear, currentMonth + 1, 1, 10, 0, 0, 0).getTime();
    if (nextMonthFirstAt10 > nowMs + MIN_FUTURE_LEAD_MS) {
      const periodKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;
      targets.push({
        periodKind: 'month',
        year: currentYear,
        monthIndex0: currentMonth,
        periodKey,
        periodLabel: format(new Date(currentYear, currentMonth, 1), 'MMMM yyyy'),
        fireAtMs: nextMonthFirstAt10,
      });
    }
  }

  if (hasCurrentYearPage) {
    const dec28At10 = new Date(currentYear, 11, 28, 10, 0, 0, 0).getTime();
    if (dec28At10 > nowMs + MIN_FUTURE_LEAD_MS) {
      targets.push({
        periodKind: 'year',
        year: currentYear,
        periodKey: String(currentYear),
        periodLabel: String(currentYear),
        fireAtMs: dec28At10,
      });
    }
  }

  return targets;
}

function doesWrappedRequestMatch(
  existing: Notifications.NotificationRequest,
  desiredContent: Notifications.NotificationContentInput,
  target: WrappedNotificationTarget,
): boolean {
  const existingData = existing.content.data as Record<string, unknown> | undefined;
  return (
    existing.content.title === desiredContent.title &&
    existing.content.body === desiredContent.body &&
    existingData?.kind === WRAPPED_NOTIFICATION_KIND &&
    existingData?.periodKind === target.periodKind &&
    existingData?.periodKey === target.periodKey &&
    existingData?.fireAtMs === target.fireAtMs
  );
}

export function syncWrappedNotifications(
  memos: MemoRecord[],
  diaryEntries: DiaryEntry[],
  settings: WrappedNotificationSettingsSlice,
  options?: SyncWrappedNotificationsOptions,
): Promise<SyncWrappedNotificationsResult> {
  return enqueueWrappedNotificationOp(async () => {
    if (Platform.OS === 'web') {
      return { scheduledCount: 0, permissionStatus: 'unavailable' };
    }

    const nowMs = options?.nowMs ?? Date.now();
    const requestMode: PermissionRequestMode = options?.requestPermission ?? 'never';

    let permissionStatus = await getNotificationPermissionStatus();
    if (
      settings.wrappedAlertsEnabled &&
      permissionStatus !== 'granted' &&
      permissionStatus !== 'unavailable'
    ) {
      if (
        requestMode === 'always' ||
        (requestMode === 'if_undetermined' && permissionStatus === 'undetermined')
      ) {
        await ensureWrappedNotificationChannel();
        permissionStatus = await requestNotificationPermission();
      }
    }

    let existingRequests: Notifications.NotificationRequest[] = [];
    try {
      const all = await Notifications.getAllScheduledNotificationsAsync();
      existingRequests = all.filter((req) =>
        req.identifier.startsWith(WRAPPED_NOTIFICATION_PREFIX),
      );
    } catch {
      return { scheduledCount: 0, permissionStatus };
    }

    if (!settings.wrappedAlertsEnabled || permissionStatus !== 'granted') {
      for (const req of existingRequests) {
        try {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        } catch {
          // Continue cleaning up remaining wrapped alerts
        }
      }
      return { scheduledCount: 0, permissionStatus };
    }

    await ensureWrappedNotificationChannel();

    const targets = computeUpcomingWrappedTargets(memos, diaryEntries, nowMs);
    const targetById = new Map<string, WrappedNotificationTarget>(
      targets.map((t) => [getWrappedNotificationId(t.periodKind, t.periodKey), t]),
    );
    const existingById = new Map<string, Notifications.NotificationRequest>(
      existingRequests.map((req) => [req.identifier, req]),
    );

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
    for (const [identifier, target] of targetById.entries()) {
      const desiredContent = buildWrappedNotificationContent(target, settings);
      const existing = existingById.get(identifier);

      if (existing && doesWrappedRequestMatch(existing, desiredContent, target)) {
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
            date: new Date(target.fireAtMs),
            channelId: WRAPPED_CHANNEL_ID,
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

export function clearAllWrappedNotifications(): Promise<void> {
  return enqueueWrappedNotificationOp(async () => {
    if (Platform.OS === 'web') return;
    try {
      const all = await Notifications.getAllScheduledNotificationsAsync();
      for (const req of all) {
        if (req.identifier.startsWith(WRAPPED_NOTIFICATION_PREFIX)) {
          try {
            await Notifications.cancelScheduledNotificationAsync(req.identifier);
          } catch {
            // Continue cancelling remaining wrapped alerts
          }
        }
      }
    } catch {
      // Ignore if native module unavailable
    }
  });
}

export function resetWrappedNotificationStateForTests(): void {
  wrappedChannelReady = false;
  wrappedOpQueue = Promise.resolve();
}
