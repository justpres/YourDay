import { Directory, File, Paths } from 'expo-file-system';
import type { IStoragePaths } from '@/types';
import { toForwardSlashPath } from '@/utils/bytes';

const FALLBACK_DOCUMENT_DIR = 'file:///yourday-documents/';
const FALLBACK_CACHE_DIR = 'file:///yourday-cache/';

function ensureTrailingSlash(uri: string): string {
  const normalized = toForwardSlashPath(uri);
  return normalized.endsWith('/') ? normalized : `${normalized}/`;
}

function readNativeDirUri(getter: () => string | null | undefined): string | null {
  try {
    const uri = getter();
    if (typeof uri === 'string' && uri.trim().length > 0) {
      return ensureTrailingSlash(uri.trim());
    }
  } catch {
    // Native FileSystem may not be ready during early module evaluation
  }
  return null;
}

export function createStoragePaths(): IStoragePaths {
  let cachedDocumentDir: string | null = null;
  let cachedCacheDir: string | null = null;

  const getDocumentDir = (): string => {
    if (cachedDocumentDir) return cachedDocumentDir;
    const resolved = readNativeDirUri(() => Paths.document?.uri);
    if (resolved) {
      cachedDocumentDir = resolved;
      return resolved;
    }
    return FALLBACK_DOCUMENT_DIR;
  };

  const getCacheDir = (): string => {
    if (cachedCacheDir) return cachedCacheDir;
    const resolved = readNativeDirUri(() => Paths.cache?.uri);
    if (resolved) {
      cachedCacheDir = resolved;
      return resolved;
    }
    return FALLBACK_CACHE_DIR;
  };

  return {
    get documentDir(): string {
      return getDocumentDir();
    },
    get cacheDir(): string {
      return getCacheDir();
    },
    resolveDocumentPath(relativePath: string): string {
      if (!relativePath) return '';
      if (relativePath.startsWith('file://') || relativePath.startsWith('content://')) {
        return relativePath;
      }
      const cleanRel = toForwardSlashPath(relativePath).replace(/^\/+/, '');
      return `${getDocumentDir()}${cleanRel}`;
    },
    toRelativeDocumentPath(uriOrPath: string): string {
      if (!uriOrPath) return '';
      const normalized = toForwardSlashPath(uriOrPath);
      const docDir = getDocumentDir();
      if (normalized.startsWith(docDir)) {
        return normalized.slice(docDir.length).replace(/^\/+/, '');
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

function sanitizeFilename(filename: string): string {
  const cleaned = filename
    .replace(/[\\/]+/g, '_')
    .replace(/\.\.+/g, '.')
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .replace(/^\.+/, '');
  return cleaned || `file_${Date.now()}`;
}

export async function persistMediaLocally(
  sourceUri: string,
  subdir: 'media' | 'thumbs' | 'audio',
  filename: string,
): Promise<string> {
  const safeName = sanitizeFilename(filename);
  try {
    const targetDir = ensureLocalSubdir(subdir);
    const src = new File(sourceUri);
    const dest = new File(targetDir, safeName);
    if (src.uri !== dest.uri) {
      try {
        await src.copy(dest, { overwrite: true });
      } catch {
        // Fallback for Android SAF/Photo Picker content:// URIs when direct copy fails
        const rawBytes = await src.bytes();
        if (rawBytes.length === 0) {
          throw new Error('Source media returned 0 bytes');
        }
        await dest.write(rawBytes);
      }
    }
    return `${subdir}/${safeName}`;
  } catch {
    return sourceUri;
  }
}

export function deleteLocalMediaFile(relativeOrAbsolutePath: string | null | undefined): void {
  if (!relativeOrAbsolutePath || relativeOrAbsolutePath.startsWith('content://')) return;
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

export async function writeLocalMediaBytes(
  relativePath: string,
  bytes: Uint8Array,
): Promise<string | null> {
  const normalized = toForwardSlashPath(relativePath).replace(/^\/+/, '');
  const match = normalized.match(/^(media|thumbs|audio)\/([^/]+)$/);
  if (!match || bytes.length === 0) {
    return null;
  }
  const subdir = match[1] as 'media' | 'thumbs' | 'audio';
  const safeName = sanitizeFilename(match[2]);
  try {
    const targetDir = ensureLocalSubdir(subdir);
    const dest = new File(targetDir, safeName);
    await dest.write(bytes);
    return `${subdir}/${safeName}`;
  } catch {
    return null;
  }
}

export function clearAllLocalMediaDirs(): void {
  const subdirs: ('media' | 'thumbs' | 'audio' | 'exports')[] = [
    'media',
    'thumbs',
    'audio',
    'exports',
  ];
  for (const subdir of subdirs) {
    try {
      const dir = new Directory(Paths.document, subdir);
      if (dir.exists) {
        dir.delete();
      }
    } catch {
      // Best-effort cleanup under mocked or sandboxed filesystems
    }
  }
}
