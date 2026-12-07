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
