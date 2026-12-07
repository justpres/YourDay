import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { format } from 'date-fns';
import { useRouter } from 'expo-router';
import {
  Download,
  Hourglass,
  Lock,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperBackground, StickyNote } from '@/components/paper';
import { PAPER_STYLE_OPTIONS } from '@/constants';
import { useApp } from '@/context/AppContext';
import { exportLocalBackupZip } from '@/storage/exportService';
import { PAPER_FONTS } from '@/theme/tokens';
import type { PaperThemeMode } from '@/types';

const THEME_MODES: { id: PaperThemeMode; label: string }[] = [
  { id: 'day_paper', label: 'Day Paper' },
  { id: 'midnight_sketchpad', label: 'Midnight Sketchpad' },
  { id: 'system', label: 'System' },
];

export default function VaultScreen() {
  const router = useRouter();
  const {
    theme,
    settings,
    store,
    archivedMemos,
    sealedCapsules,
    readyCapsules,
    highlights,
    biometricAvailable,
    pinConfigured,
    updateSettings,
    setPinAndEnable,
    disablePin,
    lockSession,
    createHighlight,
    openCapsule,
  } = useApp();

  const [pinDraft, setPinDraft] = useState('');
  const [highlightTitle, setHighlightTitle] = useState('');
  const [exportStatus, setExportStatus] = useState('');

  const handleSavePin = async () => {
    if (!/^\d{4,6}$/.test(pinDraft)) {
      Alert.alert('PIN format', 'Enter a 4 to 6 digit numeric PIN.');
      return;
    }
    await setPinAndEnable(pinDraft);
    setPinDraft('');
    Alert.alert('Notebook Locked', 'Your private PIN lock is now active.');
  };

  const handleCreateHighlight = () => {
    if (!highlightTitle.trim()) return;
    const recentIds = archivedMemos.slice(0, 5).map((m) => m.id);
    createHighlight(highlightTitle.trim(), '📖', recentIds);
    setHighlightTitle('');
  };

  const handleExportZip = async () => {
    try {
      setExportStatus('Bundling your private notebook...');
      const result = await exportLocalBackupZip(store, { share: true });
      setExportStatus(`Exported ${result.memoCount} moments cleanly to local ZIP.`);
    } catch {
      setExportStatus('Could not create export bundle on this device.');
    }
  };

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          <Text
            style={[
              styles.heading,
              { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
            ]}
          >
            Vault & Notebook
          </Text>
          <Text
            style={[
              styles.subHeading,
              { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
            ]}
          >
            100% local on your phone · No account required
          </Text>

          {/* Notebook Theme & Paper Style */}
          <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Palette size={17} color={theme.inkAccent} />
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Notebook Paper & Theme
              </Text>
            </View>

            <View style={styles.pillRow}>
              {THEME_MODES.map((m) => {
                const active = settings.themeMode === m.id;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => updateSettings({ themeMode: m.id })}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.inkAccent : theme.paperCanvas,
                        borderColor: theme.ruledLine,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        {
                          color: active ? '#FDFBF7' : theme.primaryInk,
                          fontFamily: PAPER_FONTS.uiSemiBold,
                        },
                      ]}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.pillRow}>
              {PAPER_STYLE_OPTIONS.map((p) => {
                const active = settings.paperStyle === p.id;
                return (
                  <Pressable
                    key={p.id}
                    onPress={() => updateSettings({ paperStyle: p.id })}
                    style={[
                      styles.pill,
                      {
                        backgroundColor: active ? theme.washiYellow : theme.paperCanvas,
                        borderColor: theme.ruledLine,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      {p.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </StickyNote>

          {/* Time Capsules */}
          <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Hourglass size={17} color={theme.inkAccent} />
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Time Capsules (Future You)
              </Text>
            </View>
            {readyCapsules.map((cap) => (
              <Pressable
                key={cap.id}
                onPress={() => {
                  openCapsule(cap.id);
                  router.push(`/story/${cap.id}`);
                }}
                style={[styles.capsuleRow, { backgroundColor: theme.washiYellow }]}
              >
                <Text
                  style={[
                    styles.capsuleText,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  ✨ Capsule ready to open! Tap to read
                </Text>
              </Pressable>
            ))}
            {sealedCapsules.length === 0 && readyCapsules.length === 0 ? (
              <Text
                style={[
                  styles.helperText,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              >
                Seal a note to your future self inside the composer — it stays locked until its
                date arrives.
              </Text>
            ) : (
              sealedCapsules.map((cap) => (
                <View
                  key={cap.id}
                  style={[styles.capsuleRow, { backgroundColor: theme.paperCanvas }]}
                >
                  <Lock size={14} color={theme.pencilSecondary} />
                  <Text
                    style={[
                      styles.capsuleText,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                    ]}
                  >
                    Sealed until {format(cap.capsuleUnlockAt, 'MMM d, yyyy')}
                  </Text>
                </View>
              ))
            )}
          </StickyNote>

          {/* Private Highlights */}
          <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Sparkles size={17} color={theme.inkAccent} />
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Private Chapters (Highlights)
              </Text>
            </View>
            <View style={styles.inlineForm}>
              <TextInput
                value={highlightTitle}
                onChangeText={setHighlightTitle}
                placeholder="New chapter (e.g., Small Wins)"
                placeholderTextColor={theme.pencilSecondary}
                style={[
                  styles.inlineInput,
                  {
                    color: theme.primaryInk,
                    backgroundColor: theme.paperCanvas,
                    borderColor: theme.ruledLine,
                    fontFamily: PAPER_FONTS.uiRegular,
                  },
                ]}
              />
              <Pressable
                onPress={handleCreateHighlight}
                style={[styles.iconBtn, { backgroundColor: theme.inkAccent }]}
              >
                <Plus size={18} color="#FDFBF7" />
              </Pressable>
            </View>
            {highlights.length > 0 ? (
              <View style={styles.pillRow}>
                {highlights.map((hl) => (
                  <Pressable
                    key={hl.id}
                    onPress={() => {
                      if (hl.memoIds[0]) {
                        router.push(`/story/${hl.memoIds[0]}`);
                      }
                    }}
                    style={[
                      styles.pill,
                      { backgroundColor: theme.washiSage, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      {hl.coverEmoji} {hl.title} ({hl.memoIds.length})
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
          </StickyNote>

          {/* Privacy & Lock */}
          <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <ShieldCheck size={17} color={theme.inkAccent} />
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Privacy & Lock
              </Text>
            </View>

            <View style={styles.toggleRow}>
              <Text
                style={[
                  styles.toggleLabel,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Blur in App Switcher
              </Text>
              <Switch
                value={settings.blurOnBackground}
                onValueChange={(v) => updateSettings({ blurOnBackground: v })}
                trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
                thumbColor="#FDFBF7"
              />
            </View>

            <View style={styles.toggleRow}>
              <Text
                style={[
                  styles.toggleLabel,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                Biometric Lock {biometricAvailable ? '' : '(Unavailable)'}
              </Text>
              <Switch
                disabled={!biometricAvailable}
                value={settings.biometricEnabled}
                onValueChange={(v) => updateSettings({ biometricEnabled: v })}
                trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
                thumbColor="#FDFBF7"
              />
            </View>

            <View style={styles.inlineForm}>
              <TextInput
                value={pinDraft}
                onChangeText={setPinDraft}
                keyboardType="number-pad"
                secureTextEntry
                maxLength={6}
                placeholder={pinConfigured ? 'New 4-6 digit PIN' : 'Set 4-6 digit PIN'}
                placeholderTextColor={theme.pencilSecondary}
                style={[
                  styles.inlineInput,
                  {
                    color: theme.primaryInk,
                    backgroundColor: theme.paperCanvas,
                    borderColor: theme.ruledLine,
                    fontFamily: PAPER_FONTS.uiRegular,
                  },
                ]}
              />
              <Pressable
                onPress={handleSavePin}
                style={[styles.smallActionBtn, { backgroundColor: theme.inkAccent }]}
              >
                <Text style={[styles.smallActionText, { fontFamily: PAPER_FONTS.uiBold }]}>
                  Save PIN
                </Text>
              </Pressable>
            </View>

            {settings.pinEnabled || settings.biometricEnabled ? (
              <View style={styles.lockActionsRow}>
                <Pressable
                  onPress={lockSession}
                  style={[
                    styles.pill,
                    { backgroundColor: theme.washiYellow, borderColor: theme.ruledLine },
                  ]}
                >
                  <Text
                    style={[
                      styles.pillText,
                      { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiBold },
                    ]}
                  >
                    Lock Now
                  </Text>
                </Pressable>
                {settings.pinEnabled ? (
                  <Pressable
                    onPress={() => {
                      disablePin().catch(() => undefined);
                    }}
                    style={[
                      styles.pill,
                      { backgroundColor: theme.paperCanvas, borderColor: theme.burnEmber },
                    ]}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        { color: theme.burnEmber, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Disable PIN
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : null}
          </StickyNote>

          {/* Local Export */}
          <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
            <View style={styles.cardHeader}>
              <Download size={17} color={theme.inkAccent} />
              <Text
                style={[
                  styles.cardTitle,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Own Your Memories
              </Text>
            </View>
            <Text
              style={[
                styles.helperText,
                { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
              ]}
            >
              Export all {archivedMemos.length} saved pages as a local JSON + readable Markdown ZIP
              bundle anytime.
            </Text>
            <Pressable
              onPress={handleExportZip}
              style={[styles.exportBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Download size={16} color="#FDFBF7" />
              <Text style={[styles.exportBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
                Export Local ZIP Backup
              </Text>
            </Pressable>
            {exportStatus ? (
              <Text
                style={[
                  styles.helperText,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                ]}
              >
                {exportStatus}
              </Text>
            ) : null}
          </StickyNote>
        </ScrollView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingLeft: 44,
    paddingRight: 20,
    paddingTop: 10,
    paddingBottom: 42,
    gap: 16,
  },
  heading: {
    fontSize: 34,
  },
  subHeading: {
    fontSize: 12,
    marginTop: -10,
    marginBottom: 4,
  },
  sectionCard: {
    gap: 12,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    fontSize: 24,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 14,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
  },
  capsuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 10,
  },
  capsuleText: {
    fontSize: 13,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
  },
  inlineForm: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 13,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggleLabel: {
    fontSize: 14,
  },
  smallActionBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  smallActionText: {
    color: '#FDFBF7',
    fontSize: 12,
  },
  lockActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
  },
  exportBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
});
