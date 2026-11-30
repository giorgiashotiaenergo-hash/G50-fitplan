import { ExerciseProgress, ExerciseSet, WorkoutDay } from '../types/workout';
import {
  isNativeAndroidWorkoutSupported,
  showNativeReminderNotification,
} from './nativeWorkoutNotification';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

export function getNotificationPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

export interface DayReminderSummary {
  title: string;
  body: string;
  isRestDay: boolean;
  dayName: string;
  dayTitle: string;
  completedExercises: number;
  totalExercises: number;
  muscleSummary: string;
}

export function buildDayReminderSummary(
  day: WorkoutDay,
  progress: Record<string, ExerciseProgress>
): DayReminderSummary {
  const totalExercises = day.exercises.length;
  const completedExercises = day.exercises.filter(
    (ex) => progress[`${day.id}_${ex.id}`]?.completed
  ).length;

  const uniqueMuscles = Array.from(
    new Set(day.exercises.map((ex) => ex.muscleGroup).filter(Boolean))
  );
  const muscleSummary = uniqueMuscles.slice(0, 3).join(', ');

  if (day.isRestDay || totalExercises === 0) {
    return {
      title: `G50 fitplan — ${day.name}: დასვენების დღე`,
      body: `დღეს აღდგენისა და დასვენების დღეა (${day.title}). დალიეთ წყალი და კარგად გამოიძინეთ!`,
      isRestDay: true,
      dayName: day.name,
      dayTitle: day.title,
      completedExercises: 0,
      totalExercises: 0,
      muscleSummary: 'აღდგენა',
    };
  }

  const allDone = completedExercises >= totalExercises;
  const body = allDone
    ? `დღევანდელი გეგმა (${completedExercises}/${totalExercises}) უკვე შესრულებულია! ბრავო!`
    : `დღეს გიწევთ: ${day.title} · ${totalExercises} ვარჯიში${
        muscleSummary ? ` (${muscleSummary})` : ''
      }.`;

  return {
    title: `G50 fitplan — ${day.name}: ${day.title}`,
    body,
    isRestDay: false,
    dayName: day.name,
    dayTitle: day.title,
    completedExercises,
    totalExercises,
    muscleSummary,
  };
}

async function getReadyServiceWorker(timeoutMs = 4000): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const existing = await navigator.serviceWorker.getRegistration();
    if (existing?.active) return existing;

    if (typeof navigator.serviceWorker.getRegistrations === 'function') {
      const allRegs = await navigator.serviceWorker.getRegistrations();
      const activeReg = allRegs.find((r) => Boolean(r.active));
      if (activeReg) return activeReg;
    }

    const readyPromise = navigator.serviceWorker.ready;
    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), timeoutMs)
    );
    const reg = await Promise.race([readyPromise, timeoutPromise]);
    return reg;
  } catch {
    return null;
  }
}

export interface RichNotificationAction {
  action: string;
  title: string;
  type?: 'button' | 'text';
  placeholder?: string;
}

export interface SystemNotificationPayload {
  title: string;
  body: string;
  tag?: string;
  renotify?: boolean;
  silent?: boolean;
  requireInteraction?: boolean;
  image?: string;
  icon?: string;
  actions?: RichNotificationAction[];
  data?: Record<string, unknown>;
}

export async function showSystemNotification(
  payload: SystemNotificationPayload
): Promise<boolean> {
  if (isNativeAndroidWorkoutSupported()) {
    const hasWorkout = Boolean(payload.actions?.some((a) => a.action === 'start_today'));
    return showNativeReminderNotification({
      title: payload.title,
      body: payload.body,
      hasWorkout,
    });
  }

  const perm = getNotificationPermissionState();
  if (perm !== 'granted') return false;

  const reg = await getReadyServiceWorker();
  if (reg && typeof reg.showNotification === 'function') {
    const baseOptions: NotificationOptions & {
      actions?: RichNotificationAction[];
      renotify?: boolean;
      image?: string;
    } = {
      body: payload.body,
      icon: payload.icon || '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      tag: payload.tag,
      renotify: payload.renotify,
      silent: payload.silent,
      requireInteraction: payload.requireInteraction,
      data: payload.data,
      ...(payload.image ? { image: payload.image } : {}),
      ...(payload.actions ? { actions: payload.actions } : {}),
    };

    try {
      await reg.showNotification(payload.title, baseOptions);
      return true;
    } catch {
      // Retry without text actions / image if the browser rejects extended fields
      try {
        const sanitizedActions = payload.actions
          ?.filter((a) => !a.type || a.type === 'button')
          .map(({ action, title }) => ({ action, title }));
        const fallbackOptions: NotificationOptions & {
          actions?: Array<{ action: string; title: string }>;
          renotify?: boolean;
        } = {
          body: payload.body,
          icon: payload.icon || '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag: payload.tag,
          renotify: payload.renotify,
          silent: payload.silent,
          requireInteraction: payload.requireInteraction,
          data: payload.data,
          ...(sanitizedActions && sanitizedActions.length > 0
            ? { actions: sanitizedActions }
            : {}),
        };
        await reg.showNotification(payload.title, fallbackOptions);
        return true;
      } catch {
        // Fallback below
      }
    }
  }

  try {
    new Notification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/pwa-192x192.png',
      tag: payload.tag,
      silent: payload.silent,
    });
    return true;
  } catch {
    return false;
  }
}

export interface LiveWorkoutNotificationSetItem {
  completed: boolean;
  weightLabel: string;
  repsLabel: string;
}

export interface LiveWorkoutNotificationPayload {
  dayName: string;
  dayTitle?: string;
  exerciseName: string;
  muscleGroup?: string;
  setsRepsTarget?: string;
  exerciseIndex: number;
  totalExercises: number;
  completedExercises: number;
  dayPercent: number;
  nextSetNumber: number;
  totalSets: number;
  completedSetsCount: number;
  allSetsDoneForExercise: boolean;
  weightLabel: string;
  repsLabel: string;
  sets?: LiveWorkoutNotificationSetItem[];
  totalVolumeKg?: number;
  nextExerciseName?: string;
  nextExerciseSummary?: string;
  prevExerciseName?: string;
  isResting: boolean;
  restSecondsLeft: number;
  restTotalSeconds?: number;
  elapsedSeconds: number;
  isPaused?: boolean;
  isDarkMode?: boolean;
  accentHex?: string;
}

function formatMMSS(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export async function syncLiveWorkoutNotification(
  info: LiveWorkoutNotificationPayload
): Promise<boolean> {
  const perm = getNotificationPermissionState();
  if (perm !== 'granted') return false;

  const isLastExercise = info.exerciseIndex + 1 >= info.totalExercises;
  const restStr = formatMMSS(info.restSecondsLeft);

  const title = info.isResting
    ? `⏳ ${restStr} · ${info.exerciseName} (${info.exerciseIndex + 1}/${info.totalExercises})`
    : `${info.exerciseName} (${info.exerciseIndex + 1}/${info.totalExercises})`;

  const body = info.isResting
    ? `⏳ შესვენება: ${restStr} • სეტი ${info.nextSetNumber}/${info.totalSets}${
        info.weightLabel ? ` (${info.weightLabel}` : ''
      }${info.repsLabel ? ` × ${info.repsLabel})` : info.weightLabel ? ')' : ''}`
    : info.allSetsDoneForExercise
    ? `ყველა სეტი შესრულდა (${info.totalSets}/${info.totalSets}) ✓`
    : `სეტი ${info.nextSetNumber}/${info.totalSets}${
        info.weightLabel ? ` • ${info.weightLabel}` : ''
      }${info.repsLabel ? ` × ${info.repsLabel}` : ''}`;

  let actions: RichNotificationAction[];
  if (info.isResting) {
    actions = [
      { action: 'skip_rest', title: '⏭ მოხსნა' },
      { action: 'add_rest_15', title: '+15წმ' },
    ];
  } else if (info.allSetsDoneForExercise) {
    actions = [
      { action: 'undo_set', title: '↩ მოხსნა' },
      {
        action: 'next_exercise',
        title: isLastExercise ? '🏆 დასრულება' : 'შემდეგი ⏭',
      },
    ];
  } else {
    actions = [
      { action: 'complete_set', title: '✓ სეტის მონიშვნა' },
      {
        action: 'next_exercise',
        title: isLastExercise ? '🏆 დასრულება' : 'შემდეგი ⏭',
      },
    ];
  }

  const primarySent = await showSystemNotification({
    title,
    body,
    tag: 'g50-live-workout',
    renotify: false,
    silent: true,
    requireInteraction: true,
    actions,
    data: { kind: 'live-workout' },
  });

  // Ensure any older companion nav notification is cleared
  const reg = await getReadyServiceWorker(400);
  if (reg && typeof reg.getNotifications === 'function') {
    try {
      const staleNav = await reg.getNotifications({ tag: 'g50-live-nav' });
      staleNav.forEach((n) => n.close());
    } catch {
      // ignore
    }
  }

  return primarySent;
}

export async function clearLiveWorkoutNotification(): Promise<void> {
  const reg = await getReadyServiceWorker(500);
  if (!reg || typeof reg.getNotifications !== 'function') return;
  try {
    const [mainList, navList] = await Promise.all([
      reg.getNotifications({ tag: 'g50-live-workout' }),
      reg.getNotifications({ tag: 'g50-live-nav' }),
    ]);
    [...mainList, ...navList].forEach((n) => n.close());
  } catch {
    // ignore
  }
}

export function buildSetItemsForNotification(
  totalSets: number,
  setsList: ExerciseSet[],
  suggestedWeights?: string[],
  defaultReps?: string
): LiveWorkoutNotificationSetItem[] {
  return Array.from({ length: totalSets }, (_, idx) => {
    const s = setsList[idx];
    const suggestedRaw = suggestedWeights?.[idx];
    const parsedSuggested = suggestedRaw
      ? parseFloat(String(suggestedRaw).replace(/[^\d.]/g, ''))
      : NaN;
    const weightVal =
      s?.weightKg !== undefined
        ? s.weightKg
        : !Number.isNaN(parsedSuggested)
        ? parsedSuggested
        : undefined;
    const repsVal = s?.reps !== undefined ? String(s.reps) : defaultReps || '';
    return {
      completed: Boolean(s?.completed),
      weightLabel: weightVal !== undefined ? `${weightVal}კგ` : '',
      repsLabel: repsVal,
    };
  });
}
