import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { EXPIRY_DURATIONS_MS } from '@/constants';
import {
  cancelCapsuleNotification,
  clearAllCapsuleNotifications,
  configureNotificationHandler,
  getNotificationPermissionStatus,
  syncTimeCapsuleNotifications,
  type PermissionRequestMode,
} from '@/notifications/capsuleNotifications';
import {
  clearAllWrappedNotifications,
  syncWrappedNotifications,
} from '@/notifications/wrappedNotifications';
import {
  clearUserPin,
  inspectStoredPinState,
  isBiometricSupported,
  isLockEnabled,
  promptBiometricUnlock,
  saveUserPin,
  shouldShowLockGate,
  verifyUserPin,
} from '@/security/lockService';
import { analyzeUserPatterns } from '@/squad/patternEngine';
import { generateSquadReactions } from '@/squad/personalityEngine';
import { analyzeSentimentAndMood } from '@/squad/sentimentEngine';
import { analyzeLocalScene } from '@/squad/visionHeuristics';
import {
  fallbackToInMemoryStore,
  formatLocalDateKey,
  getYourDayStore,
  type YourDayStore,
} from '@/storage/database';
import { applyParsedBackupArchive } from '@/storage/exportService';
import { deleteLocalMediaFile, persistMediaLocally } from '@/storage/paths';
import { resolvePaperTheme } from '@/theme/tokens';
import type {
  AppSettings,
  BookCoverIconId,
  BotReaction,
  DiaryBook,
  DiaryEntry,
  ExpiryDuration,
  HighlightCollection,
  InteractiveSticker,
  MemoKind,
  MemoRecord,
  MoodId,
  NotificationPermissionStatus,
  PaperStyle,
  PaperThemeTokens,
  ParsedBackupArchive,
  RestoreBackupResult,
  SealedTimeCapsuleSummary,
  SquadBot,
  SquadVibe,
} from '@/types';

export interface SaveDiaryBookInput {
  id?: string;
  title: string;
  description?: string;
  coverColor: string;
  coverIcon: BookCoverIconId;
  paperStyle: PaperStyle;
}

export interface SaveDiaryEntryInput {
  id?: string;
  bookId: string;
  title: string;
  body: string;
  mood?: MoodId | null;
  weatherLabel?: string | null;
  mediaUris?: string[];
  tags?: string[];
  isPinned?: boolean;
}

export interface CreateMemoInput {
  kind: MemoKind;
  caption: string;
  mediaUri?: string | null;
  cardBackground?: string | null;
  mood?: MoodId | null;
  energyLevel?: number | null;
  songOrActivityTag?: string | null;
  weatherLabel?: string | null;
  tags?: string[];
  stickers?: InteractiveSticker[];
  squadVibe: SquadVibe;
  expiryDuration: ExpiryDuration;
  isBurnMode?: boolean;
  isTimeCapsule?: boolean;
  capsuleUnlockAt?: number | null;
}

interface AppContextValue {
  store: YourDayStore;
  ready: boolean;
  snapshotAtMs: number;
  settings: AppSettings;
  theme: PaperThemeTokens;
  activeMemos: MemoRecord[];
  archivedMemos: MemoRecord[];
  onThisDayMemos: MemoRecord[];
  sealedCapsules: SealedTimeCapsuleSummary[];
  readyCapsules: MemoRecord[];
  squadBots: SquadBot[];
  highlights: HighlightCollection[];
  diaryBooks: DiaryBook[];
  diaryEntries: DiaryEntry[];
  isLocked: boolean;
  isBackgroundBlurred: boolean;
  biometricAvailable: boolean;
  pinConfigured: boolean;
  pinLength: number | null;
  notificationPermission: NotificationPermissionStatus;
  refreshAll: () => void;
  setCapsuleAlertsEnabled: (enabled: boolean) => Promise<NotificationPermissionStatus>;
  setWrappedAlertsEnabled: (enabled: boolean) => Promise<NotificationPermissionStatus>;
  refreshNotificationPermission: () => Promise<NotificationPermissionStatus>;
  createMemo: (input: CreateMemoInput) => Promise<MemoRecord>;
  burnMemo: (memoId: string) => void;
  openCapsule: (memoId: string) => void;
  getVisibleReactions: (memoId: string, includeUpcoming?: boolean) => BotReaction[];
  saveBot: (bot: SquadBot) => void;
  removeBot: (botId: string) => void;
  createHighlight: (title: string, coverEmoji: string, memoIds: string[]) => void;
  deleteHighlight: (highlightId: string) => void;
  saveDiaryBook: (input: SaveDiaryBookInput) => DiaryBook;
  removeDiaryBook: (bookId: string) => boolean;
  saveDiaryEntry: (input: SaveDiaryEntryInput) => Promise<DiaryEntry>;
  removeDiaryEntry: (entryId: string) => boolean;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setPinAndEnable: (pin: string) => Promise<void>;
  disablePin: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithBiometric: () => Promise<boolean>;
  lockSession: () => void;
  suppressAutoLock: (suppressed: boolean) => void;
  restoreFromBackupArchive: (parsed: ParsedBackupArchive) => Promise<RestoreBackupResult>;
  eraseAllLocalData: () => Promise<void>;
}

const SCREEN_CAPTURE_KEY = 'yourday-privacy';
const AUTO_LOCK_GRACE_MS = 2000;
const SUPPRESS_COOLDOWN_MS = 1500;

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function extractSafeMediaExtension(uri: string): string {
  const withoutQuery = uri.split('?')[0]?.split('#')[0] ?? '';
  const basename = withoutQuery.split('/').pop() ?? '';
  const dotIdx = basename.lastIndexOf('.');
  if (dotIdx > 0 && dotIdx < basename.length - 1) {
    const candidate = basename.slice(dotIdx + 1).toLowerCase();
    if (/^[a-z0-9]{1,5}$/.test(candidate)) {
      return candidate;
    }
  }
  return 'jpg';
}

function readStoreSnapshot(store: YourDayStore, nowMs = Date.now()) {
  store.init();
  store.purgeExpiredBurnMemos(nowMs);
  return {
    snapshotAtMs: nowMs,
    settings: store.getSettings(),
    activeMemos: store.getActiveRingMemos(nowMs),
    archivedMemos: store.getAllArchivedMemos({ nowMs }),
    onThisDayMemos: store.getOnThisDayMemos(nowMs),
    sealedCapsules: store.getSealedTimeCapsules(nowMs),
    readyCapsules: store.getReadyTimeCapsules(nowMs),
    squadBots: store.getSquadBots(),
    highlights: store.getHighlights(),
    diaryBooks: store.getDiaryBooks(),
    diaryEntries: store.getDiaryEntries(),
  };
}

function initializeStoreAndSnapshot(): {
  store: YourDayStore;
  snapshot: ReturnType<typeof readStoreSnapshot>;
} {
  const initialStore = getYourDayStore();
  try {
    return {
      store: initialStore,
      snapshot: readStoreSnapshot(initialStore),
    };
  } catch (error) {
    const safeStore = fallbackToInMemoryStore(error);
    return {
      store: safeStore,
      snapshot: readStoreSnapshot(safeStore),
    };
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [initialBoot] = useState(() => initializeStoreAndSnapshot());
  const store = initialBoot.store;

  const [ready, setReady] = useState(false);
  const [snapshot, setSnapshot] = useState(initialBoot.snapshot);
  const {
    snapshotAtMs,
    settings,
    activeMemos,
    archivedMemos,
    onThisDayMemos,
    sealedCapsules,
    readyCapsules,
    squadBots,
    highlights,
    diaryBooks,
    diaryEntries,
  } = snapshot;
  const [isSessionUnlocked, setIsSessionUnlocked] = useState(
    () => !isLockEnabled(snapshot.settings),
  );
  const [isBackgroundBlurred, setIsBackgroundBlurred] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);
  const [pinLength, setPinLength] = useState<number | null>(null);
  const [notificationPermission, setNotificationPermission] =
    useState<NotificationPermissionStatus>('undetermined');

  const isMountedRef = useRef(true);
  const snapshotRef = useRef(snapshot);
  const autoLockSuppressedCountRef = useRef(0);
  const autoLockSuppressUntilRef = useRef(0);
  const backgroundedAtRef = useRef<number | null>(null);
  const suppressedBackgroundRef = useRef(false);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const suppressAutoLock = useCallback((suppressed: boolean) => {
    if (suppressed) {
      autoLockSuppressedCountRef.current += 1;
    } else {
      autoLockSuppressedCountRef.current = Math.max(0, autoLockSuppressedCountRef.current - 1);
      if (autoLockSuppressedCountRef.current === 0) {
        autoLockSuppressUntilRef.current = Date.now() + SUPPRESS_COOLDOWN_MS;
      }
    }
  }, []);

  const isBlurSuppressed = useCallback(
    () => autoLockSuppressedCountRef.current > 0 || Date.now() < autoLockSuppressUntilRef.current,
    [],
  );

  const setSettings = useCallback((next: AppSettings) => {
    setSnapshot((prev) => ({ ...prev, settings: next }));
  }, []);

  const refreshAll = useCallback(() => {
    try {
      const next = readStoreSnapshot(store);
      snapshotRef.current = next;
      setSnapshot(next);
    } catch (error) {
      console.error('[AppProvider] Failed to refresh store snapshot:', error);
    }
  }, [store]);

  const reconcileCapsuleAlerts = useCallback(
    async (
      nextSettings?: AppSettings,
      requestPermission: PermissionRequestMode = 'never',
    ): Promise<NotificationPermissionStatus> => {
      try {
        const effectiveSettings = nextSettings ?? store.getSettings();
        const nowMs = Date.now();
        const sealed = store.getSealedTimeCapsules(nowMs);
        const shouldSuppress =
          requestPermission === 'always' ||
          (requestPermission === 'if_undetermined' &&
            (await getNotificationPermissionStatus()) === 'undetermined');

        if (shouldSuppress) {
          suppressAutoLock(true);
        }
        try {
          const result = await syncTimeCapsuleNotifications(sealed, effectiveSettings, {
            nowMs,
            requestPermission,
          });
          if (isMountedRef.current) {
            setNotificationPermission(result.permissionStatus);
          }
          return result.permissionStatus;
        } finally {
          if (shouldSuppress) {
            suppressAutoLock(false);
          }
        }
      } catch {
        return 'unavailable';
      }
    },
    [store, suppressAutoLock],
  );

  const reconcileWrappedAlerts = useCallback(
    async (
      nextSettings?: AppSettings,
      requestPermission: PermissionRequestMode = 'never',
    ): Promise<NotificationPermissionStatus> => {
      try {
        const effectiveSettings = nextSettings ?? store.getSettings();
        const nowMs = Date.now();
        const memos = store.getAllArchivedMemos({ nowMs });
        const entries = store.getDiaryEntries();
        const shouldSuppress =
          requestPermission === 'always' ||
          (requestPermission === 'if_undetermined' &&
            (await getNotificationPermissionStatus()) === 'undetermined');

        if (shouldSuppress) {
          suppressAutoLock(true);
        }
        try {
          const result = await syncWrappedNotifications(memos, entries, effectiveSettings, {
            nowMs,
            requestPermission,
          });
          if (isMountedRef.current) {
            setNotificationPermission(result.permissionStatus);
          }
          return result.permissionStatus;
        } finally {
          if (shouldSuppress) {
            suppressAutoLock(false);
          }
        }
      } catch {
        return 'unavailable';
      }
    },
    [store, suppressAutoLock],
  );

  const refreshNotificationPermission = useCallback(async (): Promise<NotificationPermissionStatus> => {
    const status = await getNotificationPermissionStatus().catch(
      () => 'unavailable' as NotificationPermissionStatus,
    );
    if (isMountedRef.current) {
      setNotificationPermission(status);
    }
    return status;
  }, []);

  const setCapsuleAlertsEnabled = useCallback(
    async (enabled: boolean): Promise<NotificationPermissionStatus> => {
      const next = store.saveSettings({ capsuleAlertsEnabled: enabled });
      setSettings(next);
      return reconcileCapsuleAlerts(next, enabled ? 'always' : 'never');
    },
    [store, setSettings, reconcileCapsuleAlerts],
  );

  const setWrappedAlertsEnabled = useCallback(
    async (enabled: boolean): Promise<NotificationPermissionStatus> => {
      const next = store.saveSettings({ wrappedAlertsEnabled: enabled });
      setSettings(next);
      return reconcileWrappedAlerts(next, enabled ? 'always' : 'never');
    },
    [store, setSettings, reconcileWrappedAlerts],
  );

  useEffect(() => {
    let mounted = true;
    configureNotificationHandler();
    Promise.all([
      isBiometricSupported().catch(() => false),
      inspectStoredPinState().catch(() => ({ status: 'error' as const, pinLength: null })),
      getNotificationPermissionStatus().catch(
        () => 'unavailable' as NotificationPermissionStatus,
      ),
    ])
      .then(([bio, pinState, notifPerm]) => {
        if (!mounted) return;
        setBiometricAvailable(bio);
        setNotificationPermission(notifPerm);
        if (pinState.status === 'present') {
          setPinConfigured(true);
          setPinLength(pinState.pinLength);
        } else if (pinState.status === 'missing') {
          setPinConfigured(false);
          setPinLength(null);
        }

        let effectiveSettings = store.getSettings();
        try {
          const current = effectiveSettings;
          // Only disable PIN on confirmed absence; never bypass lock on transient KeyStore errors
          const pinBroken = current.pinEnabled && pinState.status === 'missing';
          const effectivePinEnabled = current.pinEnabled && !pinBroken;
          const bioBroken =
            current.biometricEnabled && !effectivePinEnabled && !bio && pinState.status !== 'error';

          if (pinBroken || bioBroken) {
            const patch: Partial<AppSettings> = {};
            if (pinBroken) patch.pinEnabled = false;
            if (bioBroken) patch.biometricEnabled = false;
            const next = store.saveSettings(patch);
            effectiveSettings = next;
            setSettings(next);
            if (!isLockEnabled(next)) {
              setIsSessionUnlocked(true);
            }
          }
        } catch (error) {
          console.error('[AppProvider] Failed reconciling lock settings on startup:', error);
        }

        void reconcileCapsuleAlerts(effectiveSettings, 'never');
        void reconcileWrappedAlerts(effectiveSettings, 'never');
      })
      .catch((error) => {
        console.error('[AppProvider] Startup security probe failed:', error);
      })
      .finally(() => {
        if (mounted) {
          setReady(true);
        }
      });
    return () => {
      mounted = false;
    };
  }, [store, setSettings, reconcileCapsuleAlerts, reconcileWrappedAlerts]);

  useEffect(() => {
    try {
      if (settings.blurOnBackground) {
        ScreenCapture.preventScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
      } else {
        ScreenCapture.allowScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
      }
    } catch {
      // Ignore if native ScreenCapture module is unavailable
    }
    return () => {
      try {
        ScreenCapture.allowScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
      } catch {
        // Ignore cleanup failures
      }
    };
  }, [settings.blurOnBackground]);

  useEffect(() => {
    let mounted = true;
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'inactive') {
        if (settings.blurOnBackground && !isBlurSuppressed()) {
          setIsBackgroundBlurred(true);
        }
        return;
      }

      if (nextState === 'background') {
        if (autoLockSuppressedCountRef.current > 0) {
          suppressedBackgroundRef.current = true;
          return;
        }
        if (settings.blurOnBackground) {
          setIsBackgroundBlurred(true);
        }
        if (backgroundedAtRef.current === null) {
          backgroundedAtRef.current = Date.now();
        }
        return;
      }

      if (nextState === 'active') {
        const bgAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        const wasSuppressedBg = suppressedBackgroundRef.current;
        suppressedBackgroundRef.current = false;

        if (bgAt !== null) {
          const elapsedMs = Date.now() - bgAt;
          if (
            autoLockSuppressedCountRef.current === 0 &&
            isLockEnabled(settings) &&
            elapsedMs >= AUTO_LOCK_GRACE_MS
          ) {
            setIsSessionUnlocked(false);
          }
          refreshAll();
          isBiometricSupported()
            .then((bio) => {
              if (mounted) setBiometricAvailable(bio);
            })
            .catch(() => undefined);
          void reconcileCapsuleAlerts(undefined, 'never');
          void reconcileWrappedAlerts(undefined, 'never');
        } else if (wasSuppressedBg) {
          refreshAll();
        } else {
          // Handle inactive -> active (e.g. iOS Notification Center / Control Center) when time-sensitive items changed
          const currentMs = Date.now();
          const snap = snapshotRef.current;
          const hasExpiredMemo = snap.activeMemos.some((m) => m.expiresAt <= currentMs);
          const hasNewlyReadyCapsule = snap.sealedCapsules.some(
            (c) => c.capsuleUnlockAt <= currentMs,
          );
          const dateRolledOver =
            formatLocalDateKey(snap.snapshotAtMs) !== formatLocalDateKey(currentMs);
          const clockSteppedBack = currentMs < snap.snapshotAtMs;
          if (hasExpiredMemo || hasNewlyReadyCapsule || dateRolledOver || clockSteppedBack) {
            refreshAll();
            if (hasNewlyReadyCapsule || dateRolledOver || clockSteppedBack) {
              void reconcileCapsuleAlerts(undefined, 'never');
              void reconcileWrappedAlerts(undefined, 'never');
            }
          }
        }
        setIsBackgroundBlurred(false);
      }
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, [settings, refreshAll, isBlurSuppressed, reconcileCapsuleAlerts, reconcileWrappedAlerts]);

  const theme = useMemo(
    () => resolvePaperTheme(settings.themeMode, systemScheme),
    [settings.themeMode, systemScheme],
  );

  const isLocked = shouldShowLockGate(settings, isSessionUnlocked);

  const createMemo = useCallback(
    async (input: CreateMemoInput): Promise<MemoRecord> => {
      const nowMs = Date.now();
      const id = makeId('memo');
      const normalizedTags = Array.from(
        new Set(
          (input.tags ?? [])
            .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
            .filter(Boolean),
        ),
      );

      let storedMediaPath: string | null = null;
      if (input.mediaUri) {
        const ext = extractSafeMediaExtension(input.mediaUri);
        storedMediaPath = await persistMediaLocally(input.mediaUri, 'media', `${id}.${ext}`);
      }

      const sentiment = analyzeSentimentAndMood({
        caption: input.caption,
        explicitMood: input.mood,
        tags: normalizedTags,
      });

      const vision = analyzeLocalScene({
        caption: input.caption,
        tags: normalizedTags,
        weatherLabel: input.weatherLabel,
        mediaUri: storedMediaPath,
        cardBackground: input.cardBackground,
        timestampMs: nowMs,
      });

      const patterns = await analyzeUserPatterns(store, {
        nowMs,
        currentEmotion: sentiment.emotion,
        currentTopics: [...normalizedTags, ...vision.tags],
      });

      const expiresAt = nowMs + EXPIRY_DURATIONS_MS[input.expiryDuration];
      const isTimeCapsule = Boolean(input.isTimeCapsule);
      const isBurnMode = isTimeCapsule ? false : Boolean(input.isBurnMode);

      const record: MemoRecord = {
        id,
        kind: input.kind,
        createdAt: nowMs,
        expiresAt,
        expiryDuration: input.expiryDuration,
        isBurnMode,
        burnedAt: null,
        isTimeCapsule,
        capsuleUnlockAt: isTimeCapsule ? (input.capsuleUnlockAt ?? nowMs + 30 * 86_400_000) : null,
        capsuleOpenedAt: null,
        caption: input.caption.trim(),
        mediaUri: storedMediaPath,
        thumbnailUri: null,
        audioUri: null,
        audioDurationMs: null,
        transcript: null,
        cardBackground: input.cardBackground ?? null,
        mood: input.mood ?? null,
        energyLevel: input.energyLevel ?? sentiment.energyHint,
        songOrActivityTag: input.songOrActivityTag?.trim() || null,
        weatherLabel: input.weatherLabel ?? null,
        canvasElements: [],
        stickers: input.stickers ?? [],
        tags: normalizedTags,
        squadVibe: input.squadVibe,
        visionTags: vision.tags,
        dominantColor: vision.dominantColor,
        brightness: vision.brightness,
        warmth: vision.warmth,
        sentimentScore: sentiment.score,
        detectedEmotion: sentiment.emotion,
      };

      try {
        store.insertMemo(record);

        const bots = store.getSquadBots();
        const reactions = generateSquadReactions(record, bots, patterns, {
          getRecentTemplateIds: (botId, limit) => store.getRecentTemplateIds(botId, limit),
        });
        store.insertBotReactions(reactions);
      } catch (err) {
        if (storedMediaPath && storedMediaPath !== input.mediaUri) {
          deleteLocalMediaFile(storedMediaPath);
        }
        throw err;
      }

      refreshAll();
      const currentSettings = store.getSettings();
      if (record.isTimeCapsule && currentSettings.capsuleAlertsEnabled) {
        await reconcileCapsuleAlerts(currentSettings, 'if_undetermined');
      }
      if (!record.isBurnMode && !record.isTimeCapsule && currentSettings.wrappedAlertsEnabled) {
        void reconcileWrappedAlerts(currentSettings, 'never');
      }
      return record;
    },
    [store, refreshAll, reconcileCapsuleAlerts, reconcileWrappedAlerts],
  );

  const burnMemo = useCallback(
    (memoId: string) => {
      const removed = store.burnMemoPermanently(memoId);
      void cancelCapsuleNotification(memoId);
      refreshAll();
      if (removed && store.getSettings().wrappedAlertsEnabled) {
        void reconcileWrappedAlerts(undefined, 'never');
      }
    },
    [store, refreshAll, reconcileWrappedAlerts],
  );

  const openCapsule = useCallback(
    (memoId: string) => {
      store.markCapsuleOpened(memoId, Date.now());
      void cancelCapsuleNotification(memoId);
      refreshAll();
      if (store.getSettings().wrappedAlertsEnabled) {
        void reconcileWrappedAlerts(undefined, 'never');
      }
    },
    [store, refreshAll, reconcileWrappedAlerts],
  );

  const getVisibleReactions = useCallback(
    (memoId: string, includeUpcoming = false): BotReaction[] => {
      if (includeUpcoming) {
        return store.getAllReactionsForMemo(memoId);
      }
      return store.getReactionsForMemo(memoId, Date.now());
    },
    [store],
  );

  const saveBot = useCallback(
    (bot: SquadBot) => {
      store.upsertSquadBot(bot);
      refreshAll();
    },
    [store, refreshAll],
  );

  const removeBot = useCallback(
    (botId: string) => {
      store.deleteSquadBot(botId);
      refreshAll();
    },
    [store, refreshAll],
  );

  const createHighlight = useCallback(
    (title: string, coverEmoji: string, memoIds: string[]) => {
      const highlight: HighlightCollection = {
        id: makeId('hl'),
        title: title.trim() || 'Untitled Chapter',
        coverEmoji: coverEmoji || '✨',
        coverMemoId: memoIds[0] ?? null,
        createdAt: Date.now(),
        memoIds,
      };
      store.saveHighlight(highlight);
      refreshAll();
    },
    [store, refreshAll],
  );

  const deleteHighlight = useCallback(
    (highlightId: string) => {
      store.deleteHighlight(highlightId);
      refreshAll();
    },
    [store, refreshAll],
  );

  const saveDiaryBook = useCallback(
    (input: SaveDiaryBookInput): DiaryBook => {
      const nowMs = Date.now();
      const existing = input.id ? store.getDiaryBookById(input.id) : null;
      const books = store.getDiaryBooks();
      const maxSort = books.reduce((max, b) => Math.max(max, b.sortOrder), -1);
      const book: DiaryBook = {
        id: existing?.id ?? makeId('book'),
        title: input.title.trim() || 'Untitled Book',
        description: (input.description ?? '').trim(),
        coverColor: input.coverColor,
        coverIcon: input.coverIcon,
        paperStyle: input.paperStyle,
        isDefault: existing ? existing.isDefault : books.length === 0,
        createdAt: existing?.createdAt ?? nowMs,
        updatedAt: nowMs,
        sortOrder: existing ? existing.sortOrder : maxSort + 1,
      };
      store.saveDiaryBook(book);
      refreshAll();
      return book;
    },
    [store, refreshAll],
  );

  const removeDiaryBook = useCallback(
    (bookId: string): boolean => {
      const removed = store.deleteDiaryBook(bookId);
      if (removed) {
        refreshAll();
        if (store.getSettings().wrappedAlertsEnabled) {
          void reconcileWrappedAlerts(undefined, 'never');
        }
      }
      return removed;
    },
    [store, refreshAll, reconcileWrappedAlerts],
  );

  const saveDiaryEntry = useCallback(
    async (input: SaveDiaryEntryInput): Promise<DiaryEntry> => {
      const nowMs = Date.now();
      const existing = input.id ? store.getDiaryEntryById(input.id) : null;
      const entryId = existing?.id ?? makeId('diary');
      const normalizedTags = Array.from(
        new Set(
          (input.tags ?? [])
            .map((t) => t.trim().toLowerCase().replace(/^#/, ''))
            .filter(Boolean),
        ),
      );

      const previousUris = existing?.mediaUris ?? [];
      const persistedUris: string[] = [];
      const newlyPersisted: string[] = [];

      for (let i = 0; i < (input.mediaUris ?? []).length; i++) {
        const uri = input.mediaUris![i];
        if (!uri) continue;
        if (!uri.startsWith('file://') && !uri.startsWith('content://')) {
          persistedUris.push(uri);
          continue;
        }
        const ext = extractSafeMediaExtension(uri);
        const stored = await persistMediaLocally(uri, 'media', `${entryId}-${i}-${nowMs}.${ext}`);
        persistedUris.push(stored);
        if (stored !== uri) {
          newlyPersisted.push(stored);
        }
      }

      const entry: DiaryEntry = {
        id: entryId,
        bookId: input.bookId,
        title: input.title.trim(),
        body: input.body.trim(),
        createdAt: existing?.createdAt ?? nowMs,
        updatedAt: nowMs,
        mood: input.mood ?? null,
        weatherLabel: input.weatherLabel ?? null,
        mediaUris: persistedUris,
        tags: normalizedTags,
        isPinned: input.isPinned ?? existing?.isPinned ?? false,
      };

      try {
        store.saveDiaryEntry(entry);
      } catch (err) {
        for (const stored of newlyPersisted) {
          deleteLocalMediaFile(stored);
        }
        throw err;
      }

      const retainedSet = new Set(persistedUris);
      for (const oldUri of previousUris) {
        if (!retainedSet.has(oldUri)) {
          deleteLocalMediaFile(oldUri);
        }
      }

      refreshAll();
      const currentSettings = store.getSettings();
      if (currentSettings.wrappedAlertsEnabled) {
        void reconcileWrappedAlerts(currentSettings, 'never');
      }
      return entry;
    },
    [store, refreshAll, reconcileWrappedAlerts],
  );

  const removeDiaryEntry = useCallback(
    (entryId: string): boolean => {
      const removed = store.deleteDiaryEntry(entryId);
      if (removed) {
        refreshAll();
        if (store.getSettings().wrappedAlertsEnabled) {
          void reconcileWrappedAlerts(undefined, 'never');
        }
      }
      return removed;
    },
    [store, refreshAll, reconcileWrappedAlerts],
  );

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      const next = store.saveSettings(partial);
      setSettings(next);
      if (!isLockEnabled(next)) {
        setIsSessionUnlocked(true);
      }
      if (
        partial.pinEnabled !== undefined ||
        partial.biometricEnabled !== undefined ||
        partial.discreetMode !== undefined ||
        partial.capsuleAlertsEnabled !== undefined
      ) {
        void reconcileCapsuleAlerts(next, 'never');
      }
      if (
        partial.pinEnabled !== undefined ||
        partial.biometricEnabled !== undefined ||
        partial.discreetMode !== undefined ||
        partial.wrappedAlertsEnabled !== undefined
      ) {
        void reconcileWrappedAlerts(next, 'never');
      }
    },
    [store, setSettings, reconcileCapsuleAlerts, reconcileWrappedAlerts],
  );

  const setPinAndEnable = useCallback(
    async (pin: string) => {
      await saveUserPin(pin);
      setPinConfigured(true);
      setPinLength(pin.length);
      const next = store.saveSettings({ pinEnabled: true });
      setSettings(next);
      setIsSessionUnlocked(true);
      void reconcileCapsuleAlerts(next, 'never');
      void reconcileWrappedAlerts(next, 'never');
    },
    [store, setSettings, reconcileCapsuleAlerts, reconcileWrappedAlerts],
  );

  const disablePin = useCallback(async () => {
    await clearUserPin();
    setPinConfigured(false);
    setPinLength(null);
    const next = store.saveSettings({ pinEnabled: false, biometricEnabled: false });
    setSettings(next);
    setIsSessionUnlocked(true);
    void reconcileCapsuleAlerts(next, 'never');
    void reconcileWrappedAlerts(next, 'never');
  }, [store, setSettings, reconcileCapsuleAlerts, reconcileWrappedAlerts]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const valid = await verifyUserPin(pin);
    if (valid) {
      setIsSessionUnlocked(true);
    }
    return valid;
  }, []);

  const unlockWithBiometric = useCallback(async () => {
    suppressAutoLock(true);
    try {
      const ok = await promptBiometricUnlock({ hasAppPinFallback: settings.pinEnabled });
      if (ok) {
        setIsSessionUnlocked(true);
      }
      return ok;
    } finally {
      suppressAutoLock(false);
    }
  }, [settings.pinEnabled, suppressAutoLock]);

  const lockSession = useCallback(() => {
    if (isLockEnabled(settings)) {
      setIsSessionUnlocked(false);
    }
  }, [settings]);

  const restoreFromBackupArchive = useCallback(
    async (parsed: ParsedBackupArchive): Promise<RestoreBackupResult> => {
      const result = await applyParsedBackupArchive(store, parsed);
      refreshAll();
      const restoredSettings = store.getSettings();
      void reconcileCapsuleAlerts(restoredSettings, 'never');
      void reconcileWrappedAlerts(restoredSettings, 'never');
      return result;
    },
    [store, refreshAll, reconcileCapsuleAlerts, reconcileWrappedAlerts],
  );

  const eraseAllLocalData = useCallback(async () => {
    await clearUserPin();
    await clearAllCapsuleNotifications();
    await clearAllWrappedNotifications();
    store.eraseAllLocalData();
    setPinConfigured(false);
    setPinLength(null);
    setIsSessionUnlocked(true);
    refreshAll();
  }, [store, refreshAll]);

  const value = useMemo<AppContextValue>(
    () => ({
      store,
      ready,
      snapshotAtMs,
      settings,
      theme,
      activeMemos,
      archivedMemos,
      onThisDayMemos,
      sealedCapsules,
      readyCapsules,
      squadBots,
      highlights,
      diaryBooks,
      diaryEntries,
      isLocked,
      isBackgroundBlurred,
      biometricAvailable,
      pinConfigured,
      pinLength,
      notificationPermission,
      refreshAll,
      setCapsuleAlertsEnabled,
      setWrappedAlertsEnabled,
      refreshNotificationPermission,
      createMemo,
      burnMemo,
      openCapsule,
      getVisibleReactions,
      saveBot,
      removeBot,
      createHighlight,
      deleteHighlight,
      saveDiaryBook,
      removeDiaryBook,
      saveDiaryEntry,
      removeDiaryEntry,
      updateSettings,
      setPinAndEnable,
      disablePin,
      unlockWithPin,
      unlockWithBiometric,
      lockSession,
      suppressAutoLock,
      restoreFromBackupArchive,
      eraseAllLocalData,
    }),
    [
      store,
      ready,
      snapshotAtMs,
      settings,
      theme,
      activeMemos,
      archivedMemos,
      onThisDayMemos,
      sealedCapsules,
      readyCapsules,
      squadBots,
      highlights,
      diaryBooks,
      diaryEntries,
      isLocked,
      isBackgroundBlurred,
      biometricAvailable,
      pinConfigured,
      pinLength,
      notificationPermission,
      refreshAll,
      setCapsuleAlertsEnabled,
      setWrappedAlertsEnabled,
      refreshNotificationPermission,
      createMemo,
      burnMemo,
      openCapsule,
      getVisibleReactions,
      saveBot,
      removeBot,
      createHighlight,
      deleteHighlight,
      saveDiaryBook,
      removeDiaryBook,
      saveDiaryEntry,
      removeDiaryEntry,
      updateSettings,
      setPinAndEnable,
      disablePin,
      unlockWithPin,
      unlockWithBiometric,
      lockSession,
      suppressAutoLock,
      restoreFromBackupArchive,
      eraseAllLocalData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
