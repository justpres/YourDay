import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { ExternalLink, Scale, ShieldCheck, X } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { PaperText, StickyNote } from '@/components/paper';
import {
  LEGAL_CONFIG,
  OPEN_SOURCE_CREDITS,
  PRIVACY_POLICY_SECTIONS,
  WELLNESS_AND_OFFLINE_NOTE,
} from '@/constants/legal';
import { useApp } from '@/context/AppContext';
import type { PaperThemeTokens } from '@/types';
import { ALL_MODAL_ORIENTATIONS, useResponsiveLayout } from '@/theme/responsive';
import { LAYOUT, RADIUS, SPACING, TOUCH } from '@/theme/tokens';

export type VaultLegalModalMode = 'privacy' | 'licenses' | null;

interface VaultLegalModalProps {
  mode: VaultLegalModalMode;
  theme: PaperThemeTokens;
  onClose: () => void;
}

export function VaultLegalModal({ mode, theme, onClose }: VaultLegalModalProps) {
  const layout = useResponsiveLayout();
  const { isLocked, isBackgroundBlurred } = useApp();
  const effectiveVisible = mode !== null && !isLocked && !isBackgroundBlurred;
  const handleOpenOnlinePolicy = async () => {
    try {
      await Linking.openURL(LEGAL_CONFIG.privacyPolicyUrl);
    } catch {
      Alert.alert(
        'Offline Preview Shown',
        `Could not open a browser right now. The full policy is also available at ${LEGAL_CONFIG.privacyPolicyUrl}`,
      );
    }
  };

  return (
    <Modal
      visible={effectiveVisible}
      animationType="slide"
      presentationStyle="pageSheet"
      supportedOrientations={[...ALL_MODAL_ORIENTATIONS]}
      onRequestClose={onClose}
    >
      <SafeAreaView
        style={[styles.safe, { backgroundColor: theme.paperCanvas }]}
        edges={['top', 'bottom', 'left', 'right']}
      >
        <View style={[styles.header, { borderBottomColor: theme.ruledLine }]}>
          <View
            style={[
              styles.headerInner,
              { maxWidth: layout.readingMaxWidth },
            ]}
          >
            <View style={styles.headerTitleWrap}>
              {mode === 'licenses' ? (
                <Scale size={18} color={theme.inkAccent} />
              ) : (
                <ShieldCheck size={18} color={theme.inkAccent} />
              )}
              <PaperText variant="display" style={[styles.headerTitle, { color: theme.primaryInk }]}>
                {mode === 'licenses' ? 'Open-Source Credits' : 'Privacy Policy'}
              </PaperText>
            </View>
            <Pressable
              onPress={onClose}
              accessibilityLabel="Close legal sheet"
              style={styles.closeBtn}
            >
              <X size={20} color={theme.primaryInk} />
            </Pressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            {
              maxWidth: layout.readingMaxWidth,
              paddingHorizontal: layout.screenMarginHorizontal,
            },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {mode === 'privacy' ? (
            <>
              <StickyNote
                backgroundColor={theme.paperElevated}
                rotateDeg={0}
                style={styles.bannerCard}
              >
                <PaperText
                  variant="uiBold"
                  style={[styles.bannerTitle, { color: theme.primaryInk }]}
                >
                  This app belongs to you, and for you only.
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  style={[styles.bodyText, { color: theme.pencilSecondary }]}
                >
                  {WELLNESS_AND_OFFLINE_NOTE}
                </PaperText>
                <PaperText
                  variant="uiRegular"
                  style={[styles.metaText, { color: theme.pencilSecondary }]}
                >
                  Effective: {LEGAL_CONFIG.policyLastUpdated} · Contact: {LEGAL_CONFIG.supportEmail}
                </PaperText>
              </StickyNote>

              {PRIVACY_POLICY_SECTIONS.map((section) => (
                <View
                  key={section.title}
                  style={[
                    styles.sectionBlock,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText
                    variant="uiBold"
                    style={[styles.sectionHeading, { color: theme.primaryInk }]}
                  >
                    {section.title}
                  </PaperText>
                  <PaperText
                    variant="uiRegular"
                    style={[styles.bodyText, { color: theme.primaryInk }]}
                  >
                    {section.body}
                  </PaperText>
                </View>
              ))}

              <Pressable
                onPress={handleOpenOnlinePolicy}
                style={[styles.onlineBtn, { backgroundColor: theme.inkAccent }]}
              >
                <ExternalLink size={16} color="#FDFBF7" />
                <PaperText variant="uiBold" style={styles.onlineBtnText}>
                  Open Online Privacy Policy
                </PaperText>
              </Pressable>
            </>
          ) : (
            <>
              <PaperText
                variant="uiRegular"
                style={[styles.bodyText, { color: theme.pencilSecondary }]}
              >
                YourDay is built with commercial-safe open-source software, fonts, and CC0 artwork.
              </PaperText>
              {OPEN_SOURCE_CREDITS.map((credit) => (
                <View
                  key={credit.name}
                  style={[
                    styles.sectionBlock,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <View style={styles.creditHeader}>
                    <PaperText
                      variant="uiBold"
                      style={[styles.sectionHeading, { color: theme.primaryInk }]}
                    >
                      {credit.name}
                    </PaperText>
                    <View
                      style={[
                        styles.licensePill,
                        { backgroundColor: theme.paperCanvas, borderColor: theme.ruledLine },
                      ]}
                    >
                      <PaperText
                        variant="uiSemiBold"
                        style={[styles.licenseText, { color: theme.inkAccent }]}
                      >
                        {credit.license}
                      </PaperText>
                    </View>
                  </View>
                  <PaperText
                    variant="uiRegular"
                    style={[styles.metaText, { color: theme.pencilSecondary }]}
                  >
                    {credit.attribution}
                  </PaperText>
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
  },
  header: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    alignSelf: 'center',
  },
  headerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    flex: 1,
  },
  headerTitle: {
    fontSize: 26,
    flex: 1,
  },
  closeBtn: {
    width: TOUCH.minTarget,
    height: TOUCH.minTarget,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    padding: SPACING.md,
    paddingBottom: LAYOUT.screenBottomPadding,
    gap: SPACING.sm,
    width: '100%',
    maxWidth: LAYOUT.maxContentWidth,
    alignSelf: 'center',
  },
  bannerCard: {
    gap: SPACING.xs,
  },
  bannerTitle: {
    fontSize: 15,
  },
  sectionBlock: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.md,
    gap: SPACING.xxs,
  },
  sectionHeading: {
    fontSize: 14,
    flexShrink: 1,
  },
  bodyText: {
    fontSize: 13,
    lineHeight: 20,
  },
  metaText: {
    fontSize: 12,
    lineHeight: 17,
  },
  creditHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.xs,
    flexWrap: 'wrap',
  },
  licensePill: {
    borderWidth: 1,
    borderRadius: RADIUS.pill,
    paddingHorizontal: SPACING.xs,
    paddingVertical: 2,
  },
  licenseText: {
    fontSize: 11,
  },
  onlineBtn: {
    minHeight: TOUCH.comfortableTarget,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    marginTop: SPACING.xs,
  },
  onlineBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
});
