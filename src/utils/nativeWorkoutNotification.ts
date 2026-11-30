import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { LiveWorkoutNotificationSetItem } from './notifications';

export type NativeWorkoutActionType =
  | 'toggle_exercise'
  | 'toggle_set'
  | 'prev_exercise'
  | 'next_exercise'
  | 'toggle_instruction'
  | 'open_instruction'
  | 'skip_rest'
  | 'add_rest_15'
  | 'open_app';

export interface NativeWorkoutActionEvent {
  action: NativeWorkoutActionType;
  setIndex?: number;
}

export interface NativeWorkoutSyncPayload {
  exerciseName: string;
  muscleGroup: string;
  exerciseCompleted: boolean;
  exerciseIndex: number;
  totalExercises: number;
  nextSetNumber: number;
  hasPrev: boolean;
  hasNext: boolean;
  isResting: boolean;
  restSecondsLeft: number;
  hasInstruction: boolean;
  showInstructionBox?: boolean;
  instructionText?: string;
  sets: LiveWorkoutNotificationSetItem[];
}

interface LiveWorkoutNativePlugin {
  sync(payload: NativeWorkoutSyncPayload): Promise<void>;
  clear(): Promise<void>;
  consumePendingAction(): Promise<{ action?: NativeWorkoutActionType; setIndex?: number }>;
  checkNotificationPermission(): Promise<{ permission: 'granted' | 'denied' | 'default' }>;
  requestNotificationPermission(): Promise<{ permission: 'granted' | 'denied' }>;
  openNotificationSettings(): Promise<void>;
  addListener(
    eventName: 'workoutAction',
    listenerFunc: (event: NativeWorkoutActionEvent) => void
  ): Promise<PluginListenerHandle>;
}

const LiveWorkout = registerPlugin<LiveWorkoutNativePlugin>('LiveWorkout');

export function isNativeAndroidWorkoutSupported(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function checkNativeWorkoutPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativeAndroidWorkoutSupported()) return 'default';
  try {
    const res = await LiveWorkout.checkNotificationPermission();
    return res?.permission || 'default';
  } catch {
    return 'default';
  }
}

export async function requestNativeWorkoutPermission(): Promise<boolean> {
  if (!isNativeAndroidWorkoutSupported()) return false;
  try {
    const res = await LiveWorkout.requestNotificationPermission();
    return res?.permission === 'granted';
  } catch {
    return false;
  }
}

export async function openNativeNotificationSettings(): Promise<void> {
  if (!isNativeAndroidWorkoutSupported()) return;
  try {
    await LiveWorkout.openNotificationSettings();
  } catch {
    // ignore
  }
}

export async function syncNativeWorkoutNotification(
  payload: NativeWorkoutSyncPayload
): Promise<boolean> {
  if (!isNativeAndroidWorkoutSupported()) return false;
  try {
    await LiveWorkout.sync(payload);
    return true;
  } catch (err) {
    console.error('Native LiveWorkout sync error:', err);
    return false;
  }
}

export async function clearNativeWorkoutNotification(): Promise<void> {
  if (!isNativeAndroidWorkoutSupported()) return;
  try {
    await LiveWorkout.clear();
  } catch {
    // ignore
  }
}

export async function consumeNativePendingWorkoutAction(): Promise<NativeWorkoutActionEvent | null> {
  if (!isNativeAndroidWorkoutSupported()) return null;
  try {
    const res = await LiveWorkout.consumePendingAction();
    if (res?.action) {
      return { action: res.action, setIndex: res.setIndex };
    }
    return null;
  } catch {
    return null;
  }
}

export function addNativeWorkoutActionListener(
  onAction: (event: NativeWorkoutActionEvent) => void
): () => void {
  if (!isNativeAndroidWorkoutSupported()) return () => {};
  let handle: PluginListenerHandle | null = null;
  let disposed = false;

  void LiveWorkout.addListener('workoutAction', (event) => {
    if (!disposed && event?.action) {
      onAction(event);
    }
  })
    .then((h) => {
      if (disposed) {
        void h.remove();
      } else {
        handle = h;
      }
    })
    .catch(() => {
      // ignore if plugin unavailable
    });

  return () => {
    disposed = true;
    if (handle) {
      void handle.remove();
      handle = null;
    }
  };
}
