import type * as JestGlobals from '@jest/globals';

declare global {
  const jest: typeof JestGlobals.jest;
  const expect: typeof JestGlobals.expect;
  const describe: typeof JestGlobals.describe;
  const it: typeof JestGlobals.it;
  const test: typeof JestGlobals.test;
  const beforeAll: typeof JestGlobals.beforeAll;
  const beforeEach: typeof JestGlobals.beforeEach;
  const afterEach: typeof JestGlobals.afterEach;
  const afterAll: typeof JestGlobals.afterAll;
}

declare function require(id: string): unknown;

const nodeCrypto = require('crypto') as { webcrypto: Crypto };
const nodeUtil = require('util') as {
  TextDecoder: typeof globalThis.TextDecoder;
  TextEncoder: typeof globalThis.TextEncoder;
};

if (typeof globalThis.TextEncoder === 'undefined') {
  globalThis.TextEncoder = nodeUtil.TextEncoder;
}
if (typeof globalThis.TextDecoder === 'undefined') {
  globalThis.TextDecoder = nodeUtil.TextDecoder;
}

if (typeof globalThis.crypto === 'undefined') {
  (globalThis as unknown as { crypto: Crypto }).crypto = nodeCrypto.webcrypto;
} else if (typeof globalThis.crypto.getRandomValues !== 'function') {
  globalThis.crypto.getRandomValues = nodeCrypto.webcrypto.getRandomValues.bind(
    nodeCrypto.webcrypto,
  ) as Crypto['getRandomValues'];
}

jest.mock('expo-file-system', () => {
  const mockPaths = {
    document: { uri: 'file:///mock-documents/' },
    cache: { uri: 'file:///mock-cache/' },
    bundle: { uri: 'file:///mock-bundle/' },
  };
  class MockFile {
    uri: string;
    exists = false;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts
        .map((p) => (typeof p === 'string' ? p : p.uri))
        .join('/')
        .replace(/([^:])\/+/g, '$1/');
    }
    create() {
      this.exists = true;
    }
    write() {
      this.exists = true;
      return Promise.resolve();
    }
    writeSync() {
      this.exists = true;
    }
    text() {
      return Promise.resolve('');
    }
    bytes() {
      return Promise.resolve(new Uint8Array(0));
    }
    arrayBuffer() {
      return Promise.resolve(new ArrayBuffer(0));
    }
    static pickFileAsync = jest.fn(async () => ({ canceled: true, result: null }));
    base64() {
      return Promise.resolve('');
    }
    delete() {
      this.exists = false;
    }
    copy() {
      return Promise.resolve();
    }
    copySync() {}
  }
  class MockDirectory {
    uri: string;
    exists = true;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = parts
        .map((p) => (typeof p === 'string' ? p : p.uri))
        .join('/')
        .replace(/([^:])\/+/g, '$1/');
    }
    create() {
      this.exists = true;
    }
    list() {
      return [];
    }
    delete() {
      this.exists = false;
    }
  }
  return {
    Paths: mockPaths,
    File: MockFile,
    Directory: MockDirectory,
    documentDirectory: 'file:///mock-documents/',
    cacheDirectory: 'file:///mock-cache/',
    getInfoAsync: jest.fn(async () => ({ exists: false, isDirectory: false })),
    makeDirectoryAsync: jest.fn(async () => undefined),
    readAsStringAsync: jest.fn(async () => ''),
    writeAsStringAsync: jest.fn(async () => undefined),
    deleteAsync: jest.fn(async () => undefined),
    copyAsync: jest.fn(async () => undefined),
  };
});

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => ({
    execSync: jest.fn(),
    runSync: jest.fn(() => ({ changes: 0, lastInsertRowId: 0 })),
    getFirstSync: jest.fn(() => null),
    getAllSync: jest.fn(() => []),
    withTransactionSync: jest.fn((fn: () => void) => fn()),
    closeSync: jest.fn(),
  })),
}));

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

jest.mock('expo-local-authentication', () => ({
  hasHardwareAsync: jest.fn(async () => true),
  isEnrolledAsync: jest.fn(async () => true),
  supportedAuthenticationTypesAsync: jest.fn(async () => [1]),
  authenticateAsync: jest.fn(async () => ({ success: true })),
}));

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(async () => undefined),
  notificationAsync: jest.fn(async () => undefined),
  selectionAsync: jest.fn(async () => undefined),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-crypto', () => {
  const cryptoMod = require('crypto') as { webcrypto: Crypto };
  return {
    getRandomBytes: jest.fn((byteCount: number) => {
      const bytes = new Uint8Array(byteCount);
      cryptoMod.webcrypto.getRandomValues(bytes);
      return bytes;
    }),
    getRandomBytesAsync: jest.fn(async (byteCount: number) => {
      const bytes = new Uint8Array(byteCount);
      cryptoMod.webcrypto.getRandomValues(bytes);
      return bytes;
    }),
    getRandomValues: jest.fn(<T extends ArrayBufferView<ArrayBuffer>>(typedArray: T) =>
      cryptoMod.webcrypto.getRandomValues(typedArray),
    ),
    randomUUID: jest.fn(() => '00000000-0000-4000-8000-000000000000'),
  };
});

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => true),
  hideAsync: jest.fn(async () => true),
  hide: jest.fn(),
  setOptions: jest.fn(),
}));

jest.mock('expo-screen-capture', () => ({
  preventScreenCaptureAsync: jest.fn(async () => undefined),
  allowScreenCaptureAsync: jest.fn(async () => undefined),
  isAvailableAsync: jest.fn(async () => true),
  usePreventScreenCapture: jest.fn(),
}));

jest.mock('expo-system-ui', () => ({
  setBackgroundColorAsync: jest.fn(async () => undefined),
  getBackgroundColorAsync: jest.fn(async () => '#FDFBF7'),
}));

jest.mock('expo-notifications', () => {
  const scheduled = new Map<
    string,
    { identifier: string; content: Record<string, unknown>; trigger: Record<string, unknown> }
  >();
  return {
    DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT',
    SchedulableTriggerInputTypes: {
      CALENDAR: 'calendar',
      DAILY: 'daily',
      WEEKLY: 'weekly',
      MONTHLY: 'monthly',
      YEARLY: 'yearly',
      DATE: 'date',
      TIME_INTERVAL: 'timeInterval',
    },
    AndroidImportance: {
      UNKNOWN: 0,
      UNSPECIFIED: 1,
      NONE: 2,
      MIN: 3,
      LOW: 4,
      DEFAULT: 5,
      HIGH: 6,
      MAX: 7,
    },
    AndroidNotificationVisibility: {
      UNKNOWN: 0,
      PUBLIC: 1,
      PRIVATE: 2,
      SECRET: 3,
    },
    setNotificationHandler: jest.fn(),
    setNotificationChannelAsync: jest.fn(async () => null),
    getPermissionsAsync: jest.fn(async () => ({
      status: 'undetermined',
      granted: false,
      canAskAgain: true,
      expires: 'never',
    })),
    requestPermissionsAsync: jest.fn(async () => ({
      status: 'granted',
      granted: true,
      canAskAgain: true,
      expires: 'never',
    })),
    getAllScheduledNotificationsAsync: jest.fn(async () => Array.from(scheduled.values())),
    scheduleNotificationAsync: jest.fn(
      async (input: {
        identifier?: string;
        content: Record<string, unknown>;
        trigger: Record<string, unknown>;
      }) => {
        const identifier = input.identifier ?? `mock-notif-${scheduled.size + 1}`;
        scheduled.set(identifier, {
          identifier,
          content: input.content,
          trigger: input.trigger,
        });
        return identifier;
      },
    ),
    cancelScheduledNotificationAsync: jest.fn(async (identifier: string) => {
      scheduled.delete(identifier);
    }),
    cancelAllScheduledNotificationsAsync: jest.fn(async () => {
      scheduled.clear();
    }),
    dismissNotificationAsync: jest.fn(async () => undefined),
    dismissAllNotificationsAsync: jest.fn(async () => undefined),
    getLastNotificationResponse: jest.fn(() => null),
    getLastNotificationResponseAsync: jest.fn(async () => null),
    clearLastNotificationResponse: jest.fn(),
    clearLastNotificationResponseAsync: jest.fn(async () => undefined),
    addNotificationResponseReceivedListener: jest.fn(() => ({ remove: jest.fn() })),
    __resetMockStore: () => {
      scheduled.clear();
    },
  };
});

jest.mock('lucide-react-native', () => {
  const ReactLib = jest.requireActual<typeof import('react')>('react');
  return new Proxy(
    {},
    {
      get: (_target, prop) => {
        if (prop === '__esModule') return true;
        return function MockLucideIcon() {
          return ReactLib.createElement('View', null);
        };
      },
    },
  );
});
