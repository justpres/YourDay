import { pbkdf2 } from '@noble/hashes/pbkdf2.js';
import { sha256 } from '@noble/hashes/sha2.js';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { SECURE_STORE_KEYS } from '@/constants';
import type { AppSettings } from '@/types';
import { base64ToBytes, bytesToBase64, constantTimeEqual, utf8ToBytes } from '@/utils/bytes';

interface StoredPinCredential {
  version: 1;
  iterations: number;
  saltB64: string;
  hashB64: string;
}

const PIN_ITERATIONS = 60_000;

function generateRandomBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return bytes;
  }
  for (let i = 0; i < length; i += 1) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

export function derivePinHash(pin: string, salt: Uint8Array, iterations = PIN_ITERATIONS): Uint8Array {
  return pbkdf2(sha256, utf8ToBytes(pin), salt, { c: iterations, dkLen: 32 });
}

export async function saveUserPin(pin: string): Promise<void> {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error('PIN must be 4 to 6 digits.');
  }
  const salt = generateRandomBytes(16);
  const derived = derivePinHash(pin, salt);
  const payload: StoredPinCredential = {
    version: 1,
    iterations: PIN_ITERATIONS,
    saltB64: bytesToBase64(salt),
    hashB64: bytesToBase64(derived),
  };
  await SecureStore.setItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL, JSON.stringify(payload));
}

export async function hasStoredPin(): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
  return Boolean(raw);
}

export async function verifyUserPin(candidatePin: string): Promise<boolean> {
  const raw = await SecureStore.getItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as StoredPinCredential;
    const salt = base64ToBytes(parsed.saltB64);
    const expected = base64ToBytes(parsed.hashB64);
    const actual = derivePinHash(candidatePin, salt, parsed.iterations || PIN_ITERATIONS);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

export async function clearUserPin(): Promise<void> {
  await SecureStore.deleteItemAsync(SECURE_STORE_KEYS.PIN_CREDENTIAL);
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

export async function promptBiometricUnlock(): Promise<boolean> {
  try {
    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: 'Unlock YourDay',
      fallbackLabel: 'Use PIN',
      cancelLabel: 'Cancel',
      disableDeviceFallback: false,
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
