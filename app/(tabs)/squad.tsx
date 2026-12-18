import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { Dices, Plus, RefreshCw, Trash2, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { VibeSticker } from '@/components/icons/PaperStickers';
import { PaperBackground, PaperText, StickyNote } from '@/components/paper';
import { LANGUAGE_VIBES, SQUAD_VIBES } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { ALL_MODAL_ORIENTATIONS, useResponsiveLayout } from '@/theme/responsive';
import {
  getScreenHorizontalPadding,
  LAYOUT,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import type { DiceBearStyleId, LanguageVibe, SquadBot, SquadVibe } from '@/types';

const AVATAR_STYLES: { id: DiceBearStyleId; label: string }[] = [
  { id: 'notionists', label: 'Notionists' },
  { id: 'open-peeps', label: 'Open Peeps' },
  { id: 'lorelei', label: 'Lorelei' },
  { id: 'thumbs', label: 'Thumbs' },
];

const BG_SWATCHES = ['#FCE38A', '#D9F2D0', '#FADADD', '#D6ECFA', '#EDE4F3'];

export default function SquadScreen() {
  const layout = useResponsiveLayout();
  const { insets } = layout;
  const {
    theme,
    settings,
    squadBots,
    isLocked,
    isBackgroundBlurred,
    saveBot,
    removeBot,
  } = useApp();
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newStyle, setNewStyle] = useState<DiceBearStyleId>('notionists');
  const [newSeed, setNewSeed] = useState(() => `buddy-${Math.floor(Math.random() * 9999)}`);
  const [newBg, setNewBg] = useState('#FCE38A');
  const [newLang, setNewLang] = useState<LanguageVibe>('soft_english');
  const [newVibe, setNewVibe] = useState<SquadVibe>('quiet_comfort');

  const horizontalPad = getScreenHorizontalPadding(settings.paperStyle, {
    maxWidth: layout.contentMaxWidth,
    horizontalMargin: layout.screenMarginHorizontal,
  });
  const isTwoCol = layout.cardColumns === 2;
  const canCreate = newName.trim().length > 0;

  const handleConfirmRemoveBot = (bot: SquadBot) => {
    Alert.alert(
      `Remove ${bot.name}?`,
      'This custom squad buddy will be removed from your notebook.',
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => removeBot(bot.id),
        },
      ],
    );
  };

  const handleCycleLanguage = (bot: SquadBot) => {
    const order: LanguageVibe[] = ['soft_english', 'taglish', 'minimalist'];
    const next = order[(order.indexOf(bot.languageVibe) + 1) % order.length];
    saveBot({ ...bot, languageVibe: next });
  };

  const handleCycleStyle = (bot: SquadBot) => {
    const order: DiceBearStyleId[] = ['notionists', 'open-peeps', 'lorelei', 'thumbs'];
    const next = order[(order.indexOf(bot.avatarStyle) + 1) % order.length];
    saveBot({ ...bot, avatarStyle: next });
  };

  const handleCycleVibe = (bot: SquadBot) => {
    const order: SquadVibe[] = ['hype_squad', 'quiet_comfort', 'playful_besties'];
    const currentIdx = order.indexOf(bot.vibeAffinity);
    const next = order[(currentIdx >= 0 ? currentIdx + 1 : 0) % order.length];
    saveBot({ ...bot, vibeAffinity: next });
  };

  const handleCreateCompanion = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      Alert.alert('Buddy name needed', 'Give your sketched buddy a name first.');
      return;
    }
    const maxSortOrder = squadBots.reduce((max, b) => Math.max(max, b.sortOrder), -1);
    const customBot: SquadBot = {
      id: `bot-custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: trimmed,
      bio: newBio.trim() || 'Custom sketched buddy cheering quietly from the margins.',
      avatarStyle: newStyle,
      avatarSeed: newSeed,
      avatarBgColor: newBg,
      isActive: true,
      isCustom: true,
      languageVibe: newLang,
      delayRangeSec: [12, 42],
      activeWindowHours: null,
      favoriteTags: ['cozy', 'coffee'],
      emojiWeights: { '💛': 4, '✨': 3, '🤍': 4, '🌿': 2 },
      vibeAffinity: newVibe,
      sortOrder: maxSortOrder + 1,
    };
    saveBot(customBot);
    setNewName('');
    setNewBio('');
    setNewSeed(`buddy-${Math.floor(Math.random() * 9999)}`);
    setModalOpen(false);
  };

  return (
    <PaperBackground
      theme={theme}
      paperStyle={settings.paperStyle}
      canvasMaxWidth={layout.contentMaxWidth}
    >
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={[styles.scroll, horizontalPad]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <PaperText variant="display" style={[styles.heading, { color: theme.primaryInk }]}>
                Your Private Squad
              </PaperText>
            </View>
            <Pressable
              onPress={() => setModalOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Add custom squad buddy"
              style={[styles.newBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Plus size={16} color="#FDFBF7" />
              <PaperText variant="uiBold" style={styles.newBtnText}>
                Add
              </PaperText>
            </Pressable>
          </View>

          <View style={[styles.list, isTwoCol && styles.listGrid]}>
            {squadBots.map((bot, idx) => {
              const langMeta = LANGUAGE_VIBES.find((l) => l.id === bot.languageVibe);
              const vibeMeta = SQUAD_VIBES.find((v) => v.id === bot.vibeAffinity);
              return (
                <View key={bot.id} style={isTwoCol ? styles.listGridItem : undefined}>
                  <StickyNote
                    backgroundColor={theme.polaroidFrame}
                    rotateDeg={idx % 2 === 0 ? -0.4 : 0.4}
                    style={styles.botCard}
                  >
                  <View style={styles.botTop}>
                    <BotAvatar
                      styleId={bot.avatarStyle}
                      seed={bot.avatarSeed}
                      label={bot.name}
                      bgColor={bot.avatarBgColor}
                      size={54}
                      borderColor={theme.ruledLine}
                    />
                    <View style={styles.botInfo}>
                      <View style={styles.nameRow}>
                        <PaperText
                          variant="display"
                          style={[styles.botName, { color: theme.primaryInk }]}
                        >
                          {bot.name}
                        </PaperText>
                        {bot.isCustom ? (
                          <Pressable
                            onPress={() => handleConfirmRemoveBot(bot)}
                            hitSlop={8}
                            accessibilityLabel={`Remove ${bot.name}`}
                            style={styles.deleteBtn}
                          >
                            <Trash2 size={15} color={theme.burnEmber} />
                          </Pressable>
                        ) : null}
                      </View>
                      <PaperText
                        variant="uiRegular"
                        style={[styles.botBio, { color: theme.pencilSecondary }]}
                      >
                        {bot.bio}
                      </PaperText>
                    </View>
                    <Switch
                      value={bot.isActive}
                      onValueChange={(val) => saveBot({ ...bot, isActive: val })}
                      trackColor={{ false: theme.ruledLine, true: theme.inkAccent }}
                      thumbColor="#FDFBF7"
                    />
                  </View>

                  <View style={styles.chipRow}>
                    <Pressable
                      onPress={() => handleCycleLanguage(bot)}
                      hitSlop={4}
                      style={[styles.chip, { backgroundColor: theme.washiYellow }]}
                    >
                      <PaperText
                        variant="uiSemiBold"
                        style={[styles.chipText, { color: theme.primaryInk }]}
                      >
                        Tone: {langMeta?.label ?? bot.languageVibe}
                      </PaperText>
                      <RefreshCw size={11} color={theme.pencilSecondary} />
                    </Pressable>
                    <Pressable
                      onPress={() => handleCycleStyle(bot)}
                      hitSlop={4}
                      style={[styles.chip, { backgroundColor: theme.washiSky }]}
                    >
                      <PaperText
                        variant="uiSemiBold"
                        style={[styles.chipText, { color: theme.primaryInk }]}
                      >
                        Ink: {bot.avatarStyle}
                      </PaperText>
                      <RefreshCw size={11} color={theme.pencilSecondary} />
                    </Pressable>
                    {vibeMeta ? (
                      <Pressable
                        onPress={() => handleCycleVibe(bot)}
                        hitSlop={4}
                        style={[styles.chip, { backgroundColor: theme.washiSage }]}
                      >
                        <VibeSticker
                          vibeId={vibeMeta.id}
                          size={15}
                          inkColor={theme.primaryInk}
                        />
                        <PaperText
                          variant="uiSemiBold"
                          style={[styles.chipText, { color: theme.primaryInk }]}
                        >
                          {vibeMeta.label}
                        </PaperText>
                        <RefreshCw size={11} color={theme.pencilSecondary} />
                      </Pressable>
                    ) : null}
                  </View>
                  </StickyNote>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* Custom Companion Creator Modal */}
        <Modal
          visible={modalOpen && !isLocked && !isBackgroundBlurred}
          animationType="slide"
          transparent
          statusBarTranslucent
          supportedOrientations={[...ALL_MODAL_ORIENTATIONS]}
          onRequestClose={() => setModalOpen(false)}
        >
          <KeyboardAvoidingView
            style={[
              styles.modalBackdrop,
              { paddingLeft: insets.left, paddingRight: insets.right },
            ]}
            behavior="padding"
          >
            <Pressable style={styles.backdropDismiss} onPress={() => setModalOpen(false)} />
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: theme.paperCanvas,
                  borderColor: theme.ruledLine,
                  maxHeight: layout.isShortHeight ? '92%' : '82%',
                },
                layout.modalMaxWidth
                  ? {
                      maxWidth: layout.modalMaxWidth,
                      width: '100%',
                      alignSelf: 'center',
                      borderLeftWidth: 1,
                      borderRightWidth: 1,
                    }
                  : null,
              ]}
            >
              <View style={styles.modalHeader}>
                <PaperText
                  variant="display"
                  style={[styles.modalTitle, { color: theme.primaryInk }]}
                >
                  Sketch a New Buddy
                </PaperText>
                <Pressable
                  onPress={() => setModalOpen(false)}
                  hitSlop={10}
                  accessibilityLabel="Close buddy creator"
                  style={styles.closeBtn}
                >
                  <X size={20} color={theme.pencilSecondary} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={[
                  styles.modalBody,
                  { paddingBottom: Math.max(SPACING.lg, insets.bottom + SPACING.md) },
                ]}
                keyboardShouldPersistTaps="handled"
              >
                <View style={styles.previewRow}>
                  <BotAvatar
                    styleId={newStyle}
                    seed={newSeed}
                    label={newName.trim() || newSeed}
                    bgColor={newBg}
                    size={76}
                    borderColor={theme.ruledLine}
                  />
                  <Pressable
                    onPress={() => setNewSeed(`buddy-${Math.floor(Math.random() * 99999)}`)}
                    style={[
                      styles.rerollBtn,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    <Dices size={16} color={theme.inkAccent} />
                    <PaperText
                      variant="uiSemiBold"
                      style={[styles.rerollText, { color: theme.primaryInk }]}
                    >
                      Reroll Sketch
                    </PaperText>
                  </Pressable>
                </View>

                <PaperText
                  variant="uiBold"
                  style={[styles.fieldLabel, { color: theme.pencilSecondary }]}
                >
                  ART STYLE (CC0 PUBLIC DOMAIN)
                </PaperText>
                <View style={styles.optionWrap}>
                  {AVATAR_STYLES.map((st) => (
                    <Pressable
                      key={st.id}
                      onPress={() => setNewStyle(st.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor:
                            newStyle === st.id ? theme.inkAccent : theme.paperElevated,
                          borderColor: newStyle === st.id ? theme.inkAccent : theme.ruledLine,
                        },
                      ]}
                    >
                      <PaperText
                        variant="uiSemiBold"
                        style={[
                          styles.pillText,
                          { color: newStyle === st.id ? '#FDFBF7' : theme.primaryInk },
                        ]}
                      >
                        {st.label}
                      </PaperText>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.swatchRow}>
                  {BG_SWATCHES.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setNewBg(hex)}
                      accessibilityLabel={`Choose background color ${hex}`}
                      style={[
                        styles.swatch,
                        {
                          backgroundColor: hex,
                          borderColor: newBg === hex ? theme.primaryInk : 'transparent',
                        },
                      ]}
                    />
                  ))}
                </View>

                <TextInput
                  value={newName}
                  onChangeText={setNewName}
                  placeholder="Buddy name (e.g., Mochi, Tita Bell, Owl)"
                  placeholderTextColor={theme.pencilSecondary}
                  style={[
                    styles.input,
                    {
                      color: theme.primaryInk,
                      backgroundColor: theme.paperElevated,
                      borderColor: theme.ruledLine,
                      fontFamily: PAPER_FONTS.uiRegular,
                    },
                  ]}
                />

                <TextInput
                  value={newBio}
                  onChangeText={setNewBio}
                  placeholder="Short personality note..."
                  placeholderTextColor={theme.pencilSecondary}
                  style={[
                    styles.input,
                    {
                      color: theme.primaryInk,
                      backgroundColor: theme.paperElevated,
                      borderColor: theme.ruledLine,
                      fontFamily: PAPER_FONTS.uiRegular,
                    },
                  ]}
                />

                <PaperText
                  variant="uiBold"
                  style={[styles.fieldLabel, { color: theme.pencilSecondary }]}
                >
                  LANGUAGE TONE
                </PaperText>
                <View style={styles.optionWrap}>
                  {LANGUAGE_VIBES.map((lv) => (
                    <Pressable
                      key={lv.id}
                      onPress={() => setNewLang(lv.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor:
                            newLang === lv.id ? theme.inkAccent : theme.paperElevated,
                          borderColor: newLang === lv.id ? theme.inkAccent : theme.ruledLine,
                        },
                      ]}
                    >
                      <PaperText
                        variant="uiSemiBold"
                        style={[
                          styles.pillText,
                          { color: newLang === lv.id ? '#FDFBF7' : theme.primaryInk },
                        ]}
                      >
                        {lv.label}
                      </PaperText>
                    </Pressable>
                  ))}
                </View>

                <PaperText
                  variant="uiBold"
                  style={[styles.fieldLabel, { color: theme.pencilSecondary }]}
                >
                  FAVORITE VIBE
                </PaperText>
                <View style={styles.optionWrap}>
                  {SQUAD_VIBES.filter((v) => v.id !== 'silent_presence').map((v) => {
                    const active = newVibe === v.id;
                    return (
                      <Pressable
                        key={v.id}
                        onPress={() => setNewVibe(v.id)}
                        style={[
                          styles.pill,
                          {
                            backgroundColor: active ? theme.inkAccent : theme.paperElevated,
                            borderColor: active ? theme.inkAccent : theme.ruledLine,
                          },
                        ]}
                      >
                        <VibeSticker
                          vibeId={v.id}
                          size={15}
                          inkColor={active ? '#FDFBF7' : theme.primaryInk}
                        />
                        <PaperText
                          variant="uiSemiBold"
                          style={[
                            styles.pillText,
                            { color: active ? '#FDFBF7' : theme.primaryInk },
                          ]}
                        >
                          {v.label}
                        </PaperText>
                      </Pressable>
                    );
                  })}
                </View>

                <Pressable
                  disabled={!canCreate}
                  onPress={handleCreateCompanion}
                  accessibilityState={{ disabled: !canCreate }}
                  style={[
                    styles.saveBtn,
                    { backgroundColor: theme.inkAccent },
                    !canCreate && styles.saveBtnDisabled,
                  ]}
                >
                  <PaperText variant="uiBold" centered style={styles.saveBtnText}>
                    Add to My Squad
                  </PaperText>
                </Pressable>
              </ScrollView>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </SafeAreaView>
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  scroll: {
    paddingTop: LAYOUT.screenTopPadding,
    paddingBottom: LAYOUT.screenBottomPadding,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.md,
  },
  headerTextCol: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  heading: {
    fontSize: 34,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: TOUCH.minTarget,
    gap: 5,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.pill,
  },
  newBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  list: {
    gap: SPACING.md,
  },
  listGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.md,
  },
  listGridItem: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '49.2%',
    minWidth: 240,
  },
  botCard: {
    gap: SPACING.sm,
  },
  botTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  botInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  botName: {
    fontSize: 25,
  },
  deleteBtn: {
    minWidth: 32,
    minHeight: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botBio: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: TOUCH.chipMinHeight,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.sm,
  },
  chipText: {
    fontSize: 12,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  backdropDismiss: {
    flex: 1,
  },
  modalCard: {
    maxHeight: '85%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    padding: SPACING.md,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  modalTitle: {
    fontSize: 28,
    flex: 1,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBody: {
    gap: SPACING.sm,
    paddingBottom: SPACING.lg,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  rerollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TOUCH.minTarget,
    gap: 6,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
  },
  rerollText: {
    fontSize: 13,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginTop: SPACING.xxs,
  },
  optionWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: TOUCH.chipMinHeight,
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  pillText: {
    fontSize: 12,
  },
  swatchRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  input: {
    minHeight: TOUCH.minTarget,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: SPACING.xs,
    minHeight: TOUCH.comfortableTarget,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: '#FDFBF7',
    fontSize: 15,
  },
});
