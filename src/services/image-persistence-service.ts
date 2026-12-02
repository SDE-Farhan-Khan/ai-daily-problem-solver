/**
 * Attached Photo Persistence & Preview URI Helper (Android / Mobile)
 *
 * Copies camera and gallery images into an app-owned persistent directory
 * (`FileSystem.documentDirectory + 'attached-photos/'`) so temporary picker
 * cache cleanup or Expo Router query-param URL decoding never breaks the
 * Result screen preview (or reopened History / Save List previews on the same device).
 *
 * Privacy: never logs base64 data or full file paths.
 */

import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';

const ATTACHED_PHOTOS_SUBDIR = 'attached-photos/';

function inferImageExtension(uri: string): string {
  const clean = uri.split('?')[0].toLowerCase();
  if (clean.endsWith('.png')) return 'png';
  if (clean.endsWith('.webp')) return 'webp';
  if (clean.endsWith('.heic')) return 'heic';
  if (clean.endsWith('.gif')) return 'gif';
  return 'jpg';
}

export function getPersistentPhotosDir(): string | null {
  const baseDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
  if (!baseDir) return null;
  const normalized = baseDir.endsWith('/') ? baseDir : `${baseDir}/`;
  return `${normalized}${ATTACHED_PHOTOS_SUBDIR}`;
}

/**
 * Copies a newly picked camera or gallery image into app-owned persistent storage
 * and validates that the copied file exists and is non-empty.
 * Falls back cleanly to the original URI if persistence is unavailable.
 */
export async function persistAttachedImage(sourceUri: string): Promise<string> {
  if (!sourceUri || typeof sourceUri !== 'string' || sourceUri.trim().length === 0) {
    return sourceUri;
  }

  const trimmed = sourceUri.trim();
  if (Platform.OS === 'web' || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  const photosDir = getPersistentPhotosDir();
  if (!photosDir) {
    return trimmed;
  }

  // Already persisted in our app-owned attached-photos directory
  if (trimmed.startsWith(photosDir)) {
    try {
      const existing = await FileSystem.getInfoAsync(trimmed);
      if (existing.exists && 'size' in existing && existing.size > 0) {
        return trimmed;
      }
    } catch {
      // Fall through and try re-persisting
    }
  }

  try {
    await FileSystem.makeDirectoryAsync(photosDir, { intermediates: true });
    const ext = inferImageExtension(trimmed);
    const destUri = `${photosDir}photo_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;

    // Primary path: fast native file copy (handles file:// and most content:// URIs)
    try {
      await FileSystem.copyAsync({ from: trimmed, to: destUri });
    } catch {
      // Fallback for restricted content:// URIs: read base64 & write locally
      const base64 = await FileSystem.readAsStringAsync(trimmed, {
        encoding: FileSystem.EncodingType.Base64,
      });
      if (!base64 || base64.length === 0) {
        return trimmed;
      }
      await FileSystem.writeAsStringAsync(destUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });
    }

    const copiedInfo = await FileSystem.getInfoAsync(destUri);
    if (copiedInfo.exists && 'size' in copiedInfo && copiedInfo.size > 0) {
      return destUri;
    }
  } catch {
    console.warn('[ImagePersistence] Could not copy attached photo to persistent directory; using original URI');
  }

  return trimmed;
}

/**
 * Repairs single-decoded Expo Go ExperienceData/%40... paths back to %2540...
 */
export function repairExpoGoEncodedUri(uri: string): string {
  if (!uri || !uri.includes('/ExperienceData/') || uri.includes('%25')) {
    return uri;
  }
  return uri.replace(/\/ExperienceData\/([^/]+)\//, (_m, seg: string) => {
    return `/ExperienceData/${seg.replace(/%/g, '%25')}/`;
  });
}

/**
 * Resolves the first readable local image URI from ordered candidates.
 * Prioritizes local file:// URIs over large data: URIs and repairs single-decoded
 * Expo Go ExperienceData/%40... paths if a legacy route param was passed.
 */
export async function resolveReadableImageUri(
  candidates: Array<string | null | undefined>,
  getInfoAsync: (uri: string) => Promise<{ exists: boolean; size?: number }> = FileSystem.getInfoAsync,
  platformOS: string = Platform.OS
): Promise<string | null> {
  const uniqueNonEmpty = Array.from(
    new Set(
      candidates
        .filter((u): u is string => typeof u === 'string' && u.trim().length > 0)
        .map((u) => u.trim())
    )
  );

  if (uniqueNonEmpty.length === 0) {
    return null;
  }

  // Prioritize local file/content URIs over large base64 data URIs
  const ordered = [
    ...uniqueNonEmpty.filter((u) => !u.startsWith('data:')),
    ...uniqueNonEmpty.filter((u) => u.startsWith('data:')),
  ];

  if (platformOS === 'web') {
    return ordered[0] || null;
  }

  for (const uri of ordered) {
    if (uri.startsWith('data:') || uri.startsWith('http://') || uri.startsWith('https://')) {
      return uri;
    }

    // Direct existence check
    try {
      const info = await getInfoAsync(uri);
      if (info.exists && (!('size' in info) || typeof info.size !== 'number' || info.size > 0)) {
        return uri;
      }
    } catch {
      // Try recovery below
    }

    const repaired = repairExpoGoEncodedUri(uri);
    if (repaired !== uri) {
      try {
        const repairedInfo = await getInfoAsync(repaired);
        if (
          repairedInfo.exists &&
          (!('size' in repairedInfo) || typeof repairedInfo.size !== 'number' || repairedInfo.size > 0)
        ) {
          return repaired;
        }
      } catch {
        // Continue to next candidate
      }
    }
  }

  return null;
}
