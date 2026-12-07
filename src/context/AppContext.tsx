import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';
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
}

const AppContext = createContext<AppContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const store = useMemo(() => getYourDayStore(), []);

  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(() => store.getSettings());
  const [activeMemos, setActiveMemos] = useState<MemoRecord[]>(() => store.getActiveRingMemos());
  const [archivedMemos, setArchivedMemos] = useState<MemoRecord[]>(() =>
    store.getAllArchivedMemos(),
  );
  const [onThisDayMemos, setOnThisDayMemos] = useState<MemoRecord[]>(() =>
    store.getOnThisDayMemos(),
  );
  const [sealedCapsules, setSealedCapsules] = useState<SealedTimeCapsuleSummary[]>(() =>
    store.getSealedTimeCapsules(),
  );
  const [readyCapsules, setReadyCapsules] = useState<MemoRecord[]>(() =>
    store.getReadyTimeCapsules(),
  );
  const [squadBots, setSquadBots] = useState<SquadBot[]>(() => store.getSquadBots());
  const [highlights, setHighlights] = useState<HighlightCollection[]>(() => store.getHighlights());
  const [isSessionUnlocked, setIsSessionUnlocked] = useState(() => !isLockEnabled(store.getSettings()));
  const [isBackgroundBlurred, setIsBackgroundBlurred] = useState(false);
  const [biometricAvailable, setBiometricAvailable] = useState(false);
  const [pinConfigured, setPinConfigured] = useState(false);

  const refreshAll = useCallback(() => {
    const nowMs = Date.now();
    store.init();
    setSettings(store.getSettings());
    setActiveMemos(store.getActiveRingMemos(nowMs));
    setArchivedMemos(store.getAllArchivedMemos({ nowMs }));
    setOnThisDayMemos(store.getOnThisDayMemos(nowMs));
    setSealedCapsules(store.getSealedTimeCapsules(nowMs));
    setReadyCapsules(store.getReadyTimeCapsules(nowMs));
    setSquadBots(store.getSquadBots());
    setHighlights(store.getHighlights());
  }, [store]);

  useEffect(() => {
    Promise.all([isBiometricSupported(), hasStoredPin()])
      .then(([bio, hasPin]) => {
        setBiometricAvailable(bio);
        setPinConfigured(hasPin);
        setReady(true);
      })
      .catch(() => {
        setIsSessionUnlocked(true);
        setReady(true);
      });
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'background' || nextState === 'inactive') {
        if (settings.blurOnBackground) {
          setIsBackgroundBlurred(true);
        }
        if (isLockEnabled(settings)) {
          setIsSessionUnlocked(false);
        }
      } else if (nextState === 'active') {
        setIsBackgroundBlurred(false);
        refreshAll();
      }
    });
    return () => sub.remove();
  }, [settings, refreshAll]);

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
        const ext = input.mediaUri.split('.').pop()?.split('?')[0] || 'jpg';
        storedMediaPath = persistMediaLocally(input.mediaUri, 'media', `${id}.${ext}`);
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
    [store],
  );

  const setPinAndEnable = useCallback(
    async (pin: string) => {
      await saveUserPin(pin);
      setPinConfigured(true);
      const next = store.saveSettings({ pinEnabled: true });
      setSettings(next);
      setIsSessionUnlocked(true);
    },
    [store],
  );

  const disablePin = useCallback(async () => {
    await clearUserPin();
    setPinConfigured(false);
    const next = store.saveSettings({ pinEnabled: false });
    setSettings(next);
    if (!isLockEnabled(next)) {
      setIsSessionUnlocked(true);
    }
  }, [store]);

  const unlockWithPin = useCallback(async (pin: string) => {
    const valid = await verifyUserPin(pin);
    if (valid) {
      setIsSessionUnlocked(true);
    }
    return valid;
  }, []);

  const unlockWithBiometric = useCallback(async () => {
    const ok = await promptBiometricUnlock();
    if (ok) {
      setIsSessionUnlocked(true);
    }
    return ok;
  }, []);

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
