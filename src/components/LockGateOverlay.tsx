import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { Fingerprint, Lock } from 'lucide-react-native';
import { PaperBackground } from '@/components/paper';
import { useApp } from '@/context/AppContext';
import { PAPER_FONTS } from '@/theme/tokens';

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'];

export function LockGateOverlay() {
  const {
    theme,
    settings,
    isLocked,
    isBackgroundBlurred,
    biometricAvailable,
    unlockWithPin,
    unlockWithBiometric,
  } = useApp();
  const [entered, setEntered] = useState('');
  const [errorText, setErrorText] = useState('');

  if (isBackgroundBlurred && !isLocked) {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="auto">
        <BlurView intensity={65} tint={theme.mode === 'midnight_sketchpad' ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      </View>
    );
  }

  if (!isLocked) return null;

  const handleDigit = async (digit: string) => {
    setErrorText('');
    if (digit === '⌫') {
      setEntered((prev) => prev.slice(0, -1));
      return;
    }
    if (!digit) return;

    await Haptics.selectionAsync().catch(() => undefined);
    const next = (entered + digit).slice(0, 6);
    setEntered(next);

    if (next.length >= 4) {
      const ok = await unlockWithPin(next);
      if (ok) {
        setEntered('');
      } else if (next.length === 6) {
        setErrorText('Wrong PIN — try again');
        setEntered('');
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      }
    }
  };

  const handleSubmitPin = async () => {
    if (entered.length < 4) return;
    const ok = await unlockWithPin(entered);
    if (!ok) {
      setErrorText('Wrong PIN — try again');
      setEntered('');
    }
  };

  return (
    <View style={[StyleSheet.absoluteFill, styles.overlay]}>
      <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
        <View style={styles.content}>
          <View style={[styles.badge, { backgroundColor: theme.washiYellow }]}>
            <Lock size={28} color={theme.primaryInk} />
          </View>
          <Text style={[styles.title, { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand }]}>
            YourDay is locked
          </Text>
          <Text style={[styles.subtitle, { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular }]}>
            This notebook belongs to you, and for you only.
          </Text>

          {settings.pinEnabled ? (
            <>
              <View style={styles.dotsRow}>
                {[0, 1, 2, 3, 4, 5].map((idx) => (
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
              {errorText ? (
                <Text style={[styles.error, { color: theme.burnEmber, fontFamily: PAPER_FONTS.uiSemiBold }]}>
                  {errorText}
                </Text>
              ) : (
                <View style={styles.errorPlaceholder} />
              )}

              <View style={styles.keypad}>
                {DIGITS.map((d, idx) => (
                  <Pressable
                    key={`${d}-${idx}`}
                    disabled={!d}
                    onPress={() => handleDigit(d)}
                    style={[
                      styles.keyBtn,
                      {
                        backgroundColor: d ? theme.paperElevated : 'transparent',
                        borderColor: d ? theme.ruledLine : 'transparent',
                      },
                    ]}
                  >
                    <Text style={[styles.keyText, { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold }]}>
                      {d}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {entered.length >= 4 ? (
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
              onPress={() => {
                unlockWithBiometric().catch(() => undefined);
              }}
              style={[
                styles.bioBtn,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <Fingerprint size={20} color={theme.inkAccent} />
              <Text style={[styles.bioText, { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold }]}>
                Unlock with Biometrics
              </Text>
            </Pressable>
          ) : null}
        </View>
      </PaperBackground>
    </View>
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
