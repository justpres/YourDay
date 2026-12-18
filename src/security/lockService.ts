import { pbkdf2, pbkdf2Async } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_KEYS } from '@/constants';
import type { AppSettings } from '@/types';
import { base64ToBytes, bytesToBase64, constantTimeEqual, utf8ToBytes } from '@/utils/bytes';

interface StoredPinCredential {
  version: 1;
  iterations: number;
  pinLength?: number;
  saltB64: string;
  hashB64: string;
}

const PIN_ITERATIONS = 10_000;
const MIN_PIN_ITERATIONS = 1_000;
const MAX_PIN_ITERATIONS = 500_000;
const PBKDF2_ASYNC_TICK_MS = 10;

export type StoredPinInspection =
  | { status: 'present'; pinLength: number | null }
  | { status: 'missing' }
  | { status: 'error' };

function parseValidPinLength(value: unknown): number | null {
  if (typeof value === 'number' && Number.isInteger(value) && value >= 4 && value <= 6) {
    return value;
  }
  return null;
}

function generateRandomBytes(length: number): Uint8Array {
  return Crypto.getRandomBytes(length);
}

export function derivePinHash(pin: string, salt: Uint8Array, iterations = PIN_ITERATIONS): Uint8Array {
  return pbkdf2(sha256, utf8ToBytes(pin), salt, { c: iterations, dkLen: 32 });
}

export async function derivePinHashAsync(
  pin: string,
  salt: Uint8Array,
  iterations = PIN_ITERATIONS,
): Promise<Uint8Array> {
  return pbkdf2Async(sha256, utf8ToBytes(pin), salt, {
    c: iterations,
    dkLen: 32,
    asyncTick: PBKDF2_ASYNC_TICK_MS,
  });
}

export async function saveUserPin(pin: string): Promise<void> {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN must be 4 to 6 digits.');
  }
  const salt = generateRandomBytes(16);
  const derived = await derivePinHashAsync(pin, salt);
  const payload: StoredPinCredential = {
    version: 1,
    iterations: PIN_ITERATIONS,
    pinLength: pin.length,
    saltB64: bytesToBase64(salt),
    hashB64: bytesToBase64(derived),
  };
  await SecureStore.setItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL, JSON.stringify(payload));
}

export async function inspectStoredPinState(): Promise<StoredPinInspection> {
  try {
    const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
    if (!raw) return { status: 'missing' };
    try {
      const parsed = JSON.parse(raw) as StoredPinCredential;
      if (!parsed.saltB64 || !parsed.hashB64) {
        return { status: 'missing' };
      }
      return {
        status: 'present',
        pinLength: parseValidPinLength(parsed.pinLength),
      };
    } catch {
      return { status: 'missing' };
    }
  } catch {
    return { status: 'error' };
  }
}

export async function hasStoredPin(): Promise<boolean> {
  const state = await inspectStoredPinState();
  return state.status === 'present';
}

export async function getStoredPinLength(): Promise<number | null> {
  const state = await inspectStoredPinState();
  return state.status === 'present' ? state.pinLength : null;
}

export async function verifyUserPin(candidatePin: string): Promise<boolean> {
  try {
    const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as StoredPinCredential;
    if (!parsed.saltB64 || !parsed.hashB64) return false;
    const salt = base64ToBytes(parsed.saltB64);
    const expected = base64ToBytes(parsed.hashB64);
    const iterations =
      typeof parsed.iterations === 'number' &&
      Number.isInteger(parsed.iterations) &&
      parsed.iterations >= MIN_PIN_ITERATIONS &&
      parsed.iterations <= MAX_PIN_ITERATIONS
        ? parsed.iterations
        : PIN_ITERATIONS;
    const actual = await derivePinHashAsync(candidatePin, salt, iterations);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

export async function clearUserPin(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
  } catch {
    // Best-effort cleanup when KeyStore/SecureStore entry is already missing or invalidated
  }
}

export async function isBiometricSupported(): Promise<boolean> {
  try {
    const [hasHardware, isEnrolled] = await Promise.all([
      LocalAuthentication.hasHardwareAsync(),
      LocalAuthentication.isEnrolledAsync(),
    ]);
    return hasHardware && isEnrolled;
  } catch {
    return false;
  }
}

export async function promptBiometricUnlock(options?: {
  hasAppPinFallback?: boolean;
}): Promise<boolean> {
  try {
    const hasAppPinFallback = Boolean(options?.hasAppPinFallback);
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock YourDay',
      fallbackLabel: hasAppPinFallback ? 'Use PIN' : 'Use Passcode',
      cancelLabel: hasAppPinFallback ? 'Use PIN' : 'Cancel',
      disableDeviceFallback: hasAppPinFallback,
    });
    return result.success;
  } catch {
    return false;
  }
}

export function isLockEnabled(settings: Pick<AppSettings, 'biometricEnabled' | 'pinEnabled'>): boolean {
  return settings.biometricEnabled || settings.pinEnabled;
}

export function shouldShowLockGate(
  settings: Pick<AppSettings, 'biometricEnabled' | 'pinEnabled'>,
  isSessionUnlocked: boolean,
): boolean {
  return isLockEnabled(settings) && !isSessionUnlocked;
}
