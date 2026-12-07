import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { zipSync } from 'fflate';
import type { ExportBundleResult } from '@/types';
import { utf8ToBytes } from '@/utils/bytes';
import type { YourDayStore } from './database';

export function buildLocalExportZipBytes(store: YourDayStore, nowMs = Date.now()): {
  zipBytes: Uint8Array;
  memoCount: number;
  mediaCount: number;
} {
  const memos = store.getAllArchivedMemos({ nowMs }).filter((m) => !m.isBurnMode);
  const sealedCapsules = store.getSealedTimeCapsules(nowMs);
  const bots = store.getSquadBots();
  const highlights = store.getHighlights();
  const reactionsByMemo: Record<string, ReturnType<YourDayStore['getAllReactionsForMemo']>> = {};

  for (const memo of memos) {
    reactionsByMemo[memo.id] = store.getAllReactionsForMemo(memo.id);
  }

  const journalPayload = {
    app: 'YourDay',
    motto: 'This app belongs to you, and for you only.',
    exportedAt: new Date(nowMs).toISOString(),
    memoCount: memos.length,
    sealedCapsuleCount: sealedCapsules.length,
    memos,
    sealedCapsules,
    reactionsByMemo,
    squadBots: bots,
    highlights,
  };

  const readableLines = [
    '# YourDay — Private Notebook Export',
    `Exported: ${new Date(nowMs).toLocaleString()}`,
    `Total Moments: ${memos.length}`,
    '',
    ...memos.map((m) => {
      const dateStr = new Date(m.createdAt).toLocaleString();
      const moodStr = m.mood ? ` [${m.mood}]` : '';
      const tagStr = m.tags.length > 0 ? ` (${m.tags.map((t) => `#${t}`).join(' ')})` : '';
      return `## ${dateStr}${moodStr}${tagStr}\n${m.caption || '(Visual moment)'}\n`;
    }),
  ].join('\n');

  const zipBytes = zipSync({
    'yourday-journal.json': utf8ToBytes(JSON.stringify(journalPayload, null, 2)),
    'yourday-readable.md': utf8ToBytes(readableLines),
  });

  // Export bundle currently contains JSON + Markdown only (no binary media files).
  return {
    zipBytes,
    memoCount: memos.length,
    mediaCount: 0,
  };
}

export async function exportLocalBackupZip(
  store: YourDayStore,
  options?: { share?: boolean; nowMs?: number },
): Promise<ExportBundleResult> {
  const nowMs = options?.nowMs ?? Date.now();
  const { zipBytes, memoCount, mediaCount } = buildLocalExportZipBytes(store, nowMs);
  const fileName = `YourDay_Backup_${new Date(nowMs).toISOString().slice(0, 10)}.zip`;
  const targetFile = new File(Paths.cache, fileName);
  await targetFile.write(zipBytes);

  if (options?.share) {
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(targetFile.uri, {
        mimeType: 'application/zip',
        dialogTitle: 'Export YourDay Private Notebook',
      });
    }
  }

  return {
    zipPath: targetFile.uri,
    memoCount,
    mediaCount,
    createdAt: nowMs,
  };
}
