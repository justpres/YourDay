import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Fingerprint, Lock } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperBackground, PaperText } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { getStoredPinLength } from '@/security/lockService';
import { ALL_MODAL_ORIENTATIONS, useResponsiveLayout } from '@/theme/responsive';
import { RADIUS, SPACING, TOUCH } from '@/theme/tokens';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

function LockScreenContent() {
  const {
    theme,
    settings,
    biometricAvailable,
    pinLength,
    unlockWithPin,
    unlockWithBiometric,
  } = useApp();
  const layout = useResponsiveLayout();
  const [entered, setEntered] = useState('');
  const [errorText, setErrorText] = useState('');
  const [fallbackPinLength, setFallbackPinLength] = useState<number | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const expectedPinLength = pinLength ?? fallbackPinLength;

  const enteredRef = useRef('');
  const verifyingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => sub.remove();
  }, []);

  const verifyCandidate = useCallback(
    async (candidate: string) => {
      if (verifyingRef.current || candidate.length < 4) return;
      verifyingRef.current = true;
      setIsVerifying(true);
      setErrorText('');
      try {
        const ok = await unlockWithPin(candidate);
        if (!isMountedRef.current) return;
        if (ok) {
          enteredRef.current = '';
          setEntered('');
        } else {
          setErrorText('Wrong PIN. Try again.');
          enteredRef.current = '';
          setEntered('');
          void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(
            () => undefined,
          );
        }
      } finally {
        verifyingRef.current = false;
        if (isMountedRef.current) {
          setIsVerifying(false);
        }
      }
    },
    [unlockWithPin],
  );

  useEffect(() => {
    if (!settings.pinEnabled || pinLength !== null) return;
    let cancelled = false;
    getStoredPinLength()
      .then((len) => {
        if (!cancelled) {
          setFallbackPinLength(len);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setFallbackPinLength(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [settings.pinEnabled, pinLength]);

  // If user finished typing before async expectedPinLength arrived, verify on next microtask
  useEffect(() => {
    if (expectedPinLength === null || verifyingRef.current) return;
    if (enteredRef.current.length < expectedPinLength) return;
    let cancelled = false;
    const candidate = enteredRef.current.slice(0, expectedPinLength);
    Promise.resolve().then(() => {
      if (cancelled || verifyingRef.current) return;
      enteredRef.current = candidate;
      setEntered(candidate);
      void verifyCandidate(candidate);
    });
    return () => {
      cancelled = true;
    };
  }, [expectedPinLength, verifyCandidate]);

  const handleBiometricUnlock = async () => {
    if (verifyingRef.current) return;
    verifyingRef.current = true;
    setIsVerifying(true);
    setErrorText('');
    try {
      await unlockWithBiometric();
    } catch {
      // Biometric prompt failed or cancelled; user can retry or use PIN
    } finally {
      verifyingRef.current = false;
      if (isMountedRef.current) {
        setIsVerifying(false);
      }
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
  const useLandscapeSplit = layout.isShortHeight && layout.isLandscape && settings.pinEnabled;

  const pinStatusBlock = settings.pinEnabled ? (
    <>
      <View style={[styles.dotsRow, useLandscapeSplit && styles.dotsRowCompact]}>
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
        <PaperText
          variant="uiSemiBold"
          centered
          style={[styles.error, { color: theme.pencilSecondary }]}
        >
          Checking PIN...
        </PaperText>
      ) : errorText ? (
        <PaperText
          variant="uiSemiBold"
          centered
          style={[styles.error, { color: theme.burnEmber }]}
        >
          {errorText}
        </PaperText>
      ) : (
        <View style={styles.errorPlaceholder} />
      )}
    </>
  ) : null;

  const keypadBlock = settings.pinEnabled ? (
    <View style={[styles.keypad, useLandscapeSplit && styles.keypadCompact]}>
      {DIGITS.map((d, idx) => (
        <Pressable
          key={`${d}-${idx}`}
          disabled={!d || isVerifying}
          onPress={() => handleDigit(d)}
          accessibilityLabel={d === '⌫' ? 'Delete digit' : d ? `PIN digit ${d}` : undefined}
          style={[
            styles.keyBtn,
            useLandscapeSplit && styles.keyBtnCompact,
            {
              backgroundColor: d ? theme.paperElevated : 'transparent',
              borderColor: d ? theme.ruledLine : 'transparent',
              opacity: isVerifying && d ? 0.6 : 1,
            },
          ]}
        >
          <PaperText
            variant="uiBold"
            centered
            style={[
              styles.keyText,
              useLandscapeSplit && styles.keyTextCompact,
              { color: theme.primaryInk },
            ]}
          >
            {d}
          </PaperText>
        </Pressable>
      ))}
    </View>
  ) : null;

  const submitPinBtn =
    settings.pinEnabled && expectedPinLength === null && entered.length >= 4 && !isVerifying ? (
      <Pressable
        onPress={handleSubmitPin}
        style={[
          styles.unlockBtn,
          useLandscapeSplit && styles.actionBtnCompact,
          { backgroundColor: theme.inkAccent },
        ]}
      >
        <PaperText variant="uiBold" centered style={styles.unlockBtnText}>
          Unlock with PIN
        </PaperText>
      </Pressable>
    ) : null;

  const biometricBtn =
    settings.biometricEnabled && biometricAvailable ? (
      <Pressable
        disabled={isVerifying}
        onPress={() => {
          void handleBiometricUnlock();
        }}
        style={[
          styles.bioBtn,
          useLandscapeSplit && styles.actionBtnCompact,
          {
            backgroundColor: theme.paperElevated,
            borderColor: theme.ruledLine,
            opacity: isVerifying ? 0.6 : 1,
          },
        ]}
      >
        <Fingerprint size={useLandscapeSplit ? 18 : 20} color={theme.inkAccent} />
        <PaperText
          variant="uiSemiBold"
          style={[styles.bioText, { color: theme.primaryInk }]}
        >
          Unlock with Biometrics
        </PaperText>
      </Pressable>
    ) : null;

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
          <ScrollView
            testID="lock-gate-scroll"
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
          >
            {useLandscapeSplit ? (
              <View testID="lock-landscape-layout" style={styles.landscapeRow}>
                <View style={styles.landscapeLeft}>
                  <View style={[styles.badgeCompact, { backgroundColor: theme.washiYellow }]}>
                    <Lock size={22} color={theme.primaryInk} />
                  </View>
                  <PaperText
                    variant="display"
                    centered
                    style={[styles.titleCompact, { color: theme.primaryInk }]}
                  >
                    YourDay is locked
                  </PaperText>
                  <PaperText
                    variant="uiRegular"
                    centered
                    style={[styles.subtitleCompact, { color: theme.pencilSecondary }]}
                  >
                    This notebook belongs to you, and for you only.
                  </PaperText>
                  {pinStatusBlock}
                  {submitPinBtn}
                  {biometricBtn}
                </View>
                <View style={styles.landscapeRight}>{keypadBlock}</View>
              </View>
            ) : (
              <View style={styles.content}>
                <View style={[styles.badge, { backgroundColor: theme.washiYellow }]}>
                  <Lock size={28} color={theme.primaryInk} />
                </View>
                <PaperText
                  variant="display"
                  centered
                  style={[styles.title, { color: theme.primaryInk }]}
                >
                  YourDay is locked
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.subtitle, { color: theme.pencilSecondary }]}
                >
                  This notebook belongs to you, and for you only.
                </PaperText>
                {pinStatusBlock}
                {keypadBlock}
                {submitPinBtn}
                {biometricBtn}
              </View>
            )}
          </ScrollView>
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
      supportedOrientations={[...ALL_MODAL_ORIENTATIONS]}
      onRequestClose={() => {
        // Block Android hardware back dismissal while privacy/lock gate is active
      }}
    >
      {isLocked ? (
        <LockScreenContent />
      ) : Platform.OS === 'android' ? (
        <View style={[StyleSheet.absoluteFill, styles.overlay]} pointerEvents="auto">
          <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
            <SafeAreaView style={styles.content} edges={['top', 'bottom', 'left', 'right']}>
              <View style={[styles.badge, { backgroundColor: theme.washiYellow }]}>
                <Lock size={28} color={theme.primaryInk} />
              </View>
              <PaperText
                variant="display"
                centered
                style={[styles.title, { color: theme.primaryInk }]}
              >
                YourDay
              </PaperText>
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
  safe: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.md,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.sm,
  },
  landscapeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
  },
  landscapeLeft: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  landscapeRight: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.sm,
  },
  badgeCompact: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xs,
  },
  title: {
    fontSize: 34,
    marginBottom: SPACING.xxs,
  },
  titleCompact: {
    fontSize: 26,
    marginBottom: 2,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  subtitleCompact: {
    fontSize: 12,
    textAlign: 'center',
    marginBottom: SPACING.sm,
  },
  dotsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  dotsRowCompact: {
    gap: SPACING.xs,
    marginBottom: SPACING.xxs,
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
    marginBottom: SPACING.xs,
  },
  errorPlaceholder: {
    height: 20,
    marginBottom: SPACING.xs,
  },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    width: 246,
    gap: SPACING.sm,
    justifyContent: 'center',
  },
  keypadCompact: {
    width: 214,
    gap: SPACING.xs,
  },
  keyBtn: {
    width: 72,
    height: 54,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keyBtnCompact: {
    width: 64,
    height: 44,
  },
  keyText: {
    fontSize: 22,
  },
  keyTextCompact: {
    fontSize: 19,
  },
  unlockBtn: {
    marginTop: SPACING.md,
    minHeight: TOUCH.comfortableTarget,
    paddingHorizontal: SPACING.lg,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnCompact: {
    marginTop: SPACING.xs,
    minHeight: TOUCH.minTarget,
  },
  unlockBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  bioBtn: {
    marginTop: SPACING.md,
    minHeight: TOUCH.comfortableTarget,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  bioText: {
    fontSize: 14,
  },
});
