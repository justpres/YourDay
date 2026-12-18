import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import * as FileSystem from 'expo-file-system';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as SplashScreen from 'expo-splash-screen';
import * as SQLite from 'expo-sqlite';
import { BookshelfView, type BookEntryStats } from '@/components/books/BookshelfView';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  MoodSticker,
  NotebookGlyph,
  ReactionSticker,
  VibeSticker,
  WeatherSticker,
} from '@/components/icons/PaperStickers';
import {
  BrassBookendProp,
  CeramicMugProp,
  PottedPlantProp,
  StackedNotesProp,
} from '@/components/icons/ShelfProps';
import { LockGateOverlay } from '@/components/LockGateOverlay';
import { HandDrawnRing, PaperBackground, PaperText } from '@/components/paper';
import { DEFAULT_DIARY_BOOK, MOOD_OPTIONS, SQUAD_VIBES, WEATHER_CHIPS } from '@/constants';
import { AppProvider, useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { DIALOGUE_TEMPLATES, PROMPT_BOX_REPLIES } from '@/squad/dialogueTemplates';
import { fallbackToInMemoryStore, resetYourDayStore } from '@/storage/database';
import { createStoragePaths } from '@/storage/paths';
import { DAY_PAPER_THEME, MIDNIGHT_SKETCHPAD_THEME } from '@/theme/tokens';
import TodayScreen from '../app/(tabs)/index';
import BooksScreen from '../app/(tabs)/books';
import CalendarScreen from '../app/(tabs)/calendar';
import SquadScreen from '../app/(tabs)/squad';
import VaultScreen from '../app/(tabs)/vault';
import BookDetailScreen from '../app/book/[id]';
import ComposerScreen from '../app/composer';
import DiaryEditorScreen from '../app/diary/editor';

declare function require(id: string): unknown;

interface NodeFsModule {
  readdirSync(
    dir: string,
    opts: { withFileTypes: true },
  ): { name: string; isDirectory(): boolean }[];
  readFileSync(filePath: string, encoding: string): string;
}

interface NodePathModule {
  join(...parts: string[]): string;
  resolve(...parts: string[]): string;
}

const nodeFs = require('fs') as NodeFsModule;
const nodePath = require('path') as NodePathModule;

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

jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
  getPendingResultAsync: jest.fn(async () => []),
}));

function BootStatusProbe() {
  const { ready, squadBots, diaryBooks } = useApp();
  return (
    <Text testID="boot-status">
      {ready ? 'READY' : 'LOADING'}:{squadBots.length}:{diaryBooks.length}
    </Text>
  );
}

function ThrowingChild(): React.ReactElement {
  throw new Error('Synthetic cold-start render failure');
}

function collectSourceFiles(dir: string): string[] {
  const entries = nodeFs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = nodePath.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (entry.name.endsWith('.ts') || entry.name.endsWith('.tsx')) {
      results.push(full);
    }
  }
  return results;
}

describe('Cold-start stability, Diary Books, Custom Stickers & Typography Safety', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouteParams = {};
    resetYourDayStore();
  });

  test('createStoragePaths falls back cleanly when native Paths.document or Paths.cache throws', () => {
    const docDescriptor = Object.getOwnPropertyDescriptor(FileSystem.Paths, 'document');
    const cacheDescriptor = Object.getOwnPropertyDescriptor(FileSystem.Paths, 'cache');
    Object.defineProperty(FileSystem.Paths, 'document', {
      configurable: true,
      get() {
        throw new Error('ReactContextLost during early boot');
      },
    });
    Object.defineProperty(FileSystem.Paths, 'cache', {
      configurable: true,
      get() {
        throw new Error('ReactContextLost during early boot');
      },
    });
    try {
      const safePaths = createStoragePaths();
      expect(safePaths.documentDir).toBe('file:///yourday-documents/');
      expect(safePaths.cacheDir).toBe('file:///yourday-cache/');
      expect(safePaths.resolveDocumentPath('media/sample.jpg')).toBe(
        'file:///yourday-documents/media/sample.jpg',
      );
    } finally {
      if (docDescriptor) {
        Object.defineProperty(FileSystem.Paths, 'document', docDescriptor);
      }
      if (cacheDescriptor) {
        Object.defineProperty(FileSystem.Paths, 'cache', cacheDescriptor);
      }
    }
  });

  test('AppProvider boots cleanly and recovers when SQLite throws on startup queries', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    jest.spyOn(SQLite, 'openDatabaseSync').mockImplementationOnce(
      () =>
        ({
          execSync: jest.fn(),
          runSync: jest.fn(),
          getFirstSync: jest.fn(() => {
            throw new Error('Simulated corrupted SQLite read');
          }),
          getAllSync: jest.fn(() => {
            throw new Error('Simulated corrupted SQLite read');
          }),
          withTransactionSync: jest.fn((fn: () => void) => fn()),
        }) as unknown as SQLite.SQLiteDatabase,
    );

    try {
      const view = await render(
        <AppProvider>
          <BootStatusProbe />
        </AppProvider>,
      );
      try {
        await waitFor(() => {
          expect(view.getByTestId('boot-status').props.children.join('')).toBe('READY:4:1');
        });
      } finally {
        await view.unmount();
      }
    } finally {
      errorSpy.mockRestore();
    }
  });

  test('AppProvider reaches ready=true even if SecureStore and Biometrics reject during boot', async () => {
    jest.spyOn(SecureStore, 'getItemAsync').mockRejectedValueOnce(new Error('KeyStore locked'));
    jest
      .spyOn(LocalAuthentication, 'hasHardwareAsync')
      .mockRejectedValueOnce(new Error('Biometric service unavailable'));

    const view = await render(
      <AppProvider>
        <BootStatusProbe />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(view.getByTestId('boot-status').props.children.join('')).toContain('READY:');
      });
    } finally {
      await view.unmount();
    }
  });

  test('ErrorBoundary catches render errors, hides SplashScreen, and renders recovery UI', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    try {
      const view = await render(
        <ErrorBoundary>
          <ThrowingChild />
        </ErrorBoundary>,
      );

      expect(view.getByText('YourDay hit a snag')).toBeTruthy();
      expect(view.getByText('Synthetic cold-start render failure')).toBeTruthy();
      expect(SplashScreen.hide).toHaveBeenCalled();
      expect(SplashScreen.hideAsync).toHaveBeenCalled();
      await view.unmount();
    } finally {
      errorSpy.mockRestore();
    }
  });

  test('PaperBackground renders all paper styles and themes without crashing', async () => {
    for (const theme of [DAY_PAPER_THEME, MIDNIGHT_SKETCHPAD_THEME]) {
      for (const paperStyle of ['classic_ruled', 'dot_grid', 'blank_sketchbook'] as const) {
        const view = await render(
          <PaperBackground theme={theme} paperStyle={paperStyle}>
            <Text>{paperStyle}</Text>
          </PaperBackground>,
        );
        expect(view.getByText(paperStyle)).toBeTruthy();
        await view.unmount();
      }
    }
  });

  test('PaperText protects slanted display fonts with NBSP overhang guard, simple break strategy, and safe lineHeight', async () => {
    const view = await render(
      <PaperText variant="display" centered style={{ fontSize: 28 }}>
        New Page
      </PaperText>,
    );
    const node = view.getByText('New Page');
    const flattened = StyleSheet.flatten(node.props.style);
    expect(node.props.textBreakStrategy).toBe('simple');
    expect(node.props.children).toEqual(['\u00A0', 'New Page', '\u00A0']);
    expect(flattened.lineHeight).toBeGreaterThanOrEqual(37);
    await view.unmount();
  });

  test('Custom hand-drawn SVG stickers render safely in both Day Paper and Midnight themes', async () => {
    for (const theme of [DAY_PAPER_THEME, MIDNIGHT_SKETCHPAD_THEME]) {
      const view = await render(
        <>
          {MOOD_OPTIONS.map((m) => (
            <MoodSticker key={m.id} moodId={m.id} inkColor={theme.primaryInk} />
          ))}
          {WEATHER_CHIPS.map((w) => (
            <WeatherSticker key={w.id} weatherId={w.id} inkColor={theme.primaryInk} />
          ))}
          {SQUAD_VIBES.map((v) => (
            <VibeSticker key={v.id} vibeId={v.id} inkColor={theme.primaryInk} />
          ))}
          <NotebookGlyph kind="theme_day" inkColor={theme.primaryInk} />
          <NotebookGlyph kind="paper_ruled" inkColor={theme.primaryInk} />
          <NotebookGlyph kind="book" inkColor={theme.primaryInk} />
          <ReactionSticker reactionKey="💛" inkColor={theme.primaryInk} />
          <ReactionSticker reactionKey="☕" inkColor={theme.primaryInk} />
          <ReactionSticker reactionKey="👀" inkColor={theme.primaryInk} />
        </>,
      );
      expect(view.toJSON()).toBeTruthy();
      await view.unmount();
    }
  });

  test('HandDrawnRing and BotAvatar render safely', async () => {
    const view = await render(
      <HandDrawnRing size={118} active strokeColor={DAY_PAPER_THEME.inkAccent}>
        <BotAvatar styleId="notionists" seed="milo-sketch-01" label="Milo" bgColor="#FCE38A" />
      </HandDrawnRing>,
    );
    expect(view.toJSON()).toBeTruthy();
    await view.unmount();
  });

  test('SquadScreen omits the removed offline companion subtitle and VaultScreen shows balanced theme & paper tiles', async () => {
    const squadView = await render(
      <AppProvider>
        <SquadScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(squadView.getByText('Your Private Squad')).toBeTruthy();
      });
      expect(squadView.queryByText(/100% offline companions/i)).toBeNull();
    } finally {
      await squadView.unmount();
    }

    const vaultView = await render(
      <AppProvider>
        <VaultScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(vaultView.getByText('Vault & Notebook')).toBeTruthy();
      });
      expect(vaultView.getByText('Day Paper')).toBeTruthy();
      expect(vaultView.getByText('Midnight')).toBeTruthy();
      expect(vaultView.getByText('System')).toBeTruthy();
      expect(vaultView.getByText('Classic Ruled')).toBeTruthy();
      expect(vaultView.getByText('Dot Grid')).toBeTruthy();
      expect(vaultView.getByText('Blank')).toBeTruthy();
    } finally {
      await vaultView.unmount();
    }
  }, 15000);

  test('copy hygiene: zero em-dashes across app/ and src/, and zero OS emojis in squad dialogue', () => {
    const rootDir = nodePath.resolve('.');
    const files = [
      ...collectSourceFiles(nodePath.join(rootDir, 'app')),
      ...collectSourceFiles(nodePath.join(rootDir, 'src')),
    ];
    expect(files.length).toBeGreaterThan(20);
    for (const file of files) {
      const content = nodeFs.readFileSync(file, 'utf8');
      expect({ file, hasEmDash: content.includes('\u2014') }).toEqual({
        file,
        hasEmDash: false,
      });
    }

    const emojiRegex = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const tpl of DIALOGUE_TEMPLATES) {
      expect(emojiRegex.test(tpl.text)).toBe(false);
    }
    for (const replies of Object.values(PROMPT_BOX_REPLIES)) {
      for (const reply of replies) {
        expect(emojiRegex.test(reply)).toBe(false);
      }
    }
  });

  test.each([
    [
      'TodayScreen',
      () => (
        <>
          <TodayScreen />
          <LockGateOverlay />
        </>
      ),
      'YourDay',
      {},
    ],
    ['BooksScreen', () => <BooksScreen />, 'Your Books', {}],
    [
      'BookDetailScreen',
      () => <BookDetailScreen />,
      'My Daily Diary',
      { id: 'book-daily-diary' },
    ],
    [
      'DiaryEditorScreen',
      () => <DiaryEditorScreen />,
      'My Daily Diary',
      { bookId: 'book-daily-diary' },
    ],
    ['CalendarScreen', () => <CalendarScreen />, 'Memory Calendar', {}],
    ['SquadScreen', () => <SquadScreen />, 'Your Private Squad', {}],
    ['VaultScreen', () => <VaultScreen />, 'Vault & Notebook', {}],
    ['ComposerScreen', () => <ComposerScreen />, 'New Page', {}],
  ] as const)(
    '%s mounts cleanly inside AppProvider without startup crashes',
    async (_name, renderScreen, heading, routeParams) => {
      fallbackToInMemoryStore();
      mockRouteParams = { ...routeParams };
      const view = await render(<AppProvider>{renderScreen()}</AppProvider>);
      try {
        await waitFor(() => {
          expect(view.getAllByText(heading).length).toBeGreaterThan(0);
        });
      } finally {
        await view.unmount();
      }
    },
    15000,
  );

  test('ComposerScreen uses concise Mood tab label instead of Mood Check-In', async () => {
    fallbackToInMemoryStore();
    const view = await render(
      <AppProvider>
        <ComposerScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(view.getByText('Mood')).toBeTruthy();
      });
      expect(view.queryByText('Mood Check-In')).toBeNull();
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('BookshelfView and custom ShelfProps render cleanly in Covers and Spines modes across both themes', async () => {
    const sampleBooks = [
      DEFAULT_DIARY_BOOK,
      {
        ...DEFAULT_DIARY_BOOK,
        id: 'book-2',
        title: 'Kyoto Sketches',
        coverColor: '#7F9C84',
        coverIcon: 'compass' as const,
        isDefault: false,
        sortOrder: 1,
      },
      {
        ...DEFAULT_DIARY_BOOK,
        id: 'book-3',
        title: 'Late Night Notes',
        coverColor: '#6E859E',
        coverIcon: 'moon' as const,
        isDefault: false,
        sortOrder: 2,
      },
    ];
    const stats = new Map<string, BookEntryStats>([
      [DEFAULT_DIARY_BOOK.id, { count: 4, latestAt: Date.now() }],
      ['book-2', { count: 2, latestAt: Date.now() }],
    ]);

    for (const theme of [DAY_PAPER_THEME, MIDNIGHT_SKETCHPAD_THEME]) {
      const dark = theme.mode === 'midnight_sketchpad';
      const propsView = await render(
        <>
          <PottedPlantProp dark={dark} />
          <CeramicMugProp dark={dark} />
          <StackedNotesProp dark={dark} />
          <BrassBookendProp dark={dark} />
        </>,
      );
      expect(propsView.toJSON()).toBeTruthy();
      await propsView.unmount();

      // Single-book shelf displays the decorative second open shelf
      const singleCoverView = await render(
        <BookshelfView
          books={[DEFAULT_DIARY_BOOK]}
          entryStatsByBook={stats}
          viewMode="covers"
          theme={theme}
          onSelectBook={jest.fn()}
          onAddBook={jest.fn()}
        />,
      );
      expect(singleCoverView.getByTestId('wooden-bookcase')).toBeTruthy();
      expect(singleCoverView.getByText('My Daily Diary')).toBeTruthy();
      expect(singleCoverView.getByText('Room for new chapters')).toBeTruthy();
      await singleCoverView.unmount();

      // Multi-book shelf renders both covers and spines cleanly
      for (const viewMode of ['covers', 'spines'] as const) {
        const multiView = await render(
          <BookshelfView
            books={sampleBooks}
            entryStatsByBook={stats}
            viewMode={viewMode}
            theme={theme}
            onSelectBook={jest.fn()}
            onAddBook={jest.fn()}
          />,
        );
        expect(multiView.getByText('My Daily Diary')).toBeTruthy();
        expect(multiView.getByText('Kyoto Sketches')).toBeTruthy();
        expect(multiView.getByText('Late Night Notes')).toBeTruthy();
        await multiView.unmount();
      }
    }
  }, 15000);

  test('BooksScreen renders wooden bookcase and toggles between Covers and Spines views', async () => {
    fallbackToInMemoryStore();
    const view = await render(
      <AppProvider>
        <BooksScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(view.getByTestId('wooden-bookcase')).toBeTruthy();
      });
      expect(view.getByText('Covers')).toBeTruthy();
      expect(view.getByText('Spines')).toBeTruthy();
      expect(view.getByText('My Daily Diary')).toBeTruthy();

      await fireEvent.press(view.getByText('Spines'));
      await waitFor(() => {
        expect(view.getByText('My Daily Diary')).toBeTruthy();
      });

      await fireEvent.press(view.getByText('Covers'));
      await waitFor(() => {
        expect(view.getByText('My Daily Diary')).toBeTruthy();
      });
    } finally {
      await view.unmount();
    }
  }, 15000);

  test('VaultScreen exposes Restore Backup, Erase Local Data, and opens Privacy Policy & Open-Source Credits modals', async () => {
    fallbackToInMemoryStore();
    const view = await render(
      <AppProvider>
        <VaultScreen />
      </AppProvider>,
    );
    try {
      await waitFor(() => {
        expect(view.getByText('About & Privacy')).toBeTruthy();
      });
      expect(view.getByText('Restore Local ZIP Backup')).toBeTruthy();
      expect(view.getByText('Privacy Policy')).toBeTruthy();
      expect(view.getByText('Open-Source Licenses & Credits')).toBeTruthy();
      expect(view.getByText('Erase All Local Data')).toBeTruthy();

      await fireEvent.press(view.getByText('Privacy Policy'));
      await waitFor(() => {
        expect(view.getByText('1. Zero Data Collection')).toBeTruthy();
        expect(view.getByText('Open Online Privacy Policy')).toBeTruthy();
      });
      await fireEvent.press(view.getByLabelText('Close legal sheet'));

      await fireEvent.press(view.getByText('Open-Source Licenses & Credits'));
      await waitFor(() => {
        expect(view.getByText('Open-Source Credits')).toBeTruthy();
        expect(view.getByText('Expo & Expo Modules')).toBeTruthy();
      });
    } finally {
      await view.unmount();
    }
  }, 15000);
});
