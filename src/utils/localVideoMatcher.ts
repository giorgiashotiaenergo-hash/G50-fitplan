import { WorkoutDay, Exercise, ExerciseVideoSource } from '../types/workout';
import { saveLocalVideo } from './videoStorage';

export function normalizeName(str: string): string {
  return str
    .toLowerCase()
    .replace(/\.[^/.]+$/, '') // Remove file extensions (.mp4, .mov, .webm, etc.)
    .replace(/\(.*?\)/g, '') // Remove parenthesis like (power lift), (plate loaded)
    .replace(/[^a-z0-9\u10A0-\u10FF]/g, '') // Keep alphanumeric and Georgian characters
    .trim();
}

/**
 * Tokenize string to check keyword overlap (e.g. "seated cable row" vs "cable seated row")
 */
function getTokens(str: string): Set<string> {
  const words = str
    .toLowerCase()
    .replace(/\.[^/.]+$/, '')
    .replace(/[^a-z0-9\u10A0-\u10FF]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2);
  return new Set(words);
}

export interface LocalMatchedFile {
  file: File;
  storageKey: string;
  matchedExerciseId?: string;
  matchedExerciseName?: string;
}

/**
 * Synchronize local video files into IndexedDB and link them to exercises in WorkoutDay[]
 */
export async function syncLocalFilesToExercises(
  days: WorkoutDay[],
  files: File[],
  onProgress?: (processed: number, total: number) => void
): Promise<{
  updatedDays: WorkoutDay[];
  matchedCount: number;
  totalFiles: number;
  unmatchedFiles: File[];
}> {
  const videoFiles = files.filter((f) =>
    f.type.startsWith('video/') || /\.(mp4|mov|webm|m4v|avi|mkv)$/i.test(f.name)
  );

  let matchedCount = 0;
  const unmatchedFiles: File[] = [];

  // Flatten exercises for quick lookup
  const allExercises: { dayId: string; exercise: Exercise }[] = [];
  days.forEach((day) => {
    day.exercises.forEach((ex) => {
      allExercises.push({ dayId: day.id, exercise: ex });
    });
  });

  // Map to hold exerciseId -> local video source
  const exerciseVideoMap = new Map<string, ExerciseVideoSource>();

  for (let i = 0; i < videoFiles.length; i++) {
    const file = videoFiles[i];
    const normFileName = normalizeName(file.name);
    const fileTokens = getTokens(file.name);

    // Try finding matching exercise
    let matchedEx: Exercise | undefined;

    // 1. Exact normalized match
    matchedEx = allExercises.find((item) => normalizeName(item.exercise.name) === normFileName)?.exercise;

    // 2. Substring match
    if (!matchedEx) {
      matchedEx = allExercises.find((item) => {
        const normEx = normalizeName(item.exercise.name);
        return normFileName.includes(normEx) || normEx.includes(normFileName);
      })?.exercise;
    }

    // 3. Token set similarity match (all major words overlap)
    if (!matchedEx) {
      matchedEx = allExercises.find((item) => {
        const exTokens = getTokens(item.exercise.name);
        if (exTokens.size === 0 || fileTokens.size === 0) return false;
        let overlap = 0;
        fileTokens.forEach((t) => {
          if (exTokens.has(t)) overlap++;
        });
        return overlap >= Math.min(2, exTokens.size);
      })?.exercise;
    }

    if (matchedEx) {
      const storageKey = `local_vid_${matchedEx.id}_${Date.now()}_${i}`;
      await saveLocalVideo(storageKey, file, file.name);

      const source: ExerciseVideoSource = {
        id: `local_src_${matchedEx.id}_${Date.now()}`,
        title: `📱 ${file.name.replace(/\.[^/.]+$/, '')}`,
        type: 'local_upload',
        storageKey,
        url: `local://${storageKey}`,
        isPrimary: true,
        createdAt: Date.now(),
      };

      exerciseVideoMap.set(matchedEx.id, source);
      matchedCount++;
    } else {
      unmatchedFiles.push(file);
    }

    if (onProgress) {
      onProgress(i + 1, videoFiles.length);
    }
  }

  // Build updated days structure
  const updatedDays = days.map((day) => ({
    ...day,
    exercises: day.exercises.map((ex) => {
      const newSource = exerciseVideoMap.get(ex.id);
      if (newSource) {
        const existing = (ex.videos || []).filter((v) => v.type !== 'local_upload');
        return {
          ...ex,
          videoUrl: newSource.url,
          videos: [newSource, ...existing.map((v) => ({ ...v, isPrimary: false }))],
        };
      }
      return ex;
    }),
  }));

  return {
    updatedDays,
    matchedCount,
    totalFiles: videoFiles.length,
    unmatchedFiles,
  };
}
