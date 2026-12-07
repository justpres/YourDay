import { Directory, File, Paths } from 'expo-file-system';
import type { IStoragePaths } from '@/types';
import { toForwardSlashPath } from '@/utils/bytes';

function ensureTrailingSlash(uri: string): string {
  const normalized = toForwardSlashPath(uri);
  return normalized.endsWith('/') ? normalized : `${normalized}/`;
}

export function createStoragePaths(): IStoragePaths {
  const documentDir = ensureTrailingSlash(Paths.document?.uri ?? 'file:///yourday-documents/');
  const cacheDir = ensureTrailingSlash(Paths.cache?.uri ?? 'file:///yourday-cache/');

  return {
    documentDir,
    cacheDir,
    resolveDocumentPath(relativePath: string): string {
      if (!relativePath) return '';
      if (relativePath.startsWith('file://') || relativePath.startsWith('content://')) {
        return relativePath;
      }
      const cleanRel = toForwardSlashPath(relativePath).replace(/^\/+/, '');
      return `${documentDir}${cleanRel}`;
    },
    toRelativeDocumentPath(uriOrPath: string): string {
      if (!uriOrPath) return '';
      const normalized = toForwardSlashPath(uriOrPath);
      if (normalized.startsWith(documentDir)) {
        return normalized.slice(documentDir.length).replace(/^\/+/, '');
      }
      return normalized.replace(/^\/+/, '');
    },
  };
}

export const storagePaths = createStoragePaths();

export function ensureLocalSubdir(subdir: 'media' | 'thumbs' | 'audio' | 'exports'): Directory {
  const dir = new Directory(Paths.document, subdir);
  if (!dir.exists) {
    try {
      dir.create({ intermediates: true, idempotent: true });
    } catch {
      // Directory creation may be a no-op under mocked FS environments
    }
  }
  return dir;
}

export function persistMediaLocally(
  sourceUri: string,
  subdir: 'media' | 'thumbs' | 'audio',
  filename: string,
): string {
  try {
    const targetDir = ensureLocalSubdir(subdir);
    const src = new File(sourceUri);
    const dest = new File(targetDir, filename);
    if (src.uri !== dest.uri) {
      src.copy(dest);
    }
    return `${subdir}/${filename}`;
  } catch {
    return sourceUri;
  }
}

export function deleteLocalMediaFile(relativeOrAbsolutePath: string | null | undefined): void {
  if (!relativeOrAbsolutePath) return;
  try {
    const resolved = storagePaths.resolveDocumentPath(relativeOrAbsolutePath);
    const file = new File(resolved);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Best-effort cleanup for already-removed media
  }
}
