import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { format } from 'date-fns';
import {
  Bell,
  Check,
  Clock,
  FileText,
  Lock,
  Share2,
  Sparkles,
} from 'lucide-react-native';
import { MoodSticker, NotebookGlyph } from '@/components/icons/PaperStickers';
import { PaperText, PolaroidCard, StickyNote } from '@/components/paper';
import { BotAvatar } from '@/squad/BotAvatar';
import { storagePaths } from '@/storage/paths';
import { RADIUS, SPACING, TOUCH } from '@/theme/tokens';
import type {
  NotificationPermissionStatus,
  PaperThemeTokens,
  WrappedReport,
} from '@/types';
import { TIME_BUCKET_LABELS } from '@/wrapped/wrappedEngine';

export type WrappedSlideId =
  | 'cover'
  | 'volume'
  | 'mood'
  | 'era'
  | 'rhythm'
  | 'photos'
  | 'buddy'
  | 'keepsake';

export function buildWrappedSlideIds(report: WrappedReport): WrappedSlideId[] {
  if (!report.hasContent) return [];
  const slides: WrappedSlideId[] = ['cover', 'volume'];
  if (report.moodPalette.length > 0) {
    slides.push('mood');
  }
  slides.push('era', 'rhythm');
  if (report.featuredPhotos.length > 0) {
    slides.push('photos');
  }
  if (report.topSquadBuddy) {
    slides.push('buddy');
  }
  slides.push('keepsake');
  return slides;
}

export interface WrappedSlideCardProps {
  slideId: WrappedSlideId;
  report: WrappedReport;
  theme: PaperThemeTokens;
  prevTapThresholdX: number;
  isCompact: boolean;
  isShortHeight: boolean;
  wrappedAlertsEnabled: boolean;
  notificationPermission: NotificationPermissionStatus;
  sharingBusy: boolean;
  shareNotice: string;
  onPrev: () => void;
  onNext: () => void;
  onHoldStart: () => void;
  onHoldEnd: () => void;
  onShareVibeCard: () => void;
  onShareTextSummary: () => void;
  onEnableWrappedAlerts: () => void;
  onOpenNotificationSettings: () => void;
  onDone: () => void;
}

const LONG_PRESS_PAUSE_MS = 180;

export function WrappedSlideCard({
  slideId,
  report,
  theme,
  prevTapThresholdX,
  isCompact,
  isShortHeight,
  wrappedAlertsEnabled,
  notificationPermission,
  sharingBusy,
  shareNotice,
  onPrev,
  onNext,
  onHoldStart,
  onHoldEnd,
  onShareVibeCard,
  onShareTextSummary,
  onEnableWrappedAlerts,
  onOpenNotificationSettings,
  onDone,
}: WrappedSlideCardProps) {
  const eraAccent = theme[report.chapterEra.accentKey];
  const displayScale = isCompact || isShortHeight ? 0.85 : 1;

  const wrapInteractiveSlideBody = (content: React.ReactNode, centered: boolean) => (
    <ScrollView
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
      contentContainerStyle={centered ? styles.centeredSlideContent : styles.slideScrollContent}
    >
      <Pressable
        testID="wrapped-slide-tap-body"
        delayLongPress={LONG_PRESS_PAUSE_MS}
        onPress={(e) => {
          if (e.nativeEvent.pageX < prevTapThresholdX) {
            onPrev();
          } else {
            onNext();
          }
        }}
        onLongPress={onHoldStart}
        onPressOut={onHoldEnd}
        style={centered ? styles.centeredTapWrap : styles.scrollTapWrap}
      >
        {content}
      </Pressable>
    </ScrollView>
  );

  switch (slideId) {
    case 'cover':
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiYellow}
          showTape
          rotateDeg={-0.6}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <View style={[styles.badgeCircle, { backgroundColor: eraAccent }]}>
                <NotebookGlyph
                  kind="sparkle"
                  size={isCompact ? 28 : 34}
                  inkColor={theme.primaryInk}
                  accentColor={theme.polaroidFrame}
                />
              </View>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.inkAccent }]}
              >
                {report.period.kind === 'year' ? 'YOURYEAR WRAPPED' : 'YOURMONTH WRAPPED'}
              </PaperText>
              <PaperText
                variant="display"
                centered
                style={[
                  styles.heroTitle,
                  { fontSize: Math.round(42 * displayScale), color: theme.primaryInk },
                ]}
              >
                {report.period.label}
              </PaperText>
              <View style={[styles.eraStamp, { backgroundColor: eraAccent }]}>
                <PaperText
                  variant="uiBold"
                  centered
                  style={[styles.eraStampText, { color: theme.primaryInk }]}
                >
                  {report.chapterEra.title}
                </PaperText>
              </View>
              <PaperText
                variant="hand"
                centered
                style={[styles.bodyHand, { color: theme.pencilSecondary }]}
              >
                A quiet, 100% offline look back at the pages you kept for yourself.
              </PaperText>
            </>,
            true,
          )}
        </StickyNote>
      );

    case 'volume':
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiSage}
          showTape
          rotateDeg={0.5}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.inkAccent }]}
              >
                PAGES KEPT
              </PaperText>
              <PaperText
                variant="display"
                centered
                style={[
                  styles.bigNumber,
                  { fontSize: Math.round(56 * displayScale), color: theme.primaryInk },
                ]}
              >
                {report.totalPages}
              </PaperText>
              <PaperText
                variant="hand"
                centered
                style={[styles.subtitleHand, { color: theme.pencilSecondary }]}
              >
                {report.totalPages === 1 ? 'private page tucked away' : 'private pages tucked away'} in{' '}
                {report.period.label}
              </PaperText>

              <View style={styles.metricGrid}>
                <View
                  style={[
                    styles.metricTile,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText variant="display" centered style={[styles.metricNum, { color: theme.primaryInk }]}>
                    {report.totalMoments}
                  </PaperText>
                  <PaperText variant="uiSemiBold" centered style={[styles.metricLbl, { color: theme.pencilSecondary }]}>
                    MyDay Moments
                  </PaperText>
                </View>
                <View
                  style={[
                    styles.metricTile,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText variant="display" centered style={[styles.metricNum, { color: theme.primaryInk }]}>
                    {report.totalDiaryEntries}
                  </PaperText>
                  <PaperText variant="uiSemiBold" centered style={[styles.metricLbl, { color: theme.pencilSecondary }]}>
                    Diary Pages
                  </PaperText>
                </View>
                <View
                  style={[
                    styles.metricTile,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText variant="display" centered style={[styles.metricNum, { color: theme.primaryInk }]}>
                    {report.activeDaysCount}
                  </PaperText>
                  <PaperText variant="uiSemiBold" centered style={[styles.metricLbl, { color: theme.pencilSecondary }]}>
                    Active Days
                  </PaperText>
                </View>
                <View
                  style={[
                    styles.metricTile,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <PaperText variant="display" centered style={[styles.metricNum, { color: theme.primaryInk }]}>
                    {report.totalWordsWritten.toLocaleString()}
                  </PaperText>
                  <PaperText variant="uiSemiBold" centered style={[styles.metricLbl, { color: theme.pencilSecondary }]}>
                    Words Written
                  </PaperText>
                </View>
              </View>
            </>,
            false,
          )}
        </StickyNote>
      );

    case 'mood':
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiBlush}
          showTape
          rotateDeg={-0.4}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.inkAccent }]}
              >
                YOUR MOOD PALETTE
              </PaperText>
              {report.dominantMood ? (
                <View style={styles.dominantMoodBlock}>
                  <MoodSticker
                    moodId={report.dominantMood.moodId}
                    size={isCompact ? 38 : 46}
                    inkColor={theme.primaryInk}
                  />
                  <PaperText
                    variant="display"
                    centered
                    style={[
                      styles.heroTitle,
                      { fontSize: Math.round(34 * displayScale), color: theme.primaryInk },
                    ]}
                  >
                    Mostly {report.dominantMood.label}
                  </PaperText>
                </View>
              ) : null}

              <View style={styles.moodBarsWrap}>
                {report.moodPalette.slice(0, 5).map((slice) => (
                  <View key={slice.moodId} style={styles.moodBarRow}>
                    <View style={styles.moodBarHeader}>
                      <View style={styles.moodLabelLeft}>
                        <MoodSticker moodId={slice.moodId} size={18} inkColor={theme.primaryInk} />
                        <PaperText
                          variant="uiSemiBold"
                          style={[styles.moodLabel, { color: theme.primaryInk }]}
                        >
                          {slice.label}
                        </PaperText>
                      </View>
                      <PaperText
                        variant="uiRegular"
                        style={[styles.moodPct, { color: theme.pencilSecondary }]}
                      >
                        {slice.count} ({slice.percentage}%)
                      </PaperText>
                    </View>
                    <View style={[styles.barTrack, { backgroundColor: theme.ruledLine }]}>
                      <View
                        style={[
                          styles.barFill,
                          {
                            backgroundColor: slice.dotColor,
                            width: `${Math.max(8, Math.min(100, slice.percentage))}%`,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </>,
            false,
          )}
        </StickyNote>
      );

    case 'era':
      return (
        <StickyNote
          backgroundColor={eraAccent}
          tapeColor={theme.washiBlush}
          showTape
          rotateDeg={0.4}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.primaryInk }]}
              >
                CHAPTER ERA
              </PaperText>
              <PaperText
                variant="display"
                centered
                style={[
                  styles.heroTitle,
                  { fontSize: Math.round(38 * displayScale), color: theme.primaryInk },
                ]}
              >
                {report.chapterEra.title}
              </PaperText>
              <PaperText
                variant="hand"
                centered
                style={[styles.bodyHand, { color: theme.primaryInk }]}
              >
                {report.chapterEra.subtitle}
              </PaperText>

              {report.topTags.length > 0 ? (
                <View style={styles.tagsSection}>
                  <PaperText
                    variant="uiBold"
                    centered
                    style={[styles.subLabel, { color: theme.primaryInk }]}
                  >
                    TOP MARGIN TAGS
                  </PaperText>
                  <View style={styles.tagChipsWrap}>
                    {report.topTags.map((tagObj) => (
                      <View
                        key={tagObj.tag}
                        style={[
                          styles.tagPill,
                          { backgroundColor: theme.polaroidFrame, borderColor: theme.ruledLine },
                        ]}
                      >
                        <PaperText
                          variant="uiBold"
                          style={[styles.tagPillText, { color: theme.primaryInk }]}
                        >
                          #{tagObj.tag}
                        </PaperText>
                        <PaperText
                          variant="uiRegular"
                          style={[styles.tagCountText, { color: theme.pencilSecondary }]}
                        >
                          {tagObj.count}
                        </PaperText>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}
            </>,
            true,
          )}
        </StickyNote>
      );

    case 'rhythm':
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiSky}
          showTape
          rotateDeg={-0.4}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <View style={styles.kickerRow}>
                <Clock size={14} color={theme.inkAccent} />
                <PaperText variant="uiBold" style={[styles.kicker, { color: theme.inkAccent }]}>
                  QUIET RHYTHM
                </PaperText>
              </View>

              <View style={styles.rhythmCards}>
                {report.mostActiveDayOfWeek ? (
                  <View
                    style={[
                      styles.rhythmBox,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    <PaperText variant="uiBold" style={[styles.subLabel, { color: theme.pencilSecondary }]}>
                      MOST ACTIVE DAY
                    </PaperText>
                    <PaperText variant="display" style={[styles.rhythmVal, { color: theme.primaryInk }]}>
                      {report.mostActiveDayOfWeek}
                    </PaperText>
                  </View>
                ) : null}

                {report.mostActiveTimeOfDay ? (
                  <View
                    style={[
                      styles.rhythmBox,
                      { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                    ]}
                  >
                    <PaperText variant="uiBold" style={[styles.subLabel, { color: theme.pencilSecondary }]}>
                      FAVORITE HOUR
                    </PaperText>
                    <PaperText variant="display" style={[styles.rhythmVal, { color: theme.primaryInk }]}>
                      {TIME_BUCKET_LABELS[report.mostActiveTimeOfDay]}
                    </PaperText>
                  </View>
                ) : null}

                {report.lightestDayOfWeek ? (
                  <View
                    style={[
                      styles.rhythmBox,
                      { backgroundColor: theme.washiSage, borderColor: theme.ruledLine },
                    ]}
                  >
                    <PaperText variant="uiBold" style={[styles.subLabel, { color: theme.primaryInk }]}>
                      LIGHTEST ENERGY
                    </PaperText>
                    <PaperText variant="display" style={[styles.rhythmVal, { color: theme.primaryInk }]}>
                      {report.lightestDayOfWeek}
                      {report.lightestTimeOfDay
                        ? ` · ${TIME_BUCKET_LABELS[report.lightestTimeOfDay]}`
                        : ''}
                    </PaperText>
                  </View>
                ) : null}
              </View>

              {report.period.kind === 'year' && report.monthlyActivity.length === 12 ? (
                <View
                  testID="wrapped-yearly-chart"
                  style={[
                    styles.yearChartBox,
                    { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  ]}
                >
                  <View style={styles.yearChartHeader}>
                    <PaperText
                      variant="uiBold"
                      style={[styles.subLabel, { color: theme.pencilSecondary }]}
                    >
                      12-MONTH SPARKLINE
                    </PaperText>
                    {report.peakMonthName ? (
                      <PaperText
                        variant="uiBold"
                        style={[styles.peakBadge, { color: theme.inkAccent }]}
                      >
                        Peak: {report.peakMonthName}
                      </PaperText>
                    ) : null}
                  </View>
                  <View style={styles.sparklineRow}>
                    {report.monthlyActivity.map((bar) => {
                      const barHeight = bar.count > 0 ? Math.max(10, Math.round(bar.ratio * 64)) : 4;
                      return (
                        <View key={bar.monthIndex0} style={styles.sparkCol}>
                          <View style={styles.sparkTrack}>
                            <View
                              style={[
                                styles.sparkBar,
                                {
                                  height: barHeight,
                                  backgroundColor: theme.inkAccent,
                                  opacity: bar.count > 0 ? 1 : 0.22,
                                },
                              ]}
                            />
                          </View>
                          <PaperText
                            variant="uiRegular"
                            centered
                            style={[styles.sparkLbl, { color: theme.pencilSecondary }]}
                          >
                            {bar.shortLabel.slice(0, 1)}
                          </PaperText>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>,
            false,
          )}
        </StickyNote>
      );

    case 'photos':
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiYellow}
          showTape
          rotateDeg={0.3}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.inkAccent }]}
              >
                PRIVATE POLAROID COLLAGE
              </PaperText>
              <View style={styles.photoGrid}>
                {report.featuredPhotos.map((photo, idx) => (
                  <View key={photo.memoId} style={styles.photoTileWrap}>
                    <PolaroidCard
                      theme={theme}
                      tapeColor={idx % 2 === 0 ? theme.washiYellow : theme.washiBlush}
                      timestampLabel={format(photo.createdAt, 'MMM d')}
                      moodId={photo.mood}
                      rotateDeg={idx % 2 === 0 ? -1.2 : 1.1}
                      style={styles.miniPolaroid}
                    >
                      <Image
                        source={{ uri: storagePaths.resolveDocumentPath(photo.mediaUri) }}
                        style={[
                          styles.collageImage,
                          { height: isShortHeight ? 72 : isCompact ? 86 : 104 },
                        ]}
                      />
                    </PolaroidCard>
                  </View>
                ))}
              </View>
              <View style={styles.privateNoteRow}>
                <Lock size={13} color={theme.pencilSecondary} />
                <PaperText
                  variant="uiRegular"
                  centered
                  style={[styles.privateNoteText, { color: theme.pencilSecondary }]}
                >
                  Kept strictly on this device. Photos are never included in exports.
                </PaperText>
              </View>
            </>,
            false,
          )}
        </StickyNote>
      );

    case 'buddy': {
      const buddy = report.topSquadBuddy;
      if (!buddy) return null;
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiSage}
          showTape
          rotateDeg={-0.5}
          style={styles.slideCard}
        >
          {wrapInteractiveSlideBody(
            <>
              <PaperText
                variant="uiBold"
                centered
                style={[styles.kicker, { color: theme.inkAccent }]}
              >
                CLOSEST SQUAD BUDDY
              </PaperText>
              <BotAvatar
                styleId={buddy.avatarStyle}
                seed={buddy.avatarSeed}
                label={buddy.name}
                bgColor={buddy.avatarBgColor}
                size={isCompact ? 72 : 88}
                borderColor={theme.ruledLine}
              />
              <PaperText
                variant="display"
                centered
                style={[
                  styles.heroTitle,
                  { fontSize: Math.round(36 * displayScale), color: theme.primaryInk },
                ]}
              >
                {buddy.name}
              </PaperText>
              <View style={[styles.buddyCountPill, { backgroundColor: theme.washiYellow }]}>
                <PaperText
                  variant="uiBold"
                  style={[styles.buddyCountText, { color: theme.primaryInk }]}
                >
                  {buddy.reactionCount} margin {buddy.reactionCount === 1 ? 'note' : 'notes'} left in{' '}
                  {report.period.shortLabel}
                </PaperText>
              </View>
              <StickyNote
                backgroundColor={theme.paperElevated}
                rotateDeg={0.4}
                style={styles.buddyQuoteCard}
              >
                <PaperText
                  variant="hand"
                  centered
                  style={[styles.buddyQuoteText, { color: theme.primaryInk }]}
                >
                  &ldquo;{buddy.closingNote}&rdquo;
                </PaperText>
              </StickyNote>
            </>,
            true,
          )}
        </StickyNote>
      );
    }

    case 'keepsake':
    default:
      return (
        <StickyNote
          backgroundColor={theme.polaroidFrame}
          tapeColor={theme.washiYellow}
          showTape
          rotateDeg={0}
          style={styles.slideCard}
        >
          <ScrollView
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.slideScrollContent}
          >
            <View style={styles.kickerRow}>
              <Sparkles size={14} color={theme.inkAccent} />
              <PaperText variant="uiBold" style={[styles.kicker, { color: theme.inkAccent }]}>
                KEEPSAKE SUMMARY · {report.period.label.toUpperCase()}
              </PaperText>
            </View>

            <View
              style={[
                styles.keepsakeBox,
                { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
              ]}
            >
              <PaperText
                variant="display"
                centered
                style={[styles.keepsakeEra, { color: theme.primaryInk }]}
              >
                {report.chapterEra.title}
              </PaperText>
              <PaperText
                variant="uiSemiBold"
                centered
                style={[styles.keepsakeMeta, { color: theme.pencilSecondary }]}
              >
                {report.totalPages} {report.totalPages === 1 ? 'page' : 'pages'} ·{' '}
                {report.activeDaysCount} active {report.activeDaysCount === 1 ? 'day' : 'days'} ·{' '}
                {report.totalWordsWritten.toLocaleString()}{' '}
                {report.totalWordsWritten === 1 ? 'word' : 'words'}
              </PaperText>
              {report.dominantMood ? (
                <View style={styles.keepsakeMoodRow}>
                  <MoodSticker
                    moodId={report.dominantMood.moodId}
                    size={18}
                    inkColor={theme.primaryInk}
                  />
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.keepsakeMoodText, { color: theme.primaryInk }]}
                  >
                    Top mood: {report.dominantMood.label} ({report.dominantMood.percentage}%)
                  </PaperText>
                </View>
              ) : null}
              {report.topTags.length > 0 ? (
                <PaperText
                  variant="uiSemiBold"
                  centered
                  style={[styles.keepsakeTags, { color: theme.inkAccent }]}
                >
                  {report.topTags
                    .slice(0, 4)
                    .map((t) => `#${t.tag}`)
                    .join('  ')}
                </PaperText>
              ) : null}
            </View>

            <View style={styles.shareButtons}>
              <Pressable
                disabled={sharingBusy}
                onPress={onShareVibeCard}
                accessibilityRole="button"
                style={[
                  styles.primaryBtn,
                  { backgroundColor: theme.inkAccent },
                  sharingBusy && styles.btnDisabled,
                ]}
              >
                <Share2 size={16} color="#FDFBF7" />
                <PaperText variant="uiBold" style={styles.primaryBtnText}>
                  Share Vibe Card
                </PaperText>
              </Pressable>

              <Pressable
                disabled={sharingBusy}
                onPress={onShareTextSummary}
                accessibilityRole="button"
                style={[
                  styles.secondaryBtn,
                  { backgroundColor: theme.paperElevated, borderColor: theme.ruledLine },
                  sharingBusy && styles.btnDisabled,
                ]}
              >
                <FileText size={16} color={theme.inkAccent} />
                <PaperText
                  variant="uiBold"
                  style={[styles.secondaryBtnText, { color: theme.primaryInk }]}
                >
                  Share Text Summary
                </PaperText>
              </Pressable>
            </View>

            <PaperText
              variant="uiRegular"
              centered
              style={[styles.privacyGuarantee, { color: theme.pencilSecondary }]}
            >
              Vibe stats only. Zero diary text, captions, or photos are ever shared.
            </PaperText>

            {shareNotice ? (
              <PaperText
                variant="uiSemiBold"
                centered
                style={[styles.shareNotice, { color: theme.inkAccent }]}
              >
                {shareNotice}
              </PaperText>
            ) : null}

            {(() => {
              const alertsDeniedInOs = wrappedAlertsEnabled && notificationPermission === 'denied';
              const alertsActive = wrappedAlertsEnabled && !alertsDeniedInOs;
              return (
                <Pressable
                  disabled={alertsActive}
                  onPress={alertsDeniedInOs ? onOpenNotificationSettings : onEnableWrappedAlerts}
                  accessibilityRole="button"
                  style={[
                    styles.alertOptInChip,
                    {
                      backgroundColor: alertsActive ? theme.washiSage : theme.washiYellow,
                      borderColor: theme.ruledLine,
                    },
                  ]}
                >
                  {alertsActive ? (
                    <Check size={14} color={theme.primaryInk} />
                  ) : (
                    <Bell size={14} color={theme.primaryInk} />
                  )}
                  <PaperText
                    variant="uiSemiBold"
                    style={[styles.alertOptInText, { color: theme.primaryInk }]}
                  >
                    {alertsActive
                      ? 'Wrapped Ready Alerts On'
                      : alertsDeniedInOs
                        ? 'Allow alerts in Device Settings'
                        : 'Notify me when next Wrapped is ready'}
                  </PaperText>
                </Pressable>
              );
            })()}

            <Pressable
              onPress={onDone}
              accessibilityRole="button"
              style={[styles.doneBtn, { borderColor: theme.ruledLine }]}
            >
              <PaperText
                variant="uiBold"
                centered
                style={[styles.doneBtnText, { color: theme.primaryInk }]}
              >
                Done
              </PaperText>
            </Pressable>
          </ScrollView>
        </StickyNote>
      );
  }
}

const styles = StyleSheet.create({
  slideCard: {
    width: '100%',
    maxHeight: '100%',
    padding: SPACING.md,
  },
  centeredSlideContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
  },
  centeredTapWrap: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  slideScrollContent: {
    paddingVertical: SPACING.xs,
  },
  scrollTapWrap: {
    width: '100%',
    gap: SPACING.sm,
  },
  badgeCircle: {
    width: 66,
    height: 66,
    borderRadius: 33,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  kicker: {
    fontSize: 11,
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 38,
  },
  bigNumber: {
    fontSize: 56,
  },
  eraStamp: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.pill,
  },
  eraStampText: {
    fontSize: 13,
  },
  bodyHand: {
    fontSize: 19,
    lineHeight: 26,
    paddingHorizontal: SPACING.xs,
  },
  subtitleHand: {
    fontSize: 18,
  },
  metricGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  metricTile: {
    flexBasis: '47%',
    flexGrow: 1,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.xs,
    alignItems: 'center',
  },
  metricNum: {
    fontSize: 30,
  },
  metricLbl: {
    fontSize: 11,
  },
  dominantMoodBlock: {
    alignItems: 'center',
    gap: SPACING.xs,
  },
  moodBarsWrap: {
    gap: SPACING.sm,
    marginTop: SPACING.xs,
  },
  moodBarRow: {
    gap: 4,
  },
  moodBarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  moodLabelLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  moodLabel: {
    fontSize: 13,
  },
  moodPct: {
    fontSize: 12,
  },
  barTrack: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 4,
  },
  tagsSection: {
    width: '100%',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.xs,
  },
  subLabel: {
    fontSize: 10,
    letterSpacing: 0.7,
  },
  tagChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: SPACING.xs,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
  },
  tagPillText: {
    fontSize: 12,
  },
  tagCountText: {
    fontSize: 11,
  },
  rhythmCards: {
    gap: SPACING.xs,
  },
  rhythmBox: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    gap: 2,
  },
  rhythmVal: {
    fontSize: 25,
  },
  yearChartBox: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.sm,
    gap: SPACING.xs,
  },
  yearChartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  peakBadge: {
    fontSize: 11,
  },
  sparklineRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 82,
    gap: 3,
  },
  sparkCol: {
    flex: 1,
    alignItems: 'center',
    height: '100%',
  },
  sparkTrack: {
    flex: 1,
    width: '100%',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  sparkBar: {
    width: '72%',
    borderRadius: 3,
  },
  sparkLbl: {
    fontSize: 10,
    marginTop: 3,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: SPACING.xs,
    rowGap: SPACING.md,
    justifyContent: 'center',
    paddingTop: SPACING.md,
  },
  photoTileWrap: {
    width: '47%',
  },
  miniPolaroid: {
    padding: 6,
    paddingBottom: 8,
  },
  collageImage: {
    width: '100%',
    borderRadius: 4,
    resizeMode: 'cover',
  },
  privateNoteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: SPACING.xxs,
  },
  privateNoteText: {
    fontSize: 11,
  },
  buddyCountPill: {
    paddingHorizontal: SPACING.md,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  buddyCountText: {
    fontSize: 12,
  },
  buddyQuoteCard: {
    width: '100%',
    padding: SPACING.md,
  },
  buddyQuoteText: {
    fontSize: 18,
    lineHeight: 25,
  },
  keepsakeBox: {
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    padding: SPACING.md,
    alignItems: 'center',
    gap: 6,
  },
  keepsakeEra: {
    fontSize: 28,
  },
  keepsakeMeta: {
    fontSize: 12,
  },
  keepsakeMoodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  keepsakeMoodText: {
    fontSize: 13,
  },
  keepsakeTags: {
    fontSize: 12,
  },
  shareButtons: {
    gap: SPACING.xs,
  },
  primaryBtn: {
    minHeight: TOUCH.comfortableTarget,
    borderRadius: RADIUS.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  primaryBtnText: {
    color: '#FDFBF7',
    fontSize: 14,
  },
  secondaryBtn: {
    minHeight: TOUCH.minTarget,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
  },
  secondaryBtnText: {
    fontSize: 13,
  },
  btnDisabled: {
    opacity: 0.55,
  },
  privacyGuarantee: {
    fontSize: 11,
  },
  shareNotice: {
    fontSize: 12,
  },
  alertOptInChip: {
    minHeight: TOUCH.chipMinHeight,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  alertOptInText: {
    fontSize: 12,
  },
  doneBtn: {
    minHeight: TOUCH.minTarget,
    borderRadius: RADIUS.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: {
    fontSize: 13,
  },
});
