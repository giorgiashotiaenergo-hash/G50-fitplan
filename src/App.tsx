/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { DEFAULT_WORKOUT_DAYS } from './data/defaultPlan';
import { getRandomMotivationSlogan, parseSlogansFromText } from './data/motivationSlogans';
import { WorkoutDay, Exercise, ExerciseProgress, AppState, WorkoutSessionHistory, WorkoutProgram, DailyHabits, ExerciseVideoSource, UserProfile, WeeklyArchiveSnapshot, WeightRecommendation, SavedAppProfile } from './types/workout';
import { WORKOUT_PROGRAMS } from './data/programs';
import { getExerciseVideoId } from './data/exerciseVideos';
import {
  DEFAULT_REMINDER_SETTINGS,
  formatLocalIsoDate,
  loadAppState,
  saveAppState,
  calculateProgressStats,
  getTodayDayId,
  getMondayOfCurrentWeek,
  exportDataAsJson,
} from './utils/storage';
import {
  buildWeeklySnapshot,
  analyzeProgressiveOverload,
  analyzePlanControl,
  extractExercisePRs,
} from './utils/statsEngine';
import { sound } from './utils/audio';
import { getSuggestedWeightForSet, parseRepsNumber, COMMON_WEIGHT_OPTIONS } from './utils/weightHelper';
import {
  buildDayReminderSummary,
  buildSetItemsForNotification,
  clearLiveWorkoutNotification,
  getNotificationPermissionState,
  NotificationPermissionState,
  requestNotificationPermission,
  showSystemNotification,
  syncLiveWorkoutNotification,
} from './utils/notifications';
import {
  NativeDiagnosticIssue,
  NativeSystemDiagnostics,
  addNativeWorkoutActionListener,
  checkNativeWorkoutPermission,
  clearNativeWorkoutNotification,
  consumeNativePendingWorkoutAction,
  getNativeSystemDiagnostics,
  isNativeAndroidWorkoutSupported,
  openNativeNotificationSettings,
  openNativeSpecificSetting,
  requestNativeWorkoutPermissionDetailed,
  syncNativeWorkoutNotification,
} from './utils/nativeWorkoutNotification';
import { useDragReorder } from './hooks/useDragReorder';
import { Header } from './components/Header';
import { ProfileModal } from './components/ProfileModal';
import { DaySelector } from './components/DaySelector';
import { ExerciseCard } from './components/ExerciseCard';
import { RestTimerModal } from './components/RestTimerModal';
import { VideoModal } from './components/VideoModal';
import { CardioTimerModal } from './components/CardioTimerModal';
import { ActiveWorkoutModal } from './components/ActiveWorkoutModal';
import { WeekOverviewModal } from './components/WeekOverviewModal';
import { AddExerciseModal } from './components/AddExerciseModal';
import { ShareModal, ShareTab } from './components/ShareModal';
import { AnimatedCoach } from './components/AnimatedCoach';
import { ProgramSelectorModal } from './components/ProgramSelectorModal';
import { AIAssistantModal } from './components/AIAssistantModal';
import { CreateProgramModal } from './components/CreateProgramModal';
import { FitPassModal } from './components/FitPassModal';
import { DailyHabitsTracker } from './components/DailyHabitsTracker';
import { PWAInstallModal } from './components/PWAInstallModal';
import { EditExerciseModal } from './components/EditExerciseModal';
import { EditDayModal } from './components/EditDayModal';
import { EditProgramModal } from './components/EditProgramModal';
import { SettingsPage, SettingsTabId } from './components/SettingsPage';
import { StatisticsPage } from './components/StatisticsPage';
import { LocalFolderSyncModal } from './components/LocalFolderSyncModal';
import { GoogleDriveImportModal } from './components/GoogleDriveImportModal';
import { CoachMenuModal } from './components/CoachMenuModal';
import { ProfilesModal } from './components/ProfilesModal';
import { ProfileImportModal } from './components/ProfileImportModal';
import { ThemeId, MenuStyle, FontFamilyId, CoachAssistantId, FONT_FAMILY_OPTIONS, THEME_OPTIONS, DEFAULT_COACH_MOVES_BY_TIER, clampCoachScale, getSloganTextSizeOption, getCoachAssistantDisplayName, getCoachAssistantOption } from './types/theme';
import {
  SystemThemePalette,
  DEFAULT_SYSTEM_PALETTE,
  resolveSystemThemePalette,
  applySystemPaletteToDom,
  clearSystemPaletteFromDom,
} from './utils/systemTheme';
import { resolveAccessibleAssistantId } from './utils/assistantAccess';
import { decodeProgramPayload } from './utils/shareEncoder';
import {
  buildProfileShareSummary,
  captureProfileSnapshot,
  decodeProfilePayload,
  normalizeBiometricsSnapshot,
  normalizeSettingsSnapshot,
  parseProfileFromFile,
  sanitizeDaysForProfile,
  sanitizeProfileName,
  sanitizeProgramsForProfile,
} from './utils/profileShare';
import { AIAppContext, AppAIAction } from './utils/aiSplitGenerator';
import {
  Bell,
  BellRing,
  Dumbbell,
  Play,
  Plus,
  Timer,
  RotateCcw,
  Sparkles,
  Calendar,
  CheckCircle2,
  MoonStar,
  Coffee,
  HeartPulse,
  Share2,
  SlidersHorizontal,
  Layers,
  ChevronRight,
  Waves,
  Trash2,
  Edit3,
  Folder,
  X,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { User } from 'firebase/auth';

import {
  autoMatchDriveFilesToExercises,
  downloadDriveZipAsFile,
  getCachedDriveToken,
  signInWithGoogleDrive,
} from './utils/driveStorage';
import {
  subscribeToAuth,
  subscribeToSharedSlogans,
  saveSharedSlogans,
  signInForSharedSlogans,
  isVerifiedAdminUser,
} from './utils/firebaseSlogans';
import {
  SharedWorkoutSplit,
  subscribeToOwnedSharedSplits,
  subscribeToIncomingSharedSplits,
  convertSharedSplitToProgram,
} from './utils/firebaseSplits';
import {
  SharedAppProfile,
  subscribeToOwnedSharedProfiles,
  subscribeToIncomingSharedProfiles,
  convertSharedProfileToSaved,
} from './utils/firebaseProfiles';
import { SplitZipImportResult, importSplitFromZipFile } from './utils/splitZip';

function cleanDaysForProgram(daysList: WorkoutDay[]): WorkoutDay[] {
  const cleaned = daysList.map((d) => ({
    ...d,
    exercises: d.exercises.map((ex) => {
      const { exrxUrl, ...rest } = ex;
      const cleanedVideos = rest.videos
        ? rest.videos.filter(
            (v) =>
              !v.title?.toLowerCase().includes('exrx') &&
              !v.url?.toLowerCase().includes('exrx.net')
          )
        : undefined;
      return {
        ...rest,
        videos: cleanedVideos,
      };
    }),
  }));

  const { updatedDays } = autoMatchDriveFilesToExercises(cleaned);
  return updatedDays;
}

export default function App() {
  const [state, setState] = useState<AppState>(loadAppState);
  const [days, setDays] = useState<WorkoutDay[]>(() => {
    // Mark migration flag without overwriting existing user-saved days
    const formatVersion = localStorage.getItem('fitplan_split_format_v4_clean');
    if (formatVersion !== 'v4_nogzh_links') {
      localStorage.setItem('fitplan_split_format_v4_clean', 'v4_nogzh_links');
    }

    const saved = localStorage.getItem('fitplan_custom_days_v1');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return cleanDaysForProgram(parsed);
        }
      } catch {
        // fallback
      }
    }
    const initialAppState = loadAppState();
    if (initialAppState.activeProgramId) {
      const deleted = initialAppState.deletedProgramIds || [];
      const allProg = [
        ...WORKOUT_PROGRAMS.filter((p) => !deleted.includes(p.id)),
        ...(initialAppState.customPrograms || []).filter((p) => !deleted.includes(p.id)),
      ];
      const found = allProg.find((p) => p.id === initialAppState.activeProgramId);
      if (found && found.days && found.days.length > 0) {
        return cleanDaysForProgram(found.days);
      }
    }
    return cleanDaysForProgram(DEFAULT_WORKOUT_DAYS);
  });

  const [selectedDayId, setSelectedDayId] = useState<string>(() => {
    const today = getTodayDayId();
    const matchingToday = days.find((d) => d.id === today);
    return matchingToday ? matchingToday.id : days[0]?.id || 'monday';
  });

  // Modal States
  const [isRestTimerOpen, setIsRestTimerOpen] = useState(false);
  const [restTimerSeconds, setRestTimerSeconds] = useState(60);

  const [selectedVideoExercise, setSelectedVideoExercise] = useState<Exercise | null>(null);
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);

  const [selectedCardioExercise, setSelectedCardioExercise] = useState<Exercise | null>(null);
  const [isCardioTimerOpen, setIsCardioTimerOpen] = useState(false);

  const [isActiveWorkoutOpen, setIsActiveWorkoutOpen] = useState(false);
  const [isWorkoutSessionRunning, setIsWorkoutSessionRunning] = useState(false);
  const [liveWorkoutDayId, setLiveWorkoutDayId] = useState<string | null>(null);
  const [liveWorkoutExerciseIdx, setLiveWorkoutExerciseIdx] = useState(0);
  const [liveWorkoutRestLeft, setLiveWorkoutRestLeft] = useState(0);
  const [liveWorkoutIsResting, setLiveWorkoutIsResting] = useState(false);
  const [liveWorkoutElapsed, setLiveWorkoutElapsed] = useState(0);
  const [liveWorkoutIsPaused, setLiveWorkoutIsPaused] = useState(false);
  const [liveWorkoutShowInstruction, setLiveWorkoutShowInstruction] = useState(false);
  const [liveWorkoutShowDetails, setLiveWorkoutShowDetails] = useState(true);
  const [liveWorkoutCelebrationOpen, setLiveWorkoutCelebrationOpen] = useState(false);
  const [nativeNotifPermBump, setNativeNotifPermBump] = useState(0);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermissionState>(() =>
    isNativeAndroidWorkoutSupported() ? 'default' : getNotificationPermissionState()
  );
  const [nativeDiagnostics, setNativeDiagnostics] = useState<NativeSystemDiagnostics | null>(null);
  const [nativeBlockingIssueToast, setNativeBlockingIssueToast] = useState<NativeDiagnosticIssue | null>(null);
  const [reminderToast, setReminderToast] = useState<{
    id: number;
    title: string;
    body: string;
    isRestDay: boolean;
  } | null>(null);
  const [dismissedReminderDate, setDismissedReminderDate] = useState<string>(() => {
    try {
      return localStorage.getItem('fitplan_dismissed_reminder_date') || '';
    } catch {
      return '';
    }
  });
  const [isWeekOverviewOpen, setIsWeekOverviewOpen] = useState(false);
  const [isAddExerciseOpen, setIsAddExerciseOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [shareTargetProgramId, setShareTargetProgramId] = useState<string | null>(null);
  const [shareTargetProfileId, setShareTargetProfileId] = useState<string | null>(null);
  const [shareModalInitialTab, setShareModalInitialTab] = useState<ShareTab>('link');
  const [pendingDriveZipId, setPendingDriveZipId] = useState<string | null>(null);
  const [isImportingPendingDriveZip, setIsImportingPendingDriveZip] = useState(false);
  const [coachReactionTick, setCoachReactionTick] = useState(0);
  const [coachReactionLevel, setCoachReactionLevel] = useState<1 | 2 | 3>(1);
  const [isProgramsOpen, setIsProgramsOpen] = useState(false);
  const [isFitPassOpen, setIsFitPassOpen] = useState(false);
  const [isCreateProgramOpen, setIsCreateProgramOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);

  // Name and Detail Editing Modals States
  const [editingExercise, setEditingExercise] = useState<Exercise | null>(null);
  const [isEditExerciseOpen, setIsEditExerciseOpen] = useState(false);

  const [editingDay, setEditingDay] = useState<WorkoutDay | null>(null);
  const [isEditDayOpen, setIsEditDayOpen] = useState(false);

  const [editingProgram, setEditingProgram] = useState<WorkoutProgram | null>(null);
  const [isEditProgramOpen, setIsEditProgramOpen] = useState(false);

  // Theme & Menu Styling States
  const [theme, setTheme] = useState<ThemeId>(() => {
    const stored = localStorage.getItem('fitplan_color_theme') as ThemeId;
    return THEME_OPTIONS.some((t) => t.id === stored) ? stored : 'orange';
  });
  const [systemPalette, setSystemPalette] = useState<SystemThemePalette>(DEFAULT_SYSTEM_PALETTE);
  const [menuStyle, setMenuStyle] = useState<MenuStyle>(() => {
    return (localStorage.getItem('fitplan_menu_style') as MenuStyle) || 'classic';
  });
  const [fontFamily, setFontFamily] = useState<FontFamilyId>(() => {
    const allowed: FontFamilyId[] = ['sport_pair', 'firago', 'fira', 'calibri'];
    const migrated = localStorage.getItem('fitplan_default_sport_pair_v1');
    if (!migrated) {
      localStorage.setItem('fitplan_default_sport_pair_v1', 'true');
      localStorage.setItem('fitplan_font_family', 'sport_pair');
      return 'sport_pair';
    }
    const stored = localStorage.getItem('fitplan_font_family') as FontFamilyId;
    return allowed.includes(stored) ? stored : 'sport_pair';
  });
  const [activeView, setActiveView] = useState<'workout' | 'statistics' | 'settings'>('workout');
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTabId>('zhora');
  const [isLocalSyncOpen, setIsLocalSyncOpen] = useState(false);
  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [isAIAssistantOpen, setIsAIAssistantOpen] = useState(false);
  const [isCoachMenuOpen, setIsCoachMenuOpen] = useState(false);
  const [aiInitialPrompt, setAiInitialPrompt] = useState<string | null>(null);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isProfilesModalOpen, setIsProfilesModalOpen] = useState(false);
  const [pendingImportProfile, setPendingImportProfile] = useState<{
    profile: SavedAppProfile;
    sourceLabel?: string;
  } | null>(null);

  const openSettings = (tab: SettingsTabId = 'zhora') => {
    setSettingsInitialTab(tab);
    setActiveView('settings');
    suppressScrollGuardUntilRef.current = Date.now() + 700;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openStatistics = () => {
    setActiveView('statistics');
    suppressScrollGuardUntilRef.current = Date.now() + 700;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [sharedSlogans, setSharedSlogans] = useState<string[]>([]);
  const [ownedSharedSplits, setOwnedSharedSplits] = useState<SharedWorkoutSplit[]>([]);
  const [incomingSharedSplits, setIncomingSharedSplits] = useState<SharedWorkoutSplit[]>([]);
  const [ownedSharedProfiles, setOwnedSharedProfiles] = useState<SharedAppProfile[]>([]);
  const [incomingSharedProfiles, setIncomingSharedProfiles] = useState<SharedAppProfile[]>([]);
  const [splitNotice, setSplitNotice] = useState<string | null>(null);
  const [isSyncingSlogans, setIsSyncingSlogans] = useState(false);
  const [slogansSyncMessage, setSlogansSyncMessage] = useState<string | null>(null);

  const [customSlogansText, setCustomSlogansText] = useState<string>(() => {
    return localStorage.getItem('fitplan_custom_slogans_v1') || '';
  });

  useEffect(() => {
    try {
      localStorage.setItem('fitplan_custom_slogans_v1', customSlogansText);
    } catch (e) {
      console.error(e);
    }
  }, [customSlogansText]);

  useEffect(() => {
    const unsubAuth = subscribeToAuth((u) => setAuthUser(u));
    const unsubSlogans = subscribeToSharedSlogans(
      (cloudList) => {
        setSharedSlogans(cloudList);
      },
      (err) => {
        console.error('Shared slogans subscription error:', err);
      }
    );
    return () => {
      unsubAuth();
      unsubSlogans();
    };
  }, []);

  useEffect(() => {
    if (!authUser || !authUser.emailVerified || !authUser.email) {
      setOwnedSharedSplits([]);
      setIncomingSharedSplits([]);
      setOwnedSharedProfiles([]);
      setIncomingSharedProfiles([]);
      return;
    }

    const unsubOwned = subscribeToOwnedSharedSplits(
      authUser.uid,
      (list) => setOwnedSharedSplits(list),
      (err) => console.error('Owned shared splits subscription error:', err)
    );
    const unsubIncoming = subscribeToIncomingSharedSplits(
      authUser.email,
      (list) => setIncomingSharedSplits(list),
      (err) => console.error('Incoming shared splits subscription error:', err)
    );
    const unsubOwnedProfiles = subscribeToOwnedSharedProfiles(
      authUser.uid,
      (list) => setOwnedSharedProfiles(list),
      (err) => console.error('Owned shared profiles subscription error:', err)
    );
    const unsubIncomingProfiles = subscribeToIncomingSharedProfiles(
      authUser.email,
      (list) => setIncomingSharedProfiles(list),
      (err) => console.error('Incoming shared profiles subscription error:', err)
    );

    return () => {
      unsubOwned();
      unsubIncoming();
      unsubOwnedProfiles();
      unsubIncomingProfiles();
    };
  }, [authUser?.uid, authUser?.email, authUser?.emailVerified]);

  const isCloudAdmin = isVerifiedAdminUser(authUser);

  // When verified admin opens on a device without local slogans, populate editor from cloud
  useEffect(() => {
    if (isCloudAdmin && sharedSlogans.length > 0 && customSlogansText.trim() === '') {
      setCustomSlogansText(sharedSlogans.join('\n'));
    }
  }, [isCloudAdmin, sharedSlogans]);

  const handleSaveSlogansToCloud = async (textOverride?: string) => {
    const raw = textOverride !== undefined ? textOverride : customSlogansText;
    const parsed = parseSlogansFromText(raw);
    setIsSyncingSlogans(true);
    setSlogansSyncMessage(null);
    try {
      const saved = await saveSharedSlogans(parsed);
      setSharedSlogans(saved);
      setSlogansSyncMessage('შენახულია და გამოჩნდება მეგობრებთანაც ✓');
      setTimeout(() => setSlogansSyncMessage(null), 3500);
    } catch (err) {
      console.error('Failed to save shared slogans:', err);
      setSlogansSyncMessage('შენახვა ვერ მოხერხდა — შეამოწმეთ ავტორიზაცია');
    } finally {
      setIsSyncingSlogans(false);
    }
  };

  const handleSignInForSlogans = async () => {
    try {
      const user = await signInForSharedSlogans();
      setAuthUser(user);
      if (isVerifiedAdminUser(user)) {
        const localParsed = parseSlogansFromText(customSlogansText);
        if (localParsed.length > 0 && sharedSlogans.length === 0) {
          await handleSaveSlogansToCloud(customSlogansText);
        } else if (sharedSlogans.length > 0 && localParsed.length === 0) {
          setCustomSlogansText(sharedSlogans.join('\n'));
          setSlogansSyncMessage('ჩაიტვირთა სლოგანები საერთო ბაზიდან ✓');
          setTimeout(() => setSlogansSyncMessage(null), 3500);
        } else {
          setSlogansSyncMessage('ავტორიზაცია წარმატებულია ✓');
          setTimeout(() => setSlogansSyncMessage(null), 3500);
        }
      }
    } catch (err) {
      console.error('Google sign-in error:', err);
    }
  };

  const [motivationToast, setMotivationToast] = useState<{ id: number; text: string } | null>(null);
  const [coachSlogan, setCoachSlogan] = useState<{ id: number; text: string } | null>(null);
  const [selectedCoachExercise, setSelectedCoachExercise] = useState<Exercise | null>(null);
  const [activeModalExercise, setActiveModalExercise] = useState<Exercise | null>(null);
  const lastMotivationRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    setSelectedCoachExercise(null);
  }, [selectedDayId, state.activeProgramId]);

  const slogansEnabled = state.slogansEnabled === true;

  const handleToggleSlogans = (nextVal?: boolean) => {
    setState((p) => {
      const target = nextVal !== undefined ? nextVal : p.slogansEnabled !== true;
      if (!target) {
        setMotivationToast(null);
        setCoachSlogan(null);
      }
      return { ...p, slogansEnabled: target };
    });
  };

  // Mobile hardware/gesture back button handling:
  // 1) Close open modal/overlay, 2) Return from secondary pages (statistics/settings),
  // 3) Scroll smoothly back to top if scrolled down on main workout screen.
  const [isScrolledDown, setIsScrolledDown] = useState(false);
  const [backGuardNonce, setBackGuardNonce] = useState(0);
  const suppressScrollGuardUntilRef = useRef<number>(0);

  const hasOpenOverlay = Boolean(
    motivationToast ||
      isResetConfirmOpen ||
      isInstallModalOpen ||
      isDriveModalOpen ||
      isLocalSyncOpen ||
      isProfileOpen ||
      isProfilesModalOpen ||
      pendingImportProfile ||
      isCoachMenuOpen ||
      isAIAssistantOpen ||
      isFitPassOpen ||
      isAddExerciseOpen ||
      isWeekOverviewOpen ||
      isShareOpen ||
      isCreateProgramOpen ||
      isEditProgramOpen ||
      isEditDayOpen ||
      isEditExerciseOpen ||
      isProgramsOpen ||
      isCardioTimerOpen ||
      isRestTimerOpen ||
      isVideoModalOpen ||
      isActiveWorkoutOpen
  );

  const closeTopMostOverlay = (): boolean => {
    if (motivationToast) { setMotivationToast(null); return true; }
    if (isResetConfirmOpen) { setIsResetConfirmOpen(false); return true; }
    if (isInstallModalOpen) { setIsInstallModalOpen(false); return true; }
    if (isDriveModalOpen) { setIsDriveModalOpen(false); return true; }
    if (isLocalSyncOpen) { setIsLocalSyncOpen(false); return true; }
    if (pendingImportProfile) { setPendingImportProfile(null); return true; }
    if (isProfilesModalOpen) { setIsProfilesModalOpen(false); return true; }
    if (isProfileOpen) { setIsProfileOpen(false); return true; }
    if (isCoachMenuOpen) { setIsCoachMenuOpen(false); return true; }
    if (isAIAssistantOpen) { setIsAIAssistantOpen(false); return true; }
    if (isFitPassOpen) { setIsFitPassOpen(false); return true; }
    if (isAddExerciseOpen) { setIsAddExerciseOpen(false); return true; }
    if (isWeekOverviewOpen) { setIsWeekOverviewOpen(false); return true; }
    if (isShareOpen) { setIsShareOpen(false); return true; }
    if (isCreateProgramOpen) { setIsCreateProgramOpen(false); return true; }
    if (isEditProgramOpen) { setIsEditProgramOpen(false); return true; }
    if (isEditDayOpen) { setIsEditDayOpen(false); return true; }
    if (isEditExerciseOpen) { setIsEditExerciseOpen(false); return true; }
    if (isProgramsOpen) { setIsProgramsOpen(false); return true; }
    if (isCardioTimerOpen) { setIsCardioTimerOpen(false); return true; }
    if (isRestTimerOpen) { setIsRestTimerOpen(false); return true; }
    if (isVideoModalOpen) { setIsVideoModalOpen(false); return true; }
    if (isActiveWorkoutOpen) { setIsActiveWorkoutOpen(false); return true; }
    return false;
  };

  const backNavRef = useRef({
    activeView,
    hasOpenOverlay,
    isScrolledDown,
    closeTopMostOverlay,
  });
  backNavRef.current = {
    activeView,
    hasOpenOverlay,
    isScrolledDown,
    closeTopMostOverlay,
  };

  useEffect(() => {
    const handleScroll = () => {
      if (Date.now() < suppressScrollGuardUntilRef.current) return;
      const y = Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0);
      const nextScrolled = y > 60;
      setIsScrolledDown((prev) => (prev === nextScrolled ? prev : nextScrolled));
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const prevLayerRef = useRef<{
    activeView: string;
    hasOpenOverlay: boolean;
    isScrolledDown: boolean;
  }>({
    activeView: 'workout',
    hasOpenOverlay: false,
    isScrolledDown: false,
  });

  useEffect(() => {
    const needsGuard = activeView !== 'workout' || hasOpenOverlay || isScrolledDown;
    const prev = prevLayerRef.current;

    const enteredSubPage = activeView !== 'workout' && prev.activeView === 'workout';
    const openedOverlay = hasOpenOverlay && !prev.hasOpenOverlay;
    const scrolledPastTop = isScrolledDown && !prev.isScrolledDown;

    if (needsGuard) {
      const currentState = window.history.state;
      if (!currentState?.fitplanGuard) {
        const layer = hasOpenOverlay ? 'modal' : activeView !== 'workout' ? 'page' : 'scroll';
        window.history.pushState({ fitplanGuard: true, fitplanLayer: layer }, '');
      } else if (openedOverlay && currentState?.fitplanLayer !== 'modal') {
        window.history.pushState({ fitplanGuard: true, fitplanLayer: 'modal' }, '');
      } else if (enteredSubPage && currentState?.fitplanLayer === 'scroll') {
        window.history.pushState({ fitplanGuard: true, fitplanLayer: 'page' }, '');
      } else if (scrolledPastTop && !currentState?.fitplanGuard) {
        window.history.pushState({ fitplanGuard: true, fitplanLayer: 'scroll' }, '');
      }
    }

    prevLayerRef.current = { activeView, hasOpenOverlay, isScrolledDown };
  }, [activeView, hasOpenOverlay, isScrolledDown, backGuardNonce]);

  useEffect(() => {
    const handlePopState = () => {
      const { activeView: view, closeTopMostOverlay: closeOverlay } = backNavRef.current;

      if (closeOverlay()) {
        setBackGuardNonce((n) => n + 1);
        return;
      }

      if (view !== 'workout') {
        suppressScrollGuardUntilRef.current = Date.now() + 700;
        setIsScrolledDown(false);
        setActiveView('workout');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const currentY = Math.max(window.scrollY || 0, document.documentElement.scrollTop || 0);
      if (currentY > 60) {
        suppressScrollGuardUntilRef.current = Date.now() + 700;
        setIsScrolledDown(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const showMotivationSlogan = () => {
    if (state.slogansEnabled !== true) return;
    const localSlogans = parseSlogansFromText(customSlogansText);
    const pool = isCloudAdmin
      ? localSlogans
      : Array.from(new Set([...sharedSlogans, ...localSlogans]));
    const text = getRandomMotivationSlogan(pool, lastMotivationRef.current);
    if (!text) return;
    lastMotivationRef.current = text;
    if (state.coachEnabled === true) {
      setCoachSlogan({ id: Date.now(), text });
    } else {
      setMotivationToast({ id: Date.now(), text });
    }
  };

  // Compute shareable public URL (prioritizing DEV_APP_URL for instant live updates)
  const PREVIEW_APP_URL = 'https://ais-pre-gsazf4cqeqafpukoyfb7zv-280158843747.europe-west2.run.app';
  const DEV_APP_URL = 'https://ais-dev-gsazf4cqeqafpukoyfb7zv-280158843747.europe-west2.run.app';
  const currentOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveShareUrl = currentOrigin.startsWith('https://ais-dev-') ? currentOrigin : DEV_APP_URL;
  const shareUrl = liveShareUrl;

  // All programs including user-created custom programs and user-edited overrides (excluding deleted ones)
  const deletedIds = state.deletedProgramIds || [];
  const customMap = new Map((state.customPrograms || []).map((p) => [p.id, p]));
  const allPrograms = [
    ...WORKOUT_PROGRAMS.filter((p) => !deletedIds.includes(p.id) && !customMap.has(p.id)),
    ...(state.customPrograms || []).filter((p) => !deletedIds.includes(p.id)),
  ];
  const currentProgram =
    allPrograms.find((p) => p.id === state.activeProgramId) ||
    allPrograms[0] ||
    WORKOUT_PROGRAMS[0];

  // Daily Habits key and state
  const todayDateKey = new Date().toISOString().split('T')[0];
  const currentHabits: DailyHabits = state.dailyHabits?.[todayDateKey] || {
    waterMl: 1000,
    waterGoalMl: 2500,
    steps: 5000,
    stepsGoal: 10000,
    mobilityDone: false,
    cleanDietDone: false,
    sleepHours: 8,
  };

  // Sync state to localStorage
  useEffect(() => {
    saveAppState(state);
    sound.setEnabled(state.soundEnabled);

    if (state.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [state]);

  // Sync custom days to localStorage
  useEffect(() => {
    localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(days));
  }, [days]);

  // Resolve live phone/OS system accent color (Material You on Android 12+, AccentColor on Web)
  useEffect(() => {
    let active = true;
    const refreshSystemColor = () => {
      void resolveSystemThemePalette().then((pal) => {
        if (active) setSystemPalette(pal);
      });
    };
    refreshSystemColor();

    const onVis = () => {
      if (document.visibilityState === 'visible') refreshSystemColor();
    };
    document.addEventListener('visibilitychange', onVis);

    const media = window.matchMedia?.('(prefers-color-scheme: dark)');
    media?.addEventListener?.('change', refreshSystemColor);

    return () => {
      active = false;
      document.removeEventListener('visibilitychange', onVis);
      media?.removeEventListener?.('change', refreshSystemColor);
    };
  }, []);

  // Sync color theme and browser system bar theme-color to DOM and localStorage
  useEffect(() => {
    localStorage.setItem('fitplan_color_theme', theme);
    document.documentElement.setAttribute('data-theme', theme);

    if (theme === 'system') {
      applySystemPaletteToDom(systemPalette);
    } else {
      clearSystemPaletteFromDom();
    }

    const activeThemeOpt = THEME_OPTIONS.find((t) => t.id === theme);
    const basePrimary =
      theme === 'system'
        ? systemPalette.primary
        : activeThemeOpt?.primaryHex || '#ea580c';
    const resolvedThemeColor = menuStyle === 'dark' ? '#020617' : basePrimary;

    let metaThemeColor = document.querySelector('meta[name="theme-color"]');
    if (!metaThemeColor) {
      metaThemeColor = document.createElement('meta');
      metaThemeColor.setAttribute('name', 'theme-color');
      document.head.appendChild(metaThemeColor);
    }
    metaThemeColor.setAttribute('content', resolvedThemeColor);
  }, [theme, menuStyle, systemPalette]);

  // Sync menu style to localStorage
  useEffect(() => {
    localStorage.setItem('fitplan_menu_style', menuStyle);
  }, [menuStyle]);

  // Sync font family to DOM and localStorage
  useEffect(() => {
    localStorage.setItem('fitplan_font_family', fontFamily);
    document.documentElement.setAttribute('data-font', fontFamily);
    const found = FONT_FAMILY_OPTIONS.find((f) => f.id === fontFamily);
    if (found) {
      document.documentElement.style.setProperty('--app-font-family', found.fontFamilyCss);
      document.documentElement.style.setProperty('--font-sans', found.fontFamilyCss);
      document.documentElement.style.setProperty(
        '--app-heading-font-family',
        found.headingFontFamilyCss || found.fontFamilyCss
      );
      document.documentElement.style.setProperty(
        '--app-mono-font-family',
        found.monoFontFamilyCss || found.fontFamilyCss
      );
      document.body.style.fontFamily = found.fontFamilyCss;
    }
  }, [fontFamily]);

  // Listen for shared program payload in URL hash (#import_program=...) or query (?import_program=...)
  useEffect(() => {
    const handleImportFromUrl = () => {
      const hash = window.location.hash;
      const search = window.location.search;
      let rawPayload = '';

      if (hash && (hash.includes('import_program=') || hash.includes('import='))) {
        rawPayload = hash.split(/import_program=|import=/)[1]?.split('&')[0] || '';
      } else if (search && (search.includes('import_program=') || search.includes('import='))) {
        const urlParams = new URLSearchParams(search);
        rawPayload = urlParams.get('import_program') || urlParams.get('import') || '';
      }

      if (rawPayload) {
        const decoded = decodeProgramPayload(rawPayload);
        if (decoded && decoded.days && decoded.days.length > 0) {
          const newProgramId = 'imported_' + Date.now();
          const newProgram: WorkoutProgram = {
            id: newProgramId,
            title: decoded.title + ' (გაზიარებული)',
            tagline: decoded.tagline || 'მეგობრის მიერ გაზიარებული სავარჯიშო პროგრამა დეტალური ვიდეოებით',
            badge: decoded.badge || 'გაზიარებული',
            goal: decoded.goal || 'გაზიარებული ვარჯიშები და ვიდეო ტექნიკა',
            intensity: decoded.intensity || 'საშუალო',
            daysPerWeek: decoded.days.filter((d) => !d.isRestDay).length || 4,
            durationWeeks: decoded.durationWeeks || '8 კვირა',
            description: decoded.description || 'ეს სპლიტი და მასში შემავალი ვიდეოები მოწოდებულია გაზიარებული ბმულიდან.',
            suitableFor: 'ყველასთვის',
            iconName: decoded.iconName || 'Sparkles',
            days: decoded.days,
            custom: true,
          };

          const cleanedDays = cleanDaysForProgram(decoded.days);

          setState((prev) => {
            const existing = prev.customPrograms || [];
            const updatedCustom = [...existing.filter((p) => p.id !== newProgramId), newProgram];
            const updatedProgramProgress = {
              ...(prev.programProgress || {}),
              [prev.activeProgramId]: prev.progress,
            };
            const next: AppState = {
              ...prev,
              customPrograms: updatedCustom,
              activeProgramId: newProgramId,
              progress: {},
              programProgress: updatedProgramProgress,
            };
            saveAppState(next);
            return next;
          });

          setDays(cleanedDays);
          try {
            localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(cleanedDays));
          } catch (e) {
            console.error(e);
          }

          const firstActiveDay = cleanedDays.find((d) => !d.isRestDay) || cleanedDays[0];
          if (firstActiveDay) setSelectedDayId(firstActiveDay.id);

          window.history.replaceState(null, '', window.location.pathname);

          confetti({ particleCount: 90, spread: 80, origin: { y: 0.6 } });
          setSplitNotice(`🎉 დაემატა გაზიარებული სპლიტი: "${decoded.title}"`);
          setTimeout(() => setSplitNotice(null), 5000);
        }
      }

      // Check for shared full profile link (#import_profile=...)
      let rawProfilePayload = '';
      if (hash && hash.includes('import_profile=')) {
        rawProfilePayload = hash.split('import_profile=')[1]?.split('&')[0] || '';
      } else if (search && search.includes('import_profile=')) {
        rawProfilePayload = new URLSearchParams(search).get('import_profile') || '';
      }
      if (rawProfilePayload) {
        const decodedProfile = decodeProfilePayload(rawProfilePayload);
        if (decodedProfile) {
          setPendingImportProfile({
            profile: decodedProfile,
            sourceLabel: 'ბმულით გაზიარებული პროფილი',
          });
          window.history.replaceState(null, '', window.location.pathname);
        }
      }

      // Check for Google Drive ZIP import link (#import_drive_zip=<fileId>)
      let driveFileId = '';
      if (hash && hash.includes('import_drive_zip=')) {
        driveFileId = hash.split('import_drive_zip=')[1]?.split('&')[0] || '';
      } else if (search && search.includes('import_drive_zip=')) {
        driveFileId = new URLSearchParams(search).get('import_drive_zip') || '';
      }
      if (driveFileId) {
        setPendingDriveZipId(driveFileId.trim());
        window.history.replaceState(null, '', window.location.pathname);
      }
    };

    handleImportFromUrl();
    window.addEventListener('hashchange', handleImportFromUrl);
    return () => window.removeEventListener('hashchange', handleImportFromUrl);
  }, []);

  // Statistics calculation
  const stats = calculateProgressStats(days, state.progress);
  const todayDayId = getTodayDayId();
  const todayLocalIso = formatLocalIsoDate(new Date());
  const currentDay = days.find((d) => d.id === selectedDayId) || days[0];
  const todayWorkoutDay = days.find((d) => d.id === todayDayId) || days[0];
  const currentDayStat = stats.perDay[selectedDayId] || { total: 0, completed: 0, percent: 0 };
  const todayDayStat = stats.perDay[todayDayId] || { total: 0, completed: 0, percent: 0 };
  const reminderSettings = state.reminderSettings || DEFAULT_REMINDER_SETTINGS;

  const todayReminderSummary = useMemo(
    () => buildDayReminderSummary(todayWorkoutDay, state.progress),
    [todayWorkoutDay, state.progress]
  );

  // Live Weekly Snapshot & Zhora Progressive Overload Analytics
  const currentWeekSnapshot = useMemo(
    () =>
      buildWeeklySnapshot(
        days,
        state.progress,
        currentProgram.id,
        currentProgram.title,
        state.currentWeekStart || getMondayOfCurrentWeek(),
        'current_live'
      ),
    [days, state.progress, currentProgram.id, currentProgram.title, state.currentWeekStart]
  );

  const weightRecommendations = useMemo(
    () => analyzeProgressiveOverload(currentWeekSnapshot, state.weeklyArchives || []),
    [currentWeekSnapshot, state.weeklyArchives]
  );

  const planInsights = useMemo(
    () => analyzePlanControl(currentWeekSnapshot, state.weeklyArchives || []),
    [currentWeekSnapshot, state.weeklyArchives]
  );

  const exercisePRs = useMemo(
    () => extractExercisePRs(currentWeekSnapshot, state.weeklyArchives || []),
    [currentWeekSnapshot, state.weeklyArchives]
  );

  // Automatic Monday Week Rollover Archive (runs on mount, tab focus, and every 60s so finished weeks move to archive automatically)
  const rolloverInputRef = useRef({ days, state, currentProgram });
  rolloverInputRef.current = { days, state, currentProgram };

  useEffect(() => {
    const parseIsoDayDiff = (olderIso: string, newerIso: string): number => {
      const a = olderIso.split('-').map(Number);
      const b = newerIso.split('-').map(Number);
      if (a.length !== 3 || b.length !== 3) return 0;
      const dtA = Date.UTC(a[0], a[1] - 1, a[2]);
      const dtB = Date.UTC(b[0], b[1] - 1, b[2]);
      return Math.round((dtB - dtA) / 86400000);
    };

    const checkAndRolloverWeek = () => {
      const { days: curDays, state: curState, currentProgram: curProg } = rolloverInputRef.current;
      const currentMonday = getMondayOfCurrentWeek();
      if (!curState.currentWeekStart || curState.currentWeekStart >= currentMonday) return;

      const diffDays = parseIsoDayDiff(curState.currentWeekStart, currentMonday);

      // If diffDays === 1, migrate old UTC-shifted Sunday weekStart to local Monday without clearing current week progress
      if (diffDays === 1) {
        setState((prev) => ({
          ...prev,
          currentWeekStart: currentMonday,
        }));
        return;
      }

      const priorSnapshot = buildWeeklySnapshot(
        curDays,
        curState.progress,
        curProg.id,
        curProg.title,
        curState.currentWeekStart
      );

      const hasActivity =
        priorSnapshot.completedExercises > 0 || priorSnapshot.totalSetsCompleted > 0;

      setState((prev) => {
        if (prev.currentWeekStart === currentMonday) return prev;
        const nextProgress: Record<string, ExerciseProgress> = {};
        Object.keys(prev.progress).forEach((key) => {
          const prog = prev.progress[key];
          if (prog) {
            nextProgress[key] = {
              ...prog,
              completed: false,
              completedAt: undefined,
              sets: (prog.sets || []).map((s) => ({
                ...s,
                completed: false,
              })),
            };
          }
        });

        const existingArchives = prev.weeklyArchives || [];
        const alreadyArchivedWeek = existingArchives.some(
          (a) => a.weekStart === priorSnapshot.weekStart
        );
        const nextArchives =
          hasActivity && !alreadyArchivedWeek
            ? [priorSnapshot, ...existingArchives].sort((a, b) =>
                b.weekStart.localeCompare(a.weekStart)
              )
            : existingArchives;

        const nextHistory = hasActivity
          ? [
              {
                id: `auto_week_${Date.now()}`,
                date: priorSnapshot.weekEnd,
                dayId: 'all_week',
                dayName: 'კვირის ავტო-არქივი',
                dayTitle: `${priorSnapshot.completedExercises} / ${priorSnapshot.totalExercises} ვარჯიში`,
                completedExercisesCount: priorSnapshot.completedExercises,
                totalExercisesCount: priorSnapshot.totalExercises,
              },
              ...prev.history,
            ].slice(0, 30)
          : prev.history;

        return {
          ...prev,
          currentWeekStart: currentMonday,
          progress: nextProgress,
          programProgress: {
            ...(prev.programProgress || {}),
            [prev.activeProgramId]: nextProgress,
          },
          history: nextHistory,
          weeklyArchives: nextArchives,
        };
      });

      if (hasActivity) {
        setSplitNotice(
          '📅 დასრულებული კვირის მონაცემები ავტომატურად გადატანილია არქივში — ახალი კვირა დაწყებულია!'
        );
        setTimeout(() => setSplitNotice(null), 6000);
      }
    };

    checkAndRolloverWeek();
    const intervalId = window.setInterval(checkAndRolloverWeek, 60000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') checkAndRolloverWeek();
    };
    window.addEventListener('focus', checkAndRolloverWeek);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', checkAndRolloverWeek);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Handlers
  const handleToggleExercise = (exerciseId: string, targetDayId?: string) => {
    const activeDayId = targetDayId || selectedDayId;
    const targetDayObj = days.find((d) => d.id === activeDayId) || currentDay;
    const key = `${activeDayId}_${exerciseId}`;
    const current = state.progress[key];
    const isNowCompleted = !current?.completed;

    if (isNowCompleted) {
      showMotivationSlogan();
      setCoachReactionLevel(3);
      setCoachReactionTick((t) => t + 1);
      const hardMove = state.coachHardMove || DEFAULT_COACH_MOVES_BY_TIER.hard;
      if (hardMove === 'clap') {
        sound.playApplauseBurst(true);
      }
    }

    const exercise = targetDayObj.exercises.find((e) => e.id === exerciseId);
    const defaultSetsCount = exercise?.defaultSets || 3;

    const updatedSets = Array.from({ length: defaultSetsCount }).map((_, idx) => ({
      completed: isNowCompleted,
      weightKg:
        current?.sets?.[idx]?.weightKg !== undefined
          ? current.sets[idx].weightKg
          : getSuggestedWeightForSet(exercise?.suggestedWeights, idx),
      reps: current?.sets?.[idx]?.reps,
    }));

    setState((prev) => {
      const nextProgress = {
        ...prev.progress,
        [key]: {
          ...current,
          completed: isNowCompleted,
          sets: updatedSets,
          completedAt: isNowCompleted ? new Date().toISOString() : undefined,
        },
      };

      // Check if all exercises of target day completed!
      if (isNowCompleted && targetDayObj.exercises.length > 0) {
        const remaining = targetDayObj.exercises.filter((ex) => {
          if (ex.id === exerciseId) return false;
          return !nextProgress[`${activeDayId}_${ex.id}`]?.completed;
        });

        if (remaining.length === 0) {
          sound.playWorkoutFinish();
          confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.7 },
          });
        } else {
          sound.playCompleteChord();
        }
      }

      return {
        ...prev,
        progress: nextProgress,
        programProgress: {
          ...(prev.programProgress || {}),
          [prev.activeProgramId]: nextProgress,
        },
      };
    });

    if (
      isNowCompleted &&
      !isWorkoutSessionRunning &&
      reminderSettings.liveWorkoutNotification !== false
    ) {
      const exIdx = targetDayObj.exercises.findIndex((e) => e.id === exerciseId);
      setLiveWorkoutDayId(activeDayId);
      setLiveWorkoutExerciseIdx(exIdx >= 0 ? exIdx : 0);
      setLiveWorkoutRestLeft(0);
      setLiveWorkoutIsResting(false);
      setLiveWorkoutIsPaused(false);
      setIsWorkoutSessionRunning(true);
    }
  };

  const handleUpdateSet = (
    exerciseId: string,
    setIndex: number,
    completed: boolean,
    weightKg?: number,
    reps?: number,
    targetDayId?: string
  ) => {
    const activeDayId = targetDayId || selectedDayId;
    const targetDayObj = days.find((d) => d.id === activeDayId) || currentDay;
    const key = `${activeDayId}_${exerciseId}`;
    const existingProgress = state.progress[key];
    const wasSetCompleted = Boolean(existingProgress?.sets?.[setIndex]?.completed);
    const exercise = targetDayObj.exercises.find((e) => e.id === exerciseId);
    const defaultSetsCount = exercise?.defaultSets || 3;

    if (completed && !wasSetCompleted) {
      let completedCountAfter = 0;
      for (let i = 0; i < defaultSetsCount; i++) {
        if (i === setIndex || existingProgress?.sets?.[i]?.completed) {
          completedCountAfter++;
        }
      }
      const isFinalOrAllDone =
        completedCountAfter >= defaultSetsCount || setIndex >= defaultSetsCount - 1;
      const isMidProgress =
        !isFinalOrAllDone && completedCountAfter >= Math.max(2, Math.ceil(defaultSetsCount / 2));

      const nextLevel: 1 | 2 | 3 = isFinalOrAllDone ? 3 : isMidProgress ? 2 : 1;
      const tierMove =
        nextLevel === 1
          ? state.coachEasyMove || DEFAULT_COACH_MOVES_BY_TIER.easy
          : nextLevel === 2
          ? state.coachMediumMove || DEFAULT_COACH_MOVES_BY_TIER.medium
          : state.coachHardMove || DEFAULT_COACH_MOVES_BY_TIER.hard;

      setCoachReactionLevel(nextLevel);
      setCoachReactionTick((t) => t + 1);
      showMotivationSlogan();

      if (tierMove === 'clap') {
        sound.playApplauseBurst(nextLevel === 3);
      }
      if (nextLevel === 3) {
        confetti({
          particleCount: 28,
          spread: 55,
          origin: { x: 0.88, y: 0.84 },
        });
      }
    }
    const suggestedWeight = getSuggestedWeightForSet(exercise?.suggestedWeights, setIndex);
    const resolvedWeight = weightKg !== undefined ? weightKg : suggestedWeight;

    let updatedDaysSnapshot: WorkoutDay[] | null = null;
    if (weightKg !== undefined && exercise) {
      setDays((prevDays) => {
        const updated = prevDays.map((d) => {
          if (d.id === activeDayId) {
            return {
              ...d,
              exercises: d.exercises.map((ex) => {
                if (ex.id === exerciseId) {
                  const weights = [...(ex.suggestedWeights || [])];
                  weights[setIndex] = `${weightKg}kg`;
                  return { ...ex, suggestedWeights: weights };
                }
                return ex;
              }),
            };
          }
          return d;
        });
        updatedDaysSnapshot = updated;
        try {
          localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
        } catch (e) {
          console.error(e);
        }
        return updated;
      });
    }

    setState((prev) => {
      const current = prev.progress[key] || {
        completed: false,
        sets: Array.from({ length: defaultSetsCount }).map((_, i) => ({
          completed: false,
          weightKg: getSuggestedWeightForSet(exercise?.suggestedWeights, i),
        })),
      };

      const newSets = [...(current.sets || [])];
      while (newSets.length <= setIndex) {
        newSets.push({
          completed: false,
          weightKg: getSuggestedWeightForSet(exercise?.suggestedWeights, newSets.length),
        });
      }

      newSets[setIndex] = {
        completed,
        weightKg: resolvedWeight !== undefined ? resolvedWeight : newSets[setIndex]?.weightKg,
        reps,
      };

      // If all sets completed, mark whole exercise as completed
      const allSetsCompleted = newSets.slice(0, defaultSetsCount).every((s) => s.completed);

      const nextProgress = {
        ...prev.progress,
        [key]: {
          ...current,
          sets: newSets,
          completed: allSetsCompleted,
          completedAt: allSetsCompleted ? new Date().toISOString() : current.completedAt,
        },
      };

      const nextCustomPrograms = updatedDaysSnapshot
        ? (() => {
            const existing = prev.customPrograms || [];
            const idx = existing.findIndex((p) => p.id === prev.activeProgramId);
            if (idx >= 0) {
              return existing.map((p, i) => (i === idx ? { ...p, days: updatedDaysSnapshot! } : p));
            }
            const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prev.activeProgramId);
            return builtIn ? [...existing, { ...builtIn, days: updatedDaysSnapshot! }] : existing;
          })()
        : prev.customPrograms;

      return {
        ...prev,
        progress: nextProgress,
        programProgress: {
          ...(prev.programProgress || {}),
          [prev.activeProgramId]: nextProgress,
        },
        customPrograms: nextCustomPrograms,
      };
    });

    if (
      completed &&
      !wasSetCompleted &&
      !isWorkoutSessionRunning &&
      reminderSettings.liveWorkoutNotification !== false
    ) {
      const exIdx = targetDayObj.exercises.findIndex((e) => e.id === exerciseId);
      setLiveWorkoutDayId(activeDayId);
      setLiveWorkoutExerciseIdx(exIdx >= 0 ? exIdx : 0);
      setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
      setLiveWorkoutIsResting(true);
      setLiveWorkoutIsPaused(false);
      setIsWorkoutSessionRunning(true);
    }
  };

  const handleApplyWeightToAllSets = (
    exerciseId: string,
    weightKg: number,
    targetDayId?: string
  ) => {
    const activeDayId = targetDayId || selectedDayId;
    const targetDayObj = days.find((d) => d.id === activeDayId) || currentDay;
    const key = `${activeDayId}_${exerciseId}`;
    const exercise = targetDayObj.exercises.find((e) => e.id === exerciseId);
    const defaultSetsCount = exercise?.defaultSets || 3;

    let updatedDaysSnapshot: WorkoutDay[] | null = null;
    if (exercise) {
      setDays((prevDays) => {
        const updated = prevDays.map((d) => {
          if (d.id === activeDayId) {
            return {
              ...d,
              exercises: d.exercises.map((ex) => {
                if (ex.id === exerciseId) {
                  const weights = Array.from({ length: defaultSetsCount }, () => `${weightKg}kg`);
                  return { ...ex, suggestedWeights: weights };
                }
                return ex;
              }),
            };
          }
          return d;
        });
        updatedDaysSnapshot = updated;
        try {
          localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
        } catch (e) {
          console.error(e);
        }
        return updated;
      });
    }

    setState((prev) => {
      const current = prev.progress[key] || {
        completed: false,
        sets: Array.from({ length: defaultSetsCount }).map(() => ({
          completed: false,
          weightKg,
        })),
      };

      const existingSets = current.sets || [];
      const newSets = Array.from({ length: defaultSetsCount }).map((_, idx) => ({
        completed: existingSets[idx]?.completed || false,
        weightKg,
        reps: existingSets[idx]?.reps,
      }));

      const nextProgress = {
        ...prev.progress,
        [key]: {
          ...current,
          sets: newSets,
        },
      };

      const nextCustomPrograms = updatedDaysSnapshot
        ? (() => {
            const existing = prev.customPrograms || [];
            const idx = existing.findIndex((p) => p.id === prev.activeProgramId);
            if (idx >= 0) {
              return existing.map((p, i) => (i === idx ? { ...p, days: updatedDaysSnapshot! } : p));
            }
            const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prev.activeProgramId);
            return builtIn ? [...existing, { ...builtIn, days: updatedDaysSnapshot! }] : existing;
          })()
        : prev.customPrograms;

      return {
        ...prev,
        progress: nextProgress,
        programProgress: {
          ...(prev.programProgress || {}),
          [prev.activeProgramId]: nextProgress,
        },
        customPrograms: nextCustomPrograms,
      };
    });
  };

  const handleReorderExercises = (fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    const targetDay = days.find((d) => d.id === selectedDayId);
    if (!targetDay) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= targetDay.exercises.length ||
      toIndex >= targetDay.exercises.length
    ) {
      return;
    }

    const reorderedExercises = [...targetDay.exercises];
    const [movedExercise] = reorderedExercises.splice(fromIndex, 1);
    reorderedExercises.splice(toIndex, 0, movedExercise);

    const updatedDays = days.map((d) =>
      d.id === selectedDayId ? { ...d, exercises: reorderedExercises } : d
    );

    setDays(updatedDays);
    try {
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updatedDays));
    } catch (e) {
      console.error('Failed to save reordered exercises to localStorage:', e);
    }

    setState((prevState) => {
      const existing = prevState.customPrograms || [];
      const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
      let updatedCustom: WorkoutProgram[];
      if (idx >= 0) {
        updatedCustom = existing.map((prog, i) =>
          i === idx ? { ...prog, days: updatedDays } : prog
        );
      } else {
        const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
        updatedCustom = builtIn ? [...existing, { ...builtIn, days: updatedDays }] : existing;
      }
      const nextState = { ...prevState, customPrograms: updatedCustom };
      saveAppState(nextState);
      return nextState;
    });

    sound.playTick();
  };

  const exerciseDrag = useDragReorder({
    itemCount: currentDay.exercises.length,
    orientation: 'vertical',
    activationDistance: 4,
    onReorder: handleReorderExercises,
  });

  const handleStartRestTimer = (seconds: number) => {
    setRestTimerSeconds(seconds);
    setIsRestTimerOpen(true);
  };

  const handleOpenVideo = (exercise: Exercise) => {
    setSelectedVideoExercise(exercise);
    setIsVideoModalOpen(true);
  };

  const handleStartCardioTimer = (exercise: Exercise) => {
    setSelectedCardioExercise(exercise);
    setIsCardioTimerOpen(true);
  };

  // Reset Week (archives full weekly snapshot, clears ONLY checkmarks while preserving ALL weights/reps/exercises)
  const handleConfirmResetWeek = () => {
    const resetProgressMap = (progMap: Record<string, ExerciseProgress>) => {
      const resetProgress: Record<string, ExerciseProgress> = {};
      Object.keys(progMap).forEach((key) => {
        const prog = progMap[key];
        if (prog) {
          resetProgress[key] = {
            ...prog,
            completed: false,
            completedAt: undefined,
            sets: (prog.sets || []).map((s) => ({
              ...s,
              completed: false,
              weightKg: s.weightKg,
              reps: s.reps,
            })),
          };
        }
      });
      return resetProgress;
    };

    const weekStartToArchive = state.currentWeekStart || getMondayOfCurrentWeek();
    const finishedSnapshot: WeeklyArchiveSnapshot = buildWeeklySnapshot(
      days,
      state.progress,
      currentProgram.id,
      currentProgram.title,
      weekStartToArchive
    );
    const hasActivity =
      finishedSnapshot.completedExercises > 0 || finishedSnapshot.totalSetsCompleted > 0;

    const session: WorkoutSessionHistory | null =
      stats.completedExercises > 0
        ? {
            id: `week_${Date.now()}`,
            date: new Date().toISOString().split('T')[0],
            dayId: 'all_week',
            dayName: 'კვირის შეჯამება',
            dayTitle: `${stats.completedExercises} / ${stats.totalExercises} ვარჯიში`,
            completedExercisesCount: stats.completedExercises,
            totalExercisesCount: stats.totalExercises,
          }
        : null;

    setState((prev) => {
      const nextProgress = resetProgressMap(prev.progress);
      return {
        ...prev,
        progress: nextProgress,
        programProgress: {
          ...(prev.programProgress || {}),
          [prev.activeProgramId]: nextProgress,
        },
        currentWeekStart: getMondayOfCurrentWeek(),
        history: session ? [session, ...prev.history].slice(0, 30) : prev.history,
        weeklyArchives: hasActivity
          ? [finishedSnapshot, ...(prev.weeklyArchives || [])]
          : prev.weeklyArchives || [],
      };
    });

    setIsActiveWorkoutOpen(false);
    setIsResetConfirmOpen(false);
    sound.playTimerAlert();
  };

  const handleSaveCurrentWeekSnapshot = () => {
    const snap = buildWeeklySnapshot(
      days,
      state.progress,
      currentProgram.id,
      currentProgram.title,
      state.currentWeekStart || getMondayOfCurrentWeek()
    );
    setState((prev) => ({
      ...prev,
      weeklyArchives: [snap, ...(prev.weeklyArchives || [])],
    }));
    sound.playCompleteChord();
  };

  const handleSaveArchiveForWeek = (snapshot: WeeklyArchiveSnapshot) => {
    setState((prev) => {
      const existing = prev.weeklyArchives || [];
      const filtered = existing.filter(
        (a) => a.weekStart !== snapshot.weekStart && a.id !== snapshot.id
      );
      const nextArchives = [snapshot, ...filtered].sort((a, b) =>
        b.weekStart.localeCompare(a.weekStart)
      );
      const nextState: AppState = {
        ...prev,
        weeklyArchives: nextArchives,
      };
      saveAppState(nextState);
      return nextState;
    });
    sound.playWorkoutFinish();
  };

  const handleDeleteArchive = (archiveId: string) => {
    setState((prev) => ({
      ...prev,
      weeklyArchives: (prev.weeklyArchives || []).filter((a) => a.id !== archiveId),
    }));
    sound.playTick();
  };

  const handleApplyWeightRecommendation = (rec: WeightRecommendation) => {
    executeAIActions([
      {
        type: 'update_exercise',
        args: {
          dayId: rec.dayId,
          exerciseId: rec.exerciseId,
          weightKg: rec.recommendedWeightKg,
        },
      },
    ]);
    setSplitNotice(
      `📈 ${rec.exerciseName}: წონა გაიზარდა ${rec.currentWeightKg} კგ → ${rec.recommendedWeightKg} კგ`
    );
    setTimeout(() => setSplitNotice(null), 4000);
  };

  const handleApplyAllWeightRecommendations = () => {
    if (weightRecommendations.length === 0) return;
    executeAIActions(
      weightRecommendations.map((rec) => ({
        type: 'update_exercise',
        args: {
          dayId: rec.dayId,
          exerciseId: rec.exerciseId,
          weightKg: rec.recommendedWeightKg,
        },
      }))
    );
    sound.playWorkoutFinish();
    setSplitNotice(
      `💪 ჟორამ გაზარდა წონები ${weightRecommendations.length} ვარჯიშზე პროგრესული დატვირთვისთვის`
    );
    setTimeout(() => setSplitNotice(null), 5000);
  };

  const handleAddExercise = (newEx: Exercise) => {
    const { exrxUrl, ...rest } = newEx;
    setDays((prev) => {
      const updated = prev.map((d) => {
        if (d.id === selectedDayId) {
          return {
            ...d,
            exercises: [...d.exercises, rest],
            isRestDay: false, // If user adds exercise to rest day, make it active
          };
        }
        return d;
      });

      // 1. Immediately persist days
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save days to localStorage:', e);
      }

      // 2. Also keep state.customPrograms in sync (even for built-in splits so user edits persist permanently)
      setState((prevState) => {
        const existing = prevState.customPrograms || [];
        const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
        let updatedCustom: WorkoutProgram[];
        if (idx >= 0) {
          updatedCustom = existing.map((prog, i) => (i === idx ? { ...prog, days: updated } : prog));
        } else {
          const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
          updatedCustom = builtIn ? [...existing, { ...builtIn, days: updated }] : existing;
        }
        const nextState = { ...prevState, customPrograms: updatedCustom };
        saveAppState(nextState);
        return nextState;
      });

      return updated;
    });

    sound.playTick();
  };

  const handleDeleteExercise = (dayId: string, exerciseId: string) => {
    setDays((prev) => {
      const updated = prev.map((d) => {
        if (d.id === dayId) {
          const filtered = d.exercises.filter((ex) => ex.id !== exerciseId);
          return {
            ...d,
            exercises: filtered,
            isRestDay: filtered.length === 0 ? true : d.isRestDay,
            title: filtered.length === 0 ? 'დასვენება' : d.title,
          };
        }
        return d;
      });

      // 1. Immediately persist days
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save days to localStorage:', e);
      }

      // 2. Clear progress for deleted exercise and keep customPrograms override in sync
      setState((prevState) => {
        const key = `${dayId}_${exerciseId}`;
        const nextProgress = { ...prevState.progress };
        delete nextProgress[key];

        const existing = prevState.customPrograms || [];
        const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
        let updatedCustom: WorkoutProgram[];
        if (idx >= 0) {
          updatedCustom = existing.map((prog, i) => (i === idx ? { ...prog, days: updated } : prog));
        } else {
          const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
          updatedCustom = builtIn ? [...existing, { ...builtIn, days: updated }] : existing;
        }

        const nextState = {
          ...prevState,
          progress: nextProgress,
          programProgress: {
            ...(prevState.programProgress || {}),
            [prevState.activeProgramId]: nextProgress,
          },
          customPrograms: updatedCustom,
        };
        saveAppState(nextState);
        return nextState;
      });

      return updated;
    });

    sound.playTick();
  };

  // Handlers for Editing Names & Metadata
  const handleOpenEditExercise = (exercise: Exercise) => {
    setEditingExercise(exercise);
    setIsEditExerciseOpen(true);
  };

  const handleSaveExercise = (updatedExercise: Exercise, targetDayId = selectedDayId) => {
    setDays((prevDays) => {
      const updated = prevDays.map((d) => {
        if (d.id === targetDayId) {
          return {
            ...d,
            exercises: d.exercises.map((ex) => (ex.id === updatedExercise.id ? updatedExercise : ex)),
          };
        }
        return d;
      });

      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }

      // Also sync in state.customPrograms (preserving edits across split switches)
      setState((prevState) => {
        const existing = prevState.customPrograms || [];
        const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
        let nextCustom: WorkoutProgram[];
        if (idx >= 0) {
          nextCustom = existing.map((prog, i) => (i === idx ? { ...prog, days: updated } : prog));
        } else {
          const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
          nextCustom = builtIn ? [...existing, { ...builtIn, days: updated }] : existing;
        }

        const nextState = {
          ...prevState,
          customPrograms: nextCustom,
        };
        saveAppState(nextState);
        return nextState;
      });

      return updated;
    });

    sound.playCompleteChord();
  };

  const handleReorderExercisesInDay = (dayId: string, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return;
    const targetDay = days.find((d) => d.id === dayId);
    if (!targetDay) return;
    if (
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= targetDay.exercises.length ||
      toIndex >= targetDay.exercises.length
    ) {
      return;
    }

    const reorderedExercises = [...targetDay.exercises];
    const [movedExercise] = reorderedExercises.splice(fromIndex, 1);
    reorderedExercises.splice(toIndex, 0, movedExercise);

    const updatedDays = days.map((d) =>
      d.id === dayId ? { ...d, exercises: reorderedExercises } : d
    );

    setDays(updatedDays);
    try {
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updatedDays));
    } catch (e) {
      console.error(e);
    }

    setState((prevState) => {
      const existing = prevState.customPrograms || [];
      const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
      const updatedCustom =
        idx >= 0
          ? existing.map((prog, i) => (i === idx ? { ...prog, days: updatedDays } : prog))
          : (() => {
              const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
              return builtIn ? [...existing, { ...builtIn, days: updatedDays }] : existing;
            })();
      const nextState = { ...prevState, customPrograms: updatedCustom };
      saveAppState(nextState);
      return nextState;
    });

    sound.playTick();
  };

  const handleOpenEditDay = (day: WorkoutDay) => {
    setEditingDay(day);
    setIsEditDayOpen(true);
  };

  const handleSaveDay = (updatedDay: WorkoutDay) => {
    setDays((prevDays) => {
      const updated = prevDays.map((d) => (d.id === updatedDay.id ? updatedDay : d));
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
      } catch (e) {
        console.error(e);
      }

      setState((prevState) => {
        const existing = prevState.customPrograms || [];
        const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
        let nextCustom: WorkoutProgram[];
        if (idx >= 0) {
          nextCustom = existing.map((prog, i) => (i === idx ? { ...prog, days: updated } : prog));
        } else {
          const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
          nextCustom = builtIn ? [...existing, { ...builtIn, days: updated }] : existing;
        }
        const nextState = {
          ...prevState,
          customPrograms: nextCustom,
        };
        saveAppState(nextState);
        return nextState;
      });

      return updated;
    });

    sound.playCompleteChord();
  };

  const handleOpenEditProgram = (program: WorkoutProgram) => {
    setEditingProgram(program);
    setIsEditProgramOpen(true);
  };

  const handleSaveProgram = (updatedProg: WorkoutProgram) => {
    setState((prev) => {
      const existingIdx = (prev.customPrograms || []).findIndex((p) => p.id === updatedProg.id);
      let newCustom: WorkoutProgram[];
      if (existingIdx >= 0) {
        newCustom = prev.customPrograms!.map((p, idx) => (idx === existingIdx ? updatedProg : p));
      } else {
        newCustom = [...(prev.customPrograms || []), { ...updatedProg, custom: true }];
      }

      const nextState: AppState = {
        ...prev,
        customPrograms: newCustom,
      };
      saveAppState(nextState);
      return nextState;
    });

    sound.playCompleteChord();
  };

  const handleSelectProgram = (program: WorkoutProgram) => {
    const cleanedDays = cleanDaysForProgram(program.days);
    setDays(cleanedDays);
    try {
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(cleanedDays));
    } catch (e) {
      console.error(e);
    }
    setState((prev) => {
      const updatedProgramProgress = {
        ...(prev.programProgress || {}),
        [prev.activeProgramId]: prev.progress,
      };
      const restoredProgress = updatedProgramProgress[program.id] || {};
      const next = {
        ...prev,
        activeProgramId: program.id,
        progress: restoredProgress,
        programProgress: updatedProgramProgress,
      };
      saveAppState(next);
      return next;
    });
    const firstActiveDay = cleanedDays.find((d) => !d.isRestDay) || cleanedDays[0];
    setSelectedDayId(firstActiveDay.id);
    sound.playWorkoutFinish();
  };

  const handleAddAndActivateAIProgram = (newProgram: WorkoutProgram) => {
    setState((prev) => {
      const existing = prev.customPrograms || [];
      const updatedCustom = [...existing.filter((p) => p.id !== newProgram.id), newProgram];
      try {
        localStorage.setItem('fitplan_custom_programs_v1', JSON.stringify(updatedCustom));
      } catch (e) {
        console.error(e);
      }
      return {
        ...prev,
        customPrograms: updatedCustom,
      };
    });
    handleSelectProgram(newProgram);
    confetti({ particleCount: 110, spread: 80, origin: { y: 0.6 } });
  };

  const handleOpenShareForProgram = (programId?: string, initialTab: ShareTab = 'link') => {
    setShareTargetProgramId(programId || currentProgram.id);
    setShareTargetProfileId(null);
    setShareModalInitialTab(initialTab);
    setIsProgramsOpen(false);
    setIsShareOpen(true);
  };

  const handleOpenShareForProfile = (profileId?: string) => {
    setShareTargetProfileId(profileId || null);
    setShareTargetProgramId(currentProgram.id);
    setShareModalInitialTab('profile');
    setIsProgramsOpen(false);
    setIsShareOpen(true);
  };

  const handleConfirmImportPendingDriveZip = async () => {
    if (!pendingDriveZipId || isImportingPendingDriveZip) return;
    setIsImportingPendingDriveZip(true);
    try {
      let token = getCachedDriveToken();
      if (!token) {
        const res = await signInWithGoogleDrive();
        token = res.accessToken;
      }
      const downloaded = await downloadDriveZipAsFile(pendingDriveZipId, token, 'shared_split.zip');
      const result = await importSplitFromZipFile(downloaded);
      handleImportZipSplit(result);
      setPendingDriveZipId(null);
    } catch (err: any) {
      console.error('Pending Drive ZIP import failed:', err);
      setSplitNotice(`⚠️ ${err?.message || 'Google Drive-იდან ZIP სპლიტის იმპორტი ვერ მოხერხდა.'}`);
      setTimeout(() => setSplitNotice(null), 6000);
    } finally {
      setIsImportingPendingDriveZip(false);
    }
  };

  const handleImportSharedSplit = (split: SharedWorkoutSplit, activateNow = true) => {
    const importedProg = convertSharedSplitToProgram(split);
    setState((prev) => {
      const existing = prev.customPrograms || [];
      const updatedCustom = [...existing.filter((p) => p.id !== importedProg.id), importedProg];
      const next: AppState = {
        ...prev,
        customPrograms: updatedCustom,
        deletedProgramIds: (prev.deletedProgramIds || []).filter((id) => id !== importedProg.id),
      };
      saveAppState(next);
      return next;
    });
    if (activateNow) {
      handleSelectProgram(importedProg);
    }
    confetti({ particleCount: 90, spread: 75, origin: { y: 0.6 } });
    setSplitNotice(`🎉 დაემატა სპლიტი: "${importedProg.title}"`);
    setTimeout(() => setSplitNotice(null), 5000);
  };

  const handleImportZipSplit = (result: SplitZipImportResult) => {
    const importedProg = result.program;
    setState((prev) => {
      const existing = prev.customPrograms || [];
      const updatedCustom = [...existing.filter((p) => p.id !== importedProg.id), importedProg];
      const updatedProgramProgress = {
        ...(prev.programProgress || {}),
        [prev.activeProgramId]: prev.progress,
      };
      const next: AppState = {
        ...prev,
        customPrograms: updatedCustom,
        activeProgramId: importedProg.id,
        progress: {},
        programProgress: updatedProgramProgress,
        deletedProgramIds: (prev.deletedProgramIds || []).filter((id) => id !== importedProg.id),
      };
      saveAppState(next);
      try {
        localStorage.setItem('fitplan_custom_programs_v1', JSON.stringify(updatedCustom));
      } catch (e) {
        console.error(e);
      }
      return next;
    });

    setDays(importedProg.days);
    try {
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(importedProg.days));
    } catch (e) {
      console.error(e);
    }

    const today = getTodayDayId();
    const targetDay =
      importedProg.days.find((d) => d.id === today) ||
      importedProg.days.find((d) => !d.isRestDay) ||
      importedProg.days[0];
    if (targetDay) {
      setSelectedDayId(targetDay.id);
    }

    confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
    sound.playWorkoutFinish();
    setSplitNotice(
      `🎉 ZIP იმპორტი: "${importedProg.title}" (${result.restoredVideosCount} ვიდეო ჩაისვა ავტომატურად)`
    );
    setTimeout(() => setSplitNotice(null), 6000);
  };

  const handleResetSplitToOriginal = (programId: string) => {
    const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === programId);

    setState((prev) => {
      const nextProgramProgress = { ...(prev.programProgress || {}) };
      delete nextProgramProgress[programId];

      // If it's a built-in split, remove any user override from customPrograms so it returns to original factory data
      const nextCustomPrograms = builtIn
        ? (prev.customPrograms || []).filter((p) => p.id !== programId)
        : prev.customPrograms;

      const isActive = prev.activeProgramId === programId;
      const next: AppState = {
        ...prev,
        customPrograms: nextCustomPrograms,
        programProgress: nextProgramProgress,
        progress: isActive ? {} : prev.progress,
      };
      saveAppState(next);
      return next;
    });

    if (builtIn && programId === state.activeProgramId) {
      const cleanedDays = cleanDaysForProgram(builtIn.days);
      setDays(cleanedDays);
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(cleanedDays));
      } catch (e) {
        console.error(e);
      }
    }

    sound.playWorkoutFinish();
  };

  const liveWorkoutDay = useMemo(
    () => (liveWorkoutDayId ? days.find((d) => d.id === liveWorkoutDayId) : undefined) || currentDay,
    [days, liveWorkoutDayId, currentDay]
  );

  const handleActiveWorkoutFinish = (dayOverride?: WorkoutDay) => {
    const targetDay = dayOverride || liveWorkoutDay || currentDay;
    const completedExercisesCount = targetDay.exercises.filter(
      (ex) => state.progress[`${targetDay.id}_${ex.id}`]?.completed
    ).length;
    const session: WorkoutSessionHistory = {
      id: `session_${Date.now()}`,
      date: new Date().toISOString().split('T')[0],
      dayId: targetDay.id,
      dayName: targetDay.name,
      dayTitle: targetDay.title,
      completedExercisesCount: Math.max(completedExercisesCount, targetDay.exercises.length),
      totalExercisesCount: targetDay.exercises.length,
    };

    setState((prev) => ({
      ...prev,
      history: [session, ...prev.history].slice(0, 30),
    }));

    setIsVideoModalOpen(false);
    setIsRestTimerOpen(false);
    setIsCardioTimerOpen(false);
    setIsWorkoutSessionRunning(false);
    setIsActiveWorkoutOpen(false);
    setLiveWorkoutCelebrationOpen(false);
    setLiveWorkoutDayId(null);
    setLiveWorkoutIsResting(false);
    setLiveWorkoutRestLeft(0);
    setLiveWorkoutIsPaused(false);
    setActiveView('workout');
    void clearLiveWorkoutNotification();
    void clearNativeWorkoutNotification();

    setSplitNotice(`🏆 ყოჩაღ! ${targetDay.name} — ვარჯიში დასრულდა და შეინახა ✓`);
    window.setTimeout(() => {
      setSplitNotice((cur) =>
        cur && cur.includes('ვარჯიში დასრულდა') ? null : cur
      );
    }, 4500);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRequestNotifPermission = async (): Promise<NotificationPermissionState> => {
    if (isNativeAndroidWorkoutSupported()) {
      const prevPerm = await checkNativeWorkoutPermission();
      const permRes = await requestNativeWorkoutPermissionDetailed();
      if (permRes.granted) {
        setNotificationPermission('granted');
        setNativeNotifPermBump((n) => n + 1);
        await refreshNativeDiagnostics();
        return 'granted';
      }
      if (permRes.dialogSuppressed || prevPerm === 'denied' || permRes.osGranted) {
        const target = permRes.osGranted ? 'app_notifications' : 'app_details';
        setNativeBlockingIssueToast({
          key: 'app_notifications',
          severity: 'critical',
          title: permRes.osGranted
            ? 'აპის შეტყობინებები გამორთულია'
            : 'შეტყობინებები დაბლოკილია Android-ის მიერ (Restricted settings)',
          description: permRes.osGranted
            ? 'გახსნილ პარამეტრებში ჩართეთ «შეტყობინების დაშვება» (Allow notifications).'
            : 'გახსნილ App Info ეკრანზე დააჭირეთ ზედა მარჯვენა ⋮ (3 წერტილი) → «შეზღუდული პარამეტრების დაშვება» (Allow restricted settings), შემდეგ ჩართეთ Notifications.',
          settingTarget: target,
        });
        await openNativeSpecificSetting(target);
        const after = await checkNativeWorkoutPermission();
        setNotificationPermission(after);
        await refreshNativeDiagnostics();
        if (after === 'granted') setNativeNotifPermBump((n) => n + 1);
        return after;
      }
      const after = await checkNativeWorkoutPermission();
      setNotificationPermission(after);
      await refreshNativeDiagnostics();
      return after;
    }
    const res = await requestNotificationPermission();
    setNotificationPermission(res);
    return res;
  };

  const launchWorkoutSessionForDay = (
    targetDayId?: string,
    openInContextualBar = false,
    keepCurrentView = false
  ) => {
    const resolvedDay = targetDayId
      ? days.find((d) => d.id === targetDayId) || currentDay
      : currentDay;
    if (resolvedDay.isRestDay || resolvedDay.exercises.length === 0) return;

    if (targetDayId && selectedDayId !== resolvedDay.id) {
      setSelectedDayId(resolvedDay.id);
    }
    if (!keepCurrentView) {
      setActiveView('workout');
    }

    if (!isWorkoutSessionRunning || liveWorkoutDayId !== resolvedDay.id) {
      const firstIncompleteIdx = resolvedDay.exercises.findIndex((ex) => {
        const p = state.progress[`${resolvedDay.id}_${ex.id}`];
        if (p?.completed) return false;
        const compSets = p?.sets?.filter((s) => s.completed).length || 0;
        return compSets < ex.defaultSets;
      });
      setLiveWorkoutDayId(resolvedDay.id);
      setLiveWorkoutExerciseIdx(firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0);
      setLiveWorkoutElapsed(0);
      setLiveWorkoutRestLeft(0);
      setLiveWorkoutIsResting(false);
      setLiveWorkoutIsPaused(false);
      setIsWorkoutSessionRunning(true);
    }

    setLiveWorkoutCelebrationOpen(false);
    setIsActiveWorkoutOpen(!openInContextualBar);

    if (
      !isNativeAndroidWorkoutSupported() &&
      reminderSettings.liveWorkoutNotification !== false &&
      notificationPermission === 'default'
    ) {
      void handleRequestNotifPermission();
    } else if (
      isNativeAndroidWorkoutSupported() &&
      reminderSettings.liveWorkoutNotification !== false
    ) {
      void getNativeSystemDiagnostics().then((diag) => {
        if (diag) {
          setNativeDiagnostics(diag);
          if (diag.firstBlockingIssue?.severity === 'critical') {
            setNativeBlockingIssueToast(diag.firstBlockingIssue);
          }
        }
      });
    }
  };

  const handleStartWorkoutSession = () => {
    launchWorkoutSessionForDay(undefined, false);
  };

  const handleEndWorkoutSession = () => {
    setIsWorkoutSessionRunning(false);
    setIsActiveWorkoutOpen(false);
    setLiveWorkoutCelebrationOpen(false);
    setLiveWorkoutDayId(null);
    setLiveWorkoutIsResting(false);
    setLiveWorkoutRestLeft(0);
    setLiveWorkoutIsPaused(false);
    setActiveView('workout');
    void clearLiveWorkoutNotification();
    void clearNativeWorkoutNotification();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const liveWorkoutExercise =
    liveWorkoutDay.exercises[liveWorkoutExerciseIdx] || liveWorkoutDay.exercises[0];

  const liveWorkoutMeta = useMemo(() => {
    if (!liveWorkoutExercise) {
      return {
        nextSetIndex: 0,
        nextSetNumber: 1,
        totalSets: 1,
        allSetsDone: false,
        weightLabel: '',
        repsLabel: '',
      };
    }
    const key = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
    const prog = state.progress[key];
    const totalSets = liveWorkoutExercise.defaultSets || 3;
    const setsList = prog?.sets || [];
    let firstIncomplete = -1;
    for (let i = 0; i < totalSets; i++) {
      if (!setsList[i]?.completed) {
        firstIncomplete = i;
        break;
      }
    }
    const allSetsDone = firstIncomplete === -1;
    const targetIdx = allSetsDone ? Math.max(0, totalSets - 1) : firstIncomplete;
    const targetSet = setsList[targetIdx];
    const suggestedW = getSuggestedWeightForSet(
      liveWorkoutExercise.suggestedWeights,
      targetIdx
    );
    const weightVal =
      targetSet?.weightKg !== undefined ? targetSet.weightKg : suggestedW;
    const repsVal =
      targetSet?.reps !== undefined
        ? String(targetSet.reps)
        : liveWorkoutExercise.defaultReps || '';

    return {
      nextSetIndex: targetIdx,
      nextSetNumber: targetIdx + 1,
      totalSets,
      allSetsDone,
      weightLabel: weightVal !== undefined ? `${weightVal}კგ` : '',
      repsLabel: repsVal,
    };
  }, [liveWorkoutExercise, liveWorkoutDay.id, state.progress]);

  const handleLiveCompleteCurrentSet = () => {
    if (!liveWorkoutExercise || liveWorkoutMeta.allSetsDone) return;
    const targetIdx = liveWorkoutMeta.nextSetIndex;
    const key = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
    const existingSet = state.progress[key]?.sets?.[targetIdx];
    const suggestedW = getSuggestedWeightForSet(
      liveWorkoutExercise.suggestedWeights,
      targetIdx
    );
    const effectiveWeight = existingSet?.weightKg ?? suggestedW;
    const effectiveReps =
      existingSet?.reps ?? parseRepsNumber(liveWorkoutExercise.defaultReps);

    handleUpdateSet(
      liveWorkoutExercise.id,
      targetIdx,
      true,
      effectiveWeight,
      effectiveReps,
      liveWorkoutDay.id
    );
    sound.playCompleteChord();
    setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
    setLiveWorkoutIsResting(true);
  };

  const handleLiveFinishWorkout = () => {
    sound.playWorkoutFinish();
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });
    handleActiveWorkoutFinish(liveWorkoutDay);
  };

  const handleLivePrevExercise = () => {
    if (liveWorkoutExerciseIdx > 0) {
      setLiveWorkoutExerciseIdx((prev) => prev - 1);
      setLiveWorkoutIsResting(false);
      setLiveWorkoutRestLeft(0);
      sound.playTick();
    }
  };

  const handleLiveNextExercise = () => {
    if (liveWorkoutExerciseIdx < liveWorkoutDay.exercises.length - 1) {
      setLiveWorkoutExerciseIdx((prev) => prev + 1);
      setLiveWorkoutIsResting(false);
      setLiveWorkoutRestLeft(0);
      sound.playTick();
    } else {
      handleLiveFinishWorkout();
    }
  };

  const handleLiveUndoLastSet = () => {
    if (!liveWorkoutExercise) return;
    const key = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
    const totalSets = liveWorkoutExercise.defaultSets || 3;
    const setsList = state.progress[key]?.sets || [];
    let lastCompletedIdx = -1;
    for (let i = totalSets - 1; i >= 0; i--) {
      if (setsList[i]?.completed) {
        lastCompletedIdx = i;
        break;
      }
    }
    if (lastCompletedIdx < 0) return;
    const existingSet = setsList[lastCompletedIdx];
    handleUpdateSet(
      liveWorkoutExercise.id,
      lastCompletedIdx,
      false,
      existingSet?.weightKg,
      existingSet?.reps,
      liveWorkoutDay.id
    );
    sound.playTick();
  };

  const handleLiveToggleExercise = () => {
    if (!liveWorkoutExercise) return;
    handleToggleExercise(liveWorkoutExercise.id, liveWorkoutDay.id);
  };

  const handleLiveToggleSet = (setIndex: number) => {
    if (!liveWorkoutExercise || setIndex < 0) return;
    const totalSets = liveWorkoutExercise.defaultSets || 3;
    if (setIndex >= totalSets) return;
    const key = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
    const existingSet = state.progress[key]?.sets?.[setIndex];
    const nextCompleted = !existingSet?.completed;
    const suggestedW = getSuggestedWeightForSet(
      liveWorkoutExercise.suggestedWeights,
      setIndex
    );
    const effectiveWeight = existingSet?.weightKg ?? suggestedW;
    const effectiveReps =
      existingSet?.reps ?? parseRepsNumber(liveWorkoutExercise.defaultReps);

    handleUpdateSet(
      liveWorkoutExercise.id,
      setIndex,
      nextCompleted,
      effectiveWeight,
      effectiveReps,
      liveWorkoutDay.id
    );

    if (nextCompleted) {
      sound.playCompleteChord();
      setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
      setLiveWorkoutIsResting(true);
    } else {
      sound.playTick();
    }
  };

  const handleLiveOpenInstruction = () => {
    if (!liveWorkoutExercise) return;
    setSelectedDayId(liveWorkoutDay.id);
    setActiveView('workout');
    setIsActiveWorkoutOpen(false);
    handleOpenVideo(liveWorkoutExercise);
  };

  const handleLiveQuickCommand = (rawReply?: string) => {
    const cmd = (rawReply || '').trim().toLowerCase();
    if (!cmd) return;
    if (cmd === 'next' || cmd === 'შემდეგი') {
      handleLiveNextExercise();
      return;
    }
    if (cmd === 'prev' || cmd === 'back' || cmd === 'წინა') {
      handleLivePrevExercise();
      return;
    }
    if (cmd === 'skip' || cmd === 'გამოტოვება') {
      setLiveWorkoutIsResting(false);
      setLiveWorkoutRestLeft(0);
      return;
    }
    if (cmd === 'pause' || cmd === 'resume' || cmd === 'პაუზა') {
      setLiveWorkoutIsPaused((p) => !p);
      return;
    }
    if (cmd === 'rest' || cmd === 'ტაიმერი') {
      setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
      setLiveWorkoutIsResting(true);
      return;
    }
    if (/^\+\d+$/.test(cmd)) {
      const addSec = parseInt(cmd.slice(1), 10);
      if (!Number.isNaN(addSec) && addSec > 0) {
        setLiveWorkoutRestLeft((p) => p + addSec);
        setLiveWorkoutIsResting(true);
      }
      return;
    }
    // Parse "45" (weight) or "45x12" / "45*12" / "45 12" (weight & reps) on active target set
    const match = cmd.match(/^(\d+(?:[.,]\d+)?)(?:\s*[x×* ]\s*(\d+))?$/);
    if (match && liveWorkoutExercise) {
      const weightVal = parseFloat(match[1].replace(',', '.'));
      const repsVal = match[2] ? parseInt(match[2], 10) : undefined;
      const targetIdx = liveWorkoutMeta.nextSetIndex;
      const key = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
      const existing = state.progress[key]?.sets?.[targetIdx];
      handleUpdateSet(
        liveWorkoutExercise.id,
        targetIdx,
        Boolean(existing?.completed),
        !Number.isNaN(weightVal) ? weightVal : existing?.weightKg,
        repsVal !== undefined && !Number.isNaN(repsVal) ? repsVal : existing?.reps,
        liveWorkoutDay.id
      );
      sound.playTick();
    }
  };

  // Elapsed timer + rest countdown for live workout session
  useEffect(() => {
    if (!isWorkoutSessionRunning || liveWorkoutIsPaused) return;
    const timer = window.setInterval(() => {
      setLiveWorkoutElapsed((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWorkoutSessionRunning, liveWorkoutIsPaused]);

  useEffect(() => {
    if (!isWorkoutSessionRunning || !liveWorkoutIsResting || liveWorkoutRestLeft <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      setLiveWorkoutRestLeft((prev) => {
        if (prev <= 4 && prev > 1) sound.playTick();
        if (prev <= 1) {
          sound.playTimerAlert();
          setLiveWorkoutIsResting(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isWorkoutSessionRunning, liveWorkoutIsResting, liveWorkoutRestLeft]);

  const autoPromptedNativeNotifRef = useRef(false);
  const isWorkoutRunningRef = useRef(isWorkoutSessionRunning);
  isWorkoutRunningRef.current = isWorkoutSessionRunning;

  const refreshNativeDiagnostics = async () => {
    if (!isNativeAndroidWorkoutSupported()) return null;
    const diag = await getNativeSystemDiagnostics();
    if (diag) {
      setNativeDiagnostics(diag);
      const granted = diag.appNotificationsEnabled && diag.postNotificationsGranted;
      setNotificationPermission(
        granted ? 'granted' : diag.canRequestRuntimePrompt ? 'default' : 'denied'
      );
      if (diag.allCriticalReady) {
        setNativeBlockingIssueToast((prev) =>
          prev?.severity === 'critical' ? null : prev
        );
      }
      if (diag.allOptimal) {
        setNativeBlockingIssueToast(null);
      }
    }
    return diag;
  };

  // Sync permission state on mount/focus & auto-trigger Android 13+ runtime prompt once after resume
  useEffect(() => {
    const syncOnly = () => {
      if (isNativeAndroidWorkoutSupported()) {
        void checkNativeWorkoutPermission().then((perm) => {
          setNotificationPermission(perm);
          if (perm === 'granted' && isWorkoutRunningRef.current) {
            setNativeNotifPermBump((n) => n + 1);
          }
          void refreshNativeDiagnostics();
        });
      } else {
        setNotificationPermission(getNotificationPermissionState());
      }
    };

    const mountTimer = window.setTimeout(() => {
      if (isNativeAndroidWorkoutSupported()) {
        void checkNativeWorkoutPermission().then(async (perm) => {
          setNotificationPermission(perm);
          if (perm === 'default' && !autoPromptedNativeNotifRef.current) {
            autoPromptedNativeNotifRef.current = true;
            const res = await requestNativeWorkoutPermissionDetailed();
            setNotificationPermission(res.granted ? 'granted' : 'denied');
            if (res.granted && isWorkoutRunningRef.current) {
              setNativeNotifPermBump((n) => n + 1);
            }
          } else if (perm === 'granted' && isWorkoutRunningRef.current) {
            setNativeNotifPermBump((n) => n + 1);
          }
          void refreshNativeDiagnostics();
        });
      } else {
        setNotificationPermission(getNotificationPermissionState());
      }
    }, 350);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncOnly();
      }
    };

    window.addEventListener('focus', syncOnly);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearTimeout(mountTimer);
      window.removeEventListener('focus', syncOnly);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  const elapsedBucket30s = Math.floor(liveWorkoutElapsed / 30);

  const buildCurrentLiveNotificationPayload = () => {
    if (!liveWorkoutExercise) return null;
    const activeKey = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
    const activeSets = state.progress[activeKey]?.sets || [];
    const totalSets = liveWorkoutMeta.totalSets;
    const completedSetsCount = Array.from({ length: totalSets }).filter(
      (_, i) => activeSets[i]?.completed
    ).length;

    const completedExercises = liveWorkoutDay.exercises.filter(
      (ex) => state.progress[`${liveWorkoutDay.id}_${ex.id}`]?.completed
    ).length;
    const totalExercises = liveWorkoutDay.exercises.length;
    const dayPercent =
      totalExercises > 0 ? Math.round((completedExercises / totalExercises) * 100) : 0;

    return {
      dayName: liveWorkoutDay.name,
      dayTitle: liveWorkoutDay.title,
      exerciseName: liveWorkoutExercise.name,
      muscleGroup: liveWorkoutExercise.muscleGroup,
      setsRepsTarget: liveWorkoutExercise.setsReps,
      exerciseIndex: liveWorkoutExerciseIdx,
      totalExercises,
      completedExercises,
      dayPercent,
      nextSetNumber: liveWorkoutMeta.nextSetNumber,
      totalSets,
      completedSetsCount,
      allSetsDoneForExercise: liveWorkoutMeta.allSetsDone,
      weightLabel: liveWorkoutMeta.weightLabel,
      repsLabel: liveWorkoutMeta.repsLabel,
      sets: buildSetItemsForNotification(
        totalSets,
        activeSets,
        liveWorkoutExercise.suggestedWeights,
        liveWorkoutExercise.defaultReps
      ),
      isResting: liveWorkoutIsResting,
      restSecondsLeft: liveWorkoutRestLeft,
      restTotalSeconds: state.restTimerSeconds || 60,
      elapsedSeconds: liveWorkoutElapsed,
      isPaused: liveWorkoutIsPaused,
    };
  };

  // Keep OS notification shade (or native Android APK interactive checklist) synced while workout is running
  useEffect(() => {
    const isNativeApk = isNativeAndroidWorkoutSupported();

    if (
      !isWorkoutSessionRunning ||
      !liveWorkoutExercise ||
      reminderSettings.liveWorkoutNotification === false ||
      (!isNativeApk && notificationPermission !== 'granted')
    ) {
      void clearLiveWorkoutNotification();
      void clearNativeWorkoutNotification();
      return;
    }

    if (isNativeApk) {
      const activeKey = `${liveWorkoutDay.id}_${liveWorkoutExercise.id}`;
      const activeProg = state.progress[activeKey];
      const activeSets = activeProg?.sets || [];
      const totalSets = liveWorkoutMeta.totalSets;
      const completedSetsCount = Array.from({ length: totalSets }).filter(
        (_, i) => activeSets[i]?.completed
      ).length;
      const totalExercises = liveWorkoutDay.exercises.length;
      const resolvedYtId = getExerciseVideoId(
        liveWorkoutExercise.name,
        liveWorkoutExercise.youtubeVideoId,
        liveWorkoutExercise.videoUrl
      );
      const hasInstruction = Boolean(
        resolvedYtId ||
          liveWorkoutExercise.youtubeVideoId ||
          liveWorkoutExercise.videoUrl ||
          (liveWorkoutExercise.videos && liveWorkoutExercise.videos.length > 0) ||
          liveWorkoutExercise.tips?.length
      );
      const tipParts = [
        liveWorkoutExercise.tips?.[0],
        liveWorkoutExercise.breathingCue ? `სუნთქვა: ${liveWorkoutExercise.breathingCue}` : '',
      ].filter(Boolean);
      const instructionText =
        tipParts.join(' • ') ||
        (liveWorkoutExercise.setsReps ? `გეგმა: ${liveWorkoutExercise.setsReps}` : '');

      void syncNativeWorkoutNotification({
        exerciseName: liveWorkoutExercise.name,
        muscleGroup: liveWorkoutExercise.muscleGroup || '',
        dayTitle: liveWorkoutDay.title || liveWorkoutDay.name,
        setsRepsTarget: liveWorkoutExercise.setsReps || `${totalSets} სეტი`,
        exerciseCompleted: Boolean(activeProg?.completed),
        exerciseIndex: liveWorkoutExerciseIdx,
        totalExercises,
        nextSetNumber: liveWorkoutMeta.nextSetNumber,
        totalSets,
        completedSetsCount,
        hasPrev: liveWorkoutExerciseIdx > 0,
        hasNext: liveWorkoutExerciseIdx + 1 < totalExercises,
        isResting: liveWorkoutIsResting,
        restSecondsLeft: liveWorkoutRestLeft,
        hasInstruction,
        showInstructionBox: liveWorkoutShowInstruction,
        showDetailsBox: liveWorkoutShowDetails,
        instructionText,
        youtubeVideoId: resolvedYtId || '',
        sets: buildSetItemsForNotification(
          totalSets,
          activeSets,
          liveWorkoutExercise.suggestedWeights,
          liveWorkoutExercise.defaultReps
        ),
      }).then((res) => {
        if (res.ok && res.enabled) {
          setNotificationPermission((prev) => (prev === 'granted' ? prev : 'granted'));
        } else {
          if (res.reason === 'permission_denied' || res.reason === 'notifications_disabled') {
            setNotificationPermission('denied');
          }
          void getNativeSystemDiagnostics().then((diag) => {
            if (diag) {
              setNativeDiagnostics(diag);
              if (diag.firstBlockingIssue) {
                setNativeBlockingIssueToast(diag.firstBlockingIssue);
              }
            }
          });
        }
      });
      return;
    }

    // Throttle per-second rest countdown updates to every 5s in web PWA notifications
    if (liveWorkoutIsResting && liveWorkoutRestLeft > 1 && liveWorkoutRestLeft % 5 !== 0) {
      return;
    }

    const payload = buildCurrentLiveNotificationPayload();
    if (!payload) return;

    void syncLiveWorkoutNotification(payload);
  }, [
    isWorkoutSessionRunning,
    liveWorkoutExercise,
    liveWorkoutExerciseIdx,
    liveWorkoutDay,
    state.progress,
    state.restTimerSeconds,
    liveWorkoutMeta,
    liveWorkoutIsResting,
    liveWorkoutRestLeft,
    liveWorkoutIsPaused,
    liveWorkoutShowInstruction,
    liveWorkoutShowDetails,
    elapsedBucket30s,
    reminderSettings.liveWorkoutNotification,
    notificationPermission,
    nativeNotifPermBump,
  ]);

  // Service worker & Native APK notification action button listener
  const liveSwHandlersRef = useRef({
    completeSet: handleLiveCompleteCurrentSet,
    undoSet: handleLiveUndoLastSet,
    toggleSet: handleLiveToggleSet,
    toggleExercise: handleLiveToggleExercise,
    openInstruction: handleLiveOpenInstruction,
    nextExercise: handleLiveNextExercise,
    prevExercise: handleLivePrevExercise,
    skipRest: () => {
      setLiveWorkoutIsResting(false);
      setLiveWorkoutRestLeft(0);
    },
    addRest15: () => {
      setLiveWorkoutRestLeft((p) => p + 15);
      setLiveWorkoutIsResting(true);
    },
    startRest: () => {
      setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
      setLiveWorkoutIsResting(true);
    },
    quickCommand: handleLiveQuickCommand,
    openContextual: () => {
      if (isWorkoutSessionRunning) {
        setSelectedDayId(liveWorkoutDay.id);
        setActiveView('workout');
        setIsActiveWorkoutOpen(true);
      }
    },
    openToday: (action?: string) => {
      if (action === 'start_today') {
        launchWorkoutSessionForDay(todayDayId, false);
      } else {
        setSelectedDayId(todayDayId);
        setActiveView('workout');
      }
    },
  });
  liveSwHandlersRef.current = {
    completeSet: handleLiveCompleteCurrentSet,
    undoSet: handleLiveUndoLastSet,
    toggleSet: handleLiveToggleSet,
    toggleExercise: handleLiveToggleExercise,
    openInstruction: handleLiveOpenInstruction,
    nextExercise: handleLiveNextExercise,
    prevExercise: handleLivePrevExercise,
    skipRest: () => {
      setLiveWorkoutIsResting(false);
      setLiveWorkoutRestLeft(0);
    },
    addRest15: () => {
      setLiveWorkoutRestLeft((p) => p + 15);
      setLiveWorkoutIsResting(true);
    },
    startRest: () => {
      setLiveWorkoutRestLeft(state.restTimerSeconds || 60);
      setLiveWorkoutIsResting(true);
    },
    quickCommand: handleLiveQuickCommand,
    openContextual: () => {
      if (isWorkoutSessionRunning) {
        setSelectedDayId(liveWorkoutDay.id);
        setActiveView('workout');
        setIsActiveWorkoutOpen(true);
      }
    },
    openToday: (action?: string) => {
      if (action === 'start_today') {
        launchWorkoutSessionForDay(todayDayId, false);
      } else {
        setSelectedDayId(todayDayId);
        setActiveView('workout');
      }
    },
  };

  useEffect(() => {
    const handleNativeEvent = (data: { action: string; setIndex?: number }) => {
      switch (data.action) {
        case 'toggle_exercise':
          liveSwHandlersRef.current.toggleExercise();
          break;
        case 'toggle_set':
          if (typeof data.setIndex === 'number') {
            liveSwHandlersRef.current.toggleSet(data.setIndex);
          }
          break;
        case 'prev_exercise':
          liveSwHandlersRef.current.prevExercise();
          break;
        case 'next_exercise':
          liveSwHandlersRef.current.nextExercise();
          break;
        case 'toggle_instruction':
          setLiveWorkoutShowInstruction((prev) => !prev);
          break;
        case 'toggle_details':
          setLiveWorkoutShowDetails((prev) => !prev);
          break;
        case 'open_instruction':
          liveSwHandlersRef.current.openInstruction();
          break;
        case 'skip_rest':
          liveSwHandlersRef.current.skipRest();
          break;
        case 'add_rest_15':
          liveSwHandlersRef.current.addRest15();
          break;
        case 'open_app':
          liveSwHandlersRef.current.openContextual();
          break;
        case 'start_today':
          liveSwHandlersRef.current.openToday('start_today');
          break;
        case 'open_today':
          liveSwHandlersRef.current.openToday('open_today');
          break;
        default:
          break;
      }
    };

    const removeNativeListener = addNativeWorkoutActionListener(handleNativeEvent);
    const flushNativeActions = () => {
      void consumeNativePendingWorkoutAction().then((pending) => {
        if (pending) handleNativeEvent(pending);
      });
    };
    flushNativeActions();
    const onNativeResumeVisibility = () => {
      if (document.visibilityState === 'visible') {
        flushNativeActions();
      }
    };
    document.addEventListener('visibilitychange', onNativeResumeVisibility);

    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
      return () => {
        document.removeEventListener('visibilitychange', onNativeResumeVisibility);
        removeNativeListener();
      };
    }
    const onMessage = (event: MessageEvent) => {
      const data = event.data as
        | { type?: string; action?: string; reply?: string }
        | undefined;
      if (!data?.type) return;
      if (data.type === 'G50_LIVE_WORKOUT_ACTION') {
        switch (data.action) {
          case 'complete_set':
            liveSwHandlersRef.current.completeSet();
            break;
          case 'undo_set':
            liveSwHandlersRef.current.undoSet();
            break;
          case 'next_exercise':
            liveSwHandlersRef.current.nextExercise();
            break;
          case 'prev_exercise':
            liveSwHandlersRef.current.prevExercise();
            break;
          case 'skip_rest':
            liveSwHandlersRef.current.skipRest();
            break;
          case 'add_rest_15':
            liveSwHandlersRef.current.addRest15();
            break;
          case 'start_rest':
            liveSwHandlersRef.current.startRest();
            break;
          case 'quick_command':
            liveSwHandlersRef.current.quickCommand(data.reply);
            break;
          default:
            break;
        }
      } else if (data.type === 'G50_OPEN_LIVE_CONTEXTUAL') {
        liveSwHandlersRef.current.openContextual();
      } else if (data.type === 'G50_OPEN_TODAY_WORKOUT') {
        liveSwHandlersRef.current.openToday(data.action);
      }
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => {
      document.removeEventListener('visibilitychange', onNativeResumeVisibility);
      removeNativeListener();
      navigator.serviceWorker.removeEventListener('message', onMessage);
    };
  }, []);

  const triggerTodayReminderNotice = (markTriggeredInState: boolean) => {
    const localToday = formatLocalIsoDate(new Date());
    setDismissedReminderDate('');
    try {
      localStorage.removeItem('fitplan_dismissed_reminder_date');
    } catch {
      // ignore
    }

    const useNativeUnifiedChecklist =
      isNativeAndroidWorkoutSupported() &&
      reminderSettings.liveWorkoutNotification !== false &&
      !todayReminderSummary.isRestDay &&
      todayWorkoutDay.exercises.length > 0;

    const isInlineBannerAlreadyVisible =
      activeView === 'workout' &&
      reminderSettings.showOnScreenBanner &&
      reminderSettings.days.includes(todayDayId);

    if (!useNativeUnifiedChecklist && !isInlineBannerAlreadyVisible) {
      setReminderToast({
        id: Date.now(),
        title: todayReminderSummary.title,
        body: todayReminderSummary.body,
        isRestDay: todayReminderSummary.isRestDay,
      });
    } else {
      setReminderToast(null);
    }
    sound.playTick();

    const sendReminderNotif = async () => {
      if (isNativeAndroidWorkoutSupported() && !markTriggeredInState) {
        const diag = await refreshNativeDiagnostics();
        if (diag && !diag.postNotificationsGranted) {
          const permRes = await requestNativeWorkoutPermissionDetailed();
          setNotificationPermission(permRes.granted ? 'granted' : 'denied');
          if (!permRes.granted) {
            const target = permRes.osGranted ? 'app_notifications' : 'app_details';
            setNativeBlockingIssueToast({
              key: 'app_notifications',
              severity: 'critical',
              title: permRes.osGranted
                ? 'აპის შეტყობინებები გამორთულია'
                : 'შეტყობინებები დაბლოკილია Android-ის მიერ (Restricted settings)',
              description: permRes.osGranted
                ? 'ჩართეთ «შეტყობინების დაშვება» G50 fitplan-ის პარამეტრებში'
                : 'გახსნილ App Info ეკრანზე დააჭირეთ ზედა მარჯვენა ⋮ → «შეზღუდული პარამეტრების დაშვება» (Allow restricted settings), შემდეგ ჩართეთ Notifications',
              settingTarget: target,
            });
            void openNativeSpecificSetting(target);
            return;
          }
          await refreshNativeDiagnostics();
        }
        const freshDiag = await refreshNativeDiagnostics();
        if (freshDiag?.firstBlockingIssue?.severity === 'critical') {
          setNativeBlockingIssueToast(freshDiag.firstBlockingIssue);
          void openNativeSpecificSetting(freshDiag.firstBlockingIssue.settingTarget);
          return;
        }
        if (freshDiag?.firstBlockingIssue) {
          setNativeBlockingIssueToast(freshDiag.firstBlockingIssue);
        }
      }

      if (useNativeUnifiedChecklist) {
        launchWorkoutSessionForDay(
          todayDayId,
          true,
          !markTriggeredInState || activeView !== 'workout'
        );
        setNativeNotifPermBump((n) => n + 1);
      } else {
        await showSystemNotification({
          title: todayReminderSummary.title,
          body: todayReminderSummary.body,
          tag: 'g50-daily-reminder',
          actions:
            !todayReminderSummary.isRestDay && todayWorkoutDay.exercises.length > 0
              ? [
                  { action: 'start_today', title: '▶ ვარჯიშის დაწყება' },
                  { action: 'open_today', title: '📅 გეგმის ნახვა' },
                ]
              : [{ action: 'open_today', title: '📅 დღის ნახვა' }],
          data: { dayId: todayDayId },
        });
      }
    };

    void sendReminderNotif();

    if (markTriggeredInState) {
      setState((prev) => ({
        ...prev,
        reminderSettings: {
          ...(prev.reminderSettings || DEFAULT_REMINDER_SETTINGS),
          lastTriggeredDate: localToday,
        },
      }));
    }
  };

  // Scheduled daily split/rest-day reminder watcher
  const reminderCheckRef = useRef({
    reminderSettings,
    todayDayId,
    todayWorkoutDay,
    triggerTodayReminderNotice,
  });
  reminderCheckRef.current = {
    reminderSettings,
    todayDayId,
    todayWorkoutDay,
    triggerTodayReminderNotice,
  };

  useEffect(() => {
    const checkSchedule = () => {
      const {
        reminderSettings: cfg,
        todayDayId: tId,
        todayWorkoutDay: tDay,
        triggerTodayReminderNotice: fire,
      } = reminderCheckRef.current;

      if (!cfg.enabled) return;
      if (!cfg.days.includes(tId)) return;
      if (tDay.isRestDay && !cfg.includeRestDays) return;

      const now = new Date();
      const todayIso = formatLocalIsoDate(now);
      if (cfg.lastTriggeredDate === todayIso) return;

      const [hh, mm] = (cfg.time || '18:00').split(':').map((n) => parseInt(n, 10));
      if (Number.isNaN(hh) || Number.isNaN(mm)) return;

      const nowMinutes = now.getHours() * 60 + now.getMinutes();
      const targetMinutes = hh * 60 + mm;
      if (nowMinutes >= targetMinutes) {
        fire(true);
      }
    };

    checkSchedule();
    const id = window.setInterval(checkSchedule, 20000);
    window.addEventListener('focus', checkSchedule);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', checkSchedule);
    };
  }, []);

  const handleUpdateDailyHabits = (updated: DailyHabits) => {
    setState((prev) => ({
      ...prev,
      dailyHabits: {
        ...(prev.dailyHabits || {}),
        [todayDateKey]: updated,
      },
    }));
  };

  const handleSaveProfile = (updatedProfile: UserProfile) => {
    setState((prev) => {
      const next = {
        ...prev,
        profile: updatedProfile,
      };
      saveAppState(next);
      return next;
    });
  };

  // Current live full profile snapshot & summary (all settings + biometrics + workouts)
  const currentProfileSnapshot = useMemo(
    () =>
      captureProfileSnapshot({
        id: state.activeSavedProfileId || 'prof_current',
        name:
          (state.savedProfiles || []).find((p) => p.id === state.activeSavedProfileId)?.name ||
          (state.profile?.name?.trim()
            ? `${state.profile.name.trim()} — ${currentProgram.title}`
            : currentProgram.title),
        state,
        days,
        currentProgram,
        theme,
        menuStyle,
        fontFamily,
        customSlogansText,
        todayHabits: currentHabits,
      }),
    [state, days, currentProgram, theme, menuStyle, fontFamily, customSlogansText, currentHabits]
  );

  const currentProfileSummary = useMemo(
    () => buildProfileShareSummary(currentProfileSnapshot),
    [currentProfileSnapshot]
  );

  // Auto-seed initial profile once if savedProfiles is empty so user always has their starting setup preserved
  useEffect(() => {
    if ((state.savedProfiles || []).length === 0) {
      const initialSnap = captureProfileSnapshot({
        id: 'prof_default_local',
        name:
          state.profile?.name?.trim()
            ? `${state.profile.name.trim()} (ძირითადი)`
            : 'ჩემი ძირითადი პროფილი',
        state,
        days,
        currentProgram,
        theme,
        menuStyle,
        fontFamily,
        customSlogansText,
        todayHabits: currentHabits,
      });
      setState((prev) => {
        if ((prev.savedProfiles || []).length > 0) return prev;
        const next: AppState = {
          ...prev,
          savedProfiles: [initialSnap],
          activeSavedProfileId: initialSnap.id,
        };
        saveAppState(next);
        return next;
      });
    }
  }, []);

  const handleApplySavedProfile = (profile: SavedAppProfile, activeProfileIdOverride?: string) => {
    const cleanSettings = normalizeSettingsSnapshot(profile.settings, true);
    const cleanBio = normalizeBiometricsSnapshot(profile.biometrics);
    const cleanPrograms = sanitizeProgramsForProfile(profile.customPrograms || []);
    const fallbackDays =
      profile.activeDays && profile.activeDays.length > 0
        ? sanitizeDaysForProfile(profile.activeDays)
        : days;
    const cleanedDays = cleanDaysForProgram(fallbackDays);

    setTheme(cleanSettings.theme);
    setMenuStyle(cleanSettings.menuStyle);
    setFontFamily(cleanSettings.fontFamily);
    setCustomSlogansText(cleanSettings.customSlogansText || '');

    try {
      localStorage.setItem('fitplan_color_theme', cleanSettings.theme);
      localStorage.setItem('fitplan_menu_style', cleanSettings.menuStyle);
      localStorage.setItem('fitplan_font_family', cleanSettings.fontFamily);
      localStorage.setItem('fitplan_custom_slogans_v1', cleanSettings.customSlogansText || '');
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(cleanedDays));
    } catch (e) {
      console.error(e);
    }

    setDays(cleanedDays);
    const today = getTodayDayId();
    const targetDay =
      cleanedDays.find((d) => d.id === today) ||
      cleanedDays.find((d) => !d.isRestDay) ||
      cleanedDays[0];
    if (targetDay) setSelectedDayId(targetDay.id);

    setState((prev) => {
      const targetProgramId = profile.activeProgramId || prev.activeProgramId;
      const mergedCustomPrograms = [...(prev.customPrograms || [])];
      for (const cp of cleanPrograms) {
        const idx = mergedCustomPrograms.findIndex((p) => p.id === cp.id);
        if (idx >= 0) mergedCustomPrograms[idx] = cp;
        else mergedCustomPrograms.push(cp);
      }

      // Ensure the imported active program days are accessible in customPrograms if not already matching a built-in split
      const builtInMatch = WORKOUT_PROGRAMS.find((bp) => bp.id === targetProgramId);
      if (!builtInMatch && !mergedCustomPrograms.some((cp) => cp.id === targetProgramId)) {
        mergedCustomPrograms.push({
          id: targetProgramId,
          title: profile.activeProgramTitle || profile.name,
          tagline: `პროფილიდან: ${profile.name}`,
          badge: 'პროფილი',
          goal: 'გაზიარებული სრული პროფილი',
          intensity: 'საშუალო',
          daysPerWeek: cleanedDays.filter((d) => !d.isRestDay).length || 4,
          durationWeeks: '8 კვირა',
          description: `პროფილ „${profile.name}“-ის სავარჯიშო პროგრამა`,
          suitableFor: 'ყველასთვის',
          iconName: 'User',
          days: cleanedDays,
          custom: true,
        });
      }

      const existingTodayHabits = prev.dailyHabits?.[todayDateKey] || {
        waterMl: 1000,
        waterGoalMl: 2500,
        steps: 5000,
        stepsGoal: 8000,
        mobilityDone: false,
        cleanDietDone: false,
        sleepHours: 8,
      };

      const nextCustomNames = {
        ...(prev.coachAssistantNames || {}),
        ...(cleanSettings.coachAssistantNames || {}),
      };

      const safeCoachAssistantId = resolveAccessibleAssistantId(
        cleanSettings.coachAssistantId,
        prev.coachSecretUnlocked
      );

      const nextProgramProgress = {
        ...(prev.programProgress || {}),
        [prev.activeProgramId]: prev.progress,
      };

      const next: AppState = {
        ...prev,
        activeProgramId: targetProgramId,
        customPrograms: mergedCustomPrograms,
        deletedProgramIds: Array.isArray(profile.deletedProgramIds)
          ? profile.deletedProgramIds
          : prev.deletedProgramIds,
        progress: nextProgramProgress[targetProgramId] || {},
        programProgress: nextProgramProgress,
        profile: cleanBio,
        darkMode: cleanSettings.darkMode,
        soundEnabled: cleanSettings.soundEnabled,
        restTimerSeconds: cleanSettings.restTimerSeconds,
        slogansEnabled: cleanSettings.slogansEnabled,
        sloganTextSize: cleanSettings.sloganTextSize,
        coachEnabled: cleanSettings.coachEnabled,
        coachAssistantId: safeCoachAssistantId,
        coachAssistantNames:
          Object.keys(nextCustomNames).length > 0 ? nextCustomNames : prev.coachAssistantNames,
        coachCustomName: cleanSettings.coachCustomName ?? prev.coachCustomName,
        coachScale: cleanSettings.coachScale,
        coachFrameShape: cleanSettings.coachFrameShape,
        coachRingStyle: cleanSettings.coachRingStyle,
        coachRingColor: cleanSettings.coachRingColor,
        coachBgStyle: cleanSettings.coachBgStyle,
        coachBgColor: cleanSettings.coachBgColor,
        appBgDim: cleanSettings.appBgDim,
        coachEasyMove: cleanSettings.coachEasyMove,
        coachMediumMove: cleanSettings.coachMediumMove,
        coachHardMove: cleanSettings.coachHardMove,
        coachIdleWorkoutEnabled: cleanSettings.coachIdleWorkoutEnabled,
        showActiveProgramBar: cleanSettings.showActiveProgramBar,
        showDailyHabitsBar: cleanSettings.showDailyHabitsBar,
        showDaySelectorBar: cleanSettings.showDaySelectorBar,
        reminderSettings: {
          ...cleanSettings.reminderSettings,
          lastTriggeredDate: prev.reminderSettings?.lastTriggeredDate,
        },
        dailyHabits: {
          ...(prev.dailyHabits || {}),
          [todayDateKey]: {
            ...existingTodayHabits,
            waterGoalMl: cleanSettings.waterGoalMl ?? existingTodayHabits.waterGoalMl,
            stepsGoal: cleanSettings.stepsGoal ?? existingTodayHabits.stepsGoal,
          },
        },
        ...(cleanSettings.appBgImage !== undefined
          ? { appBgImage: cleanSettings.appBgImage }
          : {}),
        ...(cleanSettings.coachBgImage !== undefined
          ? { coachBgImage: cleanSettings.coachBgImage }
          : {}),
        ...(cleanSettings.coachCustomAvatarImage !== undefined
          ? { coachCustomAvatarImage: cleanSettings.coachCustomAvatarImage }
          : {}),
        activeSavedProfileId: activeProfileIdOverride || profile.id,
      };
      saveAppState(next);
      return next;
    });

    sound.playCompleteChord();
    setSplitNotice(`✅ დაყენდა პროფილი: „${profile.name}“ — ყველა პარამეტრი და ვარჯიში განახლდა`);
    setTimeout(() => setSplitNotice(null), 5000);
  };

  const handleSaveNewProfile = (name: string) => {
    const snap = captureProfileSnapshot({
      name: sanitizeProfileName(name, currentProgram.title),
      state,
      days,
      currentProgram,
      theme,
      menuStyle,
      fontFamily,
      customSlogansText,
      todayHabits: currentHabits,
    });
    setState((prev) => {
      const next: AppState = {
        ...prev,
        savedProfiles: [snap, ...(prev.savedProfiles || [])],
        activeSavedProfileId: snap.id,
      };
      saveAppState(next);
      return next;
    });
    sound.playCompleteChord();
  };

  const handleUpdateSavedProfile = (profileId: string) => {
    setState((prev) => {
      const existing = (prev.savedProfiles || []).find((p) => p.id === profileId);
      if (!existing) return prev;
      const updatedSnap = captureProfileSnapshot({
        id: existing.id,
        name: existing.name,
        createdAt: existing.createdAt,
        sourceOwnerEmail: existing.sourceOwnerEmail,
        sourceProfileId: existing.sourceProfileId,
        state: prev,
        days,
        currentProgram,
        theme,
        menuStyle,
        fontFamily,
        customSlogansText,
        todayHabits: currentHabits,
      });
      const next: AppState = {
        ...prev,
        savedProfiles: (prev.savedProfiles || []).map((p) =>
          p.id === profileId ? updatedSnap : p
        ),
        activeSavedProfileId: profileId,
      };
      saveAppState(next);
      return next;
    });
    sound.playCompleteChord();
  };

  const handleRenameSavedProfile = (profileId: string, newName: string) => {
    const cleaned = sanitizeProfileName(newName);
    setState((prev) => {
      const next: AppState = {
        ...prev,
        savedProfiles: (prev.savedProfiles || []).map((p) =>
          p.id === profileId ? { ...p, name: cleaned, updatedAt: new Date().toISOString() } : p
        ),
      };
      saveAppState(next);
      return next;
    });
    sound.playTick();
  };

  const handleDeleteSavedProfile = (profileId: string) => {
    setState((prev) => {
      const nextList = (prev.savedProfiles || []).filter((p) => p.id !== profileId);
      const nextActiveId =
        prev.activeSavedProfileId === profileId ? nextList[0]?.id : prev.activeSavedProfileId;
      const next: AppState = {
        ...prev,
        savedProfiles: nextList,
        activeSavedProfileId: nextActiveId,
      };
      saveAppState(next);
      return next;
    });
  };

  const handleSelectIncomingProfileForImport = (shared: SharedAppProfile) => {
    const converted = convertSharedProfileToSaved(shared);
    setPendingImportProfile({
      profile: converted,
      sourceLabel: `Gmail: ${shared.ownerEmail}`,
    });
  };

  const handleImportProfileFile = async (file: File) => {
    try {
      const parsed = await parseProfileFromFile(file);
      setPendingImportProfile({
        profile: parsed,
        sourceLabel: `ფაილი: ${file.name}`,
      });
    } catch (err: any) {
      setSplitNotice(`⚠️ ${err?.message || 'პროფილის ფაილის წაკითხვა ვერ მოხერხდა.'}`);
      setTimeout(() => setSplitNotice(null), 5000);
    }
  };

  const handleConfirmImportProfile = (
    profile: SavedAppProfile,
    chosenName: string,
    applyImmediately: boolean
  ) => {
    const finalName = sanitizeProfileName(chosenName, profile.name);
    const savedId = `prof_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const normalizedToSave: SavedAppProfile = {
      ...profile,
      id: savedId,
      name: finalName,
      createdAt: profile.createdAt || now,
      updatedAt: now,
    };

    setState((prev) => {
      const existing = prev.savedProfiles || [];
      const next: AppState = {
        ...prev,
        savedProfiles: [normalizedToSave, ...existing.filter((p) => p.id !== savedId)],
      };
      saveAppState(next);
      return next;
    });

    setPendingImportProfile(null);

    if (applyImmediately) {
      handleApplySavedProfile(normalizedToSave, savedId);
      confetti({ particleCount: 95, spread: 80, origin: { y: 0.6 } });
    } else {
      sound.playCompleteChord();
      setSplitNotice(`💾 პროფილი „${finalName}“ შენახულია პროფილების სიაში`);
      setTimeout(() => setSplitNotice(null), 4500);
    }
  };

  const effectiveCoachAssistantId = resolveAccessibleAssistantId(
    state.coachAssistantId,
    state.coachSecretUnlocked
  );
  const activeAssistantOption = getCoachAssistantOption(effectiveCoachAssistantId);
  const activeAssistantName = getCoachAssistantDisplayName(
    effectiveCoachAssistantId,
    state.coachAssistantNames,
    state.coachCustomName
  );
  const effectiveAssistantPersonaPrompt =
    activeAssistantName !== activeAssistantOption.name
      ? `შენი სახელია ${activeAssistantName}. ${activeAssistantOption.personaPrompt.replace(activeAssistantOption.name, activeAssistantName)}`
      : activeAssistantOption.personaPrompt;

  const handleChangeCoachAssistantName = (id: CoachAssistantId, rawName: string) => {
    setState((p) => ({
      ...p,
      coachAssistantNames: {
        ...(p.coachAssistantNames || {}),
        [id]: rawName,
      },
      ...(id === 'custom' ? { coachCustomName: rawName } : {}),
    }));
  };

  const handleSelectCoachAssistantId = (nextId: CoachAssistantId) => {
    setState((p) => ({
      ...p,
      coachAssistantId: resolveAccessibleAssistantId(nextId, p.coachSecretUnlocked),
    }));
  };

  const handleUnlockSecretAssistants = () => {
    setState((p) => ({
      ...p,
      coachSecretUnlocked: true,
    }));
  };

  const handleLockSecretAssistants = () => {
    setState((p) => ({
      ...p,
      coachSecretUnlocked: false,
      coachAssistantId: resolveAccessibleAssistantId(p.coachAssistantId, false),
    }));
  };

  const aiAppContext: AIAppContext = {
    todayDayId,
    selectedDayId,
    activeProgramTitle: currentProgram.title,
    assistantName: activeAssistantName,
    assistantPersonaPrompt: effectiveAssistantPersonaPrompt,
    days: days.map((d) => ({
      id: d.id,
      name: d.name,
      title: d.title,
      isRestDay: d.isRestDay,
      exercises: d.exercises.map((ex) => ({
        id: ex.id,
        name: ex.name,
        muscleGroup: ex.muscleGroup,
        setsReps: ex.setsReps || `${ex.defaultSets}×${ex.defaultReps}`,
        defaultSets: ex.defaultSets,
        defaultReps: ex.defaultReps,
        weight: ex.suggestedWeights?.[0],
      })),
    })),
    dailyHabits: currentHabits,
    statsSummary: {
      weekStart: currentWeekSnapshot.weekStart,
      completionPercent: currentWeekSnapshot.completionPercent,
      completedExercises: currentWeekSnapshot.completedExercises,
      totalExercises: currentWeekSnapshot.totalExercises,
      totalSetsCompleted: currentWeekSnapshot.totalSetsCompleted,
      totalVolumeKg: currentWeekSnapshot.totalVolumeKg,
      archivedWeeksCount: (state.weeklyArchives || []).length,
      recentArchives: [...(state.weeklyArchives || [])]
        .sort((a, b) => b.weekStart.localeCompare(a.weekStart))
        .slice(0, 6)
        .map((a) => ({
          weekStart: a.weekStart,
          weekEnd: a.weekEnd,
          completionPercent: a.completionPercent,
          totalVolumeKg: a.totalVolumeKg,
          totalSetsCompleted: a.totalSetsCompleted,
          programTitle: a.programTitle,
        })),
      weightRecommendations: weightRecommendations.map((r) => ({
        dayId: r.dayId,
        dayName: r.dayName,
        exerciseId: r.exerciseId,
        exerciseName: r.exerciseName,
        currentWeightKg: r.currentWeightKg,
        recommendedWeightKg: r.recommendedWeightKg,
        deltaKg: r.deltaKg,
        reason: r.reason,
      })),
      planInsights: planInsights.map((ins) => ({
        severity: ins.severity,
        title: ins.title,
        description: ins.description,
      })),
      topPRs: exercisePRs.slice(0, 8).map((pr) => ({
        exerciseName: pr.exerciseName,
        maxWeightKg: pr.maxWeightKg,
      })),
    },
  };

  const executeAIActions = (actions: AppAIAction[]): string[] => {
    if (!actions || actions.length === 0) return [];

    let nextDays = days.map((d) => ({
      ...d,
      exercises: d.exercises.map((ex) => ({ ...ex })),
    }));
    let nextState: AppState = {
      ...state,
      progress: { ...state.progress },
      programProgress: { ...(state.programProgress || {}) },
      profile: { ...(state.profile || ({} as UserProfile)) },
      dailyHabits: { ...(state.dailyHabits || {}) },
    };
    let nextSelectedDayId = selectedDayId;
    let daysDirty = false;
    let stateDirty = false;
    const summaries: string[] = [];

    const cloneDayExercisesWithFreshIds = (
      sourceDayId: string,
      targetDayId: string,
      sourceExercises: Exercise[]
    ): Exercise[] => {
      const stamp = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      return sourceExercises.map((ex, idx) => {
        const newId = `${targetDayId}_mv_${stamp}_${idx}`;
        const prevProg = nextState.progress[`${sourceDayId}_${ex.id}`];
        if (prevProg) {
          nextState.progress[`${targetDayId}_${newId}`] = {
            ...prevProg,
            sets: (prevProg.sets || []).map((s) => ({ ...s })),
          };
          stateDirty = true;
        }
        return {
          ...ex,
          id: newId,
        };
      });
    };

    const findExerciseIndex = (exercises: Exercise[], exerciseId?: string, query?: string): number => {
      if (exerciseId) {
        const byId = exercises.findIndex((e) => e.id === exerciseId);
        if (byId >= 0) return byId;
      }
      if (query) {
        const q = query.toLowerCase().trim();
        const exact = exercises.findIndex((e) => e.name.toLowerCase().trim() === q);
        if (exact >= 0) return exact;
        return exercises.findIndex(
          (e) => e.name.toLowerCase().includes(q) || q.includes(e.name.toLowerCase())
        );
      }
      return -1;
    };

    for (const action of actions) {
      const args = action.args || {};

      switch (action.type) {
        case 'copy_or_move_day_workout': {
          const sourceId = String(args.sourceDayId || '');
          const targetId = String(args.targetDayId || '');
          const mode = (args.mode as 'move' | 'copy' | 'swap') || 'move';
          const srcIdx = nextDays.findIndex((d) => d.id === sourceId);
          const tgtIdx = nextDays.findIndex((d) => d.id === targetId);
          if (srcIdx < 0 || tgtIdx < 0 || srcIdx === tgtIdx) break;

          const srcDay = nextDays[srcIdx];
          const tgtDay = nextDays[tgtIdx];

          if (mode === 'swap') {
            const newTgtExercises = cloneDayExercisesWithFreshIds(srcDay.id, tgtDay.id, srcDay.exercises);
            const newSrcExercises = cloneDayExercisesWithFreshIds(tgtDay.id, srcDay.id, tgtDay.exercises);
            nextDays[tgtIdx] = {
              ...tgtDay,
              title: srcDay.title,
              isRestDay: srcDay.isRestDay,
              exercises: newTgtExercises,
            };
            nextDays[srcIdx] = {
              ...srcDay,
              title: tgtDay.title,
              isRestDay: tgtDay.isRestDay,
              exercises: newSrcExercises,
            };
            daysDirty = true;
            summaries.push(`${srcDay.name} და ${tgtDay.name} გაიცვალა`);
          } else {
            const clonedForTarget = cloneDayExercisesWithFreshIds(
              srcDay.id,
              tgtDay.id,
              srcDay.exercises
            );
            nextDays[tgtIdx] = {
              ...tgtDay,
              title: srcDay.isRestDay ? 'დასვენება' : srcDay.title,
              isRestDay: clonedForTarget.length === 0 ? true : srcDay.isRestDay,
              exercises: clonedForTarget,
            };
            if (mode === 'move') {
              nextDays[srcIdx] = {
                ...srcDay,
                title: 'დასვენება',
                isRestDay: true,
                exercises: [],
              };
            }
            daysDirty = true;
            nextSelectedDayId = tgtDay.id;
            summaries.push(
              mode === 'move'
                ? `${srcDay.name}-ის ვარჯიში გადმოვიდა ${tgtDay.name}-ზე (${clonedForTarget.length} ვარჯიში)`
                : `${srcDay.name}-ის ვარჯიში დაკოპირდა ${tgtDay.name}-ზე (${clonedForTarget.length} ვარჯიში)`
            );
          }
          break;
        }

        case 'add_exercise': {
          const dayId = String(args.dayId || nextSelectedDayId);
          const dIdx = nextDays.findIndex((d) => d.id === dayId);
          if (dIdx < 0 || !args.name) break;

          const setsCount = Math.max(1, Math.min(12, Number(args.defaultSets) || 3));
          const repsStr = String(args.defaultReps || '10-12');
          const weightNum = args.weightKg !== undefined ? Number(args.weightKg) : undefined;
          const newExercise: Exercise = {
            id: `ai_ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: String(args.name),
            muscleGroup: String(args.muscleGroup || 'სხვა'),
            defaultSets: setsCount,
            defaultReps: repsStr,
            setsReps: `${setsCount}×${repsStr}`,
            isTimed: Boolean(args.isTimed),
            suggestedWeights:
              weightNum !== undefined && !Number.isNaN(weightNum)
                ? Array.from({ length: setsCount }, () => `${weightNum}kg`)
                : undefined,
          };
          const targetDay = nextDays[dIdx];
          nextDays[dIdx] = {
            ...targetDay,
            isRestDay: false,
            title:
              targetDay.isRestDay || targetDay.title.startsWith('დასვენება')
                ? newExercise.muscleGroup
                : targetDay.title,
            exercises: [...targetDay.exercises, newExercise],
          };
          daysDirty = true;
          summaries.push(`${targetDay.name}: დაემატა „${newExercise.name}“ (${newExercise.setsReps})`);
          break;
        }

        case 'remove_exercise': {
          const dayId = String(args.dayId || nextSelectedDayId);
          const dIdx = nextDays.findIndex((d) => d.id === dayId);
          if (dIdx < 0) break;

          const targetDay = nextDays[dIdx];
          const exIdx = findExerciseIndex(
            targetDay.exercises,
            args.exerciseId ? String(args.exerciseId) : undefined,
            args.exerciseNameQuery ? String(args.exerciseNameQuery) : undefined
          );
          if (exIdx < 0) break;

          const removed = targetDay.exercises[exIdx];
          const filtered = targetDay.exercises.filter((_, i) => i !== exIdx);
          nextDays[dIdx] = {
            ...targetDay,
            exercises: filtered,
            isRestDay: filtered.length === 0 ? true : targetDay.isRestDay,
            title: filtered.length === 0 ? 'დასვენება' : targetDay.title,
          };
          daysDirty = true;
          summaries.push(`${targetDay.name}: წაიშალა „${removed.name}“`);
          break;
        }

        case 'update_exercise': {
          const dayId = String(args.dayId || nextSelectedDayId);
          const dIdx = nextDays.findIndex((d) => d.id === dayId);
          if (dIdx < 0) break;

          const targetDay = nextDays[dIdx];
          const exIdx = findExerciseIndex(
            targetDay.exercises,
            args.exerciseId ? String(args.exerciseId) : undefined,
            args.exerciseNameQuery ? String(args.exerciseNameQuery) : undefined
          );
          if (exIdx < 0) break;

          const prevEx = targetDay.exercises[exIdx];
          const nextSets =
            args.defaultSets !== undefined
              ? Math.max(1, Math.min(12, Number(args.defaultSets) || prevEx.defaultSets))
              : prevEx.defaultSets;
          const nextReps = args.defaultReps !== undefined ? String(args.defaultReps) : prevEx.defaultReps;
          const nextWeight = args.weightKg !== undefined ? Number(args.weightKg) : undefined;
          const updatedEx: Exercise = {
            ...prevEx,
            name: args.newName ? String(args.newName) : prevEx.name,
            muscleGroup: args.muscleGroup ? String(args.muscleGroup) : prevEx.muscleGroup,
            defaultSets: nextSets,
            defaultReps: nextReps,
            setsReps: `${nextSets}×${nextReps}`,
            suggestedWeights:
              nextWeight !== undefined && !Number.isNaN(nextWeight)
                ? Array.from({ length: nextSets }, () => `${nextWeight}kg`)
                : prevEx.suggestedWeights,
          };

          nextDays[dIdx] = {
            ...targetDay,
            exercises: targetDay.exercises.map((e, i) => (i === exIdx ? updatedEx : e)),
          };
          if (nextWeight !== undefined && !Number.isNaN(nextWeight)) {
            const pKey = `${dayId}_${prevEx.id}`;
            const existingProg = nextState.progress[pKey];
            const existingSets = existingProg?.sets || [];
            nextState.progress[pKey] = {
              ...existingProg,
              completed: existingProg?.completed || false,
              sets: Array.from({ length: nextSets }).map((_, sIdx) => ({
                completed: existingSets[sIdx]?.completed || false,
                weightKg: nextWeight,
                reps: existingSets[sIdx]?.reps,
              })),
            };
            stateDirty = true;
          }
          daysDirty = true;
          summaries.push(
            nextWeight !== undefined && !Number.isNaN(nextWeight)
              ? `${targetDay.name}: „${updatedEx.name}“ → ${nextWeight} კგ`
              : `${targetDay.name}: განახლდა „${updatedEx.name}“`
          );
          break;
        }

        case 'set_day_rest_or_rename': {
          const dayId = String(args.dayId || nextSelectedDayId);
          const dIdx = nextDays.findIndex((d) => d.id === dayId);
          if (dIdx < 0) break;

          const targetDay = nextDays[dIdx];
          const isRest = args.isRestDay !== undefined ? Boolean(args.isRestDay) : targetDay.isRestDay;
          const newTitle = args.title
            ? String(args.title)
            : isRest
            ? 'დასვენება'
            : targetDay.title;

          nextDays[dIdx] = {
            ...targetDay,
            isRestDay: isRest,
            title: newTitle,
          };
          daysDirty = true;
          summaries.push(`${targetDay.name}: ${isRest ? 'დაყენდა დასვენების დღედ' : `სათაური შეიცვალა → ${newTitle}`}`);
          break;
        }

        case 'mark_exercise_completed': {
          const dayId = String(args.dayId || nextSelectedDayId);
          const dIdx = nextDays.findIndex((d) => d.id === dayId);
          if (dIdx < 0) break;

          const targetDay = nextDays[dIdx];
          const completed = Boolean(args.completed);
          const targets = args.allDay
            ? targetDay.exercises
            : (() => {
                const idx = findExerciseIndex(
                  targetDay.exercises,
                  args.exerciseId ? String(args.exerciseId) : undefined,
                  args.exerciseNameQuery ? String(args.exerciseNameQuery) : undefined
                );
                return idx >= 0 ? [targetDay.exercises[idx]] : [];
              })();

          if (targets.length === 0) break;
          for (const ex of targets) {
            const key = `${dayId}_${ex.id}`;
            const cur = nextState.progress[key];
            const setsCount = ex.defaultSets || 3;
            nextState.progress[key] = {
              ...cur,
              completed,
              completedAt: completed ? new Date().toISOString() : undefined,
              sets: Array.from({ length: setsCount }).map((_, idx) => ({
                completed,
                weightKg:
                  cur?.sets?.[idx]?.weightKg !== undefined
                    ? cur.sets[idx].weightKg
                    : getSuggestedWeightForSet(ex.suggestedWeights, idx),
                reps: cur?.sets?.[idx]?.reps,
              })),
            };
          }
          stateDirty = true;
          summaries.push(
            args.allDay
              ? `${targetDay.name}: ყველა ვარჯიში ${completed ? 'შესრულდა' : 'მოიხსნა'}`
              : `${targetDay.name}: „${targets[0].name}“ ${completed ? 'შესრულდა' : 'მოიხსნა'}`
          );
          break;
        }

        case 'switch_day': {
          const dayId = String(args.dayId || '');
          const found = nextDays.find((d) => d.id === dayId);
          if (found) {
            nextSelectedDayId = found.id;
            summaries.push(`გახსნილია ${found.name}`);
          }
          break;
        }

        case 'update_profile': {
          const updatedProfile: UserProfile = {
            ...(nextState.profile || ({} as UserProfile)),
            ...(args.name !== undefined ? { name: String(args.name) } : {}),
            ...(args.weightKg !== undefined ? { weightKg: Number(args.weightKg) } : {}),
            ...(args.heightCm !== undefined ? { heightCm: Number(args.heightCm) } : {}),
            ...(args.targetWeightKg !== undefined ? { targetWeightKg: Number(args.targetWeightKg) } : {}),
            ...(args.age !== undefined ? { age: Number(args.age) } : {}),
            ...(args.primaryGoal !== undefined ? { primaryGoal: args.primaryGoal } : {}),
            ...(args.injuriesOrLimitations !== undefined
              ? { injuriesOrLimitations: String(args.injuriesOrLimitations) }
              : {}),
          };
          nextState.profile = updatedProfile;
          stateDirty = true;
          summaries.push('პროფილის მონაცემები განახლდა');
          break;
        }

        case 'update_daily_habits': {
          const baseHabits: DailyHabits = nextState.dailyHabits?.[todayDateKey] || {
            waterMl: 1000,
            waterGoalMl: 2500,
            steps: 5000,
            stepsGoal: 10000,
            mobilityDone: false,
            cleanDietDone: false,
            sleepHours: 8,
          };
          const nextHabits: DailyHabits = {
            ...baseHabits,
            ...(args.waterMl !== undefined ? { waterMl: Math.max(0, Number(args.waterMl)) } : {}),
            ...(args.addWaterMl !== undefined
              ? { waterMl: Math.max(0, (baseHabits.waterMl || 0) + Number(args.addWaterMl)) }
              : {}),
            ...(args.steps !== undefined ? { steps: Math.max(0, Number(args.steps)) } : {}),
            ...(args.addSteps !== undefined
              ? { steps: Math.max(0, (baseHabits.steps || 0) + Number(args.addSteps)) }
              : {}),
            ...(args.sleepHours !== undefined ? { sleepHours: Number(args.sleepHours) } : {}),
            ...(args.mobilityDone !== undefined ? { mobilityDone: Boolean(args.mobilityDone) } : {}),
            ...(args.cleanDietDone !== undefined ? { cleanDietDone: Boolean(args.cleanDietDone) } : {}),
          };
          nextState.dailyHabits = {
            ...(nextState.dailyHabits || {}),
            [todayDateKey]: nextHabits,
          };
          stateDirty = true;
          summaries.push('დღიური ჩვევები განახლდა');
          break;
        }

        case 'update_app_settings': {
          if (args.darkMode !== undefined) {
            nextState.darkMode = Boolean(args.darkMode);
            stateDirty = true;
          }
          if (args.soundEnabled !== undefined) {
            nextState.soundEnabled = Boolean(args.soundEnabled);
            stateDirty = true;
          }
          if (args.slogansEnabled !== undefined) {
            nextState.slogansEnabled = Boolean(args.slogansEnabled);
            stateDirty = true;
          }
          if (args.coachEnabled !== undefined) {
            nextState.coachEnabled = Boolean(args.coachEnabled);
            stateDirty = true;
          }
          if (args.coachScale !== undefined) {
            nextState.coachScale = clampCoachScale(Number(args.coachScale));
            stateDirty = true;
          }
          summaries.push('აპის პარამეტრები შეიცვალა');
          break;
        }
      }
    }

    if (daysDirty) {
      setDays(nextDays);
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(nextDays));
      } catch (e) {
        console.error('Failed to persist AI-edited days:', e);
      }

      const existing = nextState.customPrograms || [];
      const idx = existing.findIndex((p) => p.id === nextState.activeProgramId);
      if (idx >= 0) {
        nextState.customPrograms = existing.map((prog, i) =>
          i === idx ? { ...prog, days: nextDays } : prog
        );
      } else {
        const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === nextState.activeProgramId);
        if (builtIn) {
          nextState.customPrograms = [...existing, { ...builtIn, days: nextDays }];
        }
      }
      stateDirty = true;
    }

    if (stateDirty) {
      nextState.programProgress = {
        ...(nextState.programProgress || {}),
        [nextState.activeProgramId]: nextState.progress,
      };
      saveAppState(nextState);
      setState(nextState);
    }

    if (nextSelectedDayId !== selectedDayId) {
      setSelectedDayId(nextSelectedDayId);
    }

    if (daysDirty || stateDirty) {
      sound.playCompleteChord();
    }

    return summaries;
  };

  const handleSaveCustomProgram = (newProg: WorkoutProgram) => {
    const programWithFlag: WorkoutProgram = {
      ...newProg,
      custom: true,
    };

    const existing = state.customPrograms || [];
    const updatedList = [...existing.filter((p) => p.id !== programWithFlag.id), programWithFlag];

    const nextState: AppState = {
      ...state,
      customPrograms: updatedList,
      activeProgramId: programWithFlag.id,
      progress: {},
    };

    // Save immediately and synchronously
    saveAppState(nextState);
    try {
      localStorage.setItem('fitplan_custom_programs_v1', JSON.stringify(updatedList));
      localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(programWithFlag.days));
    } catch (e) {
      console.error('Failed to save custom program:', e);
    }

    setState(nextState);
    setDays(programWithFlag.days);

    const firstActiveDay = programWithFlag.days.find((d) => !d.isRestDay) || programWithFlag.days[0];
    setSelectedDayId(firstActiveDay.id);
    sound.playWorkoutFinish();
  };

  const handleDeleteProgram = (progId: string) => {
    if (progId === 'original_split') return;

    const existingCustom = state.customPrograms || [];
    const updatedCustom = existingCustom.filter((p) => p.id !== progId);
    const existingDeleted = state.deletedProgramIds || [];
    const updatedDeleted = existingDeleted.includes(progId)
      ? existingDeleted
      : [...existingDeleted, progId];

    const isDeletingActive = state.activeProgramId === progId;
    const nextActiveId = isDeletingActive ? 'original_split' : state.activeProgramId;

    const nextState: AppState = {
      ...state,
      activeProgramId: nextActiveId,
      customPrograms: updatedCustom,
      deletedProgramIds: updatedDeleted,
      progress: isDeletingActive ? {} : state.progress,
    };

    saveAppState(nextState);
    try {
      localStorage.setItem('fitplan_custom_programs_v1', JSON.stringify(updatedCustom));
    } catch (e) {
      console.error(e);
    }
    setState(nextState);

    if (isDeletingActive) {
      setDays(DEFAULT_WORKOUT_DAYS);
      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(DEFAULT_WORKOUT_DAYS));
      } catch (e) {
        console.error(e);
      }
      const todayId = getTodayDayId();
      setSelectedDayId(DEFAULT_WORKOUT_DAYS.find((d) => d.id === todayId)?.id || 'monday');
    }

    sound.playTick();
  };

  const handleRestoreDefaultPrograms = () => {
    const nextState: AppState = {
      ...state,
      deletedProgramIds: [],
    };
    saveAppState(nextState);
    setState(nextState);
    sound.playWorkoutFinish();
  };

  const handleUpdateExerciseVideos = (
    exerciseId: string,
    updatedVideos: ExerciseVideoSource[],
    activeVideoUrl?: string
  ) => {
    setDays((prevDays) => {
      const updated = prevDays.map((d) => ({
        ...d,
        exercises: d.exercises.map((ex) => {
          if (ex.id === exerciseId) {
            return {
              ...ex,
              videos: updatedVideos,
              videoUrl: activeVideoUrl !== undefined ? activeVideoUrl : ex.videoUrl,
            };
          }
          return ex;
        }),
      }));

      try {
        localStorage.setItem('fitplan_custom_days_v1', JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save updated days to localStorage:', e);
      }

      return updated;
    });

    setSelectedVideoExercise((prev) => {
      if (!prev || prev.id !== exerciseId) return prev;
      return {
        ...prev,
        videos: updatedVideos,
        videoUrl: activeVideoUrl !== undefined ? activeVideoUrl : prev.videoUrl,
      };
    });

    setState((prevState) => {
      const applyVideoUpdate = (daysList: WorkoutDay[]) =>
        daysList.map((d) => ({
          ...d,
          exercises: d.exercises.map((ex) => {
            if (ex.id === exerciseId) {
              return {
                ...ex,
                videos: updatedVideos,
                videoUrl: activeVideoUrl !== undefined ? activeVideoUrl : ex.videoUrl,
              };
            }
            return ex;
          }),
        }));

      const existing = prevState.customPrograms || [];
      const idx = existing.findIndex((p) => p.id === prevState.activeProgramId);
      let updatedCustom: WorkoutProgram[];
      if (idx >= 0) {
        updatedCustom = existing.map((prog, i) =>
          i === idx ? { ...prog, days: applyVideoUpdate(prog.days) } : prog
        );
      } else {
        const builtIn = WORKOUT_PROGRAMS.find((p) => p.id === prevState.activeProgramId);
        updatedCustom = builtIn
          ? [...existing, { ...builtIn, days: applyVideoUpdate(builtIn.days) }]
          : existing;
      }
      return { ...prevState, customPrograms: updatedCustom };
    });
  };

  return (
    <div
      className={`min-h-screen relative text-slate-900 dark:text-slate-100 flex flex-col font-sans transition-colors duration-200 w-full max-w-full overflow-x-hidden ${
        state.appBgImage ? 'bg-slate-950/10' : 'bg-slate-50 dark:bg-slate-950'
      }`}
    >
      {state.appBgImage && (
        <div className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden">
          <img
            src={state.appBgImage}
            alt=""
            aria-hidden="true"
            className="w-full h-full object-cover object-center"
          />
          <div
            className={`absolute inset-0 transition-opacity duration-200 ${
              state.darkMode ? 'bg-slate-950' : 'bg-white'
            }`}
            style={{
              opacity: typeof state.appBgDim === 'number' ? state.appBgDim : 0.55,
            }}
          />
        </div>
      )}

      {/* Header */}
      <Header
        activePage={activeView}
        onOpenWorkoutPage={() => {
          setActiveView('workout');
          suppressScrollGuardUntilRef.current = Date.now() + 700;
          setIsScrolledDown(false);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenStatisticsPage={openStatistics}
        onOpenSettingsPage={() => openSettings('reminders')}
        onOpenPrograms={() => setIsProgramsOpen(true)}
        onOpenProfilesModal={() => setIsProfilesModalOpen(true)}
        onOpenShare={() => handleOpenShareForProgram(currentProgram.id)}
        onStartActiveWorkout={handleStartWorkoutSession}
        menuStyle={menuStyle}
        canStartWorkout={!currentDay.isRestDay && currentDay.exercises.length > 0}
        overallPercent={stats.overallPercent}
      />

      {/* Android / Samsung Blocking System Setting Direct Redirect Alert */}
      {nativeBlockingIssueToast && isNativeAndroidWorkoutSupported() && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[76] w-[calc(100%-1rem)] max-w-md rounded-2xl border border-rose-500/40 bg-slate-950/95 text-white shadow-2xl p-3.5 space-y-2.5 animate-in fade-in">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[11px] font-black uppercase tracking-wider text-rose-400">
                {nativeBlockingIssueToast.severity === 'critical'
                  ? 'სისტემური პარამეტრი გათიშულია'
                  : 'Samsung / Android შეზღუდვა'}
              </div>
              <div className="text-sm font-black text-white leading-snug mt-0.5">
                {nativeBlockingIssueToast.title}
              </div>
              <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                {nativeBlockingIssueToast.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNativeBlockingIssueToast(null)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
              aria-label="დახურვა"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                void openNativeSpecificSetting(nativeBlockingIssueToast.settingTarget);
              }}
              className="flex-1 min-h-[42px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center justify-center gap-1.5 shadow-sm"
            >
              <span>
                {nativeBlockingIssueToast.settingTarget === 'request_runtime'
                  ? 'ნებართვის მოთხოვნა →'
                  : nativeBlockingIssueToast.settingTarget === 'app_details'
                    ? 'App Info გახსნა (⋮) →'
                    : 'პირდაპირ გადასვლა და ჩართვა →'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setNativeBlockingIssueToast(null);
                openSettings('reminders');
              }}
              className="min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold shrink-0"
            >
              შემოწმება
            </button>
          </div>
        </div>
      )}

      {/* Scheduled Daily Workout / Rest-Day Reminder Window (Main App Style) */}
      {reminderToast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[75] w-[calc(100%-1rem)] max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-900 dark:text-white shadow-xl shadow-slate-900/15 dark:shadow-black/60 overflow-hidden animate-in slide-in-from-bottom-4 duration-200"
        >
          <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                reminderToast.isRestDay
                  ? 'bg-amber-500'
                  : todayDayStat.percent === 100
                  ? 'bg-emerald-500'
                  : 'bg-orange-500'
              }`}
              style={{
                width: reminderToast.isRestDay
                  ? '100%'
                  : `${Math.max(8, todayDayStat.percent)}%`,
              }}
            />
          </div>

          <div className="p-3.5 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/12 border border-orange-500/25 flex items-center justify-center text-orange-600 dark:text-orange-400 shrink-0">
                {reminderToast.isRestDay ? (
                  <MoonStar className="w-5 h-5" />
                ) : (
                  <BellRing className="w-5 h-5" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5 flex-wrap">
                  <span>დღევანდელი შეხსენება</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{reminderSettings.time}</span>
                </div>
                <div className="text-sm font-black text-slate-900 dark:text-white leading-snug mt-0.5 truncate">
                  {reminderToast.title}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-snug">
                  {reminderToast.body}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReminderToast(null)}
                className="min-w-[40px] min-h-[40px] -mt-1 -mr-1 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center shrink-0 transition-colors"
                aria-label="შეხსენების დახურვა"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-2">
              {!reminderToast.isRestDay && todayWorkoutDay.exercises.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setReminderToast(null);
                    launchWorkoutSessionForDay(todayDayId, false);
                  }}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm active:scale-[0.98] transition-all whitespace-nowrap"
                >
                  <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                  <span>ვარჯიშის დაწყება</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setReminderToast(null);
                    setSelectedDayId(todayDayId);
                    setActiveView('workout');
                  }}
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-sm transition-all"
                >
                  <span>დღის გეგმის ნახვა</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setReminderToast(null);
                  openSettings('reminders');
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors shrink-0"
                title="შეხსენების პარამეტრები"
                aria-label="შეხსენების პარამეტრები"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {splitNotice && (
        <div className="relative z-10 max-w-4xl w-full mx-auto px-3 sm:px-6 pt-3">
          <div className="flex items-center justify-between gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold shadow-sm">
            <span>{splitNotice}</span>
            <button
              type="button"
              onClick={() => setSplitNotice(null)}
              className="text-emerald-600 dark:text-emerald-400 hover:opacity-75 text-xs font-black px-1.5"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {pendingDriveZipId && (
        <div className="relative z-10 max-w-4xl w-full mx-auto px-3 sm:px-6 pt-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 rounded-xl bg-indigo-500/15 border border-indigo-500/35 text-indigo-800 dark:text-indigo-200 text-xs font-bold shadow-sm">
            <span>☁️ გაზიარებულია სპლიტის ZIP ფაილი Google Drive-ზე (ვიდეოებიანად). გსურს ჩამოტვირთვა და ჩასმა?</span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isImportingPendingDriveZip}
                onClick={handleConfirmImportPendingDriveZip}
                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold disabled:opacity-60"
              >
                {isImportingPendingDriveZip ? 'იტვირთება...' : 'Drive-იდან ჩასმა'}
              </button>
              <button
                type="button"
                onClick={() => setPendingDriveZipId(null)}
                className="px-2 py-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 text-xs"
              >
                გაუქმება
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area: Settings Page OR Statistics Page OR Clean Workout Front */}
      {activeView === 'settings' ? (
        <main className="relative z-10 flex-1 w-full overflow-x-hidden pb-16">
          <SettingsPage
            initialTab={settingsInitialTab}
            onBackToWorkout={() => setActiveView('workout')}
            state={state}
            days={days}
            selectedDayId={selectedDayId}
            onSelectDay={setSelectedDayId}
            currentProgram={currentProgram}
            allPrograms={allPrograms}
            todayHabits={currentHabits}
            onUpdateHabits={handleUpdateDailyHabits}
            onSaveProfile={handleSaveProfile}
            currentTheme={theme}
            onSelectTheme={(t) => setTheme(t)}
            systemPrimaryHex={systemPalette.primary}
            systemAccentHex={systemPalette.accent}
            currentMenuStyle={menuStyle}
            onSelectMenuStyle={(s) => setMenuStyle(s)}
            currentFontFamily={fontFamily}
            onSelectFontFamily={(f) => setFontFamily(f)}
            onToggleDarkMode={(next) => setState((p) => ({ ...p, darkMode: next }))}
            onToggleSound={(next) => setState((p) => ({ ...p, soundEnabled: next }))}
            onChangeRestTimer={(sec) =>
              setState((p) => ({ ...p, restTimerSeconds: sec }))
            }
            onToggleActiveProgramBar={(val) =>
              setState((p) => ({ ...p, showActiveProgramBar: val }))
            }
            onToggleDailyHabitsBar={(val) =>
              setState((p) => ({ ...p, showDailyHabitsBar: val }))
            }
            onToggleDaySelectorBar={(val) =>
              setState((p) => ({ ...p, showDaySelectorBar: val }))
            }
            onToggleCoach={(val) => setState((p) => ({ ...p, coachEnabled: val }))}
            onUnlockSecretAssistants={handleUnlockSecretAssistants}
            onLockSecretAssistants={handleLockSecretAssistants}
            onChangeCoachAssistantId={handleSelectCoachAssistantId}
            onChangeCoachAssistantName={handleChangeCoachAssistantName}
            onChangeCoachCustomName={(coachCustomName) =>
              handleChangeCoachAssistantName('custom', coachCustomName)
            }
            onChangeCoachCustomAvatarImage={(coachCustomAvatarImage) =>
              setState((p) => ({ ...p, coachCustomAvatarImage }))
            }
            onDeleteCustomAssistant={() =>
              setState((p) => ({
                ...p,
                coachAssistantId: 'zhora',
                coachCustomName: undefined,
                coachCustomAvatarImage: undefined,
                coachAssistantNames: p.coachAssistantNames
                  ? { ...p.coachAssistantNames, custom: undefined }
                  : undefined,
              }))
            }
            onChangeCoachScale={(nextScale) =>
              setState((p) => ({ ...p, coachScale: clampCoachScale(nextScale) }))
            }
            onChangeCoachFrameShape={(coachFrameShape) =>
              setState((p) => ({ ...p, coachFrameShape }))
            }
            onChangeCoachRingStyle={(coachRingStyle) =>
              setState((p) => ({ ...p, coachRingStyle }))
            }
            onChangeCoachRingColor={(coachRingColor) =>
              setState((p) => ({ ...p, coachRingColor }))
            }
            onChangeCoachBgStyle={(coachBgStyle) =>
              setState((p) => ({ ...p, coachBgStyle }))
            }
            onChangeCoachBgColor={(coachBgColor) =>
              setState((p) => ({ ...p, coachBgColor }))
            }
            onChangeCoachBgImage={(coachBgImage) =>
              setState((p) => ({ ...p, coachBgImage }))
            }
            onChangeCoachEasyMove={(coachEasyMove) =>
              setState((p) => ({ ...p, coachEasyMove }))
            }
            onChangeCoachMediumMove={(coachMediumMove) =>
              setState((p) => ({ ...p, coachMediumMove }))
            }
            onChangeCoachHardMove={(coachHardMove) =>
              setState((p) => ({ ...p, coachHardMove }))
            }
            onToggleCoachIdleWorkout={(coachIdleWorkoutEnabled) =>
              setState((p) => ({ ...p, coachIdleWorkoutEnabled }))
            }
            onResetCoachPosition={() =>
              setState((p) => ({ ...p, coachPosition: undefined }))
            }
            onChangeAppBgImage={(appBgImage) =>
              setState((p) => ({ ...p, appBgImage }))
            }
            onChangeAppBgDim={(appBgDim) =>
              setState((p) => ({ ...p, appBgDim }))
            }
            onToggleSlogans={(val) => handleToggleSlogans(val)}
            onChangeSloganTextSize={(sloganTextSize) =>
              setState((p) => ({ ...p, sloganTextSize }))
            }
            customSlogansText={customSlogansText}
            onChangeCustomSlogansText={setCustomSlogansText}
            sharedSlogansCount={sharedSlogans.length}
            isCloudAdmin={isCloudAdmin}
            authUserEmail={authUser?.email || null}
            isSyncingSlogans={isSyncingSlogans}
            slogansSyncMessage={slogansSyncMessage}
            onSignInForSlogans={handleSignInForSlogans}
            onSaveSlogansToCloud={handleSaveSlogansToCloud}
            onSelectProgram={handleSelectProgram}
            onOpenProgramsModal={() => setIsProgramsOpen(true)}
            onOpenCreateProgram={() => setIsCreateProgramOpen(true)}
            onEditProgram={handleOpenEditProgram}
            onDeleteProgram={handleDeleteProgram}
            onResetSplitToOriginal={handleResetSplitToOriginal}
            onSaveDay={handleSaveDay}
            onMoveOrCopyDay={(src, tgt, mode) => {
              executeAIActions([
                {
                  type: 'copy_or_move_day_workout',
                  args: { sourceDayId: src, targetDayId: tgt, mode },
                },
              ]);
            }}
            onSaveExerciseInDay={(dayId, updatedEx) => handleSaveExercise(updatedEx, dayId)}
            onDeleteExerciseInDay={handleDeleteExercise}
            onReorderExerciseInDay={handleReorderExercisesInDay}
            onOpenAddExerciseForDay={(dayId) => {
              setSelectedDayId(dayId);
              setIsAddExerciseOpen(true);
            }}
            onOpenFitPassForDay={(dayId) => {
              setSelectedDayId(dayId);
              setIsFitPassOpen(true);
            }}
            onOpenEditExerciseModal={(dayId, ex) => {
              setSelectedDayId(dayId);
              handleOpenEditExercise(ex);
            }}
            onResetWeekPrompt={() => setIsResetConfirmOpen(true)}
            onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
            onOpenLocalSync={() => setIsLocalSyncOpen(true)}
            onOpenDriveImport={() => setIsDriveModalOpen(true)}
            onOpenWeekOverview={() => setIsWeekOverviewOpen(true)}
            onOpenShare={() => handleOpenShareForProgram(currentProgram.id)}
            onOpenApkShare={() => handleOpenShareForProgram(currentProgram.id, 'apk')}
            onExportJson={() => exportDataAsJson(state, days)}
            onOpenInstall={() => setIsInstallModalOpen(true)}
            reminderSettings={reminderSettings}
            onChangeReminderSettings={(nextReminders) =>
              setState((p) => ({ ...p, reminderSettings: nextReminders }))
            }
            notificationPermission={notificationPermission}
            onRequestNotificationPermission={handleRequestNotifPermission}
            onTriggerTestReminder={() => triggerTodayReminderNotice(false)}
            nativeDiagnostics={nativeDiagnostics}
            onRefreshNativeDiagnostics={refreshNativeDiagnostics}
            savedProfiles={state.savedProfiles || []}
            activeSavedProfileId={state.activeSavedProfileId}
            incomingSharedProfiles={incomingSharedProfiles}
            authUser={authUser}
            currentProfileSummary={currentProfileSummary}
            onSaveNewProfile={handleSaveNewProfile}
            onUpdateSavedProfile={handleUpdateSavedProfile}
            onApplySavedProfile={(p) => handleApplySavedProfile(p)}
            onRenameSavedProfile={handleRenameSavedProfile}
            onDeleteSavedProfile={handleDeleteSavedProfile}
            onSelectIncomingProfileForImport={handleSelectIncomingProfileForImport}
            onImportProfileFile={handleImportProfileFile}
            onShareProfile={(profileId) => handleOpenShareForProfile(profileId)}
          />
        </main>
      ) : activeView === 'statistics' ? (
        <main className="relative z-10 flex-1 w-full overflow-x-hidden pb-16">
          <StatisticsPage
            currentSnapshot={currentWeekSnapshot}
            archives={state.weeklyArchives || []}
            legacyHistory={state.history}
            days={days}
            programId={currentProgram.id}
            programTitle={currentProgram.title}
            recommendations={weightRecommendations}
            insights={planInsights}
            exercisePRs={exercisePRs}
            onApplyWeightRecommendation={handleApplyWeightRecommendation}
            onApplyAllWeightRecommendations={handleApplyAllWeightRecommendations}
            onSaveCurrentWeekSnapshot={handleSaveCurrentWeekSnapshot}
            onSaveArchiveForWeek={handleSaveArchiveForWeek}
            onDeleteArchive={handleDeleteArchive}
            onSelectDayAndGo={(dayId) => {
              setSelectedDayId(dayId);
              setActiveView('workout');
            }}
            onBackToWorkout={() => setActiveView('workout')}
            onOpenZhoraStatsChat={() => {
              setAiInitialPrompt('გააანალიზე ჩემი სტატისტიკა და ისტორია, შემომთავაზე წონების გაზრდა და შემიმოწმე გეგმა.');
              setIsAIAssistantOpen(true);
            }}
            coachFrameShape={state.coachFrameShape}
            coachRingStyle={state.coachRingStyle}
            coachRingColor={state.coachRingColor}
            coachBgStyle={state.coachBgStyle}
            coachBgColor={state.coachBgColor}
            coachBgImage={state.coachBgImage}
          />
        </main>
      ) : (
        <main className="relative z-10 flex-1 max-w-4xl w-full mx-auto px-2.5 sm:px-6 py-2.5 sm:py-5 space-y-2.5 sm:space-y-4 overflow-x-hidden pb-20">
          {/* Optional Active Program Bar (Hidden on front by default; enabled from Settings) */}
          {state.showActiveProgramBar === true && (
            <div className="flex items-center justify-between p-2 sm:p-3 px-3 sm:px-4 rounded-xl bg-orange-500/10 dark:bg-orange-950/30 border border-orange-500/20 text-xs w-full max-w-full gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
                <span className="font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1 truncate min-w-0">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{currentProgram.title}</span>
                </span>
                <button
                  type="button"
                  onClick={() => handleOpenEditProgram(currentProgram)}
                  className="p-1 rounded-md text-slate-400 hover:text-orange-500 hover:bg-orange-500/10 transition-colors shrink-0"
                  title="კოლექციის სახელწოდების შეცვლა"
                  aria-label={`რედაქტირება: ${currentProgram.title}`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleOpenShareForProgram(currentProgram.id)}
                  className="text-orange-600 dark:text-orange-400 hover:text-orange-500 font-bold flex items-center gap-1 py-1 px-2 rounded-lg bg-orange-500/10"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">გაზიარება</span>
                </button>
                <button
                  onClick={() => setIsLocalSyncOpen(true)}
                  className="text-orange-600 dark:text-orange-400 hover:text-orange-500 font-bold flex items-center gap-1 py-1 px-2 rounded-lg bg-orange-500/10"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ვიდეოები</span>
                </button>
                <button
                  onClick={() => setIsProgramsOpen(true)}
                  className="text-orange-600 dark:text-orange-400 hover:text-orange-500 font-bold flex items-center gap-0.5 py-1 px-1.5 rounded-lg"
                >
                  <span className="hidden sm:inline">კოლექციები</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Day Scroller / Tab Navigation */}
          {state.showDaySelectorBar !== false && (
            <section aria-label="კვირის დღეები" className="w-full max-w-full">
              <DaySelector
                days={days}
                selectedDayId={selectedDayId}
                onSelectDay={setSelectedDayId}
                todayDayId={todayDayId}
                perDayStats={stats.perDay}
              />
            </section>
          )}

          {/* Daily Split Workout / Rest-Day On-Screen Reminder Card (Main App Style) */}
          {reminderSettings.enabled &&
            reminderSettings.showOnScreenBanner &&
            reminderSettings.days.includes(todayDayId) &&
            (!todayWorkoutDay.isRestDay || reminderSettings.includeRestDays) &&
            dismissedReminderDate !== todayLocalIso && (
              <section
                aria-label="დღევანდელი შეხსენება"
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden"
              >
                <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      todayReminderSummary.isRestDay
                        ? 'bg-amber-500'
                        : todayDayStat.percent === 100
                        ? 'bg-emerald-500'
                        : 'bg-orange-500'
                    }`}
                    style={{
                      width: todayReminderSummary.isRestDay
                        ? '100%'
                        : `${Math.max(4, todayDayStat.percent)}%`,
                    }}
                  />
                </div>

                <div className="p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-orange-500/12 border border-orange-500/25 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                      {todayReminderSummary.isRestDay ? (
                        <MoonStar className="w-5 h-5" />
                      ) : (
                        <Bell className="w-5 h-5" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5 flex-wrap">
                        <span>დღევანდელი შეხსენება</span>
                        <span aria-hidden="true">·</span>
                        <span>{todayWorkoutDay.name}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{reminderSettings.time}</span>
                      </div>

                      <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate mt-0.5">
                        {todayReminderSummary.isRestDay
                          ? `დასვენების დღე — ${todayWorkoutDay.title}`
                          : todayWorkoutDay.title}
                      </h2>

                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {todayReminderSummary.isRestDay
                          ? 'აღდგენისა და ენერგიის დაგროვების დღე'
                          : `${todayDayStat.completed}/${todayDayStat.total} ვარჯიში შესრულებულია${
                              todayReminderSummary.muscleSummary
                                ? ` · ${todayReminderSummary.muscleSummary}`
                                : ''
                            }`}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap">
                    {!todayReminderSummary.isRestDay && todayWorkoutDay.exercises.length > 0 && (
                      <button
                        type="button"
                        onClick={() => launchWorkoutSessionForDay(todayDayId, false)}
                        className="flex-1 sm:flex-initial min-h-[40px] sm:min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition-all whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>
                          {isWorkoutSessionRunning && liveWorkoutDay.id === todayDayId
                            ? 'გაგრძელება'
                            : 'ვარჯიშის დაწყება'}
                        </span>
                      </button>
                    )}

                    {selectedDayId !== todayDayId && (
                      <button
                        type="button"
                        onClick={() => setSelectedDayId(todayDayId)}
                        className="min-h-[40px] sm:min-h-[44px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold whitespace-nowrap transition-colors"
                      >
                        დღის ნახვა
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => openSettings('reminders')}
                      className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-orange-500 flex items-center justify-center transition-colors"
                      title="შეხსენების პარამეტრები"
                      aria-label="შეხსენების პარამეტრები"
                    >
                      <SlidersHorizontal className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDismissedReminderDate(todayLocalIso);
                        try {
                          localStorage.setItem('fitplan_dismissed_reminder_date', todayLocalIso);
                        } catch {
                          // ignore
                        }
                      }}
                      className="min-w-[40px] min-h-[40px] sm:min-w-[44px] sm:min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center transition-colors"
                      title="დღეს დამალვა"
                      aria-label="დამალვა"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </section>
            )}

          {/* Selected Day Hero Card */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-3 sm:p-5 shadow-sm w-full max-w-full overflow-hidden">
            <div className="flex flex-col gap-2.5 sm:gap-3">
              <div className="min-w-0">
                {/* Top Meta + Edit Button on same line (no empty pencil row) */}
                <div className="flex items-center justify-between gap-2 mb-1">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] sm:text-xs font-semibold px-2 py-0.5 rounded bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                      {currentDay.name}
                    </span>
                    {selectedDayId === todayDayId && (
                      <span className="text-[11px] sm:text-xs font-bold text-orange-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3" /> დღეს
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleOpenEditDay(currentDay)}
                    className="p-1.5 -mr-1 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-orange-500/10 transition-colors shrink-0"
                    title="დღის სახელისა და ფოკუსის შეცვლა"
                    aria-label="დღის სახელის შეცვლა"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>

                <h1 className="text-lg sm:text-2xl font-black tracking-tight text-slate-900 dark:text-white leading-snug break-words">
                  {currentDay.name} — {currentDay.title}
                </h1>
              </div>

              {/* Quick Action Buttons: single clean row with zero awkward wrap */}
              <div className="flex items-center gap-1.5 sm:gap-2 w-full">
                {!currentDay.isRestDay ? (
                  <>
                    <button
                      onClick={() => handleStartRestTimer(state.restTimerSeconds || 60)}
                      className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0"
                    >
                      <Timer className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 shrink-0" />
                      <span>ტაიმერი</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenShareForProgram(currentProgram.id)}
                      className="h-9 sm:h-10 px-2.5 sm:px-3.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors shrink-0"
                    >
                      <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500 shrink-0" />
                      <span>გაზიარება</span>
                    </button>

                    <button
                      onClick={handleStartWorkoutSession}
                      className="flex-1 sm:flex-initial h-9 sm:h-10 px-3 sm:px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/25 active:scale-95 transition-all whitespace-nowrap min-w-0"
                    >
                      <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                      <span className="truncate">
                        {isWorkoutSessionRunning ? 'ვარჯიშის გაშლა' : 'ვარჯიშის დაწყება'}
                      </span>
                    </button>

                    {isWorkoutSessionRunning && (
                      <button
                        type="button"
                        onClick={handleEndWorkoutSession}
                        className="h-9 sm:h-10 px-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-500 font-bold text-xs flex items-center justify-center shrink-0 transition-colors"
                        title="გარე ეკრანის / შეტყობინების სესიის გათიშვა"
                        aria-label="სესიის გათიშვა"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleOpenShareForProgram(currentProgram.id)}
                    className="h-9 sm:h-10 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold text-xs flex items-center gap-1.5 transition-colors shrink-0"
                  >
                    <Share2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-orange-500" />
                    <span>სპლიტის გაზიარება</span>
                  </button>
                )}
              </div>
            </div>

            {!currentDay.isRestDay && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span className="font-medium">
                    {currentDayStat.completed} / {currentDayStat.total} შესრულებულია
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-slate-200 tabular-nums">
                    {currentDayStat.percent}%
                  </span>
                </div>

                <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#51cf66] h-full transition-all duration-500 ease-out"
                    style={{ width: `${currentDayStat.percent}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Optional Daily Habits Tracker (Hidden on front by default; edited inside Settings) */}
          {state.showDailyHabitsBar === true && (
            <section aria-label="დღის აქტივობა და ჩვევები">
              <DailyHabitsTracker
                dateKey={todayDateKey}
                habits={currentHabits}
                onUpdateHabits={handleUpdateDailyHabits}
              />
            </section>
          )}

          {/* Active Workout Exercises Checklist */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between px-0.5 gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                  {currentDay.isRestDay ? 'დღის სტატუსი' : 'სავარჯიშო ჩექლისტი'}
                </h2>
                {!currentDay.isRestDay && currentDay.exercises.length > 1 && (
                  <span className="hidden sm:inline text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
                    (გადაათრიეთ რიგითობისთვის)
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => setIsFitPassOpen(true)}
                  className="h-8 text-xs text-cyan-600 dark:text-cyan-400 hover:text-cyan-500 font-bold flex items-center gap-1 px-2.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 transition-colors border border-cyan-500/30 whitespace-nowrap"
                  title="FitPass აქტივობის დამატება"
                >
                  <Waves className="w-3.5 h-3.5 shrink-0" />
                  <span>+ FitPass</span>
                </button>

                <button
                  onClick={() => setIsAddExerciseOpen(true)}
                  className="h-8 text-xs text-orange-600 dark:text-orange-400 hover:text-orange-500 font-bold flex items-center gap-1 px-2.5 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 transition-colors border border-orange-500/25 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>ვარჯიში</span>
                </button>
              </div>
            </div>

            {currentDay.isRestDay && currentDay.exercises.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 text-amber-500 mx-auto flex items-center justify-center">
                  <MoonStar className="w-8 h-8" />
                </div>
                <div className="max-w-md mx-auto">
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                    დღეს დასვენებისა და აღდგენის დღეა
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    კუნთები იზრდება და ძლიერდება დასვენების დროს. დალიეთ საკმარისი წყალი, კარგად გამოიძინეთ და მოემზადეთ შემდეგი ვარჯიშისთვის.
                  </p>
                </div>

                <div className="inline-flex items-center gap-4 text-xs text-slate-400 font-medium pt-2">
                  <span className="flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4 text-rose-500" /> კარგი ძილი (7-9სთ)
                  </span>
                  <span className="flex items-center gap-1.5">
                    <Coffee className="w-4 h-4 text-amber-500" /> აქტიური დასვენება
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {currentDay.exercises.map((exercise, idx) => {
                  const key = `${selectedDayId}_${exercise.id}`;
                  const prog = state.progress[key];

                  return (
                    <ExerciseCard
                      key={exercise.id}
                      exercise={exercise}
                      dayId={selectedDayId}
                      progress={prog}
                      onToggleExercise={handleToggleExercise}
                      onUpdateSet={handleUpdateSet}
                      onApplyWeightToAllSets={handleApplyWeightToAllSets}
                      cardRef={exerciseDrag.registerItemRef(idx)}
                      onDragHandlePointerDown={
                        currentDay.exercises.length > 1
                          ? exerciseDrag.handlePointerDown(idx)
                          : undefined
                      }
                      isDraggingCard={exerciseDrag.isDragging && exerciseDrag.dragIndex === idx}
                      isDropTarget={
                        exerciseDrag.isDragging &&
                        exerciseDrag.hoverIndex === idx &&
                        exerciseDrag.dragIndex !== idx
                      }
                      onOpenVideo={handleOpenVideo}
                      onStartRestTimer={handleStartRestTimer}
                      onStartCardioTimer={handleStartCardioTimer}
                      onDeleteExercise={(exId) => handleDeleteExercise(selectedDayId, exId)}
                      onEditExercise={handleOpenEditExercise}
                      onSelectExercise={(ex) => setSelectedCoachExercise(ex)}
                      isSelectedForCoach={selectedCoachExercise?.id === exercise.id}
                    />
                  );
                })}
              </div>
            )}
          </section>
        </main>
      )}

      {/* MODALS */}
      {/* Program Selector Modal */}
      <ProgramSelectorModal
        activeProgramId={state.activeProgramId}
        activeDays={days}
        allPrograms={allPrograms}
        isOpen={isProgramsOpen}
        onClose={() => setIsProgramsOpen(false)}
        onSelectProgram={handleSelectProgram}
        onOpenCreateProgram={() => setIsCreateProgramOpen(true)}
        onDeleteProgram={handleDeleteProgram}
        onEditProgram={handleOpenEditProgram}
        onShareProgram={(prog, tab) => handleOpenShareForProgram(prog.id, tab || 'link')}
        incomingSharedSplits={incomingSharedSplits}
        onImportSharedSplit={handleImportSharedSplit}
        onImportZipSplit={handleImportZipSplit}
        onRestoreDefaultPrograms={handleRestoreDefaultPrograms}
        onResetSplitToOriginal={handleResetSplitToOriginal}
        hasDeletedPrograms={(state.deletedProgramIds || []).length > 0}
        onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
      />

      {/* Edit Exercise Modal */}
      <EditExerciseModal
        exercise={editingExercise}
        isOpen={isEditExerciseOpen}
        onClose={() => setIsEditExerciseOpen(false)}
        onSave={handleSaveExercise}
      />

      {/* Edit Day Modal */}
      <EditDayModal
        day={editingDay}
        isOpen={isEditDayOpen}
        onClose={() => setIsEditDayOpen(false)}
        onSave={handleSaveDay}
      />

      {/* Edit Program Modal */}
      <EditProgramModal
        program={editingProgram}
        isOpen={isEditProgramOpen}
        onClose={() => setIsEditProgramOpen(false)}
        onSave={handleSaveProgram}
      />

      {/* Create Custom Program Modal */}
      <CreateProgramModal
        isOpen={isCreateProgramOpen}
        onClose={() => setIsCreateProgramOpen(false)}
        onSaveProgram={handleSaveCustomProgram}
      />

      {/* Share Modal */}
      <ShareModal
        isOpen={isShareOpen}
        onClose={() => {
          setIsShareOpen(false);
          setShareTargetProgramId(null);
          setShareTargetProfileId(null);
        }}
        shareUrl={shareUrl}
        liveShareUrl={liveShareUrl}
        publicShareUrl={PREVIEW_APP_URL}
        programs={allPrograms}
        initialProgramId={shareTargetProgramId || currentProgram.id}
        initialTab={shareModalInitialTab}
        activeProgramId={state.activeProgramId}
        activeDays={days}
        authUser={authUser}
        ownedSharedSplits={ownedSharedSplits}
        incomingSharedSplits={incomingSharedSplits}
        onImportSharedSplit={handleImportSharedSplit}
        onImportZipSplit={handleImportZipSplit}
        onSignIn={handleSignInForSlogans}
        currentProfileSnapshot={currentProfileSnapshot}
        savedProfiles={state.savedProfiles || []}
        initialProfileId={shareTargetProfileId}
        ownedSharedProfiles={ownedSharedProfiles}
        incomingSharedProfiles={incomingSharedProfiles}
        onSelectIncomingProfile={handleSelectIncomingProfileForImport}
        onImportProfileFile={handleImportProfileFile}
      />

      {/* PWA Home Screen Install Modal (Android & iOS) */}
      <PWAInstallModal
        isOpen={isInstallModalOpen}
        onClose={() => setIsInstallModalOpen(false)}
      />

      {/* Rest Timer Modal */}
      <RestTimerModal
        initialSeconds={restTimerSeconds}
        isOpen={isRestTimerOpen}
        onClose={() => setIsRestTimerOpen(false)}
      />

      {/* Video Technique Modal */}
      {(() => {
        const dayExercises = currentDay?.exercises || [];
        const videoIdx = selectedVideoExercise
          ? dayExercises.findIndex((ex) => ex.id === selectedVideoExercise.id)
          : -1;
        const hasPrev = videoIdx > 0;
        const hasNext = videoIdx >= 0 && videoIdx < dayExercises.length - 1;
        return (
          <VideoModal
            exercise={selectedVideoExercise}
            isOpen={isVideoModalOpen}
            onClose={() => setIsVideoModalOpen(false)}
            onUpdateExerciseVideos={handleUpdateExerciseVideos}
            hasPrevExercise={hasPrev}
            hasNextExercise={hasNext}
            onPrevExercise={
              hasPrev ? () => setSelectedVideoExercise(dayExercises[videoIdx - 1]) : undefined
            }
            onNextExercise={
              hasNext ? () => setSelectedVideoExercise(dayExercises[videoIdx + 1]) : undefined
            }
            exerciseCounterLabel={
              videoIdx >= 0 ? `${videoIdx + 1}/${dayExercises.length}` : undefined
            }
          />
        );
      })()}

      {/* Cardio / Plank Timed Modal */}
      <CardioTimerModal
        exercise={selectedCardioExercise}
        isOpen={isCardioTimerOpen}
        onClose={() => setIsCardioTimerOpen(false)}
        onCompleteExercise={handleToggleExercise}
      />

      {/* Active Workout Runner Mode */}
      <ActiveWorkoutModal
        day={liveWorkoutDay}
        progress={state.progress}
        isOpen={isActiveWorkoutOpen}
        onClose={handleEndWorkoutSession}
        onMinimize={() => {
          setLiveWorkoutCelebrationOpen(false);
          setIsActiveWorkoutOpen(false);
        }}
        onUpdateSet={(exId, setIdx, completed, weightKg, reps) =>
          handleUpdateSet(exId, setIdx, completed, weightKg, reps, liveWorkoutDay.id)
        }
        onApplyWeightToAllSets={(exId, weightKg) =>
          handleApplyWeightToAllSets(exId, weightKg, liveWorkoutDay.id)
        }
        onCompleteExercise={(exId) => handleToggleExercise(exId, liveWorkoutDay.id)}
        onFinishWorkout={() => handleActiveWorkoutFinish(liveWorkoutDay)}
        onUpdateExerciseVideos={handleUpdateExerciseVideos}
        onActiveExerciseChange={(ex) => setActiveModalExercise(ex)}
        currentIdx={liveWorkoutExerciseIdx}
        onChangeCurrentIdx={setLiveWorkoutExerciseIdx}
        restSecondsLeft={liveWorkoutRestLeft}
        isResting={liveWorkoutIsResting}
        onStartRest={(sec) => {
          setLiveWorkoutRestLeft(sec || state.restTimerSeconds || 60);
          setLiveWorkoutIsResting(true);
        }}
        onStopRest={() => {
          setLiveWorkoutIsResting(false);
          setLiveWorkoutRestLeft(0);
        }}
        onAddRestSeconds={(delta) =>
          setLiveWorkoutRestLeft((p) => {
            const next = Math.max(0, p + delta);
            if (next === 0) setLiveWorkoutIsResting(false);
            return next;
          })
        }
        elapsedSeconds={liveWorkoutElapsed}
        notificationPermission={notificationPermission}
        onRequestNotificationPermission={() => {
          void handleRequestNotifPermission();
        }}
        openCelebration={liveWorkoutCelebrationOpen}
      />

      {/* Week Overview Modal */}
      <WeekOverviewModal
        days={days}
        progress={state.progress}
        history={state.history}
        isOpen={isWeekOverviewOpen}
        onClose={() => setIsWeekOverviewOpen(false)}
        onSelectDay={(dayId) => setSelectedDayId(dayId)}
        onResetWeekPrompt={() => {
          setIsWeekOverviewOpen(false);
          setIsResetConfirmOpen(true);
        }}
        onExportData={() => exportDataAsJson(state, days)}
        totalExercises={stats.totalExercises}
        completedExercises={stats.completedExercises}
        overallPercent={stats.overallPercent}
        perDayStats={stats.perDay}
      />

      {/* Add Custom Exercise Modal */}
      <AddExerciseModal
        dayName={currentDay.name}
        isOpen={isAddExerciseOpen}
        onClose={() => setIsAddExerciseOpen(false)}
        onAddExercise={handleAddExercise}
      />

      {/* FitPass Activities Modal */}
      <FitPassModal
        dayName={currentDay.name}
        isOpen={isFitPassOpen}
        onClose={() => setIsFitPassOpen(false)}
        onAddExercise={handleAddExercise}
      />

      {/* AI Split Assistant Modal (ჟორა AI) */}
      <AIAssistantModal
        isOpen={isAIAssistantOpen}
        onClose={() => setIsAIAssistantOpen(false)}
        onAddAndActivateProgram={handleAddAndActivateAIProgram}
        userProfile={state.profile}
        currentExercise={isActiveWorkoutOpen ? activeModalExercise : selectedCoachExercise}
        appContext={aiAppContext}
        onExecuteActions={executeAIActions}
        initialPrompt={aiInitialPrompt}
        onClearInitialPrompt={() => setAiInitialPrompt(null)}
        coachFrameShape={state.coachFrameShape}
        coachRingStyle={state.coachRingStyle}
        coachRingColor={state.coachRingColor}
        coachBgStyle={state.coachBgStyle}
        coachBgColor={state.coachBgColor}
        coachBgImage={state.coachBgImage}
        assistantId={effectiveCoachAssistantId}
        assistantNames={state.coachAssistantNames}
        customAssistantName={state.coachCustomName}
        customAvatarImage={state.coachCustomAvatarImage}
      />

      {/* Quick Coach Menu Modal (opens when tapping Zhora / active assistant) */}
      <CoachMenuModal
        isOpen={isCoachMenuOpen}
        onClose={() => setIsCoachMenuOpen(false)}
        onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
        onOpenFullSettings={() => openSettings('zhora')}
        assistantId={effectiveCoachAssistantId}
        onChangeAssistantId={handleSelectCoachAssistantId}
        secretAssistantsUnlocked={state.coachSecretUnlocked === true}
        onUnlockSecretAssistants={handleUnlockSecretAssistants}
        onLockSecretAssistants={handleLockSecretAssistants}
        assistantNames={state.coachAssistantNames}
        onChangeAssistantName={handleChangeCoachAssistantName}
        customAssistantName={state.coachCustomName || ''}
        onChangeCustomAssistantName={(coachCustomName) =>
          handleChangeCoachAssistantName('custom', coachCustomName)
        }
        customAvatarImage={state.coachCustomAvatarImage}
        onChangeCustomAvatarImage={(coachCustomAvatarImage) =>
          setState((p) => ({ ...p, coachCustomAvatarImage }))
        }
        onDeleteCustomAssistant={() =>
          setState((p) => ({
            ...p,
            coachAssistantId: 'zhora',
            coachCustomName: undefined,
            coachCustomAvatarImage: undefined,
            coachAssistantNames: p.coachAssistantNames
              ? { ...p.coachAssistantNames, custom: undefined }
              : undefined,
          }))
        }
        coachScale={clampCoachScale(state.coachScale)}
        onChangeCoachScale={(nextScale) =>
          setState((p) => ({ ...p, coachScale: clampCoachScale(nextScale) }))
        }
        coachFrameShape={state.coachFrameShape || 'circle'}
        onChangeCoachFrameShape={(coachFrameShape) =>
          setState((p) => ({ ...p, coachFrameShape }))
        }
        coachRingStyle={state.coachRingStyle || 'ember'}
        onChangeCoachRingStyle={(coachRingStyle) =>
          setState((p) => ({ ...p, coachRingStyle }))
        }
        coachRingColor={state.coachRingColor}
        onChangeCoachRingColor={(coachRingColor) =>
          setState((p) => ({ ...p, coachRingColor }))
        }
        coachBgStyle={state.coachBgStyle || 'studio_dark'}
        onChangeCoachBgStyle={(coachBgStyle) =>
          setState((p) => ({ ...p, coachBgStyle }))
        }
        coachBgColor={state.coachBgColor}
        onChangeCoachBgColor={(coachBgColor) =>
          setState((p) => ({ ...p, coachBgColor }))
        }
        coachBgImage={state.coachBgImage}
        onChangeCoachBgImage={(coachBgImage) =>
          setState((p) => ({ ...p, coachBgImage }))
        }
        slogansEnabled={slogansEnabled}
        onToggleSlogans={(val) => handleToggleSlogans(val)}
        idleWorkoutEnabled={state.coachIdleWorkoutEnabled !== false}
        onToggleIdleWorkout={(coachIdleWorkoutEnabled) =>
          setState((p) => ({ ...p, coachIdleWorkoutEnabled }))
        }
        hasCustomPosition={Boolean(state.coachPosition)}
        onResetPosition={() =>
          setState((p) => ({ ...p, coachPosition: undefined }))
        }
        onDisableCoach={() =>
          setState((p) => ({ ...p, coachEnabled: false }))
        }
      />

      {/* User Profile & Biometrics Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        profile={state.profile}
        onSaveProfile={handleSaveProfile}
        onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
      />

      {/* Saved Profiles Switcher, Renamer & Manager Modal */}
      <ProfilesModal
        isOpen={isProfilesModalOpen}
        onClose={() => setIsProfilesModalOpen(false)}
        savedProfiles={state.savedProfiles || []}
        activeSavedProfileId={state.activeSavedProfileId}
        incomingSharedProfiles={incomingSharedProfiles}
        authUser={authUser}
        currentProfileSummary={currentProfileSummary}
        currentProgramTitle={currentProgram.title}
        onSaveNewProfile={handleSaveNewProfile}
        onUpdateActiveProfile={handleUpdateSavedProfile}
        onApplyProfile={(prof) => handleApplySavedProfile(prof)}
        onRenameProfile={handleRenameSavedProfile}
        onDeleteProfile={handleDeleteSavedProfile}
        onSelectIncomingProfile={handleSelectIncomingProfileForImport}
        onImportProfileFile={handleImportProfileFile}
        onShareProfile={(profileId) => handleOpenShareForProfile(profileId)}
        onSignIn={handleSignInForSlogans}
      />

      {/* Shared / Imported Profile Preview, Rename & Save Modal */}
      <ProfileImportModal
        profile={pendingImportProfile?.profile || null}
        sourceLabel={pendingImportProfile?.sourceLabel}
        onClose={() => setPendingImportProfile(null)}
        onConfirm={handleConfirmImportProfile}
      />

      {/* Global Shared Common Weights Datalist */}
      <datalist id="common-weights-datalist">
        {COMMON_WEIGHT_OPTIONS.map((w) => (
          <option key={w} value={w}>
            {w} კგ
          </option>
        ))}
      </datalist>

      {/* Local Folder / Device Video Sync Modal */}
      <LocalFolderSyncModal
        isOpen={isLocalSyncOpen}
        onClose={() => setIsLocalSyncOpen(false)}
        days={days}
        onApplyUpdatedDays={(updated) => setDays(updated)}
      />

      {/* Google Drive Import Modal (Fallback/Alternative) */}
      <GoogleDriveImportModal
        isOpen={isDriveModalOpen}
        onClose={() => setIsDriveModalOpen(false)}
        days={days}
        onApplyUpdatedDays={(updated) => setDays(updated)}
      />

      {/* Reset Week Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/10 text-rose-500 mx-auto flex items-center justify-center mb-3">
              <RotateCcw className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-1.5">
              ახალი კვირის დაწყება?
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
              ეს გაასუფთავებს მიმდინარე კვირის მონიშვნებს, რათა ახალი კვირის ვარჯიშები სუფთა ფურცლიდან დაიწყოთ. მიმდინარე პროგრესი შეინახება ისტორიაში.
            </p>

            <div className="flex gap-2">
              <button
                onClick={() => setIsResetConfirmOpen(false)}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 text-xs font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                გაუქმება
              </button>
              <button
                onClick={handleConfirmResetWeek}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold shadow-md shadow-rose-600/30 transition-all active:scale-95"
              >
                გასუფთავება
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upper-Body Zhora Bust Medallion & Slogans */}
      <AnimatedCoach
        enabled={state.coachEnabled === true}
        reactionTick={coachReactionTick}
        reactionLevel={coachReactionLevel}
        easyMove={state.coachEasyMove || DEFAULT_COACH_MOVES_BY_TIER.easy}
        mediumMove={state.coachMediumMove || DEFAULT_COACH_MOVES_BY_TIER.medium}
        hardMove={state.coachHardMove || DEFAULT_COACH_MOVES_BY_TIER.hard}
        idleWorkoutEnabled={state.coachIdleWorkoutEnabled !== false}
        position={state.coachPosition}
        onPositionChange={(coachPosition) =>
          setState((p) => ({ ...p, coachPosition }))
        }
        activeSlogan={coachSlogan}
        onDismissSlogan={() => setCoachSlogan(null)}
        onOpenCoachMenu={() => setIsCoachMenuOpen(true)}
        onOpenAIAssistant={() => setIsAIAssistantOpen(true)}
        isAIAssistantOpen={isAIAssistantOpen}
        coachScale={clampCoachScale(state.coachScale)}
        onChangeCoachScale={(nextScale) =>
          setState((p) => ({ ...p, coachScale: clampCoachScale(nextScale) }))
        }
        onDisableCoach={() => setState((p) => ({ ...p, coachEnabled: false }))}
        frameShape={state.coachFrameShape || 'circle'}
        ringStyle={state.coachRingStyle}
        ringColor={state.coachRingColor}
        bgStyle={state.coachBgStyle}
        bgColor={state.coachBgColor}
        bgImage={state.coachBgImage}
        sloganTextSize={state.sloganTextSize || 'lg'}
        assistantId={effectiveCoachAssistantId}
        assistantNames={state.coachAssistantNames}
        customAssistantName={state.coachCustomName}
        customAvatarImage={state.coachCustomAvatarImage}
      />

      {/* Full-Screen Random Motivational Slogan Flash on Set Completion */}
      {motivationToast && (
        <div
          key={motivationToast.id}
          onClick={(e) => {
            e.stopPropagation();
            setMotivationToast(null);
          }}
          className="fixed inset-0 z-[90] flex flex-col items-center justify-center p-6 bg-gradient-to-br from-orange-700/95 via-orange-600/95 to-orange-500/95 backdrop-blur-md animate-in fade-in duration-150 cursor-pointer select-none"
          role="status"
          aria-live="polite"
        >
          <div className="max-w-3xl w-full flex flex-col items-center text-center gap-5 animate-in zoom-in-90 duration-200">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-white/20 border border-white/30 flex items-center justify-center shadow-xl">
              <Sparkles className="w-9 h-9 sm:w-11 sm:h-11 text-white" />
            </div>

            <h2 className={`${getSloganTextSizeOption(state.sloganTextSize || 'lg').toastTextClass} font-black text-white tracking-tight leading-tight drop-shadow-lg`}>
              {motivationToast.text}
            </h2>

            <span className="text-xs sm:text-sm font-bold uppercase tracking-widest text-white/85 px-4 py-1.5 rounded-full bg-black/20 border border-white/15">
              სეტი შესრულებულია! • დააჭირეთ გასაქრობად
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
