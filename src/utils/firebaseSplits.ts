import {
  collection,
  doc,
  query,
  where,
  onSnapshot,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
  getDoc,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from './firebaseSlogans';
import { WorkoutProgram, WorkoutDay, Exercise, ExerciseVideoSource } from '../types/workout';
import { normalizeGmail, sanitizeAllowedEmails } from './firebaseFolders';

export const SHARED_SPLITS_COLLECTION = 'shared_splits';

export interface SharedWorkoutSplit {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  sourceProgramId: string;
  title: string;
  tagline: string;
  badge: string;
  goal: string;
  intensity: string;
  daysPerWeek: number;
  durationWeeks: string;
  description: string;
  iconName: string;
  allowedEmails: string[];
  days: WorkoutDay[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function sanitizeSplitDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `split_${Date.now()}`;
}

function sanitizeVideosForFirestore(videos?: ExerciseVideoSource[]): ExerciseVideoSource[] | undefined {
  if (!Array.isArray(videos)) return undefined;
  const clean = videos
    .filter((v) => v.type !== 'local_upload' && v.url && !v.url.startsWith('local://'))
    .slice(0, 10)
    .map((v) => ({
      id: String(v.id || `v_${Date.now()}`).slice(0, 128),
      title: String(v.title || 'ვიდეო').slice(0, 160),
      type: (v.type === 'preset' ? 'preset' : 'url') as 'url' | 'preset',
      url: String(v.url || '').slice(0, 500),
      isPrimary: Boolean(v.isPrimary),
      createdAt: typeof v.createdAt === 'number' ? v.createdAt : Date.now(),
    }));
  return clean.length > 0 ? clean : undefined;
}

function sanitizeExerciseForFirestore(ex: Exercise): Exercise {
  const safeVideoUrl =
    ex.videoUrl && !ex.videoUrl.startsWith('local://') ? ex.videoUrl.slice(0, 500) : '';
  const safeVideos = sanitizeVideosForFirestore(ex.videos);

  const clean: Exercise = {
    id: String(ex.id || `ex_${Date.now()}`).slice(0, 128),
    name: String(ex.name || 'ვარჯიში').slice(0, 160),
    setsReps: String(ex.setsReps || `${ex.defaultSets || 3}×${ex.defaultReps || '10-12'}`).slice(0, 60),
    muscleGroup: String(ex.muscleGroup || 'ზოგადი').slice(0, 80),
    defaultSets: Number.isFinite(ex.defaultSets) ? Math.max(1, Math.min(20, Math.round(ex.defaultSets))) : 3,
    defaultReps: String(ex.defaultReps || '10-12').slice(0, 40),
  };

  if (safeVideoUrl) clean.videoUrl = safeVideoUrl;
  if (ex.youtubeVideoId) clean.youtubeVideoId = String(ex.youtubeVideoId).slice(0, 64);
  if (safeVideos) clean.videos = safeVideos;
  if (ex.isTimed) clean.isTimed = true;
  if (typeof ex.timerDurationSeconds === 'number' && ex.timerDurationSeconds > 0) {
    clean.timerDurationSeconds = Math.round(ex.timerDurationSeconds);
  }
  if (Array.isArray(ex.tips) && ex.tips.length > 0) {
    clean.tips = ex.tips.slice(0, 8).map((t) => String(t).slice(0, 240));
  }
  if (ex.breathingCue) clean.breathingCue = String(ex.breathingCue).slice(0, 240);
  if (Array.isArray(ex.mistakesToAvoid) && ex.mistakesToAvoid.length > 0) {
    clean.mistakesToAvoid = ex.mistakesToAvoid.slice(0, 8).map((m) => String(m).slice(0, 240));
  }
  if (Array.isArray(ex.suggestedWeights) && ex.suggestedWeights.length > 0) {
    clean.suggestedWeights = ex.suggestedWeights.slice(0, 10).map((w) => String(w).slice(0, 40));
  }

  return clean;
}

function sanitizeDaysForFirestore(days: WorkoutDay[]): WorkoutDay[] {
  return days.slice(0, 14).map((d, idx) => ({
    id: String(d.id || `day_${idx + 1}`).slice(0, 64),
    dayIndex: typeof d.dayIndex === 'number' ? Math.round(d.dayIndex) : idx + 1,
    name: String(d.name || `დღე ${idx + 1}`).slice(0, 60),
    shortName: String(d.shortName || (d.name || 'დღე').slice(0, 3)).slice(0, 20),
    title: String(d.title || d.name || `დღე ${idx + 1}`).slice(0, 120),
    isRestDay: Boolean(d.isRestDay),
    exercises: Array.isArray(d.exercises)
      ? d.exercises.slice(0, 30).map(sanitizeExerciseForFirestore)
      : [],
  }));
}

export function subscribeToOwnedSharedSplits(
  ownerUid: string,
  onUpdate: (splits: SharedWorkoutSplit[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, SHARED_SPLITS_COLLECTION),
    where('ownerUid', '==', ownerUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedWorkoutSplit[] = snapshot.docs.map((d) => ({
        ...(d.data() as SharedWorkoutSplit),
        id: d.id,
      }));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_SPLITS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeToIncomingSharedSplits(
  userEmail: string,
  onUpdate: (splits: SharedWorkoutSplit[]) => void,
  onError?: (err: Error) => void
): () => void {
  const cleanEmail = normalizeGmail(userEmail);
  const q = query(
    collection(db, SHARED_SPLITS_COLLECTION),
    where('allowedEmails', 'array-contains', cleanEmail)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedWorkoutSplit[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as SharedWorkoutSplit),
          id: d.id,
        }))
        .filter((s) => s.ownerEmail?.toLowerCase() !== cleanEmail);
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_SPLITS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function upsertSharedWorkoutSplit(params: {
  existingDocId?: string;
  program: WorkoutProgram;
  days: WorkoutDay[];
  allowedEmails: string[];
}): Promise<SharedWorkoutSplit> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) {
    throw new Error('საჭიროა დადასტურებული Google ანგარიშით ავტორიზაცია.');
  }

  const safeProgramId = sanitizeSplitDocId(params.program.id);
  const docId = sanitizeSplitDocId(
    params.existingDocId || `split_${user.uid.slice(0, 12)}_${safeProgramId.slice(0, 64)}`
  );

  const docRef = doc(db, SHARED_SPLITS_COLLECTION, docId);
  const path = `${SHARED_SPLITS_COLLECTION}/${docId}`;
  const cleanDays = sanitizeDaysForFirestore(params.days);

  const cleanPayload: SharedWorkoutSplit = {
    id: docId,
    ownerUid: user.uid,
    ownerEmail: normalizeGmail(user.email),
    sourceProgramId: safeProgramId,
    title: (params.program.title.trim() || 'სავარჯიშო სპლიტი').slice(0, 120),
    tagline: (params.program.tagline || '').slice(0, 240),
    badge: (params.program.badge || 'გაზიარებული').slice(0, 60),
    goal: (params.program.goal || '').slice(0, 160),
    intensity: String(params.program.intensity || 'საშუალო').slice(0, 40),
    daysPerWeek: Math.max(0, Math.min(14, cleanDays.filter((d) => !d.isRestDay).length || params.program.daysPerWeek || 0)),
    durationWeeks: String(params.program.durationWeeks || '8 კვირა').slice(0, 40),
    description: (params.program.description || '').slice(0, 500),
    iconName: String(params.program.iconName || 'Dumbbell').slice(0, 40),
    allowedEmails: sanitizeAllowedEmails(params.allowedEmails),
    days: cleanDays,
  };

  try {
    let exists = false;
    try {
      const existingSnap = await getDoc(docRef);
      exists = existingSnap.exists();
    } catch {
      exists = false;
    }

    if (exists) {
      await updateDoc(docRef, {
        title: cleanPayload.title,
        tagline: cleanPayload.tagline,
        badge: cleanPayload.badge,
        goal: cleanPayload.goal,
        intensity: cleanPayload.intensity,
        daysPerWeek: cleanPayload.daysPerWeek,
        durationWeeks: cleanPayload.durationWeeks,
        description: cleanPayload.description,
        iconName: cleanPayload.iconName,
        allowedEmails: cleanPayload.allowedEmails,
        days: cleanPayload.days,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return cleanPayload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateSharedSplitEmails(
  splitId: string,
  allowedEmails: string[]
): Promise<string[]> {
  const cleanEmails = sanitizeAllowedEmails(allowedEmails);
  const safeId = sanitizeSplitDocId(splitId);
  const docRef = doc(db, SHARED_SPLITS_COLLECTION, safeId);
  const path = `${SHARED_SPLITS_COLLECTION}/${safeId}`;

  try {
    await updateDoc(docRef, {
      allowedEmails: cleanEmails,
      updatedAt: serverTimestamp(),
    });
    return cleanEmails;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSharedWorkoutSplit(splitId: string): Promise<void> {
  const safeId = sanitizeSplitDocId(splitId);
  const docRef = doc(db, SHARED_SPLITS_COLLECTION, safeId);
  const path = `${SHARED_SPLITS_COLLECTION}/${safeId}`;

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function convertSharedSplitToProgram(split: SharedWorkoutSplit): WorkoutProgram {
  const validIntensities: WorkoutProgram['intensity'][] = ['ზომიერი', 'საშუალო', 'მაღალი', 'ინტენსიური'];
  const intensity = validIntensities.includes(split.intensity as WorkoutProgram['intensity'])
    ? (split.intensity as WorkoutProgram['intensity'])
    : 'საშუალო';

  return {
    id: `shared_split_${split.id}`,
    title: split.title,
    tagline: split.tagline || `გაზიარებულია: ${split.ownerEmail}`,
    badge: split.badge || 'გაზიარებული',
    goal: split.goal || 'გაზიარებული სავარჯიშო პროგრამა',
    intensity,
    daysPerWeek: split.daysPerWeek || split.days.filter((d) => !d.isRestDay).length || 4,
    durationWeeks: split.durationWeeks || '8 კვირა',
    description: split.description || `მეგობრის (${split.ownerEmail}) მიერ გაზიარებული ინდივიდუალური სპლიტი.`,
    suitableFor: 'ყველასთვის',
    iconName: split.iconName || 'Sparkles',
    days: split.days,
    custom: true,
  };
}
