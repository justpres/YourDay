import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { formatLocalDateKey } from '@/storage/database';
import type { MemoRecord, SealedTimeCapsuleSummary } from '@/types';

export interface UseLiveNowMsOptions {
  snapshotAtMs: number;
  sealedCapsules: SealedTimeCapsuleSummary[];
  activeMemos?: MemoRecord[];
  refreshAll: () => void;
}

export interface UseLiveNowMsResult {
  nowMs: number;
  todayKey: string;
  syncOnFocus: () => void;
}

/**
 * Tracks a real wall-clock timestamp (ms) synced with AppContext's store snapshot,
 * refreshing on AppState -> 'active', focus transitions, local midnight rollover,
 * and same-day Time Capsule unlock boundaries.
 */
export function useLiveNowMs({
  snapshotAtMs,
  sealedCapsules,
  activeMemos,
  refreshAll,
}: UseLiveNowMsOptions): UseLiveNowMsResult {
  const [clockState, setClockState] = useState(() => ({
    ms: Date.now(),
    syncedSnapshotAtMs: snapshotAtMs,
  }));

  const snapshotAtMsRef = useRef(snapshotAtMs);
  const sealedCapsulesRef = useRef(sealedCapsules);
  const activeMemosRef = useRef(activeMemos);

  useEffect(() => {
    snapshotAtMsRef.current = snapshotAtMs;
    sealedCapsulesRef.current = sealedCapsules;
    activeMemosRef.current = activeMemos;
  }, [snapshotAtMs, sealedCapsules, activeMemos]);

  const updateClockMs = useCallback((nextMs: number) => {
    const currentSnapshotAtMs = snapshotAtMsRef.current;
    setClockState((prev) =>
      prev.ms === nextMs && prev.syncedSnapshotAtMs === currentSnapshotAtMs
        ? prev
        : { ms: nextMs, syncedSnapshotAtMs: currentSnapshotAtMs },
    );
  }, []);

  // Adopt AppContext's fresh snapshot timestamp whenever refreshAll() updates it
  const nowMs =
    clockState.syncedSnapshotAtMs === snapshotAtMs ? clockState.ms : snapshotAtMs;
  const todayKey = useMemo(() => formatLocalDateKey(nowMs), [nowMs]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        updateClockMs(Date.now());
      }
    });
    return () => sub.remove();
  }, [updateClockMs]);

  const nextSameDayCapsuleMs = useMemo(() => {
    const nextCap = sealedCapsules[0];
    return nextCap ? nextCap.capsuleUnlockAt : null;
  }, [sealedCapsules]);

  // Roll over at local midnight or the next same-day Time Capsule unlock,
  // self-healing via scheduleNext() if the timer wakes early (e.g. clock step / DST).
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    let active = true;

    const scheduleNext = () => {
      if (!active) return;
      const currentMs = Date.now();
      const current = new Date(currentMs);
      const nextMidnight = new Date(
        current.getFullYear(),
        current.getMonth(),
        current.getDate() + 1,
        0,
        0,
        1,
      ).getTime();
      const nextWakeMs =
        nextSameDayCapsuleMs != null &&
        nextSameDayCapsuleMs > currentMs &&
        nextSameDayCapsuleMs < nextMidnight
          ? nextSameDayCapsuleMs
          : nextMidnight;
      const delayMs = Math.max(1000, nextWakeMs - currentMs);
      timer = setTimeout(() => {
        if (!active) return;
        const wakeMs = Date.now();
        updateClockMs(wakeMs);
        if (
          wakeMs >= nextWakeMs ||
          formatLocalDateKey(wakeMs) !== formatLocalDateKey(currentMs)
        ) {
          refreshAll();
        }
        scheduleNext();
      }, delayMs);
    };

    scheduleNext();
    return () => {
      active = false;
      if (timer != null) {
        clearTimeout(timer);
      }
    };
  }, [nowMs, nextSameDayCapsuleMs, refreshAll, updateClockMs]);

  const syncOnFocus = useCallback(() => {
    const currentMs = Date.now();
    updateClockMs(currentMs);
    const hasExpiredMemo =
      activeMemosRef.current?.some((m) => m.expiresAt <= currentMs) ?? false;
    const hasNewlyReadyCapsule = sealedCapsulesRef.current.some(
      (c) => c.capsuleUnlockAt <= currentMs,
    );
    const dateRolledOver =
      formatLocalDateKey(snapshotAtMsRef.current) !== formatLocalDateKey(currentMs);
    const clockSteppedBack = currentMs < snapshotAtMsRef.current;
    if (hasExpiredMemo || hasNewlyReadyCapsule || dateRolledOver || clockSteppedBack) {
      refreshAll();
    }
  }, [refreshAll, updateClockMs]);

  return { nowMs, todayKey, syncOnFocus };
}
