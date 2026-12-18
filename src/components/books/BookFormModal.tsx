import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { X } from 'lucide-react-native';
import { NotebookGlyph, type NotebookGlyphKind } from '@/components/icons/PaperStickers';
import { PaperText } from '@/components/paper';
import { BOOK_COVER_ICONS, PAPER_STYLE_OPTIONS } from '@/constants';
import { useApp, type SaveDiaryBookInput } from '@/context/AppContext';
import { ALL_MODAL_ORIENTATIONS, useResponsiveLayout } from '@/theme/responsive';
import {
  BOOK_COVER_PALETTE,
  getBookshelfPalette,
  getBookSpineColor,
  PAPER_FONTS,
  RADIUS,
  SPACING,
  TOUCH,
} from '@/theme/tokens';
import type { BookCoverIconId, DiaryBook, PaperStyle } from '@/types';

const PAPER_PREVIEW_GLYPH: Record<PaperStyle, NotebookGlyphKind> = {
  classic_ruled: 'paper_ruled',
  dot_grid: 'paper_dots',
  blank_sketchbook: 'paper_blank',
};

interface BookFormModalProps {
  visible: boolean;
  editingBook?: DiaryBook | null;
  onClose: () => void;
  onSave: (input: SaveDiaryBookInput) => void;
}

function BookFormSheet({
  editingBook,
  onClose,
  onSave,
}: Omit<BookFormModalProps, 'visible'>) {
  const layout = useResponsiveLayout();
  const { insets } = layout;
  const { theme } = useApp();

  const [title, setTitle] = useState(editingBook?.title ?? '');
  const [description, setDescription] = useState(editingBook?.description ?? '');
  const [coverColor, setCoverColor] = useState<string>(
    editingBook?.coverColor ?? BOOK_COVER_PALETTE[0].cover,
  );
  const [coverIcon, setCoverIcon] = useState<BookCoverIconId>(editingBook?.coverIcon ?? 'book');
  const [paperStyle, setPaperStyle] = useState<PaperStyle>(
    editingBook?.paperStyle ?? 'classic_ruled',
  );

  const canSave = title.trim().length > 0;
  const spineColor = getBookSpineColor(coverColor);
  const shelf = getBookshelfPalette(theme.mode);

  const handleSubmit = () => {
    if (!canSave) {
      Alert.alert('Book title needed', 'Give your diary book a name first.');
      return;
    }
    onSave({
      id: editingBook?.id,
      title: title.trim(),
      description: description.trim(),
      coverColor,
      coverIcon,
      paperStyle,
    });
    onClose();
  };

  return (
    <KeyboardAvoidingView
      style={[
        styles.backdrop,
        { paddingLeft: insets.left, paddingRight: insets.right },
      ]}
      behavior="padding"
    >
        <Pressable style={styles.dismissArea} onPress={onClose} />
        <View
          style={[
            styles.card,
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
          <View style={styles.header}>
            <PaperText variant="display" style={[styles.title, { color: theme.primaryInk }]}>
              {editingBook ? 'Edit Diary Book' : 'Bind a New Book'}
            </PaperText>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close book editor"
              style={styles.closeBtn}
            >
              <X size={20} color={theme.pencilSecondary} />
            </Pressable>
          </View>

          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: Math.max(SPACING.lg, insets.bottom + SPACING.md) },
            ]}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {/* Live 3D Hardcover Book Preview */}
            <View style={styles.previewRow}>
              <View style={styles.previewWrap}>
                <View
                  style={[
                    styles.previewTopPages,
                    { backgroundColor: shelf.pageEdge, borderColor: shelf.pageEdgeLine },
                  ]}
                />
                <View style={styles.previewBodyRow}>
                  <View style={[styles.previewBook, { backgroundColor: coverColor }]}>
                    <View style={[styles.previewSpine, { backgroundColor: spineColor }]} />
                    <View style={styles.previewContent}>
                      <View
                        style={[
                          styles.previewPlate,
                          {
                            backgroundColor: shelf.paperPlate,
                            borderColor: shelf.paperPlateBorder,
                          },
                        ]}
                      >
                        <NotebookGlyph
                          kind={coverIcon}
                          size={20}
                          inkColor="#2B303A"
                          accentColor={coverColor}
                        />
                        <PaperText
                          variant="display"
                          centered
                          style={styles.previewTitle}
                          numberOfLines={2}
                        >
                          {title.trim() || 'My New Diary'}
                        </PaperText>
                      </View>
                    </View>
                  </View>
                  <View
                    style={[
                      styles.previewRightPages,
                      { backgroundColor: shelf.pageEdge, borderLeftColor: shelf.pageEdgeLine },
                    ]}
                  />
                </View>
              </View>
            </View>

            <PaperText variant="uiBold" style={[styles.fieldLabel, { color: theme.pencilSecondary }]}>
              BOOK TITLE
            </PaperText>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="e.g., Late Night Thoughts, Travel, 2026 Journal"
              placeholderTextColor={theme.pencilSecondary}
              maxLength={48}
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

            <PaperText variant="uiBold" style={[styles.fieldLabel, { color: theme.pencilSecondary }]}>
              SHORT DESCRIPTION (OPTIONAL)
            </PaperText>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="What kind of pages belong in this book?"
              placeholderTextColor={theme.pencilSecondary}
              maxLength={120}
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

            <PaperText variant="uiBold" style={[styles.fieldLabel, { color: theme.pencilSecondary }]}>
              COVER CLOTH COLOR
            </PaperText>
            <View style={styles.swatchRow}>
              {BOOK_COVER_PALETTE.map((swatch) => {
                const selected = coverColor.toLowerCase() === swatch.cover.toLowerCase();
                return (
                  <Pressable
                    key={swatch.id}
                    onPress={() => setCoverColor(swatch.cover)}
                    accessibilityLabel={swatch.label}
                    hitSlop={4}
                    style={[
                      styles.swatch,
                      {
                        backgroundColor: swatch.cover,
                        borderColor: selected ? theme.primaryInk : 'transparent',
                      },
                    ]}
                  />
                );
              })}
            </View>

            <PaperText variant="uiBold" style={[styles.fieldLabel, { color: theme.pencilSecondary }]}>
              COVER EMBLEM
            </PaperText>
            <View style={styles.emblemGrid}>
              {BOOK_COVER_ICONS.map((iconOpt) => {
                const active = coverIcon === iconOpt.id;
                return (
                  <Pressable
                    key={iconOpt.id}
                    onPress={() => setCoverIcon(iconOpt.id)}
                    style={[
                      styles.emblemChip,
                      {
                        backgroundColor: active ? theme.washiYellow : theme.paperElevated,
                        borderColor: active ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  >
                    <NotebookGlyph kind={iconOpt.id} size={18} inkColor={theme.primaryInk} />
                    <PaperText
                      variant="uiSemiBold"
                      style={[styles.emblemLabel, { color: theme.primaryInk }]}
                    >
                      {iconOpt.label}
                    </PaperText>
                  </Pressable>
                );
              })}
            </View>

            <PaperText variant="uiBold" style={[styles.fieldLabel, { color: theme.pencilSecondary }]}>
              INSIDE PAPER STYLE
            </PaperText>
            <View style={styles.paperRow}>
              {PAPER_STYLE_OPTIONS.map((opt) => {
                const active = paperStyle === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => setPaperStyle(opt.id)}
                    style={[
                      styles.paperTile,
                      {
                        backgroundColor: active ? theme.washiYellow : theme.paperElevated,
                        borderColor: active ? theme.inkAccent : theme.ruledLine,
                      },
                    ]}
                  >
                    <NotebookGlyph
                      kind={PAPER_PREVIEW_GLYPH[opt.id]}
                      size={22}
                      inkColor={theme.primaryInk}
                    />
                    <PaperText
                      variant="uiSemiBold"
                      centered
                      style={[styles.paperTileLabel, { color: theme.primaryInk }]}
                      numberOfLines={2}
                    >
                      {opt.shortLabel}
                    </PaperText>
                  </Pressable>
                );
              })}
            </View>

            <Pressable
              disabled={!canSave}
              onPress={handleSubmit}
              accessibilityState={{ disabled: !canSave }}
              style={[
                styles.saveBtn,
                { backgroundColor: theme.inkAccent },
                !canSave && styles.saveBtnDisabled,
              ]}
            >
              <PaperText variant="uiBold" centered style={styles.saveBtnText}>
                {editingBook ? 'Save Book Changes' : 'Create Diary Book'}
              </PaperText>
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
  );
}

export function BookFormModal({
  visible,
  editingBook,
  onClose,
  onSave,
}: BookFormModalProps) {
  const { isLocked, isBackgroundBlurred } = useApp();
  const effectiveVisible = visible && !isLocked && !isBackgroundBlurred;

  return (
    <Modal
      visible={effectiveVisible}
      animationType="slide"
      transparent
      statusBarTranslucent
      supportedOrientations={[...ALL_MODAL_ORIENTATIONS]}
      onRequestClose={onClose}
    >
      {effectiveVisible ? (
        <BookFormSheet
          key={editingBook?.id ?? 'new-book'}
          editingBook={editingBook}
          onClose={onClose}
          onSave={onSave}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  dismissArea: {
    flex: 1,
  },
  card: {
    maxHeight: '88%',
    borderTopLeftRadius: RADIUS.lg,
    borderTopRightRadius: RADIUS.lg,
    borderTopWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingTop: SPACING.md,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  title: {
    fontSize: 28,
    flex: 1,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: SPACING.sm,
  },
  previewRow: {
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  previewWrap: {
    width: 132,
  },
  previewTopPages: {
    height: 6,
    marginLeft: 12,
    marginRight: 3,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 4,
    borderWidth: 0.8,
    borderBottomWidth: 0,
  },
  previewBodyRow: {
    flexDirection: 'row',
    height: 158,
    shadowColor: '#000',
    shadowOffset: { width: 2, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  previewBook: {
    flex: 1,
    borderTopLeftRadius: 3,
    borderBottomLeftRadius: 3,
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  previewSpine: {
    width: 15,
    alignSelf: 'stretch',
  },
  previewContent: {
    flex: 1,
    padding: SPACING.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewPlate: {
    width: '100%',
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: SPACING.xs,
    paddingVertical: SPACING.sm,
    alignItems: 'center',
    gap: 4,
  },
  previewTitle: {
    fontSize: 19,
    color: '#2B303A',
  },
  previewRightPages: {
    width: 5,
    marginVertical: 4,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
    borderLeftWidth: 1,
  },
  fieldLabel: {
    fontSize: 11,
    letterSpacing: 0.6,
    marginTop: SPACING.xxs,
  },
  input: {
    minHeight: TOUCH.minTarget,
    borderWidth: 1,
    borderRadius: RADIUS.sm,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.sm,
    fontSize: 14,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  swatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2.5,
  },
  emblemGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
  },
  emblemChip: {
    minHeight: TOUCH.chipMinHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  emblemLabel: {
    fontSize: 12,
  },
  paperRow: {
    flexDirection: 'row',
    gap: SPACING.xs,
  },
  paperTile: {
    flex: 1,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.xs,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1.5,
  },
  paperTileLabel: {
    fontSize: 11,
  },
  saveBtn: {
    minHeight: TOUCH.comfortableTarget,
    marginTop: SPACING.xs,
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
