import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { LockGateOverlay } from '@/components/LockGateOverlay';
import { AppProvider, useApp } from '@/context/AppContext';
import {
  clearHandledNotificationResponse,
  extractCapsuleIdFromResponse,
  getInitialNotificationResponse,
} from '@/notifications/capsuleNotifications';
import { extractWrappedTargetFromResponse } from '@/notifications/wrappedNotifications';
import type { WrappedPeriodKind } from '@/types';

type PendingNotificationTarget =
  | { kind: 'capsule'; memoId: string }
  | { kind: 'wrapped'; periodKind: WrappedPeriodKind; year: number; monthIndex0?: number };

try {
  SplashScreen.preventAutoHideAsync().catch(() => undefined);
} catch {
  // Ignore if native splash screen module is unavailable during early boot
}

function hideSplashSafely(): void {
  try {
    if (typeof SplashScreen.hide === 'function') {
      SplashScreen.hide();
    }
  } catch {
    // Fall back to async hide below
  }
  try {
    SplashScreen.hideAsync().catch(() => undefined);
  } catch {
    // Ignore if splash screen is already dismissed
  }
}

export function RootNavigator() {
  const router = useRouter();
  const { theme, ready, store, isLocked, isBackgroundBlurred, refreshAll, openCapsule } = useApp();
  const [isAppActive, setIsAppActive] = useState(
    () => AppState.currentState !== 'background' && AppState.currentState !== 'inactive',
  );
  const pendingNotificationRef = useRef<PendingNotificationTarget | null>(null);
  const handledResponseKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    try {
      SystemUI.setBackgroundColorAsync(theme.paperCanvas).catch(() => undefined);
    } catch {
      // Ignore if SystemUI native module is unavailable
    }
  }, [theme.paperCanvas]);

  useEffect(() => {
    if (ready) {
      hideSplashSafely();
      return;
    }
    const fallbackTimer = setTimeout(() => {
      hideSplashSafely();
    }, 1500);
    return () => clearTimeout(fallbackTimer);
  }, [ready]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      setIsAppActive(nextState === 'active');
    });
    return () => sub.remove();
  }, []);

  const flushPendingNotification = useCallback(() => {
    if (!ready || !isAppActive || isLocked || isBackgroundBlurred) return;
    const target = pendingNotificationRef.current;
    if (!target) return;
    pendingNotificationRef.current = null;

    refreshAll();

    if (target.kind === 'capsule') {
      const memo = store.getMemoById(target.memoId);
      if (!memo || memo.burnedAt) return;

      if (
        memo.isTimeCapsule &&
        memo.capsuleUnlockAt != null &&
        memo.capsuleUnlockAt <= Date.now()
      ) {
        openCapsule(target.memoId);
      }

      router.push({
        pathname: '/story/[id]',
        params: { id: target.memoId, source: 'single' },
      });
      return;
    }

    router.push({
      pathname: '/wrapped',
      params:
        target.periodKind === 'month'
          ? {
              period: 'month',
              year: String(target.year),
              month: String(target.monthIndex0 ?? 0),
            }
          : {
              period: 'year',
              year: String(target.year),
            },
    });
  }, [ready, isAppActive, isLocked, isBackgroundBlurred, refreshAll, store, openCapsule, router]);

  const flushPendingNotificationRef = useRef(flushPendingNotification);

  useEffect(() => {
    flushPendingNotificationRef.current = flushPendingNotification;
    flushPendingNotification();
  }, [flushPendingNotification]);

  useEffect(() => {
    const captureResponse = (response: Notifications.NotificationResponse | null | undefined) => {
      if (!response) return;
      const memoId = extractCapsuleIdFromResponse(response);
      const wrappedTarget = memoId ? null : extractWrappedTargetFromResponse(response);
      if (!memoId && !wrappedTarget) return;

      const responseKey = `${response.notification.request.identifier}:${response.actionIdentifier}:${response.notification.date}`;
      if (handledResponseKeysRef.current.has(responseKey)) return;
      handledResponseKeysRef.current.add(responseKey);
      clearHandledNotificationResponse();

      if (memoId) {
        pendingNotificationRef.current = { kind: 'capsule', memoId };
      } else if (wrappedTarget) {
        pendingNotificationRef.current = {
          kind: 'wrapped',
          periodKind: wrappedTarget.periodKind,
          year: wrappedTarget.year,
          monthIndex0: wrappedTarget.monthIndex0,
        };
      }
      flushPendingNotificationRef.current();
    };

    captureResponse(getInitialNotificationResponse());
    let sub: { remove: () => void } | null = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        captureResponse(response);
      });
    } catch {
      // Ignore if native notification listener is unavailable
    }
    return () => {
      sub?.remove();
    };
  }, []);

  return (
    <View style={[styles.flex, { backgroundColor: theme.paperCanvas }]}>
      <StatusBar style={theme.mode === 'midnight_sketchpad' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="composer"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="story/[id]"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
        <Stack.Screen
          name="book/[id]"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen
          name="diary/editor"
          options={{ presentation: 'modal', animation: 'slide_from_bottom' }}
        />
        <Stack.Screen
          name="wrapped"
          options={{ presentation: 'fullScreenModal', animation: 'fade' }}
        />
      </Stack>
      <LockGateOverlay />
    </View>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <RootNavigator />
      </AppProvider>
    </ErrorBoundary>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
});
