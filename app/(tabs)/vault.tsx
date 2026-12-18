import React, { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { format } from 'date-fns';
import Constants from 'expo-constants';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Bell,
  ChevronRight,
  Download,
  FileText,
  Hourglass,
  Info,
  Lock,
  Mail,
  Palette,
  Plus,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VaultLegalModal, type VaultLegalModalMode } from '@/components/VaultLegalModal';
import { NotebookGlyph, type NotebookGlyphKind } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { PAPER_STYLE_OPTIONS } from '@/constants';
import { LEGAL_CONFIG, WELLNESS_AND_OFFLINE_NOTE } from '@/constants/legal';
import { useApp } from '@/context/AppContext';
import { isSmartDiscreetActive } from '@/notifications/capsuleNotifications';
import {
  exportLocalBackupZip,
  pickAndParseLocalBackupZip,
} from '@/storage/exportService';
import { useResponsiveLayout } from '@/theme/responsive';
import {
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import type { PaperStyle, PaperThemeMode } from '@/types';
import { useLiveNowMs } from '@/utils/useLiveNowMs';
import { listAvailableWrappedPeriods } from '@/wrapped/wrappedEngine';

const THEME_MODES: { id: PaperThemeMode; label: string; icon: NotebookGlyphKind }[] = [
  { id: 'day_paper', label: 'Day Paper', icon: 'theme_day' },
  { id: 'midnight_sketchpad', label: 'Midnight', icon: 'theme_midnight' },
  { id: 'system', label: 'System', icon: 'theme_system' },
];

const PAPER_STYLE_ICONS: Record<PaperStyle, NotebookGlyphKind> = {
  classic_ruled: 'paper_ruled',
  dot_grid: 'paper_dots',
  blank_sketchbook: 'paper_blank',
};

export default function VaultScreen() {
  const router = useRouter();
  const {
    theme,
    settings,
    snapshotAtMs,
    store,
    archivedMemos,
    diaryEntries,
    sealedCapsules,
    readyCapsules,
    highlights,
    biometricAvailable,
    pinConfigured,
    notificationPermission,
    refreshAll,
    updateSettings,
    setCapsuleAlertsEnabled,
    setWrappedAlertsEnabled,
    setPinAndEnable,
    disablePin,
    lockSession,
    createHighlight,
    deleteHighlight,
    openCapsule,
    suppressAutoLock,
    restoreFromBackupArchive,
    eraseAllLocalData,
  } = useApp();

  const [pinDraft, setPinDraft] = useState('');
  const [savingPin, setSavingPin] = useState(false);
  const [highlightTitle, setHighlightTitle] = useState('');
  const [exportStatus, setExportStatus] = useState('');
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [erasing, setErasing] = useState(false);
  const [updatingAlerts, setUpdatingAlerts] = useState(false);
  const [updatingWrappedAlerts, setUpdatingWrappedAlerts] = useState(false);
  const [legalModalMode, setLegalModalMode] = useState<VaultLegalModalMode>(null);

  const layout = useResponsiveLayout();
  const smartDiscreetActive = isSmartDiscreetActive(settings);
  const lockForcesDiscreet = Boolean(settings.pinEnabled || settings.biometricEnabled);

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  const horizontalPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });

  const { nowMs, syncOnFocus } = useLiveNowMs({
    snapshotAtMs,
    sealedCapsules,
    refreshAll,
  });

  useFocusEffect(syncOnFocus);

  const nowDate = useMemo(() => new Date(nowMs), [nowMs]);
  const wrappedPeriods = useMemo(
    () => listAvailableWrappedPeriods(archivedMemos, diaryEntries, nowMs),
    [archivedMemos, diaryEntries, nowMs],
  );
  const latestMonthPeriod = wrappedPeriods.months[0]?.period ?? null;
  const latestYearNumber = wrappedPeriods.years[0]?.period.year ?? nowDate.getFullYear();
  const targetMonthYear = latestMonthPeriod?.year ?? nowDate.getFullYear();
  const targetMonthIndex0 = latestMonthPeriod?.monthIndex0 ?? nowDate.getMonth();
  const targetMonthLabel = latestMonthPeriod?.shortLabel ?? format(nowDate, 'MMM yyyy');

  const handleSavePin = async () => {
    if (savingPin) return;
    if (!/^\d{4,6}$/.test(pinDraft)) {
      Alert.alert('PIN format', 'Enter a 4 to 6 digit numeric PIN.');
      return;
    }
    setSavingPin(true);
    try {
      await setPinAndEnable(pinDraft);
      setPinDraft('');
      Alert.alert('Notebook Locked', 'Your private PIN lock is now active.');
    } catch {
      Alert.alert(
        'Could not save PIN',
        'Unable to store your PIN securely on this device. Please try again.',
      );
    } finally {
      setSavingPin(false);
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

  const handleConfirmDisablePin = () => {
    Alert.alert(
      'Disable PIN lock?',
      settings.biometricEnabled
        ? 'This will remove your private PIN and also turn off Biometric Lock.'
        : 'Your notebook will open without asking for a PIN.',
      [
        { text: 'Keep lock', style: 'cancel' },
        {
          text: 'Disable',
          style: 'destructive',
          onPress: () => {
            disablePin().catch(() => {
              Alert.alert('Could not disable PIN', 'Please try again.');
            });
          },
        },
      ],
    );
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
    createHighlight(trimmed, 'chapter', recentIds);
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
      const momentLabel = `${result.memoCount} moment${result.memoCount === 1 ? '' : 's'}`;
      const mediaNote =
        result.mediaCount > 0
          ? ` and ${result.mediaCount} photo${result.mediaCount === 1 ? '' : 's'}`
          : '';
      setExportStatus(
        result.shared
          ? `Exported ${momentLabel}${mediaNote} cleanly to local ZIP.`
          : `Saved ${momentLabel}${mediaNote} to local ZIP cache (sharing unavailable on this device).`,
      );
    } catch {
      setExportStatus('Could not create export bundle on this device.');
    } finally {
      suppressAutoLock(false);
      setExporting(false);
    }
  };

  const handleRestoreZip = async () => {
    if (restoring || exporting) return;
    setRestoring(true);
    suppressAutoLock(true);
    try {
      const parsed = await pickAndParseLocalBackupZip();
      if (!parsed) {
        return;
      }
      const { memoCount, diaryBookCount, diaryEntryCount, mediaCount } = parsed.summary;
      const summaryLine = `${memoCount} moment${memoCount === 1 ? '' : 's'}, ${diaryBookCount} book${
        diaryBookCount === 1 ? '' : 's'
      }, ${diaryEntryCount} diary ${diaryEntryCount === 1 ? 'entry' : 'entries'}${
        mediaCount > 0 ? `, and ${mediaCount} photo${mediaCount === 1 ? '' : 's'}` : ''
      }`;
      Alert.alert(
        'Restore Local Backup?',
        `Found ${summaryLine} in this ZIP. Restoring will replace your current notebook on this device.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Restore',
            onPress: () => {
              restoreFromBackupArchive(parsed)
                .then((res) => {
                  setExportStatus(
                    `Restored ${res.memoCount} moment${res.memoCount === 1 ? '' : 's'} and ${
                      res.diaryEntryCount
                    } diary ${res.diaryEntryCount === 1 ? 'entry' : 'entries'} cleanly.`,
                  );
                })
                .catch(() => {
                  Alert.alert(
                    'Restore failed',
                    'Unable to write this backup onto local storage. Please try again.',
                  );
                });
            },
          },
        ],
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Could not read the selected ZIP backup file.';
      Alert.alert('Invalid Backup File', message);
    } finally {
      suppressAutoLock(false);
      setRestoring(false);
    }
  };

  const handleContactSupport = async () => {
    const mailto = `mailto:${LEGAL_CONFIG.supportEmail}?subject=${encodeURIComponent(
      `YourDay v${appVersion} Support`,
    )}`;
    try {
      await Linking.openURL(mailto);
    } catch {
      Alert.alert('Contact Support', `Email us anytime at ${LEGAL_CONFIG.supportEmail}`);
    }
  };

  const handleToggleCapsuleAlerts = async (enabled: boolean) => {
    if (updatingAlerts) return;
    setUpdatingAlerts(true);
    try {
      await setCapsuleAlertsEnabled(enabled);
    } finally {
      setUpdatingAlerts(false);
    }
  };

  const handleToggleWrappedAlerts = async (enabled: boolean) => {
    if (updatingWrappedAlerts) return;
    setUpdatingWrappedAlerts(true);
    try {
      await setWrappedAlertsEnabled(enabled);
    } finally {
      setUpdatingWrappedAlerts(false);
    }
  };

  const handleOpenNotificationSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert(
        'Notification Settings',
        'Open your device Settings > Apps > YourDay > Notifications to allow local alerts.',
      );
    });
  };

  const handleEraseAllLocalData = () => {
    if (erasing) return;
    Alert.alert(
      'Erase all local data?',
      'This will permanently remove all moments, diary books, entries, photos, highlights, and your PIN from this device. Export a local ZIP backup first if you want a copy.',
      [
        { text: 'Keep my data', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Final confirmation',
              'All local YourDay data on this phone will be permanently wiped and cannot be recovered without a ZIP backup.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Erase Everything',
                  style: 'destructive',
                  onPress: () => {
                    setErasing(true);
                    eraseAllLocalData()
                      .then(() => {
                        setPinDraft('');
                        setHighlightTitle('');
                        setExportStatus('All local data erased. A fresh empty notebook is ready.');
                      })
                      .catch(() => {
                        Alert.alert(
                          'Could not erase data',
                          'Something interrupted local cleanup. Please try again.',
                        );
                      })
                      .finally(() => {
                        setErasing(false);
                      });
                  },
                },
              ],
            );
          },
        },
      ],
    );
  };

  const wrappedCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Sparkles size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          YourDay Wrapped
        </PaperText>
      </View>
      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        Revisit your monthly or yearly notebook chapter offline. Exports share vibe stats only,
        with zero diary text or photos.
      </PaperText>
      <View style={styles.lockActionsRow}>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/wrapped',
              params: {
                period: 'month',
                year: String(targetMonthYear),
                month: String(targetMonthIndex0),
              },
            })
          }
          accessibilityRole="button"
          style={[
            styles.actionPill,
            styles.flex,
            { backgroundColor: theme.inkAccent, borderColor: theme.inkAccent },
          ]}
        >
          <PaperText variant="uiBold" centered style={styles.smallActionText}>
            {targetMonthLabel} Wrapped
          </PaperText>
        </Pressable>
        <Pressable
          onPress={() =>
            router.push({
              pathname: '/wrapped',
              params: {
                period: 'year',
                year: String(latestYearNumber),
              },
            })
          }
          accessibilityRole="button"
          style={[
            styles.actionPill,
            styles.flex,
            { backgroundColor: theme.washiYellow, borderColor: theme.ruledLine },
          ]}
        >
          <PaperText
            variant="uiBold"
            centered
            style={[styles.pillText, { color: theme.primaryInk }]}
          >
            {latestYearNumber} Year in Review
          </PaperText>
        </Pressable>
      </View>

      <View style={[styles.dangerDivider, { backgroundColor: theme.ruledLine }]} />

      <View style={styles.toggleRow}>
        <View style={styles.toggleLabelWithIcon}>
          <Bell size={15} color={theme.inkAccent} />
          <PaperText
            variant="uiSemiBold"
            style={[styles.toggleLabel, { color: theme.primaryInk }]}
          >
            Wrapped Ready Alerts
          </PaperText>
        </View>
        <Switch
          disabled={updatingWrappedAlerts}
          accessibilityLabel="Toggle YourDay Wrapped ready alerts"
          value={settings.wrappedAlertsEnabled}
          onValueChange={(v) => {
            void handleToggleWrappedAlerts(v);
          }}
          trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
          thumbColor="#FDFBF7"
        />
      </View>

      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        {!settings.wrappedAlertsEnabled
          ? 'Off. Open Monthly or Yearly Wrapped anytime from Calendar or Vault.'
          : notificationPermission === 'denied'
            ? 'Device notifications are turned off for YourDay.'
            : smartDiscreetActive
              ? 'Local Monthly & Yearly alerts active with discreet lock-screen wording.'
              : 'Local Monthly & Yearly alerts active. Never shows your text or moods.'}
      </PaperText>

      {settings.wrappedAlertsEnabled && notificationPermission === 'denied' ? (
        <Pressable
          onPress={handleOpenNotificationSettings}
          accessibilityRole="button"
          style={[
            styles.actionPill,
            styles.settingsPill,
            { backgroundColor: theme.washiYellow, borderColor: theme.ruledLine },
          ]}
        >
          <PaperText
            variant="uiBold"
            centered
            style={[styles.pillText, { color: theme.primaryInk }]}
          >
            Open Device Settings
          </PaperText>
        </Pressable>
      ) : null}
    </StickyNote>
  );

  const themeAndPaperCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Palette size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          Notebook Paper &amp; Theme
        </PaperText>
      </View>

      <View style={styles.tileGroup}>
        <PaperText
          variant="uiBold"
          style={[styles.fieldLabel, { color: theme.pencilSecondary }]}
        >
          THEME
        </PaperText>
        <View style={styles.tileRow}>
          {THEME_MODES.map((m) => {
            const active = settings.themeMode === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => updateSettings({ themeMode: m.id })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.optionTile,
                  {
                    backgroundColor: active ? theme.inkAccent : theme.paperCanvas,
                    borderColor: active ? theme.inkAccent : theme.ruledLine,
                  },
                ]}
              >
                <NotebookGlyph
                  kind={m.icon}
                  size={22}
                  inkColor={active ? '#FDFBF7' : theme.primaryInk}
                />
                <PaperText
                  variant="uiSemiBold"
                  centered
                  numberOfLines={1}
                  style={[
                    styles.tileLabel,
                    { color: active ? '#FDFBF7' : theme.primaryInk },
                  ]}
                >
                  {m.label}
                </PaperText>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.tileGroup}>
        <PaperText
          variant="uiBold"
          style={[styles.fieldLabel, { color: theme.pencilSecondary }]}
        >
          PAPER STYLE
        </PaperText>
        <View style={styles.tileRow}>
          {PAPER_STYLE_OPTIONS.map((p) => {
            const active = settings.paperStyle === p.id;
            return (
              <Pressable
                key={p.id}
                onPress={() => updateSettings({ paperStyle: p.id })}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                style={[
                  styles.optionTile,
                  {
                    backgroundColor: active ? theme.washiYellow : theme.paperCanvas,
                    borderColor: active ? theme.inkAccent : theme.ruledLine,
                  },
                ]}
              >
                <NotebookGlyph
                  kind={PAPER_STYLE_ICONS[p.id]}
                  size={22}
                  inkColor={theme.primaryInk}
                />
                <PaperText
                  variant="uiSemiBold"
                  centered
                  numberOfLines={1}
                  style={[styles.tileLabel, { color: theme.primaryInk }]}
                >
                  {p.shortLabel}
                </PaperText>
              </Pressable>
            );
          })}
        </View>
      </View>
    </StickyNote>
  );

  const timeCapsulesCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Hourglass size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          Time Capsules (Future You)
        </PaperText>
      </View>
      {readyCapsules.map((cap) => (
        <Pressable
          key={cap.id}
          onPress={() => {
            openCapsule(cap.id);
            router.push({
              pathname: '/story/[id]',
              params: { id: cap.id, source: 'single' },
            });
          }}
          style={[styles.capsuleRow, { backgroundColor: theme.washiYellow }]}
        >
          <NotebookGlyph
            kind="sparkle"
            size={16}
            inkColor={theme.primaryInk}
            accentColor={theme.polaroidFrame}
          />
          <PaperText
            variant="uiBold"
            style={[styles.capsuleText, { color: theme.primaryInk }]}
          >
            Capsule from {format(cap.createdAt, 'MMM d, yyyy')} · Tap to open
          </PaperText>
        </Pressable>
      ))}
      {sealedCapsules.length === 0 && readyCapsules.length === 0 ? (
        <PaperText
          variant="uiRegular"
          style={[styles.helperText, { color: theme.pencilSecondary }]}
        >
          Seal a note to your future self inside the composer. It stays locked until its
          date arrives.
        </PaperText>
      ) : (
        sealedCapsules.map((cap) => (
          <View
            key={cap.id}
            style={[styles.capsuleRow, { backgroundColor: theme.paperCanvas }]}
          >
            <Lock size={14} color={theme.pencilSecondary} />
            <PaperText
              variant="uiSemiBold"
              style={[styles.capsuleText, { color: theme.primaryInk }]}
            >
              Sealed until {format(cap.capsuleUnlockAt, 'MMM d, yyyy')}
            </PaperText>
          </View>
        ))
      )}

      <View style={[styles.dangerDivider, { backgroundColor: theme.ruledLine }]} />

      <View style={styles.toggleRow}>
        <View style={styles.toggleLabelWithIcon}>
          <Bell size={15} color={theme.inkAccent} />
          <PaperText
            variant="uiSemiBold"
            style={[styles.toggleLabel, { color: theme.primaryInk }]}
          >
            Unlock Alerts
          </PaperText>
        </View>
        <Switch
          disabled={updatingAlerts}
          accessibilityLabel="Toggle Time Capsule unlock alerts"
          value={settings.capsuleAlertsEnabled}
          onValueChange={(v) => {
            void handleToggleCapsuleAlerts(v);
          }}
          trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
          thumbColor="#FDFBF7"
        />
      </View>

      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        {!settings.capsuleAlertsEnabled
          ? 'Off. Sealed capsules still unlock quietly inside YourDay.'
          : notificationPermission === 'denied'
            ? 'Device notifications are turned off for YourDay.'
            : smartDiscreetActive
              ? 'Local alerts active with discreet lock-screen wording.'
              : 'Local alerts active. Never shows your text or moods.'}
      </PaperText>

      {settings.capsuleAlertsEnabled && notificationPermission === 'denied' ? (
        <Pressable
          onPress={handleOpenNotificationSettings}
          accessibilityRole="button"
          style={[
            styles.actionPill,
            styles.settingsPill,
            { backgroundColor: theme.washiYellow, borderColor: theme.ruledLine },
          ]}
        >
          <PaperText
            variant="uiBold"
            centered
            style={[styles.pillText, { color: theme.primaryInk }]}
          >
            Open Device Settings
          </PaperText>
        </Pressable>
      ) : null}
    </StickyNote>
  );

  const highlightsCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Sparkles size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          Private Chapters (Highlights)
        </PaperText>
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
          accessibilityLabel="Create private chapter"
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
                    router.push({
                      pathname: '/story/[id]',
                      params: { id: hl.memoIds[0], highlightId: hl.id },
                    });
                  } else {
                    Alert.alert(
                      'Empty chapter',
                      'This chapter has no saved pages left in it.',
                    );
                  }
                }}
                style={styles.highlightChipBody}
              >
                <NotebookGlyph
                  kind="chapter"
                  size={15}
                  inkColor={theme.primaryInk}
                  accentColor={theme.washiYellow}
                />
                <PaperText
                  variant="uiSemiBold"
                  style={[styles.pillText, { color: theme.primaryInk }]}
                >
                  {hl.title} ({hl.memoIds.length})
                </PaperText>
              </Pressable>
              <Pressable
                onPress={() => handleConfirmDeleteHighlight(hl.id, hl.title)}
                hitSlop={8}
                accessibilityLabel={`Delete ${hl.title}`}
                style={styles.highlightDeleteBtn}
              >
                <X size={14} color={theme.pencilSecondary} />
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}
    </StickyNote>
  );

  const privacyCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <ShieldCheck size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          Privacy &amp; Lock
        </PaperText>
      </View>

      <View style={styles.toggleRow}>
        <PaperText
          variant="uiSemiBold"
          style={[styles.toggleLabel, { color: theme.primaryInk }]}
        >
          Blur in App Switcher
        </PaperText>
        <Switch
          value={settings.blurOnBackground}
          onValueChange={(v) => updateSettings({ blurOnBackground: v })}
          trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
          thumbColor="#FDFBF7"
        />
      </View>

      <View style={styles.toggleRow}>
        <PaperText
          variant="uiSemiBold"
          style={[styles.toggleLabel, { color: theme.primaryInk }]}
        >
          Discreet Notification Text
        </PaperText>
        <Switch
          accessibilityLabel="Toggle discreet notification text"
          value={settings.discreetMode}
          onValueChange={(v) => updateSettings({ discreetMode: v })}
          trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
          thumbColor="#FDFBF7"
        />
      </View>
      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        {lockForcesDiscreet
          ? 'Always enforced automatically while PIN or Biometric Lock is on.'
          : 'Uses neutral lock-screen wording even when notebook lock is off.'}
      </PaperText>

      <View style={styles.toggleRow}>
        <PaperText
          variant="uiSemiBold"
          style={[styles.toggleLabel, { color: theme.primaryInk }]}
        >
          Biometric Lock {biometricAvailable ? '' : '(Unavailable)'}
        </PaperText>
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
          onChangeText={(text) => setPinDraft(text.replace(/\D/g, ''))}
          keyboardType="number-pad"
          secureTextEntry
          maxLength={6}
          editable={!savingPin}
          placeholder={pinConfigured ? 'New 4 to 6 digit PIN' : 'Set 4 to 6 digit PIN'}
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
          disabled={savingPin}
          onPress={handleSavePin}
          style={[
            styles.smallActionBtn,
            { backgroundColor: theme.inkAccent },
            savingPin && styles.exportBtnDisabled,
          ]}
        >
          <PaperText variant="uiBold" centered style={styles.smallActionText}>
            {savingPin ? 'Saving...' : 'Save PIN'}
          </PaperText>
        </Pressable>
      </View>

      {settings.pinEnabled || settings.biometricEnabled ? (
        <View style={styles.lockActionsRow}>
          <Pressable
            onPress={lockSession}
            style={[
              styles.actionPill,
              { backgroundColor: theme.washiYellow, borderColor: theme.ruledLine },
            ]}
          >
            <PaperText
              variant="uiBold"
              centered
              style={[styles.pillText, { color: theme.primaryInk }]}
            >
              Lock Now
            </PaperText>
          </Pressable>
          {settings.pinEnabled ? (
            <Pressable
              onPress={handleConfirmDisablePin}
              style={[
                styles.actionPill,
                { backgroundColor: theme.paperCanvas, borderColor: theme.burnEmber },
              ]}
            >
              <PaperText
                variant="uiSemiBold"
                centered
                style={[styles.pillText, { color: theme.burnEmber }]}
              >
                Disable PIN
              </PaperText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </StickyNote>
  );

  const exportCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Download size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          Own Your Memories
        </PaperText>
      </View>
      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        Export all {archivedMemos.length} saved page{archivedMemos.length === 1 ? '' : 's'}{' '}
        and {diaryEntries.length} diary {diaryEntries.length === 1 ? 'entry' : 'entries'} as
        a local JSON + readable Markdown ZIP bundle anytime.
      </PaperText>
      <Pressable
        disabled={exporting || restoring}
        onPress={handleExportZip}
        style={[
          styles.exportBtn,
          { backgroundColor: theme.inkAccent },
          (exporting || restoring) && styles.exportBtnDisabled,
        ]}
      >
        <Download size={16} color="#FDFBF7" />
        <PaperText variant="uiBold" centered style={styles.exportBtnText}>
          {exporting ? 'Exporting Backup...' : 'Export Local ZIP Backup'}
        </PaperText>
      </Pressable>
      <Pressable
        disabled={restoring || exporting}
        onPress={handleRestoreZip}
        style={[
          styles.restoreBtn,
          { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
          (restoring || exporting) && styles.exportBtnDisabled,
        ]}
      >
        <Upload size={16} color={theme.inkAccent} />
        <PaperText
          variant="uiBold"
          centered
          style={[styles.restoreBtnText, { color: theme.primaryInk }]}
        >
          {restoring ? 'Reading Backup...' : 'Restore Local ZIP Backup'}
        </PaperText>
      </Pressable>
      {exportStatus ? (
        <PaperText
          variant="uiSemiBold"
          style={[styles.helperText, { color: theme.primaryInk }]}
        >
          {exportStatus}
        </PaperText>
      ) : null}
    </StickyNote>
  );

  const aboutCard = (
    <StickyNote backgroundColor={theme.paperElevated} rotateDeg={0} style={styles.sectionCard}>
      <View style={styles.cardHeader}>
        <Info size={17} color={theme.inkAccent} />
        <PaperText variant="display" style={[styles.cardTitle, { color: theme.primaryInk }]}>
          About &amp; Privacy
        </PaperText>
      </View>

      <PaperText
        variant="uiRegular"
        style={[styles.helperText, { color: theme.pencilSecondary }]}
      >
        {WELLNESS_AND_OFFLINE_NOTE}
      </PaperText>

      <View style={styles.legalList}>
        <Pressable
          onPress={() => setLegalModalMode('privacy')}
          accessibilityRole="button"
          style={[
            styles.legalRow,
            { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
          ]}
        >
          <FileText size={16} color={theme.inkAccent} />
          <PaperText
            variant="uiSemiBold"
            style={[styles.legalRowLabel, { color: theme.primaryInk }]}
          >
            Privacy Policy
          </PaperText>
          <ChevronRight size={16} color={theme.pencilSecondary} />
        </Pressable>

        <Pressable
          onPress={() => setLegalModalMode('licenses')}
          accessibilityRole="button"
          style={[
            styles.legalRow,
            { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
          ]}
        >
          <Scale size={16} color={theme.inkAccent} />
          <PaperText
            variant="uiSemiBold"
            style={[styles.legalRowLabel, { color: theme.primaryInk }]}
          >
            Open-Source Licenses &amp; Credits
          </PaperText>
          <ChevronRight size={16} color={theme.pencilSecondary} />
        </Pressable>

        <Pressable
          onPress={handleContactSupport}
          accessibilityRole="button"
          style={[
            styles.legalRow,
            { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
          ]}
        >
          <Mail size={16} color={theme.inkAccent} />
          <PaperText
            variant="uiSemiBold"
            style={[styles.legalRowLabel, { color: theme.primaryInk }]}
          >
            Contact Support ({LEGAL_CONFIG.supportEmail})
          </PaperText>
          <ChevronRight size={16} color={theme.pencilSecondary} />
        </Pressable>
      </View>

      <View style={[styles.dangerDivider, { backgroundColor: theme.ruledLine }]} />

      <Pressable
        disabled={erasing}
        onPress={handleEraseAllLocalData}
        accessibilityRole="button"
        style={[
          styles.eraseBtn,
          { backgroundColor: theme.paperCanvas, borderColor: theme.burnEmber },
          erasing && styles.exportBtnDisabled,
        ]}
      >
        <Trash2 size={15} color={theme.burnEmber} />
        <PaperText
          variant="uiBold"
          centered
          style={[styles.eraseBtnText, { color: theme.burnEmber }]}
        >
          {erasing ? 'Erasing Local Data...' : 'Erase All Local Data'}
        </PaperText>
      </Pressable>

      <PaperText
        variant="uiRegular"
        centered
        style={[styles.versionCaption, { color: theme.pencilSecondary }]}
      >
        YourDay v{appVersion} · Offline Private Notebook
      </PaperText>
    </StickyNote>
  );

  return (
    <PaperBackground
      theme={theme}
      paperStyle={settings.paperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <KeyboardAvoidingView style={styles.flex} behavior="padding">
          <ScrollView
            contentContainerStyle={[styles.scroll, horizontalPad]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.headerBlock}>
              <PaperText variant="display" style={[styles.heading, { color: theme.primaryInk }]}>
                Vault &amp; Notebook
              </PaperText>
              <PaperText
                variant="uiRegular"
                style={[styles.subHeading, { color: theme.pencilSecondary }]}
              >
                100% local on your phone · No account required
              </PaperText>
            </View>

            <View
              testID={layout.isExpanded ? 'vault-two-col' : undefined}
              style={layout.isExpanded ? styles.masonryRow : styles.masonryStacked}
            >
              <View style={layout.isExpanded ? styles.masonryCol : styles.masonryColStacked}>
                {wrappedCard}
                {themeAndPaperCard}
                {timeCapsulesCard}
                {highlightsCard}
              </View>
              <View style={layout.isExpanded ? styles.masonryCol : styles.masonryColStacked}>
                {privacyCard}
                {exportCard}
                {aboutCard}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>

      <VaultLegalModal
        mode={legalModalMode}
        theme={theme}
        onClose={() => setLegalModalMode(null)}
      />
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
    paddingTop: LAYOUT.screenTopPadding,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.md,
  },
  masonryRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: SPACING.md,
  },
  masonryStacked: {
    width: '100%',
    gap: SPACING.md,
  },
  masonryCol: {
    flex: 1,
    gap: SPACING.md,
  },
  masonryColStacked: {
    width: '100%',
    gap: SPACING.md,
  },
  headerBlock: {
    gap: 2,
  },
  heading: {
    fontSize: 34,
  },
  subHeading: {
    fontSize: 12,
  },
  sectionCard: {
    gap: SPACING.sm,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  cardTitle: {
    fontSize: 24,
    flex: 1,
  },
  tileGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 0.7,
  },
  tileRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  optionTile: {
    flex: 1,
    minHeight: 70,
    borderRadius: RADIUS.sm,
    borderWidth: 1.5,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tileLabel: {
    fontSize: 12,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  actionPill: {
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  highlightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH.chipMinHeight,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingLeft: SPACING.sm,
    paddingRight: SPACING.xs,
    gap: 6,
  },
  highlightChipBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  highlightDeleteBtn: {
    padding: 4,
  },
  pillText: {
    fontSize: 12,
  },
  capsuleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH.minTarget,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.sm,
  },
  capsuleText: {
    flex: 1,
    fontSize: 13,
  },
  helperText: {
    fontSize: 12,
    lineHeight: 18,
  },
  inlineForm: {
    flexDirection: 'row',
    gap: SPACING.xs,
    alignItems: 'center',
  },
  inlineInput: {
    flex: 1,
    minHeight: TOUCH.minTarget,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    fontSize: 13,
  },
  iconBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 36,
  },
  toggleLabelWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flex: 1,
  },
  toggleLabel: {
    fontSize: 14,
  },
  settingsPill: {
    alignSelf: 'flex-start',
  },
  smallActionBtn: {
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallActionText: {
    color: '#FDFBF7',
    fontSize: 12,
  },
  lockActionsRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.comfortableTarget,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
  },
  exportBtnDisabled: {
    opacity: 0.6,
  },
  exportBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  restoreBtnText: {
    fontSize: 13,
  },
  legalList: {
    gap: SPACING.xs,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH.minTarget,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    gap: SPACING.xs,
  },
  legalRowLabel: {
    flex: 1,
    fontSize: 13,
  },
  dangerDivider: {
    height: 1,
    marginVertical: SPACING.xxs,
  },
  eraseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  eraseBtnText: {
    fontSize: 13,
  },
  versionCaption: {
    fontSize: 11,
    marginTop: 2,
  },
});
