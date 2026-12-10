export interface ExerciseSet {
  completed: boolean;
  weightKg?: number;
  reps?: number;
}

export interface ExerciseVideoSource {
  id: string;
  title: string;
  type: 'local_upload' | 'url' | 'preset';
  url?: string;
  storageKey?: string;
  isPrimary: boolean;
  createdAt: number;
}

export interface Exercise {
  id: string;
  name: string;
  setsReps: string; // e.g. "3×12", "2×12", "20 წუთი", "3×30 წამი"
  videoUrl?: string; // TikTok or other URL
  youtubeVideoId?: string; // YouTube video ID for embedded player
  videos?: ExerciseVideoSource[]; // Multi-video library for this exercise
  activeVideoId?: string; // ID of primary/default video
  muscleGroup: string; // e.g. "მკერდი", "ტრიცეფსი", "ზურგი", "ბიცეფსი", "ფეხები", "მუცელი", "მხრები", "კარდიო"
  defaultSets: number;
  defaultReps: string;
  isTimed?: boolean;
  timerDurationSeconds?: number;
  tips?: string[];
  breathingCue?: string;
  mistakesToAvoid?: string[];
  suggestedWeights?: string[]; // e.g. ["20kg", "30kg", "40kg", "40kg"]
  exrxUrl?: string; // Direct ExRx technique guide link
  custom?: boolean;
  fitpassActivity?: boolean;
}

export interface WorkoutDay {
  id: string; // "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday"
  dayIndex: number; // 1 = Monday, 2 = Tuesday, ..., 7 = Sunday
  name: string; // "ორშაბათი", "სამშაბათი", ...
  shortName: string; // "ორშ", "სამ", ...
  title: string; // "მკერდი + ტრიცეფსი", ...
  isRestDay: boolean;
  exercises: Exercise[];
}

export interface ExerciseProgress {
  completed: boolean;
  sets: ExerciseSet[];
  notes?: string;
  completedAt?: string;
}

export interface WorkoutSessionHistory {
  id: string;
  date: string; // YYYY-MM-DD
  dayId: string;
  dayName: string;
  dayTitle: string;
  completedExercisesCount: number;
  totalExercisesCount: number;
  durationMinutes?: number;
}

export interface WorkoutProgram {
  id: string;
  title: string;
  tagline: string;
  badge: string;
  goal: string;
  intensity: 'ზომიერი' | 'საშუალო' | 'მაღალი' | 'ინტენსიური';
  daysPerWeek: number;
  durationWeeks: string;
  description: string;
  suitableFor: string;
  iconName: string;
  days: WorkoutDay[];
  custom?: boolean;
}

export interface DailyHabits {
  waterMl: number;
  waterGoalMl: number;
  steps: number;
  stepsGoal: number;
  mobilityDone: boolean;
  cleanDietDone: boolean;
  sleepHours: number;
}

export interface UserProfile {
  name: string;
  age?: number;
  gender?: 'male' | 'female' | 'other';
  weightKg?: number;
  heightCm?: number;
  targetWeightKg?: number;
  experienceLevel: 'beginner' | 'intermediate' | 'advanced' | 'athlete'; // დამწყები, საშუალო, გამოცდილი, ათლეტი
  primaryGoal: 'hypertrophy' | 'strength' | 'fat_loss' | 'health_mobility' | 'endurance'; // კუნთოვანი მასა, ძალა, რელიეფი/ცხიმის წვა, ტონუსი, გამძლეობა
  weeklyTrainingDays: number;
  activityLevel: 'sedentary' | 'light' | 'moderate' | 'very_active';
  injuriesOrLimitations?: string; // e.g. "მხრის ტკივილი Bench Press-ზე", "მუხლი", "არ მაქვს"
  preferredTrainingTime?: 'morning' | 'afternoon' | 'evening';
  dietaryPreference?: string;
  notes?: string;
  updatedAt?: string;
}

export interface ExerciseWeekSetRecord {
  completed: boolean;
  weightKg?: number;
  reps?: number;
}

export interface ExerciseWeekRecord {
  exerciseId: string;
  name: string;
  muscleGroup: string;
  plannedSets: number;
  defaultReps: string;
  completedSets: number;
  completed: boolean;
  maxWeightKg: number;
  avgWeightKg: number;
  volumeKg: number;
  sets: ExerciseWeekSetRecord[];
}

export interface DayWeekRecord {
  dayId: string;
  dayName: string;
  title: string;
  isRestDay: boolean;
  totalExercises: number;
  completedExercises: number;
  totalVolumeKg: number;
  exercises: ExerciseWeekRecord[];
}

export interface WeeklyArchiveSnapshot {
  id: string;
  weekStart: string; // YYYY-MM-DD
  weekEnd: string; // YYYY-MM-DD
  savedAt: string; // ISO timestamp
  programId: string;
  programTitle: string;
  totalExercises: number;
  completedExercises: number;
  completionPercent: number;
  totalPlannedSets: number;
  totalSetsCompleted: number;
  totalVolumeKg: number;
  activeDaysCompleted: number;
  muscleGroupVolume: Record<
    string,
    {
      sets: number;
      volumeKg: number;
      exercisesCompleted: number;
    }
  >;
  days: DayWeekRecord[];
}

export interface WeightRecommendation {
  dayId: string;
  dayName: string;
  exerciseId: string;
  exerciseName: string;
  muscleGroup: string;
  currentWeightKg: number;
  recommendedWeightKg: number;
  deltaKg: number;
  confidence: 'high' | 'medium';
  reason: string;
}

export interface PlanInsight {
  id: string;
  severity: 'positive' | 'attention' | 'warning';
  title: string;
  description: string;
  dayId?: string;
}

export interface WorkoutReminderSettings {
  enabled: boolean;
  time: string; // HH:MM
  days: string[]; // ['monday', ..., 'sunday']
  includeRestDays: boolean;
  showOnScreenBanner: boolean;
  liveWorkoutNotification: boolean;
  lastTriggeredDate?: string; // YYYY-MM-DD
}

export interface ProfileSettingsSnapshot {
  theme: import('./theme').ThemeId;
  menuStyle: import('./theme').MenuStyle;
  fontFamily: import('./theme').FontFamilyId;
  darkMode: boolean;
  soundEnabled: boolean;
  restTimerSeconds: number;
  slogansEnabled: boolean;
  customSlogansText: string;
  sloganTextSize: import('./theme').SloganTextSizeId;
  coachEnabled: boolean;
  coachAssistantId: import('./theme').CoachAssistantId;
  coachAssistantNames?: Partial<Record<import('./theme').CoachAssistantId, string>>;
  coachCustomName?: string;
  coachScale: number;
  coachFrameShape: import('./theme').CoachFrameShapeId;
  coachRingStyle: import('./theme').CoachRingStyleId;
  coachRingColor?: string;
  coachBgStyle: import('./theme').CoachBgStyleId;
  coachBgColor?: string;
  appBgDim: number;
  coachEasyMove: import('./theme').CoachMoveId;
  coachMediumMove: import('./theme').CoachMoveId;
  coachHardMove: import('./theme').CoachMoveId;
  coachIdleWorkoutEnabled: boolean;
  showActiveProgramBar: boolean;
  showDailyHabitsBar: boolean;
  showDaySelectorBar: boolean;
  reminderSettings: WorkoutReminderSettings;
  waterGoalMl?: number;
  stepsGoal?: number;
  appBgImage?: string;
  coachBgImage?: string;
  coachCustomAvatarImage?: string;
}

export interface SavedAppProfile {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  sourceOwnerEmail?: string;
  sourceProfileId?: string;
  biometrics: UserProfile;
  settings: ProfileSettingsSnapshot;
  activeProgramId: string;
  activeProgramTitle: string;
  activeDays: WorkoutDay[];
  customPrograms: WorkoutProgram[];
  deletedProgramIds: string[];
}

export interface AppState {
  currentWeekStart: string; // ISO date string of Monday of current week
  activeProgramId: string;
  progress: Record<string, ExerciseProgress>; // key: `${dayId}_${exerciseId}`
  programProgress?: Record<string, Record<string, ExerciseProgress>>; // key: programId -> progress map
  customDays?: WorkoutDay[];
  customPrograms?: WorkoutProgram[];
  deletedProgramIds?: string[];
  history: WorkoutSessionHistory[];
  weeklyArchives?: WeeklyArchiveSnapshot[];
  dailyHabits: Record<string, DailyHabits>; // key: YYYY-MM-DD
  profile?: UserProfile;
  savedProfiles?: SavedAppProfile[];
  activeSavedProfileId?: string;
  restTimerSeconds: number; // default rest timer setting (e.g. 60)
  soundEnabled: boolean;
  slogansEnabled?: boolean;
  coachEnabled?: boolean;
  coachSecretUnlocked?: boolean;
  coachAssistantId?: import('./theme').CoachAssistantId;
  coachAssistantNames?: Partial<Record<import('./theme').CoachAssistantId, string>>;
  coachCustomName?: string;
  coachCustomAvatarImage?: string;
  coachScale?: number;
  coachFrameShape?: import('./theme').CoachFrameShapeId;
  coachRingStyle?: import('./theme').CoachRingStyleId;
  coachRingColor?: string;
  coachBgStyle?: import('./theme').CoachBgStyleId;
  coachBgColor?: string;
  coachBgImage?: string;
  appBgImage?: string;
  appBgDim?: number;
  sloganTextSize?: import('./theme').SloganTextSizeId;
  coachEasyMove?: import('./theme').CoachMoveId;
  coachMediumMove?: import('./theme').CoachMoveId;
  coachHardMove?: import('./theme').CoachMoveId;
  coachIdleWorkoutEnabled?: boolean;
  coachPosition?: { xRatio: number; yRatio: number };
  darkMode: boolean;
  showActiveProgramBar?: boolean;
  showDailyHabitsBar?: boolean;
  showDaySelectorBar?: boolean;
  reminderSettings?: WorkoutReminderSettings;
}


