import React from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as ImagePicker from 'expo-image-picker';
import { BookFormModal } from '@/components/books/BookFormModal';
import { BookshelfView, type BookEntryStats } from '@/components/books/BookshelfView';
import { LockGateOverlay } from '@/components/LockGateOverlay';
import { MarginNotesSheet } from '@/components/MarginNotesSheet';
import { PaperBackground } from '@/components/paper';
import { VaultLegalModal } from '@/components/VaultLegalModal';
import { DEFAULT_DIARY_BOOK, DEFAULT_SQUAD_BOTS } from '@/constants';
import { AppProvider } from '@/context/AppContext';
import { saveUserPin } from '@/security/lockService';
import { fallbackToInMemoryStore, resetYourDayStore } from '@/storage/database';
import {
  ALL_MODAL_ORIENTATIONS,
  computeResponsiveMetrics,
  computeStoryPrevTapThresholdX,
} from '@/theme/responsive';
import { DAY_PAPER_THEME } from '@/theme/tokens';
import type { DiaryBook, MemoRecord } from '@/types';
import TodayScreen from '../app/(tabs)/index';
import CalendarScreen from '../app/(tabs)/calendar';
import SquadScreen from '../app/(tabs)/squad';
import VaultScreen from '../app/(tabs)/vault';
import ComposerScreen from '../app/composer';
import DiaryEditorScreen from '../app/diary/editor';
import StoryViewerScreen from '../app/story/[id]';

declare function require(id: string): unknown;

let mockDimensions = { width: 390, height: 844, scale: 2, fontScale: 1 };
let mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };
let mockRouteParams: Record<string, string> = {};

jest.mock('expo-router', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    useRouter: () => ({
      push: jest.fn(),
      replace: jest.fn(),
      back: jest.fn(),
    }),
    useLocalSearchParams: () => mockRouteParams,
    useFocusEffect: (cb: () => void) => {
      ReactLib.useEffect(() => cb(), [cb]);
    },
    useIsFocused: () => true,
    Stack: Object.assign(({ children }: { children?: React.ReactNode }) => children ?? null, {
      Screen: () => null,
    }),
    Tabs: Object.assign(({ children }: { children?: React.ReactNode }) => children ?? null, {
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
    useSafeAreaInsets: () => mockInsets,
  };
});

jest.mock('expo-blur', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return {
    BlurView: ({ children, ...props }: { children?: React.ReactNode }) =>
      ReactLib.createElement('View', props, children),
  };
});

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true, assets: [] })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///picked/gallery-photo.jpg' }],
  })),
  getPendingResultAsync: jest.fn(async () => []),
}));

const reactNativeMod = require('react-native') as {
  useWindowDimensions: typeof useWindowDimensions;
};

function setViewport(width: number, height: number) {
  mockDimensions = { width, height, scale: 2, fontScale: 1 };
}

function makeBooks(count: number): DiaryBook[] {
  return Array.from({ length: count }, (_, idx) => ({
    ...DEFAULT_DIARY_BOOK,
    id: `book-${idx + 1}`,
    title: `Book ${idx + 1}`,
    isDefault: idx === 0,
    sortOrder: idx,
  }));
}

function makeSampleMemo(id: string): MemoRecord {
  const now = Date.now();
  return {
    id,
    kind: 'text',
    createdAt: now - 1000,
    expiresAt: now + 86_400_000,
    expiryDuration: '24h',
    isBurnMode: false,
    burnedAt: null,
    isTimeCapsule: false,
    capsuleUnlockAt: null,
    capsuleOpenedAt: null,
    caption: 'Quiet evening sketch on paper.',
    mediaUri: null,
    thumbnailUri: null,
    audioUri: null,
    audioDurationMs: null,
    transcript: null,
    cardBackground: '#FCE38A',
    mood: 'cozy',
    energyLevel: 3,
    songOrActivityTag: null,
    weatherLabel: 'cozy_indoors',
    canvasElements: [],
    stickers: [],
    tags: ['cozy'],
    squadVibe: 'quiet_comfort',
    visionTags: ['desk'],
    dominantColor: '#FCE38A',
    brightness: 'bright',
    warmth: 'warm',
    sentimentScore: 2,
    detectedEmotion: 'peaceful',
  };
}

describe('Phase 1: Universal Responsive Layout & Android 9+ Compatibility', () => {
  let dimSpy: ReturnType<typeof jest.spyOn>;

  beforeEach(() => {
    jest.clearAllMocks();
    setViewport(390, 844);
    mockInsets = { top: 0, right: 0, bottom: 0, left: 0 };
    mockRouteParams = {};
    resetYourDayStore();
    fallbackToInMemoryStore();
    dimSpy = jest
      .spyOn(reactNativeMod, 'useWindowDimensions')
      .mockImplementation(() => mockDimensions);
  });

  afterEach(() => {
    dimSpy.mockRestore();
  });

  test('computeResponsiveMetrics classifies all 5 device viewport profiles and handles invalid dimensions safely', () => {
    // 1. Compact Android 9 phone (320x568)
    const compact = computeResponsiveMetrics(320, 568);
    expect(compact.sizeClass).toBe('compact');
    expect(compact.isCompact).toBe(true);
    expect(compact.isTabletWidth).toBe(false);
    expect(compact.isLandscape).toBe(false);
    expect(compact.isShortHeight).toBe(false);
    expect(compact.booksPerCoverShelf).toBe(2);
    expect(compact.booksPerSpineShelf).toBe(4);
    expect(compact.cardColumns).toBe(1);
    expect(compact.useSplitSpread).toBe(false);
    expect(compact.contentMaxWidth).toBe(640);
    expect(compact.readingMaxWidth).toBe(640);
    expect(compact.modalMaxWidth).toBeUndefined();
    expect(compact.screenMarginHorizontal).toBe(12);

    // 2. Standard phone (390x844)
    const phone = computeResponsiveMetrics(390, 844);
    expect(phone.sizeClass).toBe('phone');
    expect(phone.isPhone).toBe(true);
    expect(phone.booksPerCoverShelf).toBe(2);
    expect(phone.booksPerSpineShelf).toBe(5);
    expect(phone.cardColumns).toBe(1);
    expect(phone.screenMarginHorizontal).toBe(16);

    // 3. Phone landscape (667x375)
    const phoneLand = computeResponsiveMetrics(667, 375);
    expect(phoneLand.sizeClass).toBe('medium');
    expect(phoneLand.isLandscape).toBe(true);
    expect(phoneLand.isShortHeight).toBe(true);
    expect(phoneLand.storyMaxWidth).toBe(520);
    expect(phoneLand.modalMaxWidth).toBe(580);

    // 4. Foldable / iPad portrait (768x1024)
    const medium = computeResponsiveMetrics(768, 1024);
    expect(medium.sizeClass).toBe('medium');
    expect(medium.isMedium).toBe(true);
    expect(medium.isTabletWidth).toBe(true);
    expect(medium.booksPerCoverShelf).toBe(3);
    expect(medium.booksPerSpineShelf).toBe(7);
    expect(medium.cardColumns).toBe(2);
    expect(medium.useSplitSpread).toBe(false);
    expect(medium.contentMaxWidth).toBe(760);
    expect(medium.readingMaxWidth).toBe(720);
    expect(medium.screenMarginHorizontal).toBe(24);

    // 5. iPad / Android tablet landscape (1180x820)
    const expanded = computeResponsiveMetrics(1180, 820);
    expect(expanded.sizeClass).toBe('expanded');
    expect(expanded.isExpanded).toBe(true);
    expect(expanded.isTabletWidth).toBe(true);
    expect(expanded.isLandscape).toBe(true);
    expect(expanded.isShortHeight).toBe(false);
    expect(expanded.booksPerCoverShelf).toBe(4);
    expect(expanded.booksPerSpineShelf).toBe(9);
    expect(expanded.cardColumns).toBe(2);
    expect(expanded.useSplitSpread).toBe(true);
    expect(expanded.contentMaxWidth).toBe(1040);
    expect(expanded.readingMaxWidth).toBe(720);
    expect(expanded.modalMaxWidth).toBe(580);
    expect(expanded.storyMaxWidth).toBe(520);

    // Edge cases: zero / negative / NaN fall back cleanly
    const fallback = computeResponsiveMetrics(0, Number.NaN);
    expect(fallback.sizeClass).toBe('phone');
    expect(fallback.width).toBe(390);
    expect(fallback.height).toBe(844);
  });

  test('BookshelfView adapts cover/spine shelf slot counts and compact book width across viewports', async () => {
    const books = makeBooks(5); // 5 books + 1 add slot = 6 slots total
    const stats = new Map<string, BookEntryStats>();

    // Compact (320x568): 2 covers/shelf -> 3 tiers; 102dp compact book width; 4 spines/shelf -> 2 tiers
    setViewport(320, 568);
    const compactCover = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={stats}
        viewMode="covers"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(compactCover.getAllByTestId(/^shelf-tier-/)).toHaveLength(3);
    const firstBookBtn = compactCover.getByLabelText('Open diary book Book 1');
    expect(StyleSheet.flatten(firstBookBtn.props.style).width).toBe(102);
    await compactCover.unmount();

    const compactSpines = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={stats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(compactSpines.getAllByTestId(/^shelf-tier-/)).toHaveLength(2);
    await compactSpines.unmount();

    // Medium iPad portrait (768x1024): 3 covers/shelf -> 2 tiers; 7 spines/shelf -> 1 book tier
    setViewport(768, 1024);
    const medCover = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={stats}
        viewMode="covers"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(medCover.getAllByTestId(/^shelf-tier-/)).toHaveLength(2);
    await medCover.unmount();

    const medSpines = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={stats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(medSpines.getAllByTestId(/^shelf-tier-/)).toHaveLength(1);
    await medSpines.unmount();

    // Expanded iPad landscape (1180x820) with 8 books + 1 add = 9 slots -> 4 covers/shelf = 3 tiers; 9 spines/shelf = 1 book tier
    setViewport(1180, 820);
    const expandedBooks = makeBooks(8);
    const expCover = await render(
      <BookshelfView
        books={expandedBooks}
        entryStatsByBook={stats}
        viewMode="covers"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(expCover.getAllByTestId(/^shelf-tier-/)).toHaveLength(3);
    await expCover.unmount();

    const expSpines = await render(
      <BookshelfView
        books={expandedBooks}
        entryStatsByBook={stats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(expSpines.getAllByTestId(/^shelf-tier-/)).toHaveLength(1);
    await expSpines.unmount();
  });

  test('LockGateOverlay renders scrollable portrait keypad and 2-column landscape PIN pad with reachable 0 and backspace', async () => {
    const store = fallbackToInMemoryStore();
    await saveUserPin('1010');
    store.saveSettings({ pinEnabled: true });

    // Portrait phone (390x844)
    setViewport(390, 844);
    const portraitView = await render(
      <AppProvider>
        <LockGateOverlay />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(portraitView.getByTestId('lock-gate-scroll')).toBeTruthy();
      });
      expect(portraitView.queryByTestId('lock-landscape-layout')).toBeNull();
      expect(portraitView.getByLabelText('PIN digit 0')).toBeTruthy();
      expect(portraitView.getByLabelText('Delete digit')).toBeTruthy();
    } finally {
      await portraitView.unmount();
    }

    // Short phone landscape (667x375)
    setViewport(667, 375);
    const landscapeView = await render(
      <AppProvider>
        <LockGateOverlay />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(landscapeView.getByTestId('lock-landscape-layout')).toBeTruthy();
      });
      expect(landscapeView.getByLabelText('PIN digit 0')).toBeTruthy();
      expect(landscapeView.getByLabelText('Delete digit')).toBeTruthy();
    } finally {
      await landscapeView.unmount();
    }
  }, 15000);

  test('CalendarScreen, ComposerScreen, TodayScreen, VaultScreen, and StoryViewerScreen render cleanly across phone and tablet widths', async () => {
    const store = fallbackToInMemoryStore();
    const memo = makeSampleMemo('memo-resp-1');
    store.insertMemo(memo);

    // Wide tablet landscape (1180x820)
    setViewport(1180, 820);

    const calWide = await render(
      <AppProvider>
        <CalendarScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(calWide.getByTestId('calendar-split-spread')).toBeTruthy();
    });
    await calWide.unmount();

    const compWide = await render(
      <AppProvider>
        <ComposerScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(compWide.getByTestId('composer-split-spread')).toBeTruthy();
    });
    await compWide.unmount();

    const todayWide = await render(
      <AppProvider>
        <TodayScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(todayWide.getByTestId('today-quick-4col')).toBeTruthy();
    });
    await todayWide.unmount();

    const vaultWide = await render(
      <AppProvider>
        <VaultScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(vaultWide.getByTestId('vault-two-col')).toBeTruthy();
    });
    await vaultWide.unmount();

    mockRouteParams = { id: memo.id, source: 'single' };
    const storyWide = await render(
      <AppProvider>
        <StoryViewerScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(storyWide.getByText('Quiet evening sketch on paper.')).toBeTruthy();
    });
    await storyWide.unmount();

    // Compact phone (320x568) & short phone landscape (667x375)
    setViewport(320, 568);
    const calCompact = await render(
      <AppProvider>
        <CalendarScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(calCompact.getByText('Memory Calendar')).toBeTruthy();
    });
    expect(calCompact.queryByTestId('calendar-split-spread')).toBeNull();
    await calCompact.unmount();

    setViewport(667, 375);
    const storyLand = await render(
      <AppProvider>
        <StoryViewerScreen />
      </AppProvider>,
    );
    await waitFor(() => {
      expect(storyLand.getByText('Quiet evening sketch on paper.')).toBeTruthy();
    });
    await storyLand.unmount();
  }, 20000);

  test('DiaryEditorScreen skips requestMediaLibraryPermissionsAsync for gallery picks and recovers Android pending results', async () => {
    const originalOS = Platform.OS;
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    (ImagePicker.getPendingResultAsync as ReturnType<typeof jest.fn>).mockResolvedValueOnce([
      { canceled: false, assets: [{ uri: 'file:///recovered/low-ram-photo.jpg' }] },
    ]);

    try {
      mockRouteParams = { bookId: DEFAULT_DIARY_BOOK.id };
      const view = await render(
        <AppProvider>
          <DiaryEditorScreen />
        </AppProvider>,
      );

      try {
        await waitFor(() => {
          expect(ImagePicker.getPendingResultAsync).toHaveBeenCalledTimes(1);
          expect(view.getAllByLabelText('Remove attached photo')).toHaveLength(1);
        });

        // Gallery pick must NOT call requestMediaLibraryPermissionsAsync (blocked on Android 13+)
        await act(async () => {
          fireEvent.press(view.getByText('From Gallery'));
        });

        await waitFor(() => {
          expect(ImagePicker.launchImageLibraryAsync).toHaveBeenCalledTimes(1);
          expect(view.getAllByLabelText('Remove attached photo')).toHaveLength(2);
        });
        expect(ImagePicker.requestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();

        // Camera pick still requests camera permission first
        await act(async () => {
          fireEvent.press(view.getByText('Add Camera Photo'));
        });
        expect(ImagePicker.requestCameraPermissionsAsync).toHaveBeenCalledTimes(1);
      } finally {
        await view.unmount();
      }
    } finally {
      Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
    }
  }, 15000);

  test('app.json and app.config.js satisfy Android 9+ floor, tablet/iPad multitasking, and universal production ABIs', () => {
    const appJson = require('../app.json') as {
      expo: {
        orientation: string;
        ios: { supportsTablet: boolean; requireFullScreen: boolean };
        plugins: unknown[];
      };
    };
    const appConfigFn = require('../app.config.js') as (ctx: {
      config: typeof appJson.expo;
    }) => typeof appJson.expo;

    expect(appJson.expo.orientation).toBe('default');
    expect(appJson.expo.ios.supportsTablet).toBe(true);
    expect(appJson.expo.ios.requireFullScreen).toBe(false);

    const buildPropsPlugin = appJson.expo.plugins.find(
      (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
    ) as [string, { android: { minSdkVersion: number; buildArchs: string[] } }] | undefined;
    expect(buildPropsPlugin).toBeDefined();
    expect(buildPropsPlugin![1].android.minSdkVersion).toBe(28);

    const prevProfile = process.env.EAS_BUILD_PROFILE;
    try {
      process.env.EAS_BUILD_PROFILE = 'production';
      const prodConfig = appConfigFn({ config: appJson.expo });
      const prodBuildProps = prodConfig.plugins.find(
        (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
      ) as [string, { android: { minSdkVersion: number; buildArchs: string[] } }];
      expect(prodBuildProps[1].android.minSdkVersion).toBe(28);
      expect(prodBuildProps[1].android.buildArchs).toEqual([
        'arm64-v8a',
        'armeabi-v7a',
        'x86_64',
      ]);

      process.env.EAS_BUILD_PROFILE = 'preview';
      const previewConfig = appConfigFn({ config: appJson.expo });
      const previewBuildProps = previewConfig.plugins.find(
        (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
      ) as [string, { android: { minSdkVersion: number; buildArchs: string[] } }];
      expect(previewBuildProps[1].android.buildArchs).toEqual(['arm64-v8a']);
    } finally {
      if (prevProfile === undefined) {
        delete process.env.EAS_BUILD_PROFILE;
      } else {
        process.env.EAS_BUILD_PROFILE = prevProfile;
      }
    }
  });

  test('computeStoryPrevTapThresholdX keeps left-35% tap accurate on centered tablet & desktop cards', () => {
    // Standard phone (390dp, margin 16, no storyMaxWidth) -> card 16..374 -> threshold ~141.3
    const phoneThreshold = computeStoryPrevTapThresholdX(390, undefined, 16);
    expect(phoneThreshold).toBeCloseTo(16 + 358 * 0.35, 1);

    // iPad landscape (1180dp, storyMaxWidth 520, margin 24) -> card 330..850 -> threshold 512
    const ipadThreshold = computeStoryPrevTapThresholdX(1180, 520, 24);
    expect(ipadThreshold).toBeCloseTo(330 + 520 * 0.35, 1);
    expect(460 < ipadThreshold).toBe(true); // Left third of card goes back
    expect(600 < ipadThreshold).toBe(false); // Right two-thirds goes next
  });

  test('All 5 modals declare landscape-capable supportedOrientations for iOS/iPadOS and VaultLegalModal hides while locked', async () => {
    const store = fallbackToInMemoryStore();
    await saveUserPin('1234');
    store.saveSettings({ pinEnabled: true });
    const memo = makeSampleMemo('memo-modal-1');

    type JsonNode = {
      type?: string;
      props?: Record<string, unknown>;
      children?: (JsonNode | string)[] | null;
    };
    const collectModals = (node: JsonNode | (JsonNode | string)[] | string | null): JsonNode[] => {
      if (!node || typeof node === 'string') return [];
      if (Array.isArray(node)) return node.flatMap((n) => collectModals(n));
      const found: JsonNode[] = node.type === 'Modal' ? [node] : [];
      if (Array.isArray(node.children)) {
        for (const child of node.children) {
          found.push(...collectModals(child));
        }
      }
      return found;
    };

    // 1. While locked: ONLY LockGateOverlay's Modal renders (legal/sheet modals yield to avoid iOS dual-Modal collisions)
    const lockedView = await render(
      <AppProvider>
        <LockGateOverlay />
        <MarginNotesSheet
          visible
          onClose={jest.fn()}
          memo={memo}
          reactions={[]}
          allReactionsCount={0}
          bots={DEFAULT_SQUAD_BOTS}
          theme={DAY_PAPER_THEME}
          paperStyle="classic_ruled"
        />
        <BookFormModal visible onClose={jest.fn()} onSave={jest.fn()} />
        <VaultLegalModal mode="privacy" theme={DAY_PAPER_THEME} onClose={jest.fn()} />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        const modals = collectModals(lockedView.toJSON() as JsonNode | JsonNode[] | null);
        expect(modals).toHaveLength(1);
        expect(modals[0].props?.supportedOrientations).toEqual([...ALL_MODAL_ORIENTATIONS]);
      });
      expect(lockedView.queryByText('1. Zero Data Collection')).toBeNull();
    } finally {
      await lockedView.unmount();
    }

    // 2. While unlocked: all 4 sheet/legal/creator modals render with landscape-capable supportedOrientations
    store.saveSettings({ pinEnabled: false });
    const unlockedView = await render(
      <AppProvider>
        <MarginNotesSheet
          visible
          onClose={jest.fn()}
          memo={memo}
          reactions={[]}
          allReactionsCount={0}
          bots={DEFAULT_SQUAD_BOTS}
          theme={DAY_PAPER_THEME}
          paperStyle="classic_ruled"
        />
        <BookFormModal visible onClose={jest.fn()} onSave={jest.fn()} />
        <VaultLegalModal mode="privacy" theme={DAY_PAPER_THEME} onClose={jest.fn()} />
        <SquadScreen />
      </AppProvider>,
    );
    try {
      const addBuddyBtn = await unlockedView.findByLabelText('Add custom squad buddy');
      await act(async () => {
        fireEvent.press(addBuddyBtn);
      });
      await waitFor(() => {
        const modals = collectModals(unlockedView.toJSON() as JsonNode | JsonNode[] | null);
        expect(modals).toHaveLength(4);
        for (const modal of modals) {
          expect(modal.props?.supportedOrientations).toEqual([...ALL_MODAL_ORIENTATIONS]);
        }
      });
    } finally {
      await unlockedView.unmount();
    }
  }, 15000);

  test('BookshelfView caps spine widths on compact & phone screens to avoid horizontal clipping', async () => {
    const books = makeBooks(5);
    const heavyStats = new Map<string, BookEntryStats>(
      books.map((b) => [b.id, { count: 25, latestAt: Date.now() }]),
    );

    // Compact (320dp): 4 spines capped <= 44dp
    setViewport(320, 568);
    const compactView = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={heavyStats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(
      StyleSheet.flatten(compactView.getByLabelText('Open diary book Book 1').props.style).width,
    ).toBeLessThanOrEqual(44);
    await compactView.unmount();

    // Narrow phone (360dp): 5 spines capped <= 46dp
    setViewport(360, 740);
    const phoneView = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={heavyStats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(
      StyleSheet.flatten(phoneView.getByLabelText('Open diary book Book 1').props.style).width,
    ).toBeLessThanOrEqual(46);
    await phoneView.unmount();

    // Tablet (768dp): full 54dp thick spines
    setViewport(768, 1024);
    const tabletView = await render(
      <BookshelfView
        books={books}
        entryStatsByBook={heavyStats}
        viewMode="spines"
        theme={DAY_PAPER_THEME}
        onSelectBook={jest.fn()}
        onAddBook={jest.fn()}
      />,
    );
    expect(
      StyleSheet.flatten(tabletView.getByLabelText('Open diary book Book 1').props.style).width,
    ).toBe(54);
    await tabletView.unmount();
  });

  test('ComposerScreen preserves typed draft across narrow-to-wide rotation/unfold without unmounting inputs', async () => {
    setViewport(390, 844);
    const view = await render(
      <AppProvider>
        <ComposerScreen />
      </AppProvider>,
    );
    try {
      const input = await view.findByPlaceholderText(
        "What's on your mind right now? Zero judgment here...",
      );
      await act(async () => {
        fireEvent.changeText(input, 'Draft typed before unfolding foldable');
      });
      expect(view.queryByTestId('composer-split-spread')).toBeNull();

      // Rotate / unfold across 840dp split-spread breakpoint
      setViewport(1024, 768);
      await view.rerender(
        <AppProvider>
          <ComposerScreen />
        </AppProvider>,
      );

      await waitFor(() => {
        expect(view.getByTestId('composer-split-spread')).toBeTruthy();
      });
      const inputAfter = view.getByPlaceholderText(
        "What's on your mind right now? Zero judgment here...",
      );
      expect(inputAfter.props.value).toBe('Draft typed before unfolding foldable');
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('PaperBackground offsets classic-ruled margin line by horizontal safe-area insets in landscape', async () => {
    setViewport(667, 375);
    mockInsets = { top: 0, right: 0, bottom: 0, left: 44 };
    const view = await render(
      <PaperBackground theme={DAY_PAPER_THEME} paperStyle="classic_ruled" />,
    );
    const tree = JSON.stringify(view.toJSON());
    // Margin line should be at insets.left (44) + ruledMarginLineLeft (24) = 68
    expect(tree).toContain('"left":68');
    await view.unmount();
  });
});
