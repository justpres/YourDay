import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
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
  X,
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
    deleteHighlight,
    openCapsule,
    suppressAutoLock,
  } = useApp();

  const [pinDraft, setPinDraft] = useState('');
  const [highlightTitle, setHighlightTitle] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);

  const contentLeftPad = settings.paperStyle === 'classic_ruled' ? 44 : 20;

  const handleSavePin = async () => {
    if (!/^\d{4,6}$/.test(pinDraft)) {
      Alert.alert('PIN format', 'Enter a 4 to 6 digit numeric PIN.');
      return;
    }
    try {
      await setPinAndEnable(pinDraft);
      setPinDraft('');
      Alert.alert('Notebook Locked', 'Your private PIN lock is now active.');
    } catch {
      Alert.alert(
        'Could not save PIN',
        'Unable to store your PIN securely on this device. Please try again.',
      );
    }
  };

  const handleToggleBiometric = (enabled: boolean) => {
    if (enabled && !pinConfigured) {
      Alert.alert(
        'Set a backup PIN first',
        'Save a 4 to 6 digit PIN below before enabling biometric lock so you can never be locked out.',
      );
      return;
    }
    updateSettings({ biometricEnabled: enabled });
  };

  const handleDisablePin = async () => {
    try {
      await disablePin();
      if (settings.biometricEnabled) {
        updateSettings({ biometricEnabled: false });
      }
    } catch {
      Alert.alert('Could not disable PIN', 'Please try again.');
    }
  };

  const handleCreateHighlight = () => {
    const trimmed = highlightTitle.trim();
    if (!trimmed) {
      Alert.alert('Chapter title needed', 'Enter a short title for your private chapter.');
      return;
    }
    if (archivedMemos.length === 0) {
      Alert.alert(
        'No saved pages yet',
        'Post at least one MyDay page before creating a private chapter.',
      );
      return;
    }
    const recentIds = archivedMemos.slice(0, 5).map((m) => m.id);
    createHighlight(trimmed, '📖', recentIds);
    setHighlightTitle('');
  };

  const handleConfirmDeleteHighlight = (id: string, title: string) => {
    Alert.alert(
      `Delete "${title}"?`,
      'Your saved pages will remain in the Calendar archive.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => deleteHighlight(id),
        },
      ],
    );
  };

  const handleExportZip = async () => {
    if (exporting) return;
    setExporting(true);
    suppressAutoLock(true);
    try {
      setExportStatus('Bundling your private notebook...');
      const result = await exportLocalBackupZip(store, { share: true });
      setExportStatus(`Exported ${result.memoCount} moments cleanly to local ZIP.`);
    } catch {
      setExportStatus('Could not create export bundle on this device.');
    } finally {
      suppressAutoLock(false);
      setExporting(false);
    }
  };

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingLeft: contentLeftPad }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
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
                  <View
                    key={hl.id}
                    style={[
                      styles.highlightChip,
                      { backgroundColor: theme.washiSage, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Pressable
                      onPress={() => {
                        if (hl.memoIds[0]) {
                          router.push(`/story/${hl.memoIds[0]}`);
                        } else {
                          Alert.alert(
                            'Empty chapter',
                            'This chapter has no saved pages left in it.',
                          );
                        }
                      }}
                      style={styles.highlightChipBody}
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
                    <Pressable
                      onPress={() => handleConfirmDeleteHighlight(hl.id, hl.title)}
                      hitSlop={8}
                      accessibilityLabel={`Delete ${hl.title}`}
                      style={styles.highlightDeleteBtn}
                    >
                      <X size={13} color={theme.pencilSecondary} />
                    </Pressable>
                  </View>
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
                onValueChange={handleToggleBiometric}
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
                      handleDisablePin().catch(() => undefined);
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
              disabled={exporting}
              onPress={handleExportZip}
              style={[
                styles.exportBtn,
                { backgroundColor: theme.inkAccent },
                exporting && styles.exportBtnDisabled,
              ]}
            >
              <Download size={16} color="#FDFBF7" />
              <Text style={[styles.exportBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
                {exporting ? 'Exporting Backup...' : 'Export Local ZIP Backup'}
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
        </KeyboardAvoidingView>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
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
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    gap: 6,
  },
  highlightChipBody: {
    flexShrink: 1,
  },
  highlightDeleteBtn: {
    padding: 2,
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
  exportBtnDisabled: {
    opacity: 0.6,
  },
  exportBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
});
