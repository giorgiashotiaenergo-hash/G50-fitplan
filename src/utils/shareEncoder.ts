import { WorkoutDay, WorkoutProgram, Exercise, ExerciseVideoSource } from '../types/workout';

export interface EncodedProgramMetadata {
  badge?: string;
  tagline?: string;
  goal?: string;
  intensity?: WorkoutProgram['intensity'];
  durationWeeks?: string;
  description?: string;
  iconName?: string;
}

export interface EncodedProgramPayload {
  title: string;
  badge?: string;
  tagline?: string;
  goal?: string;
  intensity?: WorkoutProgram['intensity'];
  durationWeeks?: string;
  description?: string;
  iconName?: string;
  days: WorkoutDay[];
}

function filterShareableVideos(videos?: ExerciseVideoSource[]) {
  if (!Array.isArray(videos)) return undefined;
  const clean = videos.filter(
    (v) => v.type !== 'local_upload' && v.url && !v.url.startsWith('local://')
  );
  return clean.length > 0 ? clean : undefined;
}

/**
 * Safely encodes an individual split/program and its exercises/videos into a base64 string for URL sharing.
 */
export function encodeProgramPayload(
  programTitle: string,
  days: WorkoutDay[],
  meta?: EncodedProgramMetadata
): string {
  try {
    const compact: Record<string, unknown> = {
      t: programTitle,
      ...(meta?.badge ? { b: meta.badge } : {}),
      ...(meta?.tagline ? { tg: meta.tagline } : {}),
      ...(meta?.goal ? { g: meta.goal } : {}),
      ...(meta?.intensity ? { in: meta.intensity } : {}),
      ...(meta?.durationWeeks ? { dw: meta.durationWeeks } : {}),
      ...(meta?.description ? { desc: meta.description } : {}),
      ...(meta?.iconName ? { ic: meta.iconName } : {}),
      d: days.map((day) => ({
        id: day.id,
        n: day.name,
        ...(day.shortName ? { sn: day.shortName } : {}),
        ...(day.title && day.title !== day.name ? { tt: day.title } : {}),
        r: day.isRestDay,
        e: day.exercises.map((ex) => {
          const shareableVideos = filterShareableVideos(ex.videos);
          const shareablePrimaryUrl =
            ex.videoUrl && !ex.videoUrl.startsWith('local://') ? ex.videoUrl : undefined;

          return {
            id: ex.id,
            n: ex.name,
            mg: ex.muscleGroup,
            s: ex.defaultSets,
            r: ex.defaultReps,
            sr: ex.setsReps,
            ...(shareablePrimaryUrl ? { vu: shareablePrimaryUrl } : {}),
            ...(ex.youtubeVideoId ? { yt: ex.youtubeVideoId } : {}),
            ...(shareableVideos
              ? {
                  v: shareableVideos.map((v) => ({
                    id: v.id,
                    t: v.title,
                    u: v.url,
                    tp: v.type,
                    ip: v.isPrimary,
                  })),
                }
              : {}),
            ...(ex.tips ? { tp: ex.tips } : {}),
            ...(ex.breathingCue ? { bc: ex.breathingCue } : {}),
            ...(ex.mistakesToAvoid ? { ma: ex.mistakesToAvoid } : {}),
            ...(ex.suggestedWeights ? { sw: ex.suggestedWeights } : {}),
            ...(ex.isTimed ? { tm: ex.isTimed } : {}),
            ...(ex.timerDurationSeconds ? { td: ex.timerDurationSeconds } : {}),
          };
        }),
      })),
    };

    const jsonString = JSON.stringify(compact);
    return btoa(encodeURIComponent(jsonString));
  } catch (err) {
    console.error('Failed to encode program for URL sharing:', err);
    return '';
  }
}

/**
 * Safely decodes a base64 payload from URL into a valid program structure.
 */
export function decodeProgramPayload(encoded: string): EncodedProgramPayload | null {
  try {
    let jsonString = '';
    const cleanEncoded = decodeURIComponent(encoded);

    try {
      jsonString = decodeURIComponent(atob(cleanEncoded));
    } catch {
      // Fallback to binary byte decoder
      const binary = atob(cleanEncoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      jsonString = new TextDecoder().decode(bytes);
    }

    const compact = JSON.parse(jsonString);

    if (!compact || !compact.d || !Array.isArray(compact.d)) {
      return null;
    }

    const days: WorkoutDay[] = compact.d.map((d: any, dIdx: number) => ({
      id: d.id || `day_${dIdx}_${Math.random().toString(36).substring(2, 6)}`,
      dayIndex: dIdx + 1,
      name: d.n || 'სავარჯიშო დღე',
      shortName: d.sn || (d.n || 'დღე').substring(0, 3),
      title: d.tt || d.n || 'სავარჯიშო დღე',
      isRestDay: !!d.r,
      exercises: Array.isArray(d.e)
        ? d.e.map((e: any, eIdx: number) => {
            const decodedVideos: ExerciseVideoSource[] | undefined = Array.isArray(e.v)
              ? e.v
                  .filter((v: any) => v.tp !== 'local_upload' && v.u && !String(v.u).startsWith('local://'))
                  .map((v: any, vIdx: number) => ({
                    id: v.id || `vid_${vIdx}_${Math.random().toString(36).substring(2, 6)}`,
                    title: v.t || 'ვიდეო ინსტრუქცია',
                    url: v.u || '',
                    type: v.tp || 'url',
                    isPrimary: !!v.ip,
                    createdAt: Date.now(),
                  }))
              : undefined;

            const safeVideoUrl =
              e.vu && !String(e.vu).startsWith('local://')
                ? e.vu
                : decodedVideos && decodedVideos[0]?.url
                ? decodedVideos[0].url
                : '';

            const exItem: Exercise = {
              id: e.id || `ex_${eIdx}_${Math.random().toString(36).substring(2, 6)}`,
              name: e.n || 'ვარჯიში',
              muscleGroup: e.mg || 'ზოგადი',
              defaultSets: e.s || 3,
              defaultReps: e.r || '10-12',
              setsReps: e.sr || `${e.s || 3}×${e.r || '10-12'}`,
              videoUrl: safeVideoUrl,
              youtubeVideoId: e.yt,
              videos: decodedVideos,
              tips: e.tp,
              breathingCue: e.bc,
              mistakesToAvoid: e.ma,
              suggestedWeights: e.sw,
              isTimed: e.tm,
              timerDurationSeconds: e.td,
            };
            return exItem;
          })
        : [],
    }));

    return {
      title: compact.t || 'გაზიარებული კოლექცია',
      badge: compact.b || 'გაზიარებული',
      tagline: compact.tg,
      goal: compact.g,
      intensity: compact.in,
      durationWeeks: compact.dw,
      description:
        compact.desc || 'მეგობრის მიერ გაზიარებული სავარჯიშო პროგრამა დეტალური ვიდეოებით.',
      iconName: compact.ic,
      days,
    };
  } catch (err) {
    console.error('Failed to decode shared program payload:', err);
    return null;
  }
}
