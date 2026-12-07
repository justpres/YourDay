import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { EXPIRY_DURATIONS_MS } from '@/constants';
import {
  clearUserPin,
  hasStoredPin,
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
import { getYourDayStore, type YourDayStore } from '@/storage/database';
import { persistMediaLocally } from '@/storage/paths';
import { resolvePaperTheme } from '@/theme/tokens';
import type {
  AppSettings,
  BotReaction,
  ExpiryDuration,
  HighlightCollection,
  InteractiveSticker,
  MemoKind,
  MemoRecord,
  MoodId,
  PaperThemeTokens,
  SealedTimeCapsuleSummary,
  SquadBot,
  SquadVibe,
} from '@/types';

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
  settings: AppSettings;
  theme: PaperThemeTokens;
  activeMemos: MemoRecord[];
  archivedMemos: MemoRecord[];
  onThisDayMemos: MemoRecord[];
  sealedCapsules: SealedTimeCapsuleSummary[];
  readyCapsules: MemoRecord[];
  squadBots: SquadBot[];
  highlights: HighlightCollection[];
  isLocked: boolean;
  isBackgroundBlurred: boolean;
  biometricAvailable: boolean;
  pinConfigured: boolean;
  refreshAll: () => void;
  createMemo: (input: CreateMemoInput) => Promise<MemoRecord>;
  burnMemo: (memoId: string) => void;
  openCapsule: (memoId: string) => void;
  getVisibleReactions: (memoId: string, includeUpcoming?: boolean) => BotReaction[];
  saveBot: (bot: SquadBot) => void;
  removeBot: (botId: string) => void;
  createHighlight: (title: string, coverEmoji: string, memoIds: string[]) => void;
  deleteHighlight: (highlightId: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  setPinAndEnable: (pin: string) => Promise<void>;
  disablePin: () => Promise<void>;
  unlockWithPin: (pin: string) => Promise<boolean>;
  unlockWithBiometric: () => Promise<boolean>;
  lockSession: () => void;
  suppressAutoLock: (suppressed: boolean) => void;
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
    settings: store.getSettings(),
    activeMemos: store.getActiveRingMemos(nowMs),
    archivedMemos: store.getAllArchivedMemos({ nowMs }),
    onThisDayMemos: store.getOnThisDayMemos(nowMs),
    sealedCapsules: store.getSealedTimeCapsules(nowMs),
    readyCapsules: store.getReadyTimeCapsules(nowMs),
    squadBots: store.getSquadBots(),
    highlights: store.getHighlights(),
  };
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const store = useMemo(() => getYourDayStore(), []);

  const [ready, setReady] = useState(false);
  const [snapshot, setSnapshot] = useState(() => readStoreSnapshot(store));
  const {
    settings,
    activeMemos,
    archivedMemos,
    onThisDayMemos,
    sealedCapsules,
    readyCapsules,
    squadBots,
    highlights,
  } = snapshot;
  const [isSessionUnlocked, setIsSessionUnlocked] = useState(
    () => !isLockEnabled(snapshot.settings),
  );
  const [isBackgroundBlurred, setIsBackgroundBlurred] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);

  const autoLockSuppressedCountRef = useRef(0);
  const autoLockSuppressUntilRef = useRef(0);
  const backgroundedAtRef = useRef<number | null>(null);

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

  const isAutoLockSuppressed = useCallback(
    () => autoLockSuppressedCountRef.current > 0 || Date.now() < autoLockSuppressUntilRef.current,
    [],
  );

  const setSettings = useCallback((next: AppSettings) => {
    setSnapshot((prev) => ({ ...prev, settings: next }));
  }, []);

  const refreshAll = useCallback(() => {
    setSnapshot(readStoreSnapshot(store));
  }, [store]);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      isBiometricSupported().catch(() => false),
      hasStoredPin().catch(() => null),
    ]).then(([bio, hasPin]) => {
      if (!mounted) return;
      setBiometricAvailable(bio);
      if (hasPin !== null) {
        setPinConfigured(hasPin);
      }

      const current = store.getSettings();
      const pinBroken = current.pinEnabled && hasPin === false;
      const effectivePinEnabled = current.pinEnabled && !pinBroken;
      const bioBroken = current.biometricEnabled && !effectivePinEnabled && !bio;

      if (pinBroken || bioBroken) {
        const patch: Partial<AppSettings> = {};
        if (pinBroken) patch.pinEnabled = false;
        if (bioBroken) patch.biometricEnabled = false;
        const next = store.saveSettings(patch);
        setSettings(next);
        if (!isLockEnabled(next)) {
          setIsSessionUnlocked(true);
        }
      }
      setReady(true);
    });
    return () => {
      mounted = false;
    };
  }, [store, setSettings]);

  useEffect(() => {
    if (settings.blurOnBackground) {
      ScreenCapture.preventScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
    } else {
      ScreenCapture.allowScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
    }
    return () => {
      ScreenCapture.allowScreenCaptureAsync(SCREEN_CAPTURE_KEY).catch(() => undefined);
    };
  }, [settings.blurOnBackground]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'inactive') {
        if (settings.blurOnBackground && !isAutoLockSuppressed()) {
          setIsBackgroundBlurred(true);
        }
        return;
      }

      if (nextState === 'background') {
        if (isAutoLockSuppressed()) {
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

        if (bgAt !== null && !isAutoLockSuppressed()) {
          const elapsedMs = Date.now() - bgAt;
          if (isLockEnabled(settings) && elapsedMs >= AUTO_LOCK_GRACE_MS) {
            setIsSessionUnlocked(false);
          }
          refreshAll();
        }
        setIsBackgroundBlurred(false);
      }
    });
    return () => sub.remove();
  }, [settings, refreshAll, isAutoLockSuppressed]);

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

      const record: MemoRecord = {
        id,
        kind: input.kind,
        createdAt: nowMs,
        expiresAt,
        expiryDuration: input.expiryDuration,
        isBurnMode: Boolean(input.isBurnMode),
        burnedAt: null,
        isTimeCapsule: Boolean(input.isTimeCapsule),
        capsuleUnlockAt: input.isTimeCapsule ? (input.capsuleUnlockAt ?? nowMs + 30 * 86_400_000) : null,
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

      store.insertMemo(record);

      const bots = store.getSquadBots();
      const reactions = generateSquadReactions(record, bots, patterns, {
        getRecentTemplateIds: (botId, limit) => store.getRecentTemplateIds(botId, limit),
      });
      store.insertBotReactions(reactions);

      refreshAll();
      return record;
    },
    [store, refreshAll],
  );

  const burnMemo = useCallback(
    (memoId: string) => {
      store.burnMemoPermanently(memoId);
      refreshAll();
    },
    [store, refreshAll],
  );

  const openCapsule = useCallback(
    (memoId: string) => {
      store.markCapsuleOpened(memoId, Date.now());
      refreshAll();
    },
    [store, refreshAll],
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

  const updateSettings = useCallback(
    (partial: Partial<AppSettings>) => {
      const next = store.saveSettings(partial);
      setSettings(next);
      if (!isLockEnabled(next)) {
        setIsSessionUnlocked(true);
      }
    },
    [store, setSettings],
  );

  const setPinAndEnable = useCallback(
    async (pin: string) => {
      await saveUserPin(pin);
      setPinConfigured(true);
      const next = store.saveSettings({ pinEnabled: true });
      setSettings(next);
      setIsSessionUnlocked(true);
    },
    [store, setSettings],
  );

  const disablePin = useCallback(async () => {
    await clearUserPin();
    setPinConfigured(false);
    const next = store.saveSettings({ pinEnabled: false });
    setSettings(next);
    if (!isLockEnabled(next)) {
      setIsSessionUnlocked(true);
    }
  }, [store, setSettings]);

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

  const value = useMemo<AppContextValue>(
    () => ({
      store,
      ready,
      settings,
      theme,
      activeMemos,
      archivedMemos,
      onThisDayMemos,
      sealedCapsules,
      readyCapsules,
      squadBots,
      highlights,
      isLocked,
      isBackgroundBlurred,
      biometricAvailable,
      pinConfigured,
      refreshAll,
      createMemo,
      burnMemo,
      openCapsule,
      getVisibleReactions,
      saveBot,
      removeBot,
      createHighlight,
      deleteHighlight,
      updateSettings,
      setPinAndEnable,
      disablePin,
      unlockWithPin,
      unlockWithBiometric,
      lockSession,
      suppressAutoLock,
    }),
    [
      store,
      ready,
      settings,
      theme,
      activeMemos,
      archivedMemos,
      onThisDayMemos,
      sealedCapsules,
      readyCapsules,
      squadBots,
      highlights,
      isLocked,
      isBackgroundBlurred,
      biometricAvailable,
      pinConfigured,
      refreshAll,
      createMemo,
      burnMemo,
      openCapsule,
      getVisibleReactions,
      saveBot,
      removeBot,
      createHighlight,
      deleteHighlight,
      updateSettings,
      setPinAndEnable,
      disablePin,
      unlockWithPin,
      unlockWithBiometric,
      lockSession,
      suppressAutoLock,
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
