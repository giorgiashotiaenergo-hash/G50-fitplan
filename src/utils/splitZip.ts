/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import JSZip from 'jszip';
import { Exercise, ExerciseVideoSource, WorkoutDay, WorkoutProgram } from '../types/workout';
import { getLocalVideoRecord, saveLocalVideo } from './videoStorage';

export interface SplitZipVideoEntry {
  storageKey: string;
  zipPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  exerciseIds: string[];
}

export interface SplitZipManifest {
  format: 'fitplan_split_zip_v1';
  exportedAt: string;
  program: WorkoutProgram;
  videoEntries: SplitZipVideoEntry[];
}

export interface SplitZipVideoSummary {
  totalExercises: number;
  localVideosCount: number;
  externalLinksCount: number;
}

export interface SplitZipExportResult {
  blob: Blob;
  fileName: string;
  exportedVideosCount: number;
  missingVideosCount: number;
  externalLinksCount: number;
  totalSizeBytes: number;
}

export interface SplitZipImportResult {
  program: WorkoutProgram;
  restoredVideosCount: number;
  failedVideosCount: number;
  externalLinksCount: number;
}

function getExtensionFromNameOrMime(fileName?: string, mimeType?: string): string {
  if (fileName) {
    const match = fileName.match(/\.([a-zA-Z0-9]{2,6})$/);
    if (match) {
      return match[1].toLowerCase();
    }
  }
  const mime = (mimeType || '').toLowerCase();
  if (mime.includes('quicktime') || mime.includes('mov')) return 'mov';
  if (mime.includes('webm')) return 'webm';
  if (mime.includes('x-m4v') || mime.includes('m4v')) return 'm4v';
  if (mime.includes('avi')) return 'avi';
  if (mime.includes('3gpp')) return '3gp';
  return 'mp4';
}

function makeAsciiSlug(text: string, fallback = 'item'): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 32);
  return cleaned || fallback;
}

function makeDownloadFileName(programTitle: string): string {
  const cleanTitle = programTitle
    .trim()
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 48);
  const datePart = new Date().toISOString().split('T')[0];
  return `${cleanTitle || 'FitPlan_Split'}_${datePart}.zip`;
}

function extractLocalStorageKeys(ex: Exercise): string[] {
  const keys = new Set<string>();
  if (ex.videoUrl?.startsWith('local://')) {
    const k = ex.videoUrl.replace('local://', '').trim();
    if (k) keys.add(k);
  }
  if (Array.isArray(ex.videos)) {
    for (const v of ex.videos) {
      if (v.type === 'local_upload' || v.url?.startsWith('local://')) {
        const k = (v.storageKey || v.url?.replace('local://', '') || '').trim();
        if (k) keys.add(k);
      }
    }
  }
  return Array.from(keys);
}

function countExternalLinksInDays(days: WorkoutDay[]): number {
  let count = 0;
  for (const day of days) {
    for (const ex of day.exercises || []) {
      const hasExternalUrl =
        Boolean(ex.videoUrl && !ex.videoUrl.startsWith('local://')) ||
        Boolean(ex.youtubeVideoId) ||
        Boolean(
          ex.videos?.some(
            (v) => v.type !== 'local_upload' && v.url && !v.url.startsWith('local://')
          )
        );
      if (hasExternalUrl) count++;
    }
  }
  return count;
}

export function getSplitVideoSummary(
  program: WorkoutProgram,
  liveDays?: WorkoutDay[]
): SplitZipVideoSummary {
  const days = liveDays && liveDays.length > 0 ? liveDays : program.days || [];
  const uniqueLocalKeys = new Set<string>();
  let totalExercises = 0;
  let externalLinksCount = 0;

  for (const day of days) {
    for (const ex of day.exercises || []) {
      totalExercises++;
      const keys = extractLocalStorageKeys(ex);
      keys.forEach((k) => uniqueLocalKeys.add(k));
      const hasExternalUrl =
        Boolean(ex.videoUrl && !ex.videoUrl.startsWith('local://')) ||
        Boolean(ex.youtubeVideoId) ||
        Boolean(
          ex.videos?.some(
            (v) => v.type !== 'local_upload' && v.url && !v.url.startsWith('local://')
          )
        );
      if (hasExternalUrl) externalLinksCount++;
    }
  }

  return {
    totalExercises,
    localVideosCount: uniqueLocalKeys.size,
    externalLinksCount,
  };
}

export async function exportSplitToZipBlob(
  program: WorkoutProgram,
  liveDays?: WorkoutDay[],
  onProgress?: (percent: number, stage: string) => void
): Promise<SplitZipExportResult> {
  const daysToExport: WorkoutDay[] =
    liveDays && liveDays.length > 0 ? liveDays : program.days || [];

  const keyToMeta = new Map<string, { exerciseIds: Set<string>; hintName: string }>();

  for (const day of daysToExport) {
    for (const ex of day.exercises || []) {
      const keys = extractLocalStorageKeys(ex);
      for (const k of keys) {
        const existing = keyToMeta.get(k);
        if (existing) {
          existing.exerciseIds.add(ex.id);
        } else {
          keyToMeta.set(k, {
            exerciseIds: new Set([ex.id]),
            hintName: ex.name,
          });
        }
      }
    }
  }

  const zip = new JSZip();
  const videoEntries: SplitZipVideoEntry[] = [];
  let missingVideosCount = 0;
  let totalVideosBytes = 0;

  const uniqueKeys = Array.from(keyToMeta.keys());
  onProgress?.(5, 'ვიდეოების შეგროვება...');

  for (let i = 0; i < uniqueKeys.length; i++) {
    const storageKey = uniqueKeys[i];
    const meta = keyToMeta.get(storageKey)!;
    const record = await getLocalVideoRecord(storageKey);

    if (record && record.blob && record.blob.size > 0) {
      const ext = getExtensionFromNameOrMime(record.fileName, record.mimeType);
      const slug = makeAsciiSlug(record.fileName || meta.hintName, `video_${i + 1}`);
      const zipPath = `videos/${String(i + 1).padStart(3, '0')}_${slug}.${ext}`;

      zip.file(zipPath, record.blob, {
        compression: 'STORE',
      });

      totalVideosBytes += record.sizeBytes || record.blob.size;

      videoEntries.push({
        storageKey,
        zipPath,
        fileName: record.fileName || `${meta.hintName}.${ext}`,
        mimeType: record.mimeType || record.blob.type || 'video/mp4',
        sizeBytes: record.sizeBytes || record.blob.size,
        exerciseIds: Array.from(meta.exerciseIds),
      });
    } else {
      missingVideosCount++;
    }

    if (uniqueKeys.length > 0) {
      const prepPct = Math.round(5 + ((i + 1) / uniqueKeys.length) * 35);
      onProgress?.(prepPct, `ვიდეოების მომზადება (${i + 1}/${uniqueKeys.length})...`);
    }
  }

  const manifest: SplitZipManifest = {
    format: 'fitplan_split_zip_v1',
    exportedAt: new Date().toISOString(),
    program: {
      ...program,
      days: daysToExport,
    },
    videoEntries,
  };

  zip.file('split.json', JSON.stringify(manifest, null, 2), {
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  onProgress?.(45, 'ZIP არქივის შექმნა...');

  const blob = await zip.generateAsync(
    { type: 'blob' },
    (metadata) => {
      const pct = Math.round(45 + metadata.percent * 0.55);
      onProgress?.(Math.min(99, pct), 'ZIP არქივის შეფუთვა...');
    }
  );

  onProgress?.(100, 'მზადაა!');

  return {
    blob,
    fileName: makeDownloadFileName(program.title),
    exportedVideosCount: videoEntries.length,
    missingVideosCount,
    externalLinksCount: countExternalLinksInDays(daysToExport),
    totalSizeBytes: blob.size || totalVideosBytes,
  };
}

export function triggerZipDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 30000);
}

export async function importSplitFromZipFile(
  file: File,
  onProgress?: (percent: number, stage: string) => void
): Promise<SplitZipImportResult> {
  onProgress?.(5, 'ZIP ფაილის გახსნა...');
  const zip = await JSZip.loadAsync(file);

  let manifestEntry = zip.file('split.json');
  if (!manifestEntry) {
    const matched = zip.file(/(^|\/)split\.json$/i);
    if (matched && matched.length > 0) {
      manifestEntry = matched[0];
    }
  }

  if (!manifestEntry) {
    throw new Error('ZIP არქივში სპლიტის ფაილი (split.json) ვერ მოიძებნა.');
  }

  onProgress?.(15, 'სპლიტის მონაცემების წაკითხვა...');
  const manifestText = await manifestEntry.async('text');
  let parsed: SplitZipManifest;
  try {
    parsed = JSON.parse(manifestText) as SplitZipManifest;
  } catch {
    throw new Error('split.json ფაილის ფორმატი დაზიანებულია.');
  }

  if (
    !parsed ||
    parsed.format !== 'fitplan_split_zip_v1' ||
    !parsed.program ||
    !Array.isArray(parsed.program.days) ||
    parsed.program.days.length === 0
  ) {
    throw new Error('არჩეული ZIP ფაილი არ შეიცავს FitPlan სპლიტს.');
  }

  const videoEntries = Array.isArray(parsed.videoEntries) ? parsed.videoEntries : [];
  const keyMap = new Map<string, string>();
  const restoredEntryByNewKey = new Map<string, SplitZipVideoEntry>();
  let restoredVideosCount = 0;
  let failedVideosCount = 0;

  for (let i = 0; i < videoEntries.length; i++) {
    const entry = videoEntries[i];
    let zipVideoFile = zip.file(entry.zipPath);
    if (!zipVideoFile && entry.zipPath) {
      const baseName = entry.zipPath.split('/').pop() || '';
      if (baseName) {
        const candidates = zip.file(new RegExp(`(^|/)${baseName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));
        if (candidates && candidates.length > 0) {
          zipVideoFile = candidates[0];
        }
      }
    }

    if (!zipVideoFile) {
      failedVideosCount++;
      continue;
    }

    try {
      const uint8 = await zipVideoFile.async('uint8array');
      const copyBuffer = new Uint8Array(uint8.byteLength);
      copyBuffer.set(uint8);
      const blob = new Blob([copyBuffer.buffer], {
        type: entry.mimeType || 'video/mp4',
      });

      const newStorageKey = `zip_vid_${Date.now()}_${i}_${Math.random().toString(36).slice(2, 6)}`;
      await saveLocalVideo(newStorageKey, blob, entry.fileName || 'ვარჯიშის ვიდეო');

      keyMap.set(entry.storageKey, newStorageKey);
      restoredEntryByNewKey.set(newStorageKey, entry);
      restoredVideosCount++;
    } catch (err) {
      console.error('Failed to restore video from zip:', entry.zipPath, err);
      failedVideosCount++;
    }

    const pct = Math.round(20 + ((i + 1) / Math.max(1, videoEntries.length)) * 70);
    onProgress?.(pct, `ვიდეოების ჩასმა მოწყობილობაში (${i + 1}/${videoEntries.length})...`);
  }

  onProgress?.(94, 'სავარჯიშოებისა და ვიდეოების მიბმა...');

  const remappedDays: WorkoutDay[] = parsed.program.days.map((day) => ({
    ...day,
    exercises: (day.exercises || []).map((ex) => {
      let nextVideos: ExerciseVideoSource[] | undefined = Array.isArray(ex.videos)
        ? ex.videos.map((v) => {
            if (v.type === 'local_upload' || v.url?.startsWith('local://')) {
              const oldKey = (v.storageKey || v.url?.replace('local://', '') || '').trim();
              const newKey = keyMap.get(oldKey);
              if (newKey) {
                return {
                  ...v,
                  type: 'local_upload',
                  storageKey: newKey,
                  url: `local://${newKey}`,
                };
              }
            }
            return { ...v };
          })
        : undefined;

      let nextVideoUrl = ex.videoUrl;
      if (nextVideoUrl?.startsWith('local://')) {
        const oldKey = nextVideoUrl.replace('local://', '').trim();
        const newKey = keyMap.get(oldKey);
        if (newKey) {
          nextVideoUrl = `local://${newKey}`;
        }
      }

      // If any restored video referenced this exerciseId but didn't appear in ex.videos, ensure it's attached
      for (const [newKey, entry] of restoredEntryByNewKey.entries()) {
        if (entry.exerciseIds.includes(ex.id)) {
          const alreadyListed = nextVideos?.some((v) => v.storageKey === newKey || v.url === `local://${newKey}`);
          if (!alreadyListed) {
            const addedSource: ExerciseVideoSource = {
              id: `src_zip_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
              title: `📁 ${entry.fileName.replace(/\.[^/.]+$/, '') || ex.name}`,
              type: 'local_upload',
              storageKey: newKey,
              url: `local://${newKey}`,
              isPrimary: true,
              createdAt: Date.now(),
            };
            nextVideos = [
              addedSource,
              ...(nextVideos || []).map((v) => ({ ...v, isPrimary: false })),
            ];
          }
        }
      }

      // Ensure local_upload primary takes priority for active videoUrl
      const primaryLocal = nextVideos?.find(
        (v) => (v.type === 'local_upload' || v.url?.startsWith('local://')) && v.isPrimary && v.storageKey
      ) || nextVideos?.find(
        (v) => (v.type === 'local_upload' || v.url?.startsWith('local://')) && v.storageKey
      );
      if (primaryLocal?.storageKey) {
        nextVideoUrl = `local://${primaryLocal.storageKey}`;
        if (nextVideos) {
          nextVideos = nextVideos.map((v) => ({
            ...v,
            isPrimary: v.id === primaryLocal.id,
          }));
        }
      }

      return {
        ...ex,
        videoUrl: nextVideoUrl,
        videos: nextVideos,
      };
    }),
  }));

  const newProgramId = `zip_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const activeDaysCount = remappedDays.filter((d) => !d.isRestDay).length;

  const importedProgram: WorkoutProgram = {
    ...parsed.program,
    id: newProgramId,
    daysPerWeek: activeDaysCount || parsed.program.daysPerWeek || 4,
    days: remappedDays,
    custom: true,
  };

  onProgress?.(100, 'დასრულდა!');

  return {
    program: importedProgram,
    restoredVideosCount,
    failedVideosCount,
    externalLinksCount: countExternalLinksInDays(remappedDays),
  };
}

export function formatBytesCompact(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
