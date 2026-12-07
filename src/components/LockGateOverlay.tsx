import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Fingerprint, Lock } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperBackground } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { getStoredPinLength } from '@/security/lockService';
import { PAPER_FONTS } from '@/theme/tokens';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

function LockScreenContent() {
  const {
    theme,
    settings,
    biometricAvailable,
    unlockWithPin,
    unlockWithBiometric,
  } = useApp();
  const [entered, setEntered] = useState('');
  const [errorText, setErrorText] = useState('');
  const [expectedPinLength, setExpectedPinLength] = useState<number | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const enteredRef = useRef('');
  const verifyingRef = useRef(false);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!settings.pinEnabled) return;
    let cancelled = false;
    getStoredPinLength()
      .then((len) => {
        if (!cancelled) {
          setExpectedPinLength(len);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExpectedPinLength(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [settings.pinEnabled]);

  const verifyCandidate = async (candidate: string) => {
    if (verifyingRef.current || candidate.length < 4) return;
    verifyingRef.current = true;
    setIsVerifying(true);
    setErrorText('');
    try {
      const ok = await unlockWithPin(candidate);
      if (ok) {
        enteredRef.current = '';
        setEntered('');
      } else {
        setErrorText('Wrong PIN — try again');
        enteredRef.current = '';
        setEntered('');
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
          () => undefined,
        );
      }
    } finally {
      verifyingRef.current = false;
      setIsVerifying(false);
    }
  };

  const handleDigit = (digit: string) => {
    if (verifyingRef.current) return;
    setErrorText('');
    if (digit === '⌫') {
      const next = enteredRef.current.slice(0, -1);
      enteredRef.current = next;
      setEntered(next);
      return;
    }
    if (!digit) return;

    void Haptics.selectionAsync().catch(() => undefined);
    const maxLen = expectedPinLength ?? 6;
    const next = (enteredRef.current + digit).slice(0, maxLen);
    enteredRef.current = next;
    setEntered(next);

    if (expectedPinLength !== null && next.length === expectedPinLength) {
      void verifyCandidate(next);
    } else if (expectedPinLength === null && next.length === 6) {
      void verifyCandidate(next);
    }
  };

  const handleSubmitPin = () => {
    if (enteredRef.current.length < 4 || verifyingRef.current) return;
    void verifyCandidate(enteredRef.current);
  };

  const dotCount = expectedPinLength ?? 6;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <SafeAreaView style={styles.content}>
          <View style={[styles.badge, { backgroundColor: theme.washiYellow }]}>
            <Lock size={28} color={theme.primaryInk} />
          </View>
          <Text
            style={[
              styles.title,
              { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
            ]}
          >
            YourDay is locked
          </Text>
          <Text
            style={[
              styles.subtitle,
              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
            ]}
          >
            This notebook belongs to you, and for you only.
          </Text>

          {settings.pinEnabled ? (
            <>
              <View style={styles.dotsRow}>
                {Array.from({ length: dotCount }, (_, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.dot,
                      {
                        borderColor: theme.primaryInk,
                        backgroundColor: idx < entered.length ? theme.inkAccent : 'transparent',
                      },
                    ]}
                  />
                ))}
              </View>
              {isVerifying ? (
                <Text
                  style={[
                    styles.error,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiSemiBold },
                  ]}
                >
                  Checking PIN...
                </Text>
              ) : errorText ? (
                <Text
                  style={[
                    styles.error,
                    { color: theme.burnEmber, fontFamily: PAPER_FONTS.uiSemiBold },
                  ]}
                >
                  {errorText}
                </Text>
              ) : (
                <View style={styles.errorPlaceholder} />
              )}

              <View style={styles.keypad}>
                {DIGITS.map((d, idx) => (
                  <Pressable
                    key={`${d}-${idx}`}
                    disabled={!d || isVerifying}
                    onPress={() => handleDigit(d)}
                    style={[
                      styles.keyBtn,
                      {
                        backgroundColor: d ? theme.paperElevated : 'transparent',
                        borderColor: d ? theme.ruledLine : 'transparent',
                        opacity: isVerifying && d ? 0.6 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.keyText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                      ]}
                    >
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {expectedPinLength === null && entered.length >= 4 && !isVerifying ? (
                <Pressable
                  onPress={handleSubmitPin}
                  style={[styles.unlockBtn, { backgroundColor: theme.inkAccent }]}
                >
                  <Text style={[styles.unlockBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
                    Unlock with PIN
                  </Text>
                </Pressable>
              ) : null}
            </>
          ) : null}

          {settings.biometricEnabled && biometricAvailable ? (
            <Pressable
              disabled={isVerifying}
              onPress={() => {
                unlockWithBiometric().catch(() => undefined);
              }}
              style={[
                styles.bioBtn,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Fingerprint size={20} color={theme.inkAccent} />
              <Text
                style={[
                  styles.bioText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Unlock with Biometrics
              </Text>
            </Pressable>
          ) : null}
        </SafeAreaView>
      </PaperBackground>
    </View>
  );
}

export function LockGateOverlay() {
  const { theme, settings, isLocked, isBackgroundBlurred } = useApp();

  const visible = isLocked || isBackgroundBlurred;
  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={() => {
        // Block Android hardware back dismissal while privacy/lock gate is active
      }}
    >
      {isLocked ? (
        <LockScreenContent />
      ) : Platform.OS === 'android' ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="auto">
          <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
            <SafeAreaView style={styles.content}>
              <View style={[styles.badge, { backgroundColor: theme.washiYellow }]}>
                <Lock size={28} color={theme.primaryInk} />
              </View>
              <Text
                style={[
                  styles.title,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                YourDay
              </Text>
            </SafeAreaView>
          </PaperBackground>
        </View>
      ) : (
        <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="auto">
          <BlurView
            intensity={65}
            tint={theme.mode === 'midnight_sketchpad' ? 'dark' : 'light'}
            style={StyleSheet.absoluteFill}
          />
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    zIndex: 999,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  title: {
    fontSize: 34,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1.5,
  },
  error: {
    fontSize: 13,
    height: 20,
    marginBottom: 8,
  },
  errorPlaceholder: {
    height: 20,
    marginBottom: 8,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 246,
    gap: 12,
    justifyContent: 'center',
  },
  keyBtn: {
    width: 72,
    height: 54,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyText: {
    fontSize: 22,
  },
  unlockBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 10,
    borderRadius: 20,
  },
  unlockBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  bioBtn: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 24,
    borderWidth: 1,
  },
  bioText: {
    fontSize: 14,
  },
});
