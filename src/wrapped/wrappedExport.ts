import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { AnonymizedWrappedSummary, WrappedReport } from '@/types';
import { TIME_BUCKET_LABELS } from './wrappedEngine';

function isWrappedReport(
  input: WrappedReport | AnonymizedWrappedSummary,
): input is WrappedReport {
  return 'period' in input && 'chapterEra' in input;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeHexColor(raw: string): string {
  return /^#[0-9a-fA-F]{3,8}$/.test(raw) ? raw : '#C96B4B';
}

/**
 * Projects a full WrappedReport down to vibe-only aggregate counts and labels.
 * Structurally excludes all captions, diary titles, diary bodies, and photo URIs.
 */
export function toAnonymizedWrappedSummary(
  input: WrappedReport | AnonymizedWrappedSummary,
): AnonymizedWrappedSummary {
  if (!isWrappedReport(input)) {
    return {
      periodKey: input.periodKey,
      periodKind: input.periodKind,
      periodLabel: input.periodLabel,
      totalMoments: input.totalMoments,
      totalDiaryEntries: input.totalDiaryEntries,
      totalPages: input.totalPages,
      activeDaysCount: input.activeDaysCount,
      totalWordsWritten: input.totalWordsWritten,
      photoCount: input.photoCount,
      dominantMoodLabel: input.dominantMoodLabel,
      moodPalette: input.moodPalette.map((m) => ({
        label: m.label,
        dotColor: m.dotColor,
        percentage: m.percentage,
        count: m.count,
      })),
      topTags: input.topTags.map((t) => ({ tag: t.tag, count: t.count })),
      chapterEraTitle: input.chapterEraTitle,
      chapterEraSubtitle: input.chapterEraSubtitle,
      mostActiveDayOfWeek: input.mostActiveDayOfWeek,
      mostActiveTimeOfDay: input.mostActiveTimeOfDay,
      lightestDayOfWeek: input.lightestDayOfWeek,
      lightestTimeOfDay: input.lightestTimeOfDay,
      peakMonthName: input.peakMonthName,
      monthlyActivity: input.monthlyActivity.map((bar) => ({ ...bar })),
      topBuddyName: input.topBuddyName,
      topBuddyReactionCount: input.topBuddyReactionCount,
    };
  }

  return {
    periodKey: input.period.key,
    periodKind: input.period.kind,
    periodLabel: input.period.label,
    totalMoments: input.totalMoments,
    totalDiaryEntries: input.totalDiaryEntries,
    totalPages: input.totalPages,
    activeDaysCount: input.activeDaysCount,
    totalWordsWritten: input.totalWordsWritten,
    photoCount: input.photoCount,
    dominantMoodLabel: input.dominantMood?.label ?? null,
    moodPalette: input.moodPalette.slice(0, 5).map((m) => ({
      label: m.label,
      dotColor: m.dotColor,
      percentage: m.percentage,
      count: m.count,
    })),
    topTags: input.topTags.slice(0, 5).map((t) => ({ tag: t.tag, count: t.count })),
    chapterEraTitle: input.chapterEra.title,
    chapterEraSubtitle: input.chapterEra.subtitle,
    mostActiveDayOfWeek: input.mostActiveDayOfWeek,
    mostActiveTimeOfDay: input.mostActiveTimeOfDay,
    lightestDayOfWeek: input.lightestDayOfWeek,
    lightestTimeOfDay: input.lightestTimeOfDay,
    peakMonthName: input.peakMonthName,
    monthlyActivity: input.monthlyActivity.map((bar) => ({ ...bar })),
    topBuddyName: input.topSquadBuddy?.name ?? null,
    topBuddyReactionCount: input.topSquadBuddy?.reactionCount ?? 0,
  };
}

/**
 * Builds a privacy-safe plain-text vibe summary for the native Share sheet.
 * Contains zero diary text, zero captions, and zero photo paths.
 */
export function buildWrappedShareText(
  input: WrappedReport | AnonymizedWrappedSummary,
): string {
  const summary = toAnonymizedWrappedSummary(input);
  const heading =
    summary.periodKind === 'year'
      ? `YourYear Wrapped: ${summary.periodLabel}`
      : `YourMonth Wrapped: ${summary.periodLabel}`;

  const momentWord = summary.totalMoments === 1 ? 'MyDay' : 'MyDays';
  const diaryWord = summary.totalDiaryEntries === 1 ? 'Diary page' : 'Diary pages';

  const lines: string[] = [
    heading,
    `Era: ${summary.chapterEraTitle}`,
    summary.chapterEraSubtitle,
    '',
    `Pages Kept: ${summary.totalPages} (${summary.totalMoments} ${momentWord}, ${summary.totalDiaryEntries} ${diaryWord})`,
    `Active Days: ${summary.activeDaysCount} | Words Written: ${summary.totalWordsWritten.toLocaleString()}`,
  ];

  if (summary.moodPalette.length > 0) {
    const moodLine = summary.moodPalette
      .slice(0, 3)
      .map((m) => `${m.label} (${m.percentage}%)`)
      .join(', ');
    lines.push(`Mood Palette: ${moodLine}`);
  }

  if (summary.topTags.length > 0) {
    lines.push(`Top Themes: ${summary.topTags.map((t) => `#${t.tag}`).join(' ')}`);
  }

  if (summary.mostActiveDayOfWeek || summary.mostActiveTimeOfDay) {
    const rhythmParts: string[] = [];
    if (summary.mostActiveDayOfWeek) rhythmParts.push(summary.mostActiveDayOfWeek);
    if (summary.mostActiveTimeOfDay) {
      rhythmParts.push(TIME_BUCKET_LABELS[summary.mostActiveTimeOfDay]);
    }
    lines.push(`Quiet Rhythm: ${rhythmParts.join(' · ')}`);
  }

  if (summary.peakMonthName) {
    lines.push(`Peak Chapter Month: ${summary.peakMonthName}`);
  }

  if (summary.topBuddyName && summary.topBuddyReactionCount > 0) {
    const noteWord = summary.topBuddyReactionCount === 1 ? 'note' : 'notes';
    lines.push(
      `Closest Squad Buddy: ${summary.topBuddyName} (${summary.topBuddyReactionCount} ${noteWord})`,
    );
  }

  lines.push('', 'Private offline notebook · YourDay');
  return lines.join('\n');
}

/**
 * Generates a 100% self-contained offline HTML scrapbook poster styled in
 * Day Paper or Midnight Sketchpad. Contains vibe metrics only.
 */
export function buildWrappedScrapbookHtml(
  input: WrappedReport | AnonymizedWrappedSummary,
  themeMode: 'day_paper' | 'midnight_sketchpad' = 'day_paper',
): string {
  const summary = toAnonymizedWrappedSummary(input);
  const isDark = themeMode === 'midnight_sketchpad';

  const palette = isDark
    ? {
        paper: '#1C1B19',
        card: '#262421',
        ink: '#EDE8DF',
        muted: '#9A948A',
        line: '#2E2C28',
        accent: '#B85838',
        tape: '#4A4128',
        chipBg: '#2B3D2F',
      }
    : {
        paper: '#FDFBF7',
        card: '#F7F3EA',
        ink: '#2B303A',
        muted: '#6E747E',
        line: '#DCE4EC',
        accent: '#C96B4B',
        tape: '#FCE38A',
        chipBg: '#D9F2D0',
      };

  const title =
    summary.periodKind === 'year'
      ? `YourYear Wrapped · ${summary.periodLabel}`
      : `YourMonth Wrapped · ${summary.periodLabel}`;

  const moodBarsHtml =
    summary.moodPalette.length > 0
      ? summary.moodPalette
          .slice(0, 5)
          .map(
            (m) => `
          <div class="bar-row">
            <div class="bar-meta">
              <span>${escapeHtml(m.label)}</span>
              <span>${m.percentage}%</span>
            </div>
            <div class="bar-track">
              <div class="bar-fill" style="width:${Math.max(6, Math.min(100, m.percentage))}%;background:${sanitizeHexColor(m.dotColor)};"></div>
            </div>
          </div>`,
          )
          .join('')
      : '<p class="muted">No mood stamps logged in this chapter.</p>';

  const tagsHtml =
    summary.topTags.length > 0
      ? `<div class="chips">${summary.topTags
          .map((t) => `<span class="chip">#${escapeHtml(t.tag)}</span>`)
          .join('')}</div>`
      : '';

  const yearChartHtml =
    summary.periodKind === 'year' && summary.monthlyActivity.length === 12
      ? `
      <section class="panel">
        <div class="label">12-MONTH RHYTHM${summary.peakMonthName ? ` · PEAK: ${escapeHtml(summary.peakMonthName.toUpperCase())}` : ''}</div>
        <div class="sparkline">
          ${summary.monthlyActivity
            .map((bar) => {
              const heightPct = bar.count > 0 ? Math.max(14, Math.round(bar.ratio * 100)) : 6;
              return `
                <div class="spark-col">
                  <div class="spark-bar-wrap">
                    <div class="spark-bar" style="height:${heightPct}%;opacity:${bar.count > 0 ? '1' : '0.28'};"></div>
                  </div>
                  <div class="spark-lbl">${escapeHtml(bar.shortLabel)}</div>
                </div>`;
            })
            .join('')}
        </div>
      </section>`
      : '';

  const rhythmItems: string[] = [];
  if (summary.mostActiveDayOfWeek) {
    rhythmItems.push(`Most active day: <strong>${escapeHtml(summary.mostActiveDayOfWeek)}</strong>`);
  }
  if (summary.mostActiveTimeOfDay) {
    rhythmItems.push(
      `Favorite hour: <strong>${escapeHtml(TIME_BUCKET_LABELS[summary.mostActiveTimeOfDay])}</strong>`,
    );
  }
  if (summary.lightestDayOfWeek) {
    rhythmItems.push(`Lightest day: <strong>${escapeHtml(summary.lightestDayOfWeek)}</strong>`);
  }
  if (summary.topBuddyName && summary.topBuddyReactionCount > 0) {
    const noteWord = summary.topBuddyReactionCount === 1 ? 'note' : 'notes';
    rhythmItems.push(
      `Closest squad buddy: <strong>${escapeHtml(summary.topBuddyName)}</strong> (${summary.topBuddyReactionCount} ${noteWord})`,
    );
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 28px 16px 48px;
      background-color: ${palette.paper};
      background-image: radial-gradient(${palette.line} 1.2px, transparent 1.2px);
      background-size: 24px 24px;
      color: ${palette.ink};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    .poster {
      max-width: 560px;
      margin: 0 auto;
      background: ${palette.card};
      border: 1.5px solid ${palette.line};
      border-radius: 18px;
      padding: 28px 24px;
      position: relative;
      box-shadow: 0 12px 28px rgba(0, 0, 0, 0.08);
    }
    .tape {
      width: 112px;
      height: 22px;
      background: ${palette.tape};
      border-radius: 4px;
      margin: -40px auto 16px;
      transform: rotate(-2deg);
      opacity: 0.92;
    }
    .kicker {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: ${palette.accent};
      text-align: center;
    }
    h1 {
      margin: 6px 0 4px;
      text-align: center;
      font-size: 28px;
      line-height: 1.2;
    }
    .era-title {
      text-align: center;
      font-size: 20px;
      font-weight: 700;
      color: ${palette.accent};
      margin: 12px 0 6px;
    }
    .era-sub {
      text-align: center;
      font-size: 14px;
      color: ${palette.muted};
      margin: 0 0 20px;
      line-height: 1.5;
    }
    .stats-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .stat-box {
      background: ${palette.paper};
      border: 1px solid ${palette.line};
      border-radius: 12px;
      padding: 12px 8px;
      text-align: center;
    }
    .stat-num {
      font-size: 22px;
      font-weight: 800;
    }
    .stat-lbl {
      font-size: 11px;
      color: ${palette.muted};
      margin-top: 2px;
    }
    .panel {
      background: ${palette.paper};
      border: 1px solid ${palette.line};
      border-radius: 12px;
      padding: 14px 16px;
      margin-bottom: 14px;
    }
    .label {
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.9px;
      color: ${palette.muted};
      margin-bottom: 10px;
    }
    .bar-row { margin-bottom: 8px; }
    .bar-row:last-child { margin-bottom: 0; }
    .bar-meta {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      font-weight: 600;
      margin-bottom: 4px;
    }
    .bar-track {
      height: 8px;
      background: ${palette.line};
      border-radius: 999px;
      overflow: hidden;
    }
    .bar-fill {
      height: 100%;
      border-radius: 999px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 10px;
    }
    .chip {
      background: ${palette.chipBg};
      color: ${palette.ink};
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 12px;
      font-weight: 600;
    }
    .rhythm-list {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      line-height: 1.7;
    }
    .sparkline {
      display: grid;
      grid-template-columns: repeat(12, 1fr);
      gap: 4px;
      align-items: end;
      height: 84px;
    }
    .spark-col {
      display: flex;
      flex-direction: column;
      align-items: center;
      height: 100%;
    }
    .spark-bar-wrap {
      flex: 1;
      width: 100%;
      display: flex;
      align-items: flex-end;
      justify-content: center;
    }
    .spark-bar {
      width: 75%;
      background: ${palette.accent};
      border-radius: 4px 4px 2px 2px;
    }
    .spark-lbl {
      font-size: 9px;
      color: ${palette.muted};
      margin-top: 4px;
    }
    .muted {
      font-size: 13px;
      color: ${palette.muted};
      margin: 0;
    }
    footer {
      text-align: center;
      font-size: 11px;
      color: ${palette.muted};
      margin-top: 14px;
    }
  </style>
</head>
<body>
  <article class="poster">
    <div class="tape"></div>
    <div class="kicker">YourDay Wrapped · Vibe Keepsake</div>
    <h1>${escapeHtml(summary.periodLabel)}</h1>
    <div class="era-title">${escapeHtml(summary.chapterEraTitle)}</div>
    <p class="era-sub">${escapeHtml(summary.chapterEraSubtitle)}</p>

    <div class="stats-grid">
      <div class="stat-box">
        <div class="stat-num">${summary.totalPages}</div>
        <div class="stat-lbl">Pages Kept</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${summary.activeDaysCount}</div>
        <div class="stat-lbl">Active Days</div>
      </div>
      <div class="stat-box">
        <div class="stat-num">${summary.totalWordsWritten.toLocaleString()}</div>
        <div class="stat-lbl">Words Written</div>
      </div>
    </div>

    <section class="panel">
      <div class="label">MOOD PALETTE</div>
      ${moodBarsHtml}
      ${tagsHtml}
    </section>

    ${yearChartHtml}

    ${
      rhythmItems.length > 0
        ? `<section class="panel">
      <div class="label">QUIET RHYTHM</div>
      <ul class="rhythm-list">${rhythmItems.map((item) => `<li>${item}</li>`).join('')}</ul>
    </section>`
        : ''
    }

    <footer>YourDay · Vibe-only keepsake card · Zero diary text or photos included</footer>
  </article>
</body>
</html>`;
}

export async function exportWrappedScrapbookHtml(
  report: WrappedReport,
  themeMode: 'day_paper' | 'midnight_sketchpad',
  options?: { share?: boolean },
): Promise<{ filePath: string; shared: boolean }> {
  const summary = toAnonymizedWrappedSummary(report);
  const html = buildWrappedScrapbookHtml(summary, themeMode);
  const safeKey = summary.periodKey.replace(/[^a-zA-Z0-9_-]/g, '_');
  const fileName = `YourDay_Wrapped_${safeKey}.html`;
  const targetFile = new File(Paths.cache, fileName);
  await targetFile.write(html);

  let shared = false;
  if (options?.share !== false) {
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(targetFile.uri, {
        mimeType: 'text/html',
        dialogTitle: `Share YourDay Wrapped (${summary.periodLabel})`,
      });
      shared = true;
    }
  }

  return {
    filePath: targetFile.uri,
    shared,
  };
}
