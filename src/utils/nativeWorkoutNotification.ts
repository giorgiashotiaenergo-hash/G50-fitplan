import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PluginListenerHandle } from '@capacitor/core';
import type { LiveWorkoutNotificationSetItem } from './notifications';

export type NativeWorkoutActionType =
  | 'toggle_exercise'
  | 'toggle_set'
  | 'prev_exercise'
  | 'next_exercise'
  | 'toggle_instruction'
  | 'toggle_details'
  | 'open_instruction'
  | 'skip_rest'
  | 'add_rest_15'
  | 'open_app'
  | 'start_today'
  | 'open_today';

export interface NativeWorkoutActionEvent {
  action: NativeWorkoutActionType;
  setIndex?: number;
}

export interface NativeWorkoutSyncPayload {
  exerciseName: string;
  muscleGroup: string;
  dayTitle?: string;
  setsRepsTarget?: string;
  exerciseCompleted: boolean;
  exerciseIndex: number;
  totalExercises: number;
  nextSetNumber: number;
  totalSets?: number;
  completedSetsCount?: number;
  hasPrev: boolean;
  hasNext: boolean;
  isResting: boolean;
  restSecondsLeft: number;
  hasInstruction: boolean;
  showInstructionBox?: boolean;
  showDetailsBox?: boolean;
  instructionText?: string;
  youtubeVideoId?: string;
  sets: LiveWorkoutNotificationSetItem[];
}

export interface NativeSyncResult {
  ok: boolean;
  enabled: boolean;
  reason?: string;
  error?: string;
}

export interface NativeApkInfo {
  available: boolean;
  versionName?: string;
  versionCode?: number;
  sizeBytes?: number;
  fileName?: string;
  error?: string;
}

export interface NativeApkShareResult {
  ok: boolean;
  fileName?: string;
  sizeBytes?: number;
  versionName?: string;
  error?: string;
}

export type NativeSystemSettingTarget =
  | 'request_runtime'
  | 'app_notifications'
  | 'live_channel'
  | 'reminder_channel'
  | 'lockscreen'
  | 'battery'
  | 'dnd'
  | 'app_details';

export interface NativeDiagnosticIssue {
  key: string;
  severity: 'critical' | 'warning';
  title: string;
  description: string;
  settingTarget: NativeSystemSettingTarget;
}

export interface NativeSystemDiagnostics {
  postNotificationsGranted: boolean;
  appNotificationsEnabled: boolean;
  canRequestRuntimePrompt?: boolean;
  liveChannelEnabled: boolean;
  liveChannelImportance: number;
  liveChannelLockscreenPublic: boolean;
  reminderChannelEnabled: boolean;
  reminderChannelImportance: number;
  lockscreenNotificationsEnabled: boolean;
  lockscreenPrivateContentAllowed: boolean;
  batteryUnrestricted: boolean;
  backgroundRestricted: boolean;
  dndActive: boolean;
  allCriticalReady: boolean;
  allOptimal: boolean;
  issues: NativeDiagnosticIssue[];
  firstBlockingIssue?: NativeDiagnosticIssue;
  lastPostStatus?: string;
  deviceModel?: string;
  androidVersion?: string;
}

export interface NativeSystemThemeColorsResult {
  available: boolean;
  isDark?: boolean;
  source?: string;
  primary?: string;
  accent?: string;
  c50?: string;
  c100?: string;
  c200?: string;
  c300?: string;
  c400?: string;
  c500?: string;
  c600?: string;
  c700?: string;
  c800?: string;
  c900?: string;
  c950?: string;
}

interface LiveWorkoutNativePlugin {
  sync(payload: NativeWorkoutSyncPayload): Promise<NativeSyncResult>;
  showReminder(payload: { title: string; body: string; hasWorkout?: boolean }): Promise<{ ok: boolean; enabled: boolean; reason?: string }>;
  shareText(payload: { title?: string; subject?: string; text: string }): Promise<{ ok: boolean; error?: string }>;
  getApkInfo(): Promise<NativeApkInfo>;
  shareApk(payload?: { title?: string }): Promise<NativeApkShareResult>;
  saveApkToDownloads(): Promise<NativeApkShareResult>;
  saveTextFileToDownloads(payload: {
    fileName: string;
    content: string;
    mimeType?: string;
  }): Promise<NativeApkShareResult>;
  getSystemDiagnostics(): Promise<NativeSystemDiagnostics>;
  getSystemThemeColors(): Promise<NativeSystemThemeColorsResult>;
  openSpecificSetting(payload: { target: NativeSystemSettingTarget }): Promise<{ ok: boolean; target?: string }>;
  clear(): Promise<void>;
  consumePendingAction(): Promise<{ action?: NativeWorkoutActionType; setIndex?: number }>;
  checkNotificationPermission(): Promise<{ permission: 'granted' | 'denied' | 'default' }>;
  requestNotificationPermission(): Promise<{
    permission: 'granted' | 'denied' | 'default';
    osGranted?: boolean;
    systemEnabled?: boolean;
    dialogSuppressed?: boolean;
  }>;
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

export async function requestNativeWorkoutPermissionDetailed(): Promise<{
  granted: boolean;
  osGranted: boolean;
  systemEnabled: boolean;
  dialogSuppressed: boolean;
}> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { granted: false, osGranted: false, systemEnabled: false, dialogSuppressed: false };
  }
  try {
    const res = await LiveWorkout.requestNotificationPermission();
    const granted = res?.permission === 'granted';
    return {
      granted,
      osGranted: Boolean(res?.osGranted),
      systemEnabled: Boolean(res?.systemEnabled),
      dialogSuppressed: Boolean(res?.dialogSuppressed),
    };
  } catch {
    return { granted: false, osGranted: false, systemEnabled: false, dialogSuppressed: false };
  }
}

export async function requestNativeWorkoutPermission(): Promise<boolean> {
  const res = await requestNativeWorkoutPermissionDetailed();
  return res.granted;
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
): Promise<NativeSyncResult> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { ok: false, enabled: false, reason: 'not_native' };
  }
  try {
    const res = await LiveWorkout.sync(payload);
    return {
      ok: Boolean(res?.ok),
      enabled: Boolean(res?.enabled),
      reason: res?.reason,
    };
  } catch (err) {
    console.error('Native LiveWorkout sync error:', err);
    return {
      ok: false,
      enabled: false,
      reason: 'plugin_error',
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function showNativeReminderNotification(payload: {
  title: string;
  body: string;
  hasWorkout?: boolean;
}): Promise<boolean> {
  if (!isNativeAndroidWorkoutSupported()) return false;
  try {
    const res = await LiveWorkout.showReminder(payload);
    return Boolean(res?.ok);
  } catch (err) {
    console.error('Native showReminder error:', err);
    return false;
  }
}

export async function shareNativeText(payload: {
  title?: string;
  subject?: string;
  text: string;
}): Promise<boolean> {
  if (!isNativeAndroidWorkoutSupported()) return false;
  try {
    const res = await LiveWorkout.shareText(payload);
    return Boolean(res?.ok);
  } catch (err) {
    console.error('Native shareText error:', err);
    return false;
  }
}

export async function getNativeApkInfo(): Promise<NativeApkInfo> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { available: false };
  }
  try {
    return await LiveWorkout.getApkInfo();
  } catch (err) {
    console.error('Native getApkInfo error:', err);
    return {
      available: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function shareNativeApk(title = 'APK ფაილის გაზიარება'): Promise<NativeApkShareResult> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { ok: false, error: 'not_native' };
  }
  try {
    return await LiveWorkout.shareApk({ title });
  } catch (err) {
    console.error('Native shareApk error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function saveNativeApkToDownloads(): Promise<NativeApkShareResult> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { ok: false, error: 'not_native' };
  }
  try {
    return await LiveWorkout.saveApkToDownloads();
  } catch (err) {
    console.error('Native saveApkToDownloads error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function saveNativeTextFileToDownloads(
  fileName: string,
  content: string,
  mimeType = 'application/json'
): Promise<NativeApkShareResult> {
  if (!isNativeAndroidWorkoutSupported()) {
    return { ok: false, error: 'not_native' };
  }
  try {
    return await LiveWorkout.saveTextFileToDownloads({ fileName, content, mimeType });
  } catch (err) {
    console.error('Native saveTextFileToDownloads error:', err);
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export async function getNativeSystemDiagnostics(): Promise<NativeSystemDiagnostics | null> {
  if (!isNativeAndroidWorkoutSupported()) return null;
  try {
    return await LiveWorkout.getSystemDiagnostics();
  } catch (err) {
    console.error('Native getSystemDiagnostics error:', err);
    return null;
  }
}

export async function openNativeSpecificSetting(target: NativeSystemSettingTarget): Promise<boolean> {
  if (!isNativeAndroidWorkoutSupported()) return false;
  try {
    if (target === 'request_runtime') {
      const permRes = await requestNativeWorkoutPermissionDetailed();
      if (permRes.granted) return true;
      if (permRes.dialogSuppressed) {
        const fallbackTarget: NativeSystemSettingTarget = permRes.osGranted ? 'app_notifications' : 'app_details';
        const fallbackRes = await LiveWorkout.openSpecificSetting({ target: fallbackTarget });
        return Boolean(fallbackRes?.ok);
      }
      return false;
    }
    const res = await LiveWorkout.openSpecificSetting({ target });
    return Boolean(res?.ok);
  } catch (err) {
    console.error('Native openSpecificSetting error:', err);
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

export async function getNativeSystemThemeColors(): Promise<NativeSystemThemeColorsResult | null> {
  if (!isNativeAndroidWorkoutSupported()) return null;
  try {
    const res = await LiveWorkout.getSystemThemeColors();
    if (res && res.available) return res;
    return null;
  } catch {
    return null;
  }
}
