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
import { WorkoutDay, ExerciseVideoSource } from '../types/workout';
import { normalizeName } from './driveStorage';

export const SHARED_FOLDERS_COLLECTION = 'shared_video_folders';

export interface SharedVideoMapping {
  exerciseId: string;
  exerciseName: string;
  title: string;
  fileId: string;
  embedUrl: string;
}

export interface SharedVideoFolder {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  folderName: string;
  driveFolderId: string;
  allowedEmails: string[];
  videos: SharedVideoMapping[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function normalizeGmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidGmailOrEmail(email: string): boolean {
  const clean = normalizeGmail(email);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean) && clean.length >= 3 && clean.length <= 200;
}

export function sanitizeFolderIdForDoc(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `folder_${Date.now()}`;
}

export function sanitizeSharedVideos(days: WorkoutDay[]): SharedVideoMapping[] {
  const mappings: SharedVideoMapping[] = [];
  for (const day of days) {
    for (const ex of day.exercises) {
      const primaryDrive =
        ex.videos?.find((v) => v.isPrimary && v.url && !v.url.startsWith('local://')) ||
        ex.videos?.find((v) => v.url && !v.url.startsWith('local://'));
      const candidateUrl = primaryDrive?.url || (ex.videoUrl && !ex.videoUrl.startsWith('local://') ? ex.videoUrl : '');

      if (!candidateUrl) continue;

      const fileIdMatch = candidateUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
      const fileId = fileIdMatch ? fileIdMatch[1] : primaryDrive?.id?.replace(/^drive_/, '') || '';

      mappings.push({
        exerciseId: ex.id.slice(0, 128),
        exerciseName: ex.name.slice(0, 160),
        title: (primaryDrive?.title || `📹 ${ex.name}`).slice(0, 200),
        fileId: fileId.slice(0, 128),
        embedUrl: candidateUrl.slice(0, 500),
      });

      if (mappings.length >= 100) return mappings;
    }
  }
  return mappings;
}

export function sanitizeAllowedEmails(emails: string[]): string[] {
  const unique = new Set<string>();
  for (const e of emails) {
    const clean = normalizeGmail(e);
    if (isValidGmailOrEmail(clean)) {
      unique.add(clean);
      if (unique.size >= 50) break;
    }
  }
  return Array.from(unique);
}

/**
 * Subscribe to folders owned by the currently logged-in user
 */
export function subscribeToOwnedFolders(
  ownerUid: string,
  onUpdate: (folders: SharedVideoFolder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, SHARED_FOLDERS_COLLECTION),
    where('ownerUid', '==', ownerUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedVideoFolder[] = snapshot.docs.map((d) => ({
        ...(d.data() as SharedVideoFolder),
        id: d.id,
      }));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_FOLDERS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

/**
 * Subscribe to folders shared WITH the currently logged-in user's email
 */
export function subscribeToIncomingSharedFolders(
  userEmail: string,
  onUpdate: (folders: SharedVideoFolder[]) => void,
  onError?: (err: Error) => void
): () => void {
  const cleanEmail = normalizeGmail(userEmail);
  const q = query(
    collection(db, SHARED_FOLDERS_COLLECTION),
    where('allowedEmails', 'array-contains', cleanEmail)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedVideoFolder[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as SharedVideoFolder),
          id: d.id,
        }))
        .filter((f) => f.ownerEmail?.toLowerCase() !== cleanEmail);
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_FOLDERS_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

/**
 * Create or update a shared video folder record in Firestore
 */
export async function upsertSharedVideoFolder(params: {
  existingDocId?: string;
  folderName: string;
  driveFolderId: string;
  allowedEmails: string[];
  videos: SharedVideoMapping[];
}): Promise<SharedVideoFolder> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) {
    throw new Error('საჭიროა დადასტურებული Google ანგარიშით ავტორიზაცია.');
  }

  const cleanDriveId = params.driveFolderId.trim().slice(0, 128);
  const docId = sanitizeFolderIdForDoc(
    params.existingDocId ||
      (cleanDriveId ? `drive_${user.uid.slice(0, 12)}_${cleanDriveId}` : `folder_${user.uid.slice(0, 12)}_${Date.now()}`)
  );

  const docRef = doc(db, SHARED_FOLDERS_COLLECTION, docId);
  const path = `${SHARED_FOLDERS_COLLECTION}/${docId}`;

  const cleanPayload = {
    id: docId,
    ownerUid: user.uid,
    ownerEmail: normalizeGmail(user.email),
    folderName: (params.folderName.trim() || 'FitPlan GE ვიდეოები').slice(0, 120),
    driveFolderId: cleanDriveId,
    allowedEmails: sanitizeAllowedEmails(params.allowedEmails),
    videos: params.videos.slice(0, 100).map((v) => ({
      exerciseId: String(v.exerciseId || '').slice(0, 128),
      exerciseName: String(v.exerciseName || '').slice(0, 160),
      title: String(v.title || '').slice(0, 200),
      fileId: String(v.fileId || '').slice(0, 128),
      embedUrl: String(v.embedUrl || '').slice(0, 500),
    })),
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
        folderName: cleanPayload.folderName,
        driveFolderId: cleanPayload.driveFolderId,
        videos: cleanPayload.videos,
        allowedEmails: cleanPayload.allowedEmails,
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

export async function updateSharedFolderEmails(
  folderId: string,
  allowedEmails: string[]
): Promise<string[]> {
  const cleanEmails = sanitizeAllowedEmails(allowedEmails);
  const safeId = sanitizeFolderIdForDoc(folderId);
  const docRef = doc(db, SHARED_FOLDERS_COLLECTION, safeId);
  const path = `${SHARED_FOLDERS_COLLECTION}/${safeId}`;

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

export async function deleteSharedVideoFolder(folderId: string): Promise<void> {
  const safeId = sanitizeFolderIdForDoc(folderId);
  const docRef = doc(db, SHARED_FOLDERS_COLLECTION, safeId);
  const path = `${SHARED_FOLDERS_COLLECTION}/${safeId}`;

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Apply videos from a friend's shared folder onto current workout days
 */
export function applySharedFolderToDays(
  days: WorkoutDay[],
  folder: SharedVideoFolder
): { updatedDays: WorkoutDay[]; appliedCount: number } {
  let appliedCount = 0;

  const updatedDays = days.map((day) => ({
    ...day,
    exercises: day.exercises.map((ex) => {
      const normExName = normalizeName(ex.name);
      const match =
        folder.videos.find((v) => v.exerciseId === ex.id) ||
        folder.videos.find((v) => normalizeName(v.exerciseName) === normExName);

      if (!match || !match.embedUrl) return ex;

      appliedCount++;
      const sharedSource: ExerciseVideoSource = {
        id: `shared_${folder.id}_${match.fileId || ex.id}`,
        title: match.title || `📹 ${ex.name}`,
        type: 'preset',
        url: match.embedUrl,
        isPrimary: true,
        createdAt: Date.now(),
      };

      const existingVideos = (ex.videos || []).filter((v) => !v.id.startsWith(`shared_${folder.id}_`));
      return {
        ...ex,
        videoUrl: match.embedUrl,
        videos: [sharedSource, ...existingVideos.map((v) => ({ ...v, isPrimary: false }))],
      };
    }),
  }));

  return { updatedDays, appliedCount };
}
