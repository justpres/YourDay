import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Dices, Plus, Trash2, X } from 'lucide-react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { PaperBackground, StickyNote } from '@/components/paper';
import { LANGUAGE_VIBES, SQUAD_VIBES } from '@/constants';
import { useApp } from '@/context/AppContext';
import { BotAvatar } from '@/squad/BotAvatar';
import { PAPER_FONTS } from '@/theme/tokens';
import type { DiceBearStyleId, LanguageVibe, SquadBot, SquadVibe } from '@/types';

const AVATAR_STYLES: { id: DiceBearStyleId; label: string }[] = [
  { id: 'notionists', label: 'Notionists' },
  { id: 'open-peeps', label: 'Open Peeps' },
  { id: 'lorelei', label: 'Lorelei' },
  { id: 'thumbs', label: 'Thumbs' },
];

const BG_SWATCHES = ['#FCE38A', '#D9F2D0', '#FADADD', '#D6ECFA', '#EDE4F3'];

export default function SquadScreen() {
  const insets = useSafeAreaInsets();
  const { theme, settings, squadBots, saveBot, removeBot } = useApp();
  const [modalOpen, setModalOpen] = useState(false);

  const [newName, setNewName] = useState('');
  const [newBio, setNewBio] = useState('');
  const [newStyle, setNewStyle] = useState<DiceBearStyleId>('notionists');
  const [newSeed, setNewSeed] = useState(() => `buddy-${Math.floor(Math.random() * 9999)}`);
  const [newBg, setNewBg] = useState('#FCE38A');
  const [newLang, setNewLang] = useState<LanguageVibe>('soft_english');
  const [newVibe, setNewVibe] = useState<SquadVibe>('quiet_comfort');

  const contentLeftPad = settings.paperStyle === 'classic_ruled' ? 44 : 20;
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

  const handleCreateCompanion = () => {
    const trimmed = newName.trim();
    if (!trimmed) {
      Alert.alert('Buddy name needed', 'Give your sketched buddy a name first.');
      return;
    }
    const customBot: SquadBot = {
      id: `bot-custom-${Date.now()}`,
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
      sortOrder: squadBots.length,
    };
    saveBot(customBot);
    setNewName('');
    setNewBio('');
    setNewSeed(`buddy-${Math.floor(Math.random() * 9999)}`);
    setModalOpen(false);
  };

  return (
    <PaperBackground theme={theme} paperStyle={settings.paperStyle}>
      <SafeAreaView style={styles.safe} edges={['top']}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingLeft: contentLeftPad }]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerRow}>
            <View style={styles.headerTextCol}>
              <Text
                style={[
                  styles.heading,
                  { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                ]}
              >
                Your Private Squad
              </Text>
              <Text
                style={[
                  styles.subHeading,
                  { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                ]}
              >
                100% offline companions · CC0 hand-drawn ink avatars
              </Text>
            </View>
            <Pressable
              onPress={() => setModalOpen(true)}
              style={[styles.newBtn, { backgroundColor: theme.inkAccent }]}
            >
              <Plus size={16} color="#FDFBF7" />
              <Text style={[styles.newBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>Add</Text>
            </Pressable>
          </View>

          <View style={styles.list}>
            {squadBots.map((bot, idx) => {
              const langMeta = LANGUAGE_VIBES.find((l) => l.id === bot.languageVibe);
              const vibeMeta = SQUAD_VIBES.find((v) => v.id === bot.vibeAffinity);
              return (
                <StickyNote
                  key={bot.id}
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
                        <Text
                          style={[
                            styles.botName,
                            { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                          ]}
                        >
                          {bot.name}
                        </Text>
                        {bot.isCustom ? (
                          <Pressable
                            onPress={() => handleConfirmRemoveBot(bot)}
                            hitSlop={8}
                            style={styles.deleteBtn}
                          >
                            <Trash2 size={14} color={theme.burnEmber} />
                          </Pressable>
                        ) : null}
                      </View>
                      <Text
                        style={[
                          styles.botBio,
                          { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiRegular },
                        ]}
                      >
                        {bot.bio}
                      </Text>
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
                      style={[styles.chip, { backgroundColor: theme.washiYellow }]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                        ]}
                      >
                        Tone: {langMeta?.label ?? bot.languageVibe} ↻
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() => handleCycleStyle(bot)}
                      style={[styles.chip, { backgroundColor: theme.washiSky }]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                        ]}
                      >
                        Ink: {bot.avatarStyle} ↻
                      </Text>
                    </Pressable>
                    {vibeMeta ? (
                      <View style={[styles.chip, { backgroundColor: theme.washiSage }]}>
                        <Text
                          style={[
                            styles.chipText,
                            { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiRegular },
                          ]}
                        >
                          {vibeMeta.emoji} {vibeMeta.label}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </StickyNote>
              );
            })}
          </View>
        </ScrollView>

        {/* Custom Companion Creator Modal */}
        <Modal
          visible={modalOpen}
          animationType="slide"
          transparent
          statusBarTranslucent
          onRequestClose={() => setModalOpen(false)}
        >
          <KeyboardAvoidingView style={styles.modalBackdrop} behavior="padding">
            <Pressable style={styles.backdropDismiss} onPress={() => setModalOpen(false)} />
            <View
              style={[
                styles.modalCard,
                { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text
                  style={[
                    styles.modalTitle,
                    { color: theme.primaryInk, fontFamily: PAPER_FONTS.displayHand },
                  ]}
                >
                  Sketch a New Buddy
                </Text>
                <Pressable onPress={() => setModalOpen(false)} hitSlop={10}>
                  <X size={20} color={theme.pencilSecondary} />
                </Pressable>
              </View>

              <ScrollView
                contentContainerStyle={[
                  styles.modalBody,
                  { paddingBottom: Math.max(24, insets.bottom + 16) },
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
                    <Text
                      style={[
                        styles.rerollText,
                        { color: theme.primaryInk, fontFamily: PAPER_FONTS.uiSemiBold },
                      ]}
                    >
                      Reroll Sketch
                    </Text>
                  </Pressable>
                </View>

                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  ART STYLE (CC0 PUBLIC DOMAIN)
                </Text>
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
                          borderColor: theme.ruledLine,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color: newStyle === st.id ? '#FDFBF7' : theme.primaryInk,
                            fontFamily: PAPER_FONTS.uiSemiBold,
                          },
                        ]}
                      >
                        {st.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.swatchRow}>
                  {BG_SWATCHES.map((hex) => (
                    <Pressable
                      key={hex}
                      onPress={() => setNewBg(hex)}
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

                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  LANGUAGE TONE
                </Text>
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
                          borderColor: theme.ruledLine,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color: newLang === lv.id ? '#FDFBF7' : theme.primaryInk,
                            fontFamily: PAPER_FONTS.uiSemiBold,
                          },
                        ]}
                      >
                        {lv.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text
                  style={[
                    styles.fieldLabel,
                    { color: theme.pencilSecondary, fontFamily: PAPER_FONTS.uiBold },
                  ]}
                >
                  FAVORITE VIBE
                </Text>
                <View style={styles.optionWrap}>
                  {SQUAD_VIBES.filter((v) => v.id !== 'silent_presence').map((v) => (
                    <Pressable
                      key={v.id}
                      onPress={() => setNewVibe(v.id)}
                      style={[
                        styles.pill,
                        {
                          backgroundColor:
                            newVibe === v.id ? theme.inkAccent : theme.paperElevated,
                          borderColor: theme.ruledLine,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color: newVibe === v.id ? '#FDFBF7' : theme.primaryInk,
                            fontFamily: PAPER_FONTS.uiSemiBold,
                          },
                        ]}
                      >
                        {v.emoji} {v.label}
                      </Text>
                    </Pressable>
                  ))}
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
                  <Text style={[styles.saveBtnText, { fontFamily: PAPER_FONTS.uiBold }]}>
                    Add to My Squad
                  </Text>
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
    paddingLeft: 44,
    paddingRight: 20,
    paddingTop: 10,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTextCol: {
    flex: 1,
    marginRight: 10,
  },
  heading: {
    fontSize: 34,
    lineHeight: 42,
  },
  subHeading: {
    fontSize: 12,
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  newBtnText: {
    color: '#FDFBF7',
    fontSize: 13,
  },
  list: {
    gap: 14,
  },
  botCard: {
    gap: 10,
  },
  botTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  botInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  botName: {
    fontSize: 25,
    lineHeight: 32,
  },
  deleteBtn: {
    padding: 4,
  },
  botBio: {
    fontSize: 12,
    lineHeight: 17,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  chipText: {
    fontSize: 11,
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
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 28,
  },
  modalBody: {
    gap: 12,
    paddingBottom: 24,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  rerollBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  rerollText: {
    fontSize: 13,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginTop: 4,
  },
  optionWrap: {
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
  swatchRow: {
    flexDirection: 'row',
    gap: 10,
  },
  swatch: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  saveBtn: {
    marginTop: 8,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  saveBtnDisabled: {
    opacity: 0.45,
  },
  saveBtnText: {
    color: '#FDFBF7',
    fontSize: 15,
  },
});
