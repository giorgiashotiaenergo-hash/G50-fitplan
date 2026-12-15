import {
  AppState,
  DailyHabits,
  Exercise,
  ExerciseVideoSource,
  ProfileSettingsSnapshot,
  SavedAppProfile,
  UserProfile,
  WorkoutDay,
  WorkoutProgram,
  WorkoutReminderSettings,
} from '../types/workout';
import {
  CoachAssistantId,
  CoachBgStyleId,
  CoachFrameShapeId,
  CoachMoveId,
  CoachRingStyleId,
  DEFAULT_COACH_MOVES_BY_TIER,
  FONT_FAMILY_OPTIONS,
  FontFamilyId,
  MENU_STYLE_OPTIONS,
  MenuStyle,
  SloganTextSizeId,
  THEME_OPTIONS,
  ThemeId,
  clampCoachScale,
  getCoachAssistantDisplayName,
} from '../types/theme';
import { DEFAULT_USER_PROFILE } from './profileCalculator';
import { DEFAULT_REMINDER_SETTINGS } from './storage';
import {
  isNativeAndroidWorkoutSupported,
  saveNativeTextFileToDownloads,
} from './nativeWorkoutNotification';

const VALID_THEMES = new Set<ThemeId>(THEME_OPTIONS.map((t) => t.id));
const VALID_MENU_STYLES = new Set<MenuStyle>(MENU_STYLE_OPTIONS.map((m) => m.id));
const VALID_FONTS = new Set<FontFamilyId>(FONT_FAMILY_OPTIONS.map((f) => f.id));
const VALID_SLOGAN_SIZES = new Set<SloganTextSizeId>(['sm', 'md', 'lg', 'xl', 'xxl']);
const VALID_COACH_SHAPES = new Set<CoachFrameShapeId>([
  'circle',
  'squircle',
  'square',
  'octagon',
  'hexagon',
  'shield',
]);
const VALID_COACH_RINGS = new Set<CoachRingStyleId>([
  'ember',
  'gold',
  'emerald',
  'cyber',
  'crimson',
  'titanium',
]);
const VALID_COACH_BGS = new Set<CoachBgStyleId>([
  'studio_dark',
  'midnight_indigo',
  'carbon_stealth',
  'emerald_aura',
  'sunset_arena',
  'light_pearl',
]);
const VALID_COACH_MOVES = new Set<CoachMoveId>([
  'thumbs_up',
  'victory_fist',
  'double_fist',
  'clap',
  'flex',
  'dumbbell_curl',
]);
const VALID_ASSISTANTS = new Set<CoachAssistantId>(['zhora', 'luka', 'natia', 'custom']);

export function sanitizeProfileName(raw: string, fallback = 'ჩემი პროფილი'): string {
  const cleaned = String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  return cleaned || fallback;
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNum(val, min, max, fallback));
}

function sanitizeShareableVideos(videos?: ExerciseVideoSource[]): ExerciseVideoSource[] | undefined {
  if (!Array.isArray(videos)) return undefined;
  const clean = videos
    .filter((v) => v && v.type !== 'local_upload' && v.url && !String(v.url).startsWith('local://'))
    .slice(0, 10)
    .map((v, idx) => ({
      id: String(v.id || `v_${idx}`).slice(0, 128),
      title: String(v.title || 'ვიდეო').slice(0, 160),
      type: (v.type === 'preset' ? 'preset' : 'url') as 'url' | 'preset',
      url: String(v.url || '').slice(0, 500),
      isPrimary: Boolean(v.isPrimary),
      createdAt: typeof v.createdAt === 'number' ? v.createdAt : Date.now(),
    }));
  return clean.length > 0 ? clean : undefined;
}

export function sanitizeExerciseForProfile(ex: Exercise): Exercise {
  const safeVideoUrl =
    ex.videoUrl && !String(ex.videoUrl).startsWith('local://') ? String(ex.videoUrl).slice(0, 500) : '';
  const safeVideos = sanitizeShareableVideos(ex.videos);
  const defaultSets = clampInt(ex.defaultSets, 1, 20, 3);
  const defaultReps = String(ex.defaultReps || '10-12').slice(0, 40);

  const clean: Exercise = {
    id: String(ex.id || `ex_${Date.now()}`).slice(0, 128),
    name: String(ex.name || 'ვარჯიში').slice(0, 160),
    setsReps: String(ex.setsReps || `${defaultSets}×${defaultReps}`).slice(0, 60),
    muscleGroup: String(ex.muscleGroup || 'ზოგადი').slice(0, 80),
    defaultSets,
    defaultReps,
  };

  if (safeVideoUrl) clean.videoUrl = safeVideoUrl;
  if (ex.youtubeVideoId) clean.youtubeVideoId = String(ex.youtubeVideoId).slice(0, 64);
  if (safeVideos) clean.videos = safeVideos;
  if (ex.activeVideoId && !String(ex.activeVideoId).startsWith('local')) {
    clean.activeVideoId = String(ex.activeVideoId).slice(0, 128);
  }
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
  if (ex.exrxUrl) clean.exrxUrl = String(ex.exrxUrl).slice(0, 400);
  if (ex.custom) clean.custom = true;
  if (ex.fitpassActivity) clean.fitpassActivity = true;

  return clean;
}

export function sanitizeDaysForProfile(days: WorkoutDay[]): WorkoutDay[] {
  if (!Array.isArray(days)) return [];
  return days.slice(0, 14).map((d, idx) => ({
    id: String(d.id || `day_${idx + 1}`).slice(0, 64),
    dayIndex: clampInt(d.dayIndex, 1, 14, idx + 1),
    name: String(d.name || `დღე ${idx + 1}`).slice(0, 60),
    shortName: String(d.shortName || (d.name || 'დღე').slice(0, 3)).slice(0, 20),
    title: String(d.title || d.name || `დღე ${idx + 1}`).slice(0, 120),
    isRestDay: Boolean(d.isRestDay),
    exercises: Array.isArray(d.exercises)
      ? d.exercises.slice(0, 30).map(sanitizeExerciseForProfile)
      : [],
  }));
}

export function sanitizeProgramsForProfile(programs: WorkoutProgram[]): WorkoutProgram[] {
  if (!Array.isArray(programs)) return [];
  const validIntensities: WorkoutProgram['intensity'][] = ['ზომიერი', 'საშუალო', 'მაღალი', 'ინტენსიური'];
  return programs.slice(0, 10).map((prog, idx) => {
    const cleanDays = sanitizeDaysForProfile(prog.days || []);
    const intensity = validIntensities.includes(prog.intensity) ? prog.intensity : 'საშუალო';
    return {
      id: String(prog.id || `custom_prog_${idx}_${Date.now()}`).slice(0, 128),
      title: String(prog.title || 'სავარჯიშო პროგრამა').slice(0, 120),
      tagline: String(prog.tagline || '').slice(0, 240),
      badge: String(prog.badge || 'მორგებული').slice(0, 60),
      goal: String(prog.goal || 'პერსონალური სპლიტი').slice(0, 160),
      intensity,
      daysPerWeek: clampInt(
        cleanDays.filter((d) => !d.isRestDay).length || prog.daysPerWeek,
        0,
        14,
        4
      ),
      durationWeeks: String(prog.durationWeeks || '8 კვირა').slice(0, 40),
      description: String(prog.description || '').slice(0, 500),
      suitableFor: String(prog.suitableFor || 'ყველასთვის').slice(0, 120),
      iconName: String(prog.iconName || 'Dumbbell').slice(0, 40),
      days: cleanDays,
      custom: Boolean(prog.custom ?? true),
    };
  });
}

export function normalizeBiometricsSnapshot(bio?: Partial<UserProfile>): UserProfile {
  const base = { ...DEFAULT_USER_PROFILE, ...(bio || {}) };
  const validGenders = new Set(['male', 'female', 'other']);
  const validExp = new Set(['beginner', 'intermediate', 'advanced', 'athlete']);
  const validGoals = new Set(['hypertrophy', 'strength', 'fat_loss', 'health_mobility', 'endurance']);
  const validActivity = new Set(['sedentary', 'light', 'moderate', 'very_active']);
  const validTimes = new Set(['morning', 'afternoon', 'evening']);

  return {
    name: String(base.name || DEFAULT_USER_PROFILE.name).slice(0, 120),
    age: clampInt(base.age, 10, 110, DEFAULT_USER_PROFILE.age || 28),
    gender: (validGenders.has(String(base.gender)) ? base.gender : 'male') as UserProfile['gender'],
    weightKg: clampNum(base.weightKg, 20, 350, DEFAULT_USER_PROFILE.weightKg || 80),
    heightCm: clampNum(base.heightCm, 80, 250, DEFAULT_USER_PROFILE.heightCm || 180),
    targetWeightKg: clampNum(base.targetWeightKg, 20, 350, DEFAULT_USER_PROFILE.targetWeightKg || 83),
    experienceLevel: (validExp.has(String(base.experienceLevel))
      ? base.experienceLevel
      : 'intermediate') as UserProfile['experienceLevel'],
    primaryGoal: (validGoals.has(String(base.primaryGoal))
      ? base.primaryGoal
      : 'hypertrophy') as UserProfile['primaryGoal'],
    weeklyTrainingDays: clampInt(base.weeklyTrainingDays, 1, 7, DEFAULT_USER_PROFILE.weeklyTrainingDays || 4),
    activityLevel: (validActivity.has(String(base.activityLevel))
      ? base.activityLevel
      : 'moderate') as UserProfile['activityLevel'],
    injuriesOrLimitations: String(base.injuriesOrLimitations || '').slice(0, 400),
    preferredTrainingTime: (validTimes.has(String(base.preferredTrainingTime))
      ? base.preferredTrainingTime
      : 'evening') as UserProfile['preferredTrainingTime'],
    dietaryPreference: String(base.dietaryPreference || '').slice(0, 200),
    notes: String(base.notes || '').slice(0, 500),
    updatedAt: typeof base.updatedAt === 'string' ? base.updatedAt : new Date().toISOString(),
  };
}

export function normalizeSettingsSnapshot(
  raw?: Partial<ProfileSettingsSnapshot>,
  includeHeavyMedia = true
): ProfileSettingsSnapshot {
  const s = raw || {};
  const reminder: WorkoutReminderSettings = {
    ...DEFAULT_REMINDER_SETTINGS,
    ...(s.reminderSettings || {}),
    days: Array.isArray(s.reminderSettings?.days)
      ? s.reminderSettings.days.slice(0, 14).map((d) => String(d).slice(0, 32))
      : DEFAULT_REMINDER_SETTINGS.days,
  };

  return {
    theme: VALID_THEMES.has(s.theme as ThemeId) ? (s.theme as ThemeId) : 'system',
    menuStyle: VALID_MENU_STYLES.has(s.menuStyle as MenuStyle) ? (s.menuStyle as MenuStyle) : 'classic',
    fontFamily: VALID_FONTS.has(s.fontFamily as FontFamilyId) ? (s.fontFamily as FontFamilyId) : 'sport_pair',
    darkMode: s.darkMode !== undefined ? Boolean(s.darkMode) : true,
    soundEnabled: s.soundEnabled !== undefined ? Boolean(s.soundEnabled) : true,
    restTimerSeconds: clampInt(s.restTimerSeconds, 5, 600, 60),
    slogansEnabled: Boolean(s.slogansEnabled),
    customSlogansText: String(s.customSlogansText || '').slice(0, 8000),
    sloganTextSize: VALID_SLOGAN_SIZES.has(s.sloganTextSize as SloganTextSizeId)
      ? (s.sloganTextSize as SloganTextSizeId)
      : 'lg',
    coachEnabled: Boolean(s.coachEnabled),
    coachAssistantId: VALID_ASSISTANTS.has(s.coachAssistantId as CoachAssistantId)
      ? (s.coachAssistantId as CoachAssistantId)
      : 'zhora',
    coachAssistantNames: s.coachAssistantNames
      ? {
          ...(s.coachAssistantNames.zhora
            ? { zhora: String(s.coachAssistantNames.zhora).slice(0, 80) }
            : {}),
          ...(s.coachAssistantNames.luka
            ? { luka: String(s.coachAssistantNames.luka).slice(0, 80) }
            : {}),
          ...(s.coachAssistantNames.natia
            ? { natia: String(s.coachAssistantNames.natia).slice(0, 80) }
            : {}),
          ...(s.coachAssistantNames.custom
            ? { custom: String(s.coachAssistantNames.custom).slice(0, 80) }
            : {}),
        }
      : undefined,
    coachCustomName: s.coachCustomName ? String(s.coachCustomName).slice(0, 80) : undefined,
    coachScale: clampCoachScale(s.coachScale),
    coachFrameShape: VALID_COACH_SHAPES.has(s.coachFrameShape as CoachFrameShapeId)
      ? (s.coachFrameShape as CoachFrameShapeId)
      : 'circle',
    coachRingStyle: VALID_COACH_RINGS.has(s.coachRingStyle as CoachRingStyleId)
      ? (s.coachRingStyle as CoachRingStyleId)
      : 'ember',
    coachRingColor: s.coachRingColor ? String(s.coachRingColor).slice(0, 32) : undefined,
    coachBgStyle: VALID_COACH_BGS.has(s.coachBgStyle as CoachBgStyleId)
      ? (s.coachBgStyle as CoachBgStyleId)
      : 'studio_dark',
    coachBgColor: s.coachBgColor ? String(s.coachBgColor).slice(0, 32) : undefined,
    appBgDim: clampNum(s.appBgDim, 0, 1, 0.55),
    coachEasyMove: VALID_COACH_MOVES.has(s.coachEasyMove as CoachMoveId)
      ? (s.coachEasyMove as CoachMoveId)
      : DEFAULT_COACH_MOVES_BY_TIER.easy,
    coachMediumMove: VALID_COACH_MOVES.has(s.coachMediumMove as CoachMoveId)
      ? (s.coachMediumMove as CoachMoveId)
      : DEFAULT_COACH_MOVES_BY_TIER.medium,
    coachHardMove: VALID_COACH_MOVES.has(s.coachHardMove as CoachMoveId)
      ? (s.coachHardMove as CoachMoveId)
      : DEFAULT_COACH_MOVES_BY_TIER.hard,
    coachIdleWorkoutEnabled:
      s.coachIdleWorkoutEnabled !== undefined ? Boolean(s.coachIdleWorkoutEnabled) : true,
    showActiveProgramBar: Boolean(s.showActiveProgramBar),
    showDailyHabitsBar: Boolean(s.showDailyHabitsBar),
    showDaySelectorBar: s.showDaySelectorBar !== undefined ? Boolean(s.showDaySelectorBar) : true,
    reminderSettings: {
      enabled: Boolean(reminder.enabled),
      time: String(reminder.time || '18:00').slice(0, 16),
      days: reminder.days,
      includeRestDays: Boolean(reminder.includeRestDays),
      showOnScreenBanner: Boolean(reminder.showOnScreenBanner),
      liveWorkoutNotification: Boolean(reminder.liveWorkoutNotification),
    },
    waterGoalMl: clampInt(s.waterGoalMl, 250, 10000, 2500),
    stepsGoal: clampInt(s.stepsGoal, 500, 100000, 8000),
    ...(includeHeavyMedia && s.appBgImage ? { appBgImage: s.appBgImage } : {}),
    ...(includeHeavyMedia && s.coachBgImage ? { coachBgImage: s.coachBgImage } : {}),
    ...(includeHeavyMedia && s.coachCustomAvatarImage
      ? { coachCustomAvatarImage: s.coachCustomAvatarImage }
      : {}),
  };
}

export function captureProfileSnapshot(params: {
  id?: string;
  name?: string;
  createdAt?: string;
  sourceOwnerEmail?: string;
  sourceProfileId?: string;
  state: AppState;
  days: WorkoutDay[];
  currentProgram: WorkoutProgram;
  theme: ThemeId;
  menuStyle: MenuStyle;
  fontFamily: FontFamilyId;
  customSlogansText: string;
  todayHabits?: DailyHabits;
}): SavedAppProfile {
  const { state, days, currentProgram } = params;
  const now = new Date().toISOString();
  const biometrics = normalizeBiometricsSnapshot(state.profile);
  const defaultProfileName =
    biometrics.name && biometrics.name.trim()
      ? `${biometrics.name.trim()} — ${currentProgram.title}`.slice(0, 100)
      : currentProgram.title.slice(0, 100);

  const settings = normalizeSettingsSnapshot(
    {
      theme: params.theme,
      menuStyle: params.menuStyle,
      fontFamily: params.fontFamily,
      darkMode: state.darkMode,
      soundEnabled: state.soundEnabled,
      restTimerSeconds: state.restTimerSeconds,
      slogansEnabled: Boolean(state.slogansEnabled),
      customSlogansText: params.customSlogansText,
      sloganTextSize: state.sloganTextSize || 'lg',
      coachEnabled: Boolean(state.coachEnabled),
      coachAssistantId: state.coachAssistantId || 'zhora',
      coachAssistantNames: state.coachAssistantNames,
      coachCustomName: state.coachCustomName,
      coachScale: state.coachScale ?? 1,
      coachFrameShape: state.coachFrameShape || 'circle',
      coachRingStyle: state.coachRingStyle || 'ember',
      coachRingColor: state.coachRingColor,
      coachBgStyle: state.coachBgStyle || 'studio_dark',
      coachBgColor: state.coachBgColor,
      appBgDim: state.appBgDim ?? 0.55,
      coachEasyMove: state.coachEasyMove || DEFAULT_COACH_MOVES_BY_TIER.easy,
      coachMediumMove: state.coachMediumMove || DEFAULT_COACH_MOVES_BY_TIER.medium,
      coachHardMove: state.coachHardMove || DEFAULT_COACH_MOVES_BY_TIER.hard,
      coachIdleWorkoutEnabled: state.coachIdleWorkoutEnabled !== false,
      showActiveProgramBar: Boolean(state.showActiveProgramBar),
      showDailyHabitsBar: Boolean(state.showDailyHabitsBar),
      showDaySelectorBar: state.showDaySelectorBar !== false,
      reminderSettings: state.reminderSettings || DEFAULT_REMINDER_SETTINGS,
      waterGoalMl: params.todayHabits?.waterGoalMl || 2500,
      stepsGoal: params.todayHabits?.stepsGoal || 8000,
      appBgImage: state.appBgImage,
      coachBgImage: state.coachBgImage,
      coachCustomAvatarImage: state.coachCustomAvatarImage,
    },
    true
  );

  return {
    id: params.id || `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: sanitizeProfileName(params.name || defaultProfileName),
    createdAt: params.createdAt || now,
    updatedAt: now,
    ...(params.sourceOwnerEmail ? { sourceOwnerEmail: params.sourceOwnerEmail } : {}),
    ...(params.sourceProfileId ? { sourceProfileId: params.sourceProfileId } : {}),
    biometrics,
    settings,
    activeProgramId: String(state.activeProgramId || currentProgram.id || 'original_split').slice(0, 128),
    activeProgramTitle: String(currentProgram.title || 'სავარჯიშო პროგრამა').slice(0, 120),
    activeDays: sanitizeDaysForProfile(days),
    customPrograms: sanitizeProgramsForProfile(state.customPrograms || []),
    deletedProgramIds: Array.isArray(state.deletedProgramIds)
      ? state.deletedProgramIds.slice(0, 20).map((id) => String(id).slice(0, 128))
      : [],
  };
}

function compactDaysForUrl(days: WorkoutDay[]) {
  return sanitizeDaysForProfile(days).map((day) => ({
    id: day.id,
    di: day.dayIndex,
    n: day.name,
    sn: day.shortName,
    tt: day.title,
    r: day.isRestDay,
    e: day.exercises.map((ex) => ({
      id: ex.id,
      n: ex.name,
      mg: ex.muscleGroup,
      s: ex.defaultSets,
      r: ex.defaultReps,
      sr: ex.setsReps,
      ...(ex.videoUrl ? { vu: ex.videoUrl } : {}),
      ...(ex.youtubeVideoId ? { yt: ex.youtubeVideoId } : {}),
      ...(ex.videos?.length
        ? {
            v: ex.videos.map((v) => ({
              id: v.id,
              t: v.title,
              u: v.url,
              tp: v.type,
              ip: v.isPrimary,
            })),
          }
        : {}),
      ...(ex.tips?.length ? { tp: ex.tips } : {}),
      ...(ex.breathingCue ? { bc: ex.breathingCue } : {}),
      ...(ex.mistakesToAvoid?.length ? { ma: ex.mistakesToAvoid } : {}),
      ...(ex.suggestedWeights?.length ? { sw: ex.suggestedWeights } : {}),
      ...(ex.isTimed ? { tm: true } : {}),
      ...(ex.timerDurationSeconds ? { td: ex.timerDurationSeconds } : {}),
    })),
  }));
}

function expandDaysFromUrl(rawDays: any[]): WorkoutDay[] {
  if (!Array.isArray(rawDays)) return [];
  return rawDays.slice(0, 14).map((d: any, dIdx: number) => ({
    id: String(d.id || `day_${dIdx + 1}`),
    dayIndex: clampInt(d.di, 1, 14, dIdx + 1),
    name: String(d.n || 'სავარჯიშო დღე'),
    shortName: String(d.sn || (d.n || 'დღე').slice(0, 3)),
    title: String(d.tt || d.n || 'სავარჯიშო დღე'),
    isRestDay: Boolean(d.r),
    exercises: Array.isArray(d.e)
      ? d.e.slice(0, 30).map((e: any, eIdx: number) => {
          const videos: ExerciseVideoSource[] | undefined = Array.isArray(e.v)
            ? e.v
                .filter((v: any) => v.u && !String(v.u).startsWith('local://'))
                .map((v: any, vIdx: number) => ({
                  id: String(v.id || `vid_${vIdx}`),
                  title: String(v.t || 'ვიდეო'),
                  url: String(v.u || ''),
                  type: (v.tp === 'preset' ? 'preset' : 'url') as 'preset' | 'url',
                  isPrimary: Boolean(v.ip),
                  createdAt: Date.now(),
                }))
            : undefined;
          return {
            id: String(e.id || `ex_${eIdx}`),
            name: String(e.n || 'ვარჯიში'),
            muscleGroup: String(e.mg || 'ზოგადი'),
            defaultSets: clampInt(e.s, 1, 20, 3),
            defaultReps: String(e.r || '10-12'),
            setsReps: String(e.sr || `${e.s || 3}×${e.r || '10-12'}`),
            ...(e.vu ? { videoUrl: String(e.vu) } : {}),
            ...(e.yt ? { youtubeVideoId: String(e.yt) } : {}),
            ...(videos?.length ? { videos } : {}),
            ...(e.tp ? { tips: e.tp } : {}),
            ...(e.bc ? { breathingCue: String(e.bc) } : {}),
            ...(e.ma ? { mistakesToAvoid: e.ma } : {}),
            ...(e.sw ? { suggestedWeights: e.sw } : {}),
            ...(e.tm ? { isTimed: true } : {}),
            ...(e.td ? { timerDurationSeconds: Number(e.td) } : {}),
          };
        })
      : [],
  }));
}

/**
 * Encodes a complete SavedAppProfile (parameters + workouts, excluding heavy base64 images) for URL sharing.
 */
export function encodeProfilePayload(profile: SavedAppProfile): string {
  try {
    const cleanSettings = normalizeSettingsSnapshot(profile.settings, false);
    const cleanBio = normalizeBiometricsSnapshot(profile.biometrics);
    const compact = {
      v: 1,
      n: sanitizeProfileName(profile.name),
      pid: profile.activeProgramId,
      pt: profile.activeProgramTitle,
      b: cleanBio,
      s: cleanSettings,
      d: compactDaysForUrl(profile.activeDays),
      cp: sanitizeProgramsForProfile(profile.customPrograms).map((p) => ({
        id: p.id,
        t: p.title,
        tg: p.tagline,
        b: p.badge,
        g: p.goal,
        in: p.intensity,
        dw: p.durationWeeks,
        desc: p.description,
        sf: p.suitableFor,
        ic: p.iconName,
        d: compactDaysForUrl(p.days),
      })),
      dp: profile.deletedProgramIds || [],
    };
    const jsonString = JSON.stringify(compact);
    return btoa(encodeURIComponent(jsonString));
  } catch (err) {
    console.error('Failed to encode profile payload:', err);
    return '';
  }
}

export function decodeProfilePayload(encoded: string): SavedAppProfile | null {
  try {
    let jsonString = '';
    const cleanEncoded = decodeURIComponent(encoded);

    try {
      jsonString = decodeURIComponent(atob(cleanEncoded));
    } catch {
      const binary = atob(cleanEncoded);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      jsonString = new TextDecoder().decode(bytes);
    }

    const raw = JSON.parse(jsonString);
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.d)) return null;

    const now = new Date().toISOString();
    const activeDays = expandDaysFromUrl(raw.d);
    const customPrograms: WorkoutProgram[] = Array.isArray(raw.cp)
      ? raw.cp.slice(0, 10).map((p: any, idx: number) => {
          const days = expandDaysFromUrl(p.d || []);
          return {
            id: String(p.id || `imp_prog_${idx}_${Date.now()}`),
            title: String(p.t || 'გაზიარებული პროგრამა'),
            tagline: String(p.tg || ''),
            badge: String(p.b || 'გაზიარებული'),
            goal: String(p.g || 'გაზიარებული სპლიტი'),
            intensity: (['ზომიერი', 'საშუალო', 'მაღალი', 'ინტენსიური'].includes(p.in)
              ? p.in
              : 'საშუალო') as WorkoutProgram['intensity'],
            daysPerWeek: days.filter((day) => !day.isRestDay).length || 4,
            durationWeeks: String(p.dw || '8 კვირა'),
            description: String(p.desc || ''),
            suitableFor: String(p.sf || 'ყველასთვის'),
            iconName: String(p.ic || 'Dumbbell'),
            days,
            custom: true,
          };
        })
      : [];

    return {
      id: `prof_imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: sanitizeProfileName(raw.n || 'გაზიარებული პროფილი'),
      createdAt: now,
      updatedAt: now,
      biometrics: normalizeBiometricsSnapshot(raw.b),
      settings: normalizeSettingsSnapshot(raw.s, false),
      activeProgramId: String(raw.pid || 'original_split'),
      activeProgramTitle: String(raw.pt || 'გაზიარებული სპლიტი'),
      activeDays,
      customPrograms,
      deletedProgramIds: Array.isArray(raw.dp) ? raw.dp.map((id: any) => String(id)) : [],
    };
  } catch (err) {
    console.error('Failed to decode profile payload:', err);
    return null;
  }
}

export interface ProfileSummaryMeta {
  themeName: string;
  themeHex: string;
  modeLabel: string;
  menuLabel: string;
  fontLabel: string;
  coachLabel: string;
  slogansLabel: string;
  reminderLabel: string;
  trainingDaysCount: number;
  exercisesCount: number;
  customProgramsCount: number;
}

export function buildProfileShareSummary(profile: SavedAppProfile): ProfileSummaryMeta {
  const st = normalizeSettingsSnapshot(profile.settings, true);
  const themeOpt = THEME_OPTIONS.find((t) => t.id === st.theme) || THEME_OPTIONS[0];
  const menuOpt = MENU_STYLE_OPTIONS.find((m) => m.id === st.menuStyle) || MENU_STYLE_OPTIONS[0];
  const fontOpt = FONT_FAMILY_OPTIONS.find((f) => f.id === st.fontFamily) || FONT_FAMILY_OPTIONS[0];

  const coachDisplay = getCoachAssistantDisplayName(
    st.coachAssistantId,
    st.coachAssistantNames,
    st.coachCustomName
  );
  const trainingDays = (profile.activeDays || []).filter((d) => !d.isRestDay);
  const exercisesCount = (profile.activeDays || []).reduce(
    (sum, d) => sum + (Array.isArray(d.exercises) ? d.exercises.length : 0),
    0
  );

  return {
    themeName: themeOpt.name,
    themeHex: themeOpt.accentHex,
    modeLabel: st.darkMode ? 'მუქი რეჟიმი' : 'ნათელი რეჟიმი',
    menuLabel: menuOpt.name,
    fontLabel: fontOpt.name,
    coachLabel: st.coachEnabled ? `ჩართული (${coachDisplay})` : 'გამორთული',
    slogansLabel: st.slogansEnabled ? 'ჩართული' : 'გამორთული',
    reminderLabel: st.reminderSettings?.enabled
      ? `${st.reminderSettings.time || '18:00'}${st.reminderSettings.liveWorkoutNotification ? ' · Live შეტყობინება' : ''}`
      : 'გამორთული',
    trainingDaysCount: trainingDays.length,
    exercisesCount,
    customProgramsCount: (profile.customPrograms || []).length,
  };
}

export interface FileExportOutcome {
  ok: boolean;
  fileName: string;
  location: 'Downloads' | 'browser';
  error?: string;
}

export async function exportProfileAsFile(profile: SavedAppProfile): Promise<FileExportOutcome> {
  const safeSlug = sanitizeProfileName(profile.name)
    .toLowerCase()
    .replace(/[^a-z0-9\u10d0-\u10ff_-]+/g, '_')
    .slice(0, 40) || 'profile';
  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `fitplan-profile-${safeSlug}-${dateStamp}.fitplan-profile.json`;

  const envelope = {
    type: 'g50_fitplan_profile_v1',
    exportedAt: new Date().toISOString(),
    profile,
  };
  const jsonText = JSON.stringify(envelope, null, 2);

  if (isNativeAndroidWorkoutSupported()) {
    const res = await saveNativeTextFileToDownloads(fileName, jsonText, 'application/json');
    return {
      ok: res.ok,
      fileName: res.fileName || fileName,
      location: 'Downloads',
      error: res.error,
    };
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
  return {
    ok: true,
    fileName,
    location: 'browser',
  };
}

export async function parseProfileFromFile(file: File): Promise<SavedAppProfile> {
  const text = await file.text();
  const parsed = JSON.parse(text);
  const candidate = parsed?.type === 'g50_fitplan_profile_v1' && parsed?.profile ? parsed.profile : parsed;

  if (!candidate || typeof candidate !== 'object' || !Array.isArray(candidate.activeDays)) {
    throw new Error('არასწორი პროფილის ფაილი. აირჩიეთ .fitplan-profile.json ფორმატის ფაილი.');
  }

  const now = new Date().toISOString();
  return {
    id: `prof_file_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: sanitizeProfileName(candidate.name || 'იმპორტირებული პროფილი'),
    createdAt: candidate.createdAt || now,
    updatedAt: now,
    biometrics: normalizeBiometricsSnapshot(candidate.biometrics),
    settings: normalizeSettingsSnapshot(candidate.settings, true),
    activeProgramId: String(candidate.activeProgramId || 'original_split'),
    activeProgramTitle: String(candidate.activeProgramTitle || 'გაზიარებული პროგრამა'),
    activeDays: sanitizeDaysForProfile(candidate.activeDays),
    customPrograms: sanitizeProgramsForProfile(candidate.customPrograms || []),
    deletedProgramIds: Array.isArray(candidate.deletedProgramIds)
      ? candidate.deletedProgramIds.map((id: any) => String(id))
      : [],
  };
}
