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
import {
  ProfileSettingsSnapshot,
  SavedAppProfile,
  UserProfile,
  WorkoutDay,
  WorkoutProgram,
} from '../types/workout';
import { normalizeGmail, sanitizeAllowedEmails } from './firebaseFolders';
import {
  normalizeBiometricsSnapshot,
  normalizeSettingsSnapshot,
  sanitizeDaysForProfile,
  sanitizeProfileName,
  sanitizeProgramsForProfile,
} from './profileShare';

export const SHARED_PROFILES_COLLECTION = 'shared_profiles';

export interface FirestoreProfileBiometrics {
  name: string;
  age: number;
  gender: string;
  weightKg: number;
  heightCm: number;
  targetWeightKg: number;
  experienceLevel: string;
  primaryGoal: string;
  weeklyTrainingDays: number;
  activityLevel: string;
  injuriesOrLimitations: string;
  preferredTrainingTime: string;
  dietaryPreference: string;
  notes: string;
}

export interface FirestoreProfileSettings {
  theme: string;
  menuStyle: string;
  fontFamily: string;
  darkMode: boolean;
  soundEnabled: boolean;
  restTimerSeconds: number;
  slogansEnabled: boolean;
  customSlogansText: string;
  sloganTextSize: string;
  coachEnabled: boolean;
  coachAssistantId: string;
  coachNameZhora: string;
  coachNameLuka: string;
  coachNameNatia: string;
  coachCustomName: string;
  coachScale: number;
  coachFrameShape: string;
  coachRingStyle: string;
  coachRingColor: string;
  coachBgStyle: string;
  coachBgColor: string;
  appBgDim: number;
  coachEasyMove: string;
  coachMediumMove: string;
  coachHardMove: string;
  coachIdleWorkoutEnabled: boolean;
  showActiveProgramBar: boolean;
  showDailyHabitsBar: boolean;
  showDaySelectorBar: boolean;
  reminderEnabled: boolean;
  reminderTime: string;
  reminderDays: string[];
  reminderIncludeRestDays: boolean;
  reminderShowOnScreenBanner: boolean;
  reminderLiveWorkoutNotification: boolean;
  waterGoalMl: number;
  stepsGoal: number;
}

export interface SharedAppProfile {
  id: string;
  ownerUid: string;
  ownerEmail: string;
  profileName: string;
  allowedEmails: string[];
  biometrics: FirestoreProfileBiometrics;
  settings: FirestoreProfileSettings;
  activeProgramId: string;
  activeProgramTitle: string;
  activeDays: WorkoutDay[];
  customPrograms: WorkoutProgram[];
  deletedProgramIds: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function sanitizeProfileDocId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `profile_${Date.now()}`;
}

function buildStrictBiometricsForFirestore(bio: UserProfile): FirestoreProfileBiometrics {
  const clean = normalizeBiometricsSnapshot(bio);
  return {
    name: String(clean.name || '').slice(0, 120),
    age: Math.max(0, Math.min(120, Math.round(clean.age ?? 28))),
    gender: String(clean.gender || 'male').slice(0, 20),
    weightKg: Math.max(0, Math.min(400, Number(clean.weightKg ?? 80))),
    heightCm: Math.max(0, Math.min(260, Number(clean.heightCm ?? 180))),
    targetWeightKg: Math.max(0, Math.min(400, Number(clean.targetWeightKg ?? 83))),
    experienceLevel: String(clean.experienceLevel || 'intermediate').slice(0, 40),
    primaryGoal: String(clean.primaryGoal || 'hypertrophy').slice(0, 40),
    weeklyTrainingDays: Math.max(0, Math.min(14, Math.round(clean.weeklyTrainingDays ?? 4))),
    activityLevel: String(clean.activityLevel || 'moderate').slice(0, 40),
    injuriesOrLimitations: String(clean.injuriesOrLimitations || '').slice(0, 400),
    preferredTrainingTime: String(clean.preferredTrainingTime || 'evening').slice(0, 40),
    dietaryPreference: String(clean.dietaryPreference || '').slice(0, 200),
    notes: String(clean.notes || '').slice(0, 500),
  };
}

function buildStrictSettingsForFirestore(settings: ProfileSettingsSnapshot): FirestoreProfileSettings {
  const s = normalizeSettingsSnapshot(settings, false);
  return {
    theme: String(s.theme).slice(0, 40),
    menuStyle: String(s.menuStyle).slice(0, 40),
    fontFamily: String(s.fontFamily).slice(0, 40),
    darkMode: Boolean(s.darkMode),
    soundEnabled: Boolean(s.soundEnabled),
    restTimerSeconds: Math.max(5, Math.min(600, Math.round(s.restTimerSeconds))),
    slogansEnabled: Boolean(s.slogansEnabled),
    customSlogansText: String(s.customSlogansText || '').slice(0, 8000),
    sloganTextSize: String(s.sloganTextSize).slice(0, 20),
    coachEnabled: Boolean(s.coachEnabled),
    coachAssistantId: String(s.coachAssistantId).slice(0, 40),
    coachNameZhora: String(s.coachAssistantNames?.zhora || '').slice(0, 80),
    coachNameLuka: String(s.coachAssistantNames?.luka || '').slice(0, 80),
    coachNameNatia: String(s.coachAssistantNames?.natia || '').slice(0, 80),
    coachCustomName: String(s.coachAssistantNames?.custom || s.coachCustomName || '').slice(0, 80),
    coachScale: Math.max(0.4, Math.min(3.0, Number(s.coachScale))),
    coachFrameShape: String(s.coachFrameShape).slice(0, 40),
    coachRingStyle: String(s.coachRingStyle).slice(0, 40),
    coachRingColor: String(s.coachRingColor || '').slice(0, 32),
    coachBgStyle: String(s.coachBgStyle).slice(0, 40),
    coachBgColor: String(s.coachBgColor || '').slice(0, 32),
    appBgDim: Math.max(0.0, Math.min(1.0, Number(s.appBgDim))),
    coachEasyMove: String(s.coachEasyMove).slice(0, 40),
    coachMediumMove: String(s.coachMediumMove).slice(0, 40),
    coachHardMove: String(s.coachHardMove).slice(0, 40),
    coachIdleWorkoutEnabled: Boolean(s.coachIdleWorkoutEnabled),
    showActiveProgramBar: Boolean(s.showActiveProgramBar),
    showDailyHabitsBar: Boolean(s.showDailyHabitsBar),
    showDaySelectorBar: Boolean(s.showDaySelectorBar),
    reminderEnabled: Boolean(s.reminderSettings.enabled),
    reminderTime: String(s.reminderSettings.time || '18:00').slice(0, 16),
    reminderDays: Array.isArray(s.reminderSettings.days)
      ? s.reminderSettings.days.slice(0, 14).map((d) => String(d).slice(0, 32))
      : ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    reminderIncludeRestDays: Boolean(s.reminderSettings.includeRestDays),
    reminderShowOnScreenBanner: Boolean(s.reminderSettings.showOnScreenBanner),
    reminderLiveWorkoutNotification: Boolean(s.reminderSettings.liveWorkoutNotification),
    waterGoalMl: Math.max(250, Math.min(10000, Math.round(s.waterGoalMl ?? 2500))),
    stepsGoal: Math.max(500, Math.min(100000, Math.round(s.stepsGoal ?? 8000))),
  };
}

export function subscribeToOwnedSharedProfiles(
  ownerUid: string,
  onUpdate: (profiles: SharedAppProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const q = query(
    collection(db, SHARED_PROFILES_COLLECTION),
    where('ownerUid', '==', ownerUid)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedAppProfile[] = snapshot.docs.map((d) => ({
        ...(d.data() as SharedAppProfile),
        id: d.id,
      }));
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_PROFILES_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export function subscribeToIncomingSharedProfiles(
  userEmail: string,
  onUpdate: (profiles: SharedAppProfile[]) => void,
  onError?: (err: Error) => void
): () => void {
  const cleanEmail = normalizeGmail(userEmail);
  const q = query(
    collection(db, SHARED_PROFILES_COLLECTION),
    where('allowedEmails', 'array-contains', cleanEmail)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: SharedAppProfile[] = snapshot.docs
        .map((d) => ({
          ...(d.data() as SharedAppProfile),
          id: d.id,
        }))
        .filter((p) => p.ownerEmail?.toLowerCase() !== cleanEmail);
      onUpdate(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARED_PROFILES_COLLECTION);
      } catch (wrapped) {
        if (onError && wrapped instanceof Error) onError(wrapped);
      }
    }
  );
}

export async function upsertSharedAppProfile(params: {
  existingDocId?: string;
  profile: SavedAppProfile;
  allowedEmails: string[];
}): Promise<SharedAppProfile> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) {
    throw new Error('საჭიროა დადასტურებული Google ანგარიშით ავტორიზაცია.');
  }

  const safeSourceId = sanitizeProfileDocId(params.profile.id);
  const docId = sanitizeProfileDocId(
    params.existingDocId || `prof_${user.uid.slice(0, 12)}_${safeSourceId.slice(0, 64)}`
  );

  const docRef = doc(db, SHARED_PROFILES_COLLECTION, docId);
  const path = `${SHARED_PROFILES_COLLECTION}/${docId}`;

  const cleanActiveDays = sanitizeDaysForProfile(params.profile.activeDays);
  if (cleanActiveDays.length === 0) {
    throw new Error('პროფილის გასაზიარებლად აუცილებელია მინიმუმ 1 სავარჯიშო დღე.');
  }

  // Ensure days inside Firestore strictly match allowed keys for activeDays[0]
  const firestoreDays: WorkoutDay[] = cleanActiveDays.map((d, idx) => ({
    id: String(d.id || `day_${idx + 1}`).slice(0, 64),
    dayIndex: Math.round(d.dayIndex || idx + 1),
    name: String(d.name || `დღე ${idx + 1}`).slice(0, 60),
    shortName: String(d.shortName || (d.name || 'დღე').slice(0, 3)).slice(0, 20),
    title: String(d.title || d.name || `დღე ${idx + 1}`).slice(0, 120),
    isRestDay: Boolean(d.isRestDay),
    exercises: Array.isArray(d.exercises) ? d.exercises.slice(0, 30) : [],
  }));

  const cleanPayload: SharedAppProfile = {
    id: docId,
    ownerUid: user.uid,
    ownerEmail: normalizeGmail(user.email),
    profileName: sanitizeProfileName(params.profile.name, 'ჩემი პროფილი').slice(0, 120),
    allowedEmails: sanitizeAllowedEmails(params.allowedEmails),
    biometrics: buildStrictBiometricsForFirestore(params.profile.biometrics),
    settings: buildStrictSettingsForFirestore(params.profile.settings),
    activeProgramId: (String(params.profile.activeProgramId || 'original_split').trim() || 'original_split').slice(0, 128),
    activeProgramTitle: (String(params.profile.activeProgramTitle || 'სავარჯიშო პროგრამა').trim() || 'სავარჯიშო პროგრამა').slice(0, 120),
    activeDays: firestoreDays,
    customPrograms: sanitizeProgramsForProfile(params.profile.customPrograms),
    deletedProgramIds: Array.isArray(params.profile.deletedProgramIds)
      ? params.profile.deletedProgramIds.slice(0, 20).map((id) => String(id).slice(0, 128))
      : [],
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
        profileName: cleanPayload.profileName,
        allowedEmails: cleanPayload.allowedEmails,
        biometrics: cleanPayload.biometrics,
        settings: cleanPayload.settings,
        activeProgramId: cleanPayload.activeProgramId,
        activeProgramTitle: cleanPayload.activeProgramTitle,
        activeDays: cleanPayload.activeDays,
        customPrograms: cleanPayload.customPrograms,
        deletedProgramIds: cleanPayload.deletedProgramIds,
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

export async function updateSharedProfileEmails(
  profileId: string,
  allowedEmails: string[]
): Promise<string[]> {
  const cleanEmails = sanitizeAllowedEmails(allowedEmails);
  const safeId = sanitizeProfileDocId(profileId);
  const docRef = doc(db, SHARED_PROFILES_COLLECTION, safeId);
  const path = `${SHARED_PROFILES_COLLECTION}/${safeId}`;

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

export async function deleteSharedAppProfile(profileId: string): Promise<void> {
  const safeId = sanitizeProfileDocId(profileId);
  const docRef = doc(db, SHARED_PROFILES_COLLECTION, safeId);
  const path = `${SHARED_PROFILES_COLLECTION}/${safeId}`;

  try {
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function convertSharedProfileToSaved(shared: SharedAppProfile): SavedAppProfile {
  const now = new Date().toISOString();
  const s = shared.settings;
  const coachAssistantNames = {
    ...(s.coachNameZhora ? { zhora: s.coachNameZhora } : {}),
    ...(s.coachNameLuka ? { luka: s.coachNameLuka } : {}),
    ...(s.coachNameNatia ? { natia: s.coachNameNatia } : {}),
    ...(s.coachCustomName ? { custom: s.coachCustomName } : {}),
  };

  return {
    id: `shared_prof_${shared.id}`,
    name: sanitizeProfileName(shared.profileName, 'გაზიარებული პროფილი'),
    createdAt: now,
    updatedAt: now,
    sourceOwnerEmail: shared.ownerEmail,
    sourceProfileId: shared.id,
    biometrics: normalizeBiometricsSnapshot({
      ...shared.biometrics,
      gender: shared.biometrics.gender as UserProfile['gender'],
      experienceLevel: shared.biometrics.experienceLevel as UserProfile['experienceLevel'],
      primaryGoal: shared.biometrics.primaryGoal as UserProfile['primaryGoal'],
      activityLevel: shared.biometrics.activityLevel as UserProfile['activityLevel'],
      preferredTrainingTime: shared.biometrics.preferredTrainingTime as UserProfile['preferredTrainingTime'],
    }),
    settings: normalizeSettingsSnapshot(
      {
        theme: s.theme as ProfileSettingsSnapshot['theme'],
        menuStyle: s.menuStyle as ProfileSettingsSnapshot['menuStyle'],
        fontFamily: s.fontFamily as ProfileSettingsSnapshot['fontFamily'],
        darkMode: s.darkMode,
        soundEnabled: s.soundEnabled,
        restTimerSeconds: s.restTimerSeconds,
        slogansEnabled: s.slogansEnabled,
        customSlogansText: s.customSlogansText,
        sloganTextSize: s.sloganTextSize as ProfileSettingsSnapshot['sloganTextSize'],
        coachEnabled: s.coachEnabled,
        coachAssistantId: s.coachAssistantId as ProfileSettingsSnapshot['coachAssistantId'],
        coachAssistantNames:
          Object.keys(coachAssistantNames).length > 0 ? coachAssistantNames : undefined,
        coachCustomName: s.coachCustomName || undefined,
        coachScale: s.coachScale,
        coachFrameShape: s.coachFrameShape as ProfileSettingsSnapshot['coachFrameShape'],
        coachRingStyle: s.coachRingStyle as ProfileSettingsSnapshot['coachRingStyle'],
        coachRingColor: s.coachRingColor || undefined,
        coachBgStyle: s.coachBgStyle as ProfileSettingsSnapshot['coachBgStyle'],
        coachBgColor: s.coachBgColor || undefined,
        appBgDim: s.appBgDim,
        coachEasyMove: s.coachEasyMove as ProfileSettingsSnapshot['coachEasyMove'],
        coachMediumMove: s.coachMediumMove as ProfileSettingsSnapshot['coachMediumMove'],
        coachHardMove: s.coachHardMove as ProfileSettingsSnapshot['coachHardMove'],
        coachIdleWorkoutEnabled: s.coachIdleWorkoutEnabled,
        showActiveProgramBar: s.showActiveProgramBar,
        showDailyHabitsBar: s.showDailyHabitsBar,
        showDaySelectorBar: s.showDaySelectorBar,
        reminderSettings: {
          enabled: s.reminderEnabled,
          time: s.reminderTime,
          days: s.reminderDays,
          includeRestDays: s.reminderIncludeRestDays,
          showOnScreenBanner: s.reminderShowOnScreenBanner,
          liveWorkoutNotification: s.reminderLiveWorkoutNotification,
        },
        waterGoalMl: s.waterGoalMl,
        stepsGoal: s.stepsGoal,
      },
      false
    ),
    activeProgramId: shared.activeProgramId || 'original_split',
    activeProgramTitle: shared.activeProgramTitle || 'გაზიარებული პროგრამა',
    activeDays: sanitizeDaysForProfile(shared.activeDays || []),
    customPrograms: sanitizeProgramsForProfile(shared.customPrograms || []),
    deletedProgramIds: Array.isArray(shared.deletedProgramIds) ? shared.deletedProgramIds : [],
  };
}
