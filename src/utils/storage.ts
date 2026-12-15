import { AppState, ExerciseProgress, WorkoutDay, WorkoutReminderSettings } from '../types/workout';
import { DEFAULT_USER_PROFILE } from './profileCalculator';
import {
  isNativeAndroidWorkoutSupported,
  saveNativeTextFileToDownloads,
} from './nativeWorkoutNotification';

const STORAGE_KEY = 'fitplan_ge_v1';

export const DEFAULT_REMINDER_SETTINGS: WorkoutReminderSettings = {
  enabled: true,
  time: '18:00',
  days: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
  includeRestDays: true,
  showOnScreenBanner: true,
  liveWorkoutNotification: true,
};

export function formatLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getMondayOfCurrentWeek(d = new Date()): string {
  const date = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = date.getDay();
  // Sunday is 0; Monday is 1
  const diff = date.getDate() - day + (day === 0 ? -6 : 1);
  date.setDate(diff);
  return formatLocalIsoDate(date);
}

export function getTodayDayId(): string {
  const day = new Date().getDay();
  // 0: Sunday, 1: Monday, 2: Tuesday, 3: Wednesday, 4: Thursday, 5: Friday, 6: Saturday
  const map: Record<number, string> = {
    0: 'sunday',
    1: 'monday',
    2: 'tuesday',
    3: 'wednesday',
    4: 'thursday',
    5: 'friday',
    6: 'saturday',
  };
  return map[day] || 'monday';
}

const CUSTOM_PROGRAMS_KEY = 'fitplan_custom_programs_v1';
const SAVED_PROFILES_KEY = 'fitplan_saved_profiles_v1';
const CLEAN_FRONT_MIGRATION_KEY = 'fitplan_clean_front_v1';
const RESTORE_159_MIGRATION_KEY = 'fitplan_restore_159_v1';
const DEFAULT_OFF_COACH_SLOGANS_KEY = 'fitplan_default_off_coach_slogans_v1';

export function loadAppState(): AppState {
  const defaultState: AppState = {
    currentWeekStart: getMondayOfCurrentWeek(),
    activeProgramId: 'original_split',
    progress: {},
    history: [],
    weeklyArchives: [],
    dailyHabits: {},
    profile: DEFAULT_USER_PROFILE,
    savedProfiles: [],
    activeSavedProfileId: undefined,
    customPrograms: [],
    deletedProgramIds: [],
    restTimerSeconds: 60,
    soundEnabled: true,
    slogansEnabled: false,
    coachEnabled: false,
    coachScale: 1,
    coachFrameShape: 'circle',
    coachRingStyle: 'ember',
    coachBgStyle: 'studio_dark',
    appBgDim: 0.55,
    sloganTextSize: 'lg',
    darkMode: true,
    showActiveProgramBar: false,
    showDailyHabitsBar: false,
    showDaySelectorBar: true,
    reminderSettings: DEFAULT_REMINDER_SETTINGS,
  };

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};

    // Only recover custom programs if parsed.customPrograms is undefined or null (not if it is an empty array [])
    let customPrograms = parsed.customPrograms;
    if (customPrograms === undefined || customPrograms === null) {
      const backupRaw = localStorage.getItem(CUSTOM_PROGRAMS_KEY);
      if (backupRaw) {
        try {
          const backupList = JSON.parse(backupRaw);
          if (Array.isArray(backupList)) {
            customPrograms = backupList;
          }
        } catch {
          // ignore
        }
      }
    }

    let savedProfiles = parsed.savedProfiles;
    if (savedProfiles === undefined || savedProfiles === null) {
      const profilesBackupRaw = localStorage.getItem(SAVED_PROFILES_KEY);
      if (profilesBackupRaw) {
        try {
          const backupList = JSON.parse(profilesBackupRaw);
          if (Array.isArray(backupList)) {
            savedProfiles = backupList;
          }
        } catch {
          // ignore
        }
      }
    }

    const merged: AppState = {
      ...defaultState,
      ...parsed,
      weeklyArchives: Array.isArray(parsed.weeklyArchives) ? parsed.weeklyArchives : [],
      profile: parsed.profile ? { ...DEFAULT_USER_PROFILE, ...parsed.profile } : DEFAULT_USER_PROFILE,
      savedProfiles: Array.isArray(savedProfiles) ? savedProfiles : [],
      activeSavedProfileId:
        typeof parsed.activeSavedProfileId === 'string' ? parsed.activeSavedProfileId : undefined,
      customPrograms: customPrograms || [],
      deletedProgramIds: parsed.deletedProgramIds || [],
      slogansEnabled: parsed.slogansEnabled === true,
      coachEnabled: parsed.coachEnabled === true,
      coachSecretUnlocked: parsed.coachSecretUnlocked === true,
      coachAssistantId:
        parsed.coachAssistantId === 'custom'
          ? 'custom'
          : parsed.coachSecretUnlocked === true && parsed.coachAssistantId === 'luka'
          ? 'luka'
          : parsed.coachSecretUnlocked === true && parsed.coachAssistantId === 'natia'
          ? 'natia'
          : 'zhora',
      coachAssistantNames:
        parsed.coachAssistantNames && typeof parsed.coachAssistantNames === 'object'
          ? {
              ...(typeof parsed.coachAssistantNames.zhora === 'string'
                ? { zhora: parsed.coachAssistantNames.zhora }
                : {}),
              ...(typeof parsed.coachAssistantNames.luka === 'string'
                ? { luka: parsed.coachAssistantNames.luka }
                : {}),
              ...(typeof parsed.coachAssistantNames.natia === 'string'
                ? { natia: parsed.coachAssistantNames.natia }
                : {}),
              ...(typeof parsed.coachAssistantNames.custom === 'string'
                ? { custom: parsed.coachAssistantNames.custom }
                : {}),
            }
          : undefined,
      reminderSettings: {
        ...DEFAULT_REMINDER_SETTINGS,
        ...(parsed.reminderSettings || {}),
        days: Array.isArray(parsed.reminderSettings?.days)
          ? parsed.reminderSettings.days
          : DEFAULT_REMINDER_SETTINGS.days,
      },
    };

    // Strip any stale v1.6.x liveWorkoutShadeMode field
    if (merged.reminderSettings && 'liveWorkoutShadeMode' in merged.reminderSettings) {
      const cleaned = { ...merged.reminderSettings } as WorkoutReminderSettings & {
        liveWorkoutShadeMode?: unknown;
      };
      delete cleaned.liveWorkoutShadeMode;
      merged.reminderSettings = cleaned;
    }

    // One-time migration so front view stays clean with only active workout essentials
    const cleanMigrated = localStorage.getItem(CLEAN_FRONT_MIGRATION_KEY);
    if (!cleanMigrated) {
      localStorage.setItem(CLEAN_FRONT_MIGRATION_KEY, 'true');
      merged.showActiveProgramBar = false;
      merged.showDailyHabitsBar = false;
      merged.showDaySelectorBar = true;
    }

    // One-time migration to restore liveWorkoutNotification=true if v1.6.3 saved 'off'/false
    const restored159 = localStorage.getItem(RESTORE_159_MIGRATION_KEY);
    if (!restored159) {
      localStorage.setItem(RESTORE_159_MIGRATION_KEY, 'true');
      merged.reminderSettings = {
        ...(merged.reminderSettings || DEFAULT_REMINDER_SETTINGS),
        liveWorkoutNotification: true,
      };
    }

    // One-time migration so slogans and assistant default to disabled unless user re-enables in Settings
    const defaultOffApplied = localStorage.getItem(DEFAULT_OFF_COACH_SLOGANS_KEY);
    if (!defaultOffApplied) {
      localStorage.setItem(DEFAULT_OFF_COACH_SLOGANS_KEY, 'true');
      merged.slogansEnabled = false;
      merged.coachEnabled = false;
    }

    return merged;
  } catch (e) {
    console.error('Error loading state from localStorage:', e);
    return defaultState;
  }
}

export function saveAppState(state: AppState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    // Always keep backup keys in exact sync, even if empty array
    localStorage.setItem(CUSTOM_PROGRAMS_KEY, JSON.stringify(state.customPrograms || []));
    localStorage.setItem(SAVED_PROFILES_KEY, JSON.stringify(state.savedProfiles || []));
  } catch (e) {
    console.error('Error saving state to localStorage:', e);
  }
}

export function calculateProgressStats(days: WorkoutDay[], progress: Record<string, ExerciseProgress>) {
  let totalExercises = 0;
  let completedExercises = 0;

  const perDay: Record<string, { total: number; completed: number; percent: number }> = {};

  days.forEach((day) => {
    const dayTotal = day.exercises.length;
    let dayCompleted = 0;
    day.exercises.forEach((ex) => {
      const key = `${day.id}_${ex.id}`;
      if (progress[key]?.completed) {
        dayCompleted += 1;
      }
    });

    totalExercises += dayTotal;
    completedExercises += dayCompleted;

    perDay[day.id] = {
      total: dayTotal,
      completed: dayCompleted,
      percent: dayTotal === 0 ? 100 : Math.round((dayCompleted / dayTotal) * 100),
    };
  });

  const overallPercent = totalExercises === 0 ? 0 : Math.round((completedExercises / totalExercises) * 100);

  return {
    totalExercises,
    completedExercises,
    overallPercent,
    perDay,
  };
}

export async function exportDataAsJson(state: AppState, days: WorkoutDay[]) {
  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `fitplan-backup-${dateStamp}.json`;
  const data = {
    state,
    days,
    exportedAt: new Date().toISOString(),
    version: '1.0',
  };
  const jsonText = JSON.stringify(data, null, 2);

  if (isNativeAndroidWorkoutSupported()) {
    await saveNativeTextFileToDownloads(fileName, jsonText, 'application/json');
    return;
  }

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
