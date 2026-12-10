import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRightLeft,
  ArrowUp,
  Bell,
  BellRing,
  Bot,
  Calendar,
  Check,
  Clock,
  Cloud,
  Copy,
  Download,
  Database,
  Droplet,
  Dumbbell,
  Edit3,
  ExternalLink,
  Eye,
  Folder,
  Footprints,
  HardDriveDownload,
  Image as ImageIcon,
  Layers,
  Lock,
  LogIn,
  MessageSquarePlus,
  Minus,
  Moon,
  MoonStar,
  MoveRight,
  Palette,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Scaling,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
  Sun,
  Timer,
  Trash2,
  Unlock,
  Upload,
  User as UserIcon,
  UserCheck,
  Volume2,
  VolumeX,
  Waves,
  X,
} from 'lucide-react';
import {
  NativeSystemDiagnostics,
  isNativeAndroidWorkoutSupported,
  openNativeNotificationSettings,
  openNativeSpecificSetting,
} from '../utils/nativeWorkoutNotification';
import { User as FirebaseUser } from 'firebase/auth';
import {
  AppState,
  DailyHabits,
  Exercise,
  SavedAppProfile,
  UserProfile,
  WorkoutDay,
  WorkoutProgram,
  WorkoutReminderSettings,
} from '../types/workout';
import { SharedAppProfile } from '../utils/firebaseProfiles';
import { ProfileSummaryMeta } from '../utils/profileShare';
import { ProfilesPanel } from './ProfilesPanel';
import {
  COACH_BG_COLOR_PALETTE,
  COACH_BG_OPTIONS,
  COACH_FRAME_COLOR_PALETTE,
  COACH_FRAME_OPTIONS,
  COACH_MOVE_OPTIONS,
  COACH_RING_OPTIONS,
  COACH_SIZE_OPTIONS,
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
  SLOGAN_TEXT_SIZE_OPTIONS,
  SloganTextSizeId,
  THEME_OPTIONS,
  ThemeId,
  clampCoachScale,
  getCoachAssistantDisplayName,
  getCoachAssistantOption,
  getCoachFrameOption,
  getCoachMoveOption,
  getSloganTextSizeOption,
} from '../types/theme';
import {
  calculateProfileMetrics,
  DEFAULT_USER_PROFILE,
} from '../utils/profileCalculator';
import { parseSlogansFromText } from '../data/motivationSlogans';
import { ZhoraAvatarBadge } from './AnimatedCoach';
import { WORKOUT_PROGRAMS } from '../data/programs';
import { processUploadedImageFile } from '../utils/imageUpload';
import { sound } from '../utils/audio';
import { DEFAULT_REMINDER_SETTINGS } from '../utils/storage';
import { NotificationPermissionState } from '../utils/notifications';
import {
  APP_BUILD_ID,
  APP_BUILD_TIME,
  APP_VERSION,
  VersionCheckResult,
  checkServerVersion,
  forceUpdateAndReload,
  formatBuildDateTime,
} from '../utils/appVersion';
import {
  getVisibleCoachAssistants,
  resolveAccessibleAssistantId,
  verifyAssistantUnlockPassword,
} from '../utils/assistantAccess';

export type SettingsTabId = 'reminders' | 'workouts' | 'appearance' | 'zhora' | 'profile' | 'data';

interface SettingsSearchItem {
  id: string;
  tab: SettingsTabId;
  tabLabel: string;
  sectionId: string;
  title: string;
  keywords: string;
}

const SETTINGS_SEARCH_INDEX: SettingsSearchItem[] = [
  {
    id: 'notif_live',
    tab: 'reminders',
    tabLabel: 'შეხსენება & ეკრანი',
    sectionId: 'sec-reminders-main',
    title: 'გარე ეკრანის ჩექლისტი & Samsung/Android სისტემური შემოწმება',
    keywords: 'შეტყობინება notification გარე ეკრანი lock screen ჩამოსაშლელი ნებართვა ჩექლისტი ტესტი დაფა samsung ბატარეა არხი dnd',
  },
  {
    id: 'reminder_time',
    tab: 'reminders',
    tabLabel: 'შეხსენება & ეკრანი',
    sectionId: 'sec-reminders-main',
    title: 'დღის შეხსენების დრო & კვირის დღეები',
    keywords: 'დრო საათი შეხსენება დღეები დასვენება სპლიტი',
  },
  {
    id: 'programs',
    tab: 'workouts',
    tabLabel: 'ვარჯიშები & გეგმა',
    sectionId: 'sec-workouts-program',
    title: 'აქტიური პროგრამა (სპლიტი) & კვირის განულება',
    keywords: 'პროგრამა სპლიტი შეცვლა წაშლა შექმნა კვირა განულება',
  },
  {
    id: 'days_editor',
    tab: 'workouts',
    tabLabel: 'ვარჯიშები & გეგმა',
    sectionId: 'sec-workouts-days',
    title: 'დღეების, ვარჯიშების, სეტებისა და წონების რედაქტორი',
    keywords: 'ვარჯიში დღე სეტი გამეორება წონა კილოგრამი გადატანა კოპირება fitpass',
  },
  {
    id: 'wallpaper',
    tab: 'appearance',
    tabLabel: 'დიზაინი & ფონი',
    sectionId: 'sec-appearance-bg',
    title: 'აპის უკანა ფონის სურათი & დაბნელება',
    keywords: 'ფონი სურათი ფოტო ატვირთვა scrim კონტრასტი',
  },
  {
    id: 'system_front',
    tab: 'appearance',
    tabLabel: 'დიზაინი & ფონი',
    sectionId: 'sec-appearance-system',
    title: 'მუქი რეჟიმი, ხმა, დასვენების ტაიმერი & ფრონტის ბლოკები',
    keywords: 'მუქი ნათელი dark light ხმა ეფექტები ტაიმერი დასვენება ფრონტი დღეების ზოლი ჩვევები',
  },
  {
    id: 'themes_fonts',
    tab: 'appearance',
    tabLabel: 'დიზაინი & ფონი',
    sectionId: 'sec-appearance-theme',
    title: 'ფერადი თემები, მენიუს სტილი & შრიფტი',
    keywords: 'ფერი თემა მენიუ შრიფტი ფონტი calibri დიზაინი',
  },
  {
    id: 'zhora_main',
    tab: 'zhora',
    tabLabel: 'ასისტენტი & სლოგანები',
    sectionId: 'sec-zhora-main',
    title: 'ასისტენტი (ჟორა), ჩართვა/გამორთვა, ზომა, ჩარჩო & ფერები',
    keywords: 'ჟორა ასისტენტი ზომა ჩარჩო ფორმა ფერი ფოტო ატვირთვა პაროლი გათიშვა',
  },
  {
    id: 'zhora_moves',
    tab: 'zhora',
    tabLabel: 'ასისტენტი & სლოგანები',
    sectionId: 'sec-zhora-moves',
    title: 'ასისტენტის მოძრაობები & ჰანტელით ვარჯიში',
    keywords: 'მოძრაობა მილოცვა ტაში ჰანტელი ცეკვა',
  },
  {
    id: 'slogans',
    tab: 'zhora',
    tabLabel: 'ასისტენტი & სლოგანები',
    sectionId: 'sec-zhora-slogans',
    title: 'გამახნევებელი სლოგანები & მეგობრებთან სინქრონიზაცია',
    keywords: 'სლოგანი ტექსტი მოტივაცია cloud google',
  },
  {
    id: 'profile_saved',
    tab: 'profile',
    tabLabel: 'პროფილი & ჩვევები',
    sectionId: 'sec-profile-saved',
    title: 'შენახული და გაზიარებული პროფილები (არჩევა, გადარქმა, გაზიარება)',
    keywords: 'პროფილი გაზიარება არჩევა გადარქმა შენახვა გადართვა პარამეტრები ვარჯიშები',
  },
  {
    id: 'profile_bio',
    tab: 'profile',
    tabLabel: 'პროფილი & ჩვევები',
    sectionId: 'sec-profile-bio',
    title: 'პროფილი, სიმაღლე, წონა, BMI & კალორიები',
    keywords: 'პროფილი წონა სიმაღლე ასაკი bmi კალორია მიზანი',
  },
  {
    id: 'daily_habits',
    tab: 'profile',
    tabLabel: 'პროფილი & ჩვევები',
    sectionId: 'sec-profile-habits',
    title: 'წყალი, ნაბიჯები, ძილი & სუფთა კვება',
    keywords: 'წყალი ნაბიჯები ძილი გახურება კვება ჩვევა',
  },
  {
    id: 'data_tools',
    tab: 'data',
    tabLabel: 'მონაცემები & აპი',
    sectionId: 'sec-data-tools',
    title: 'APK ინსტალერი, სარეზერვო ასლი (JSON), Google Drive & გაზიარება',
    keywords: 'json ექსპორტი backup სარეზერვო drive გაზიარება კვირის ისტორია apk საინსტალაციო',
  },
  {
    id: 'app_version',
    tab: 'data',
    tabLabel: 'მონაცემები & აპი',
    sectionId: 'sec-data-version',
    title: 'აპლიკაციის ვერსია, სტატუსი & სისტემური შეტყობინებები',
    keywords: 'ვერსია apk android ბილდი განახლება სტატუსი გაზიარება',
  },
];

interface SettingsPageProps {
  initialTab?: SettingsTabId;
  onBackToWorkout: () => void;

  // Core app state & appearance
  state: AppState;
  days: WorkoutDay[];
  selectedDayId: string;
  onSelectDay: (dayId: string) => void;
  currentProgram: WorkoutProgram;
  allPrograms: WorkoutProgram[];
  todayHabits: DailyHabits;
  onUpdateHabits: (updated: DailyHabits) => void;
  onSaveProfile: (profile: UserProfile) => void;

  // Appearance & toggles
  currentTheme: ThemeId;
  onSelectTheme: (t: ThemeId) => void;
  systemPrimaryHex?: string;
  systemAccentHex?: string;
  currentMenuStyle: MenuStyle;
  onSelectMenuStyle: (s: MenuStyle) => void;
  currentFontFamily: FontFamilyId;
  onSelectFontFamily: (f: FontFamilyId) => void;
  onToggleDarkMode: (next: boolean) => void;
  onToggleSound: (next: boolean) => void;
  onChangeRestTimer: (seconds: number) => void;
  onToggleActiveProgramBar: (val: boolean) => void;
  onToggleDailyHabitsBar: (val: boolean) => void;
  onToggleDaySelectorBar: (val: boolean) => void;

  // Zhora & Slogans
  onToggleCoach: (val: boolean) => void;
  onUnlockSecretAssistants?: () => void;
  onLockSecretAssistants?: () => void;
  onChangeCoachAssistantId?: (id: CoachAssistantId) => void;
  onChangeCoachAssistantName?: (id: CoachAssistantId, name: string) => void;
  onChangeCoachCustomName?: (name: string) => void;
  onChangeCoachCustomAvatarImage?: (img: string | undefined) => void;
  onDeleteCustomAssistant?: () => void;
  onChangeCoachScale: (scale: number) => void;
  onChangeCoachFrameShape?: (shape: CoachFrameShapeId) => void;
  onChangeCoachRingStyle: (style: CoachRingStyleId) => void;
  onChangeCoachRingColor?: (color: string | undefined) => void;
  onChangeCoachBgStyle: (style: CoachBgStyleId) => void;
  onChangeCoachBgColor?: (color: string | undefined) => void;
  onChangeCoachBgImage: (img: string | undefined) => void;
  onChangeCoachEasyMove: (move: CoachMoveId) => void;
  onChangeCoachMediumMove: (move: CoachMoveId) => void;
  onChangeCoachHardMove: (move: CoachMoveId) => void;
  onToggleCoachIdleWorkout: (val: boolean) => void;
  onResetCoachPosition: () => void;
  onChangeAppBgImage: (img: string | undefined) => void;
  onChangeAppBgDim: (dim: number) => void;
  onToggleSlogans: (val: boolean) => void;
  onChangeSloganTextSize: (size: SloganTextSizeId) => void;
  customSlogansText: string;
  onChangeCustomSlogansText: (text: string) => void;
  sharedSlogansCount: number;
  isCloudAdmin: boolean;
  authUserEmail: string | null;
  isSyncingSlogans: boolean;
  slogansSyncMessage: string | null;
  onSignInForSlogans: () => void;
  onSaveSlogansToCloud: (textOverride?: string) => void;

  // Workout & Program data editing
  onSelectProgram: (prog: WorkoutProgram) => void;
  onOpenProgramsModal: () => void;
  onOpenCreateProgram: () => void;
  onEditProgram: (prog: WorkoutProgram) => void;
  onDeleteProgram: (progId: string) => void;
  onResetSplitToOriginal: (progId: string) => void;
  onSaveDay: (updatedDay: WorkoutDay) => void;
  onMoveOrCopyDay: (sourceDayId: string, targetDayId: string, mode: 'move' | 'copy' | 'swap') => void;
  onSaveExerciseInDay: (dayId: string, updatedExercise: Exercise) => void;
  onDeleteExerciseInDay: (dayId: string, exerciseId: string) => void;
  onReorderExerciseInDay: (dayId: string, fromIdx: number, toIdx: number) => void;
  onOpenAddExerciseForDay: (dayId: string) => void;
  onOpenFitPassForDay: (dayId: string) => void;
  onOpenEditExerciseModal: (dayId: string, ex: Exercise) => void;
  onResetWeekPrompt: () => void;

  // Utility & system modals
  onOpenAIAssistant: () => void;
  onOpenLocalSync: () => void;
  onOpenDriveImport: () => void;
  onOpenWeekOverview: () => void;
  onOpenShare: () => void;
  onOpenApkShare?: () => void;
  onExportJson: () => void;
  onOpenInstall: () => void;

  // Reminders & Notifications
  reminderSettings?: WorkoutReminderSettings;
  onChangeReminderSettings?: (next: WorkoutReminderSettings) => void;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => Promise<NotificationPermissionState>;
  onTriggerTestReminder?: () => void;
  nativeDiagnostics?: NativeSystemDiagnostics | null;
  onRefreshNativeDiagnostics?: () => Promise<NativeSystemDiagnostics | null>;

  // Saved & Shared App Profiles
  savedProfiles?: SavedAppProfile[];
  activeSavedProfileId?: string;
  incomingSharedProfiles?: SharedAppProfile[];
  authUser?: FirebaseUser | null;
  currentProfileSummary?: ProfileSummaryMeta;
  onSaveNewProfile?: (name: string) => void;
  onUpdateSavedProfile?: (profileId: string) => void;
  onApplySavedProfile?: (profile: SavedAppProfile) => void;
  onRenameSavedProfile?: (profileId: string, newName: string) => void;
  onDeleteSavedProfile?: (profileId: string) => void;
  onSelectIncomingProfileForImport?: (shared: SharedAppProfile) => void;
  onImportProfileFile?: (file: File) => void;
  onShareProfile?: (profileId?: string) => void;
}

const MUSCLE_GROUPS = [
  'მკერდი',
  'ზურგი',
  'მხრები',
  'ბიცეფსი',
  'ტრიცეფსი',
  'ფეხები',
  'მუცელი',
  'კარდიო',
  'FitPass',
  'სხვა',
];

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialTab = 'zhora',
  onBackToWorkout,
  state,
  days,
  selectedDayId,
  onSelectDay,
  currentProgram,
  allPrograms,
  todayHabits,
  onUpdateHabits,
  onSaveProfile,
  currentTheme,
  onSelectTheme,
  systemPrimaryHex,
  systemAccentHex,
  currentMenuStyle,
  onSelectMenuStyle,
  currentFontFamily,
  onSelectFontFamily,
  onToggleDarkMode,
  onToggleSound,
  onChangeRestTimer,
  onToggleActiveProgramBar,
  onToggleDailyHabitsBar,
  onToggleDaySelectorBar,
  onToggleCoach,
  onUnlockSecretAssistants,
  onLockSecretAssistants,
  onChangeCoachAssistantId,
  onChangeCoachAssistantName,
  onChangeCoachCustomName,
  onChangeCoachCustomAvatarImage,
  onDeleteCustomAssistant,
  onChangeCoachScale,
  onChangeCoachFrameShape,
  onChangeCoachRingStyle,
  onChangeCoachRingColor,
  onChangeCoachBgStyle,
  onChangeCoachBgColor,
  onChangeCoachBgImage,
  onChangeCoachEasyMove,
  onChangeCoachMediumMove,
  onChangeCoachHardMove,
  onToggleCoachIdleWorkout,
  onResetCoachPosition,
  onChangeAppBgImage,
  onChangeAppBgDim,
  onToggleSlogans,
  onChangeSloganTextSize,
  customSlogansText,
  onChangeCustomSlogansText,
  sharedSlogansCount,
  isCloudAdmin,
  authUserEmail,
  isSyncingSlogans,
  slogansSyncMessage,
  onSignInForSlogans,
  onSaveSlogansToCloud,
  onSelectProgram,
  onOpenProgramsModal,
  onOpenCreateProgram,
  onEditProgram,
  onDeleteProgram,
  onResetSplitToOriginal,
  onSaveDay,
  onMoveOrCopyDay,
  onSaveExerciseInDay,
  onDeleteExerciseInDay,
  onReorderExerciseInDay,
  onOpenAddExerciseForDay,
  onOpenFitPassForDay,
  onOpenEditExerciseModal,
  onResetWeekPrompt,
  onOpenAIAssistant,
  onOpenLocalSync,
  onOpenDriveImport,
  onOpenWeekOverview,
  onOpenShare,
  onOpenApkShare,
  onExportJson,
  onOpenInstall,
  reminderSettings,
  onChangeReminderSettings,
  notificationPermission = 'default',
  onRequestNotificationPermission,
  onTriggerTestReminder,
  nativeDiagnostics = null,
  onRefreshNativeDiagnostics,
  savedProfiles = [],
  activeSavedProfileId,
  incomingSharedProfiles = [],
  authUser = null,
  currentProfileSummary,
  onSaveNewProfile,
  onUpdateSavedProfile,
  onApplySavedProfile,
  onRenameSavedProfile,
  onDeleteSavedProfile,
  onSelectIncomingProfileForImport,
  onImportProfileFile,
  onShareProfile,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const activeReminders: WorkoutReminderSettings = reminderSettings || DEFAULT_REMINDER_SETTINGS;
  const [reminderTestMsg, setReminderTestMsg] = useState<string | null>(null);

  const isNativeAndroid = useMemo(() => isNativeAndroidWorkoutSupported(), []);
  const [searchQuery, setSearchQuery] = useState('');
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const tokens = q.split(/\s+/).filter(Boolean);
    return SETTINGS_SEARCH_INDEX.filter((item) => {
      const haystack = `${item.title} ${item.tabLabel} ${item.keywords}`.toLowerCase();
      return tokens.every((t) => haystack.includes(t));
    });
  }, [searchQuery]);

  const navigateToSettingSection = (tab: SettingsTabId, sectionId: string) => {
    setActiveTab(tab);
    setSearchQuery('');
    window.setTimeout(() => {
      const el = document.getElementById(sectionId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 60);
  };

  // App Version & Live Refresh verification state
  const [versionCheck, setVersionCheck] = useState<VersionCheckResult | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [isCheckingVersion, setIsCheckingVersion] = useState(false);
  const [isForcingRefresh, setIsForcingRefresh] = useState(false);

  const handleCheckVersion = async () => {
    if (isNativeAndroid) return;
    setIsCheckingVersion(true);
    const res = await checkServerVersion();
    setVersionCheck(res);
    setLastCheckedAt(
      new Date().toLocaleTimeString('ka-GE', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
    setIsCheckingVersion(false);
  };

  const handleForceRefreshApp = async () => {
    if (isNativeAndroid) return;
    setIsForcingRefresh(true);
    await forceUpdateAndReload(true);
  };

  useEffect(() => {
    if (!isNativeAndroid) {
      void handleCheckVersion();
    }
  }, [isNativeAndroid]);

  // Tab 1: Zhora & Slogans state
  const coachEnabled = state.coachEnabled === true;
  const secretAssistantsUnlocked = state.coachSecretUnlocked === true;
  const coachAssistantId: CoachAssistantId = resolveAccessibleAssistantId(
    state.coachAssistantId,
    secretAssistantsUnlocked
  );
  const visibleAssistants = getVisibleCoachAssistants(secretAssistantsUnlocked);
  const activeAssistantOption = getCoachAssistantOption(coachAssistantId);
  const activeAssistantName = getCoachAssistantDisplayName(
    coachAssistantId,
    state.coachAssistantNames,
    state.coachCustomName
  );
  const currentAssistantNameInput =
    coachAssistantId === 'custom'
      ? state.coachAssistantNames?.custom ?? state.coachCustomName ?? ''
      : state.coachAssistantNames?.[coachAssistantId] ?? '';
  const coachScale = clampCoachScale(state.coachScale);
  const coachFrameShape: CoachFrameShapeId = state.coachFrameShape || 'circle';
  const coachRingStyle: CoachRingStyleId = state.coachRingStyle || 'ember';
  const coachRingColor: string | undefined = state.coachRingColor;
  const coachBgStyle: CoachBgStyleId = state.coachBgStyle || 'studio_dark';
  const coachBgColor: string | undefined = state.coachBgColor;
  const coachEasyMove: CoachMoveId = state.coachEasyMove || DEFAULT_COACH_MOVES_BY_TIER.easy;
  const coachMediumMove: CoachMoveId = state.coachMediumMove || DEFAULT_COACH_MOVES_BY_TIER.medium;
  const coachHardMove: CoachMoveId = state.coachHardMove || DEFAULT_COACH_MOVES_BY_TIER.hard;
  const coachIdleWorkoutEnabled = state.coachIdleWorkoutEnabled !== false;
  const hasCustomConfigured = Boolean(
    state.coachAssistantNames?.custom?.trim() ||
      state.coachCustomName?.trim() ||
      state.coachCustomAvatarImage
  );
  const appBgDim = typeof state.appBgDim === 'number' ? state.appBgDim : 0.55;
  const sloganTextSize: SloganTextSizeId = state.sloganTextSize || 'lg';
  const sloganSizeOption = getSloganTextSizeOption(sloganTextSize);
  const [previewLevel, setPreviewLevel] = useState<0 | 1 | 2 | 3>(0);
  const [bgUploadError, setBgUploadError] = useState<string | null>(null);
  const [unlockPassInput, setUnlockPassInput] = useState('');
  const [unlockPassError, setUnlockPassError] = useState<string | null>(null);
  const coachBgInputRef = useRef<HTMLInputElement>(null);

  const handleUnlockSecretAssistants = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await verifyAssistantUnlockPassword(unlockPassInput);
    if (ok) {
      setUnlockPassInput('');
      setUnlockPassError(null);
      onUnlockSecretAssistants?.();
    } else {
      setUnlockPassError('პაროლი არასწორია');
    }
  };
  const customAvatarInputRef = useRef<HTMLInputElement>(null);
  const appBgInputRef = useRef<HTMLInputElement>(null);

  const handleUploadCustomAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBgUploadError(null);
    try {
      const dataUrl = await processUploadedImageFile(file, {
        maxDimension: 420,
        quality: 0.86,
        squareCrop: true,
      });
      onChangeCoachCustomAvatarImage?.(dataUrl);
      onChangeCoachAssistantId?.('custom');
      if (!coachEnabled) onToggleCoach(true);
    } catch (err) {
      setBgUploadError(err instanceof Error ? err.message : 'სურათის ატვირთვა ვერ მოხერხდა');
    }
  };

  const handleUploadCoachBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBgUploadError(null);
    try {
      const dataUrl = await processUploadedImageFile(file, {
        maxDimension: 512,
        quality: 0.85,
        squareCrop: true,
      });
      onChangeCoachBgColor?.(undefined);
      onChangeCoachBgImage(dataUrl);
    } catch (err) {
      setBgUploadError(err instanceof Error ? err.message : 'სურათის ატვირთვა ვერ მოხერხდა');
    }
  };

  const handleUploadAppBg = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBgUploadError(null);
    try {
      const dataUrl = await processUploadedImageFile(file, {
        maxDimension: 1600,
        quality: 0.82,
        squareCrop: false,
      });
      onChangeAppBgImage(dataUrl);
    } catch (err) {
      setBgUploadError(err instanceof Error ? err.message : 'სურათის ატვირთვა ვერ მოხერხდა');
    }
  };

  const slogansEnabled = state.slogansEnabled === true;
  const [newSloganInput, setNewSloganInput] = useState('');
  const activeSlogansCount = useMemo(
    () => parseSlogansFromText(customSlogansText).length,
    [customSlogansText]
  );

  const handleQuickAddSlogan = () => {
    const trimmed = newSloganInput.trim();
    if (!trimmed) return;
    const currentLines = customSlogansText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const updatedText = [...currentLines, trimmed].join('\n');
    onChangeCustomSlogansText(updatedText);
    setNewSloganInput('');
    if (isCloudAdmin) {
      onSaveSlogansToCloud(updatedText);
    }
  };

  // Tab 2: Workouts & Data Editor state
  const [editDayId, setEditDayId] = useState<string>(selectedDayId || days[0]?.id || 'monday');
  const activeEditDay = useMemo(
    () => days.find((d) => d.id === editDayId) || days[0],
    [days, editDayId]
  );
  const [dayTitleDraft, setDayTitleDraft] = useState(activeEditDay?.title || '');
  const [targetMoveDayId, setTargetMoveDayId] = useState<string>(() => {
    const other = days.find((d) => d.id !== editDayId);
    return other?.id || 'tuesday';
  });
  const [inlineSavedNotice, setInlineSavedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (activeEditDay) {
      setDayTitleDraft(activeEditDay.title);
      if (targetMoveDayId === activeEditDay.id) {
        const alt = days.find((d) => d.id !== activeEditDay.id);
        if (alt) setTargetMoveDayId(alt.id);
      }
    }
  }, [activeEditDay?.id, activeEditDay?.title, days]);

  const [editingInlineExId, setEditingInlineExId] = useState<string | null>(null);
  const [exDraft, setExDraft] = useState<{
    name: string;
    muscleGroup: string;
    defaultSets: number;
    defaultReps: string;
    weightsText: string;
  }>({
    name: '',
    muscleGroup: 'მკერდი',
    defaultSets: 3,
    defaultReps: '10-12',
    weightsText: '',
  });

  const startInlineEditExercise = (ex: Exercise) => {
    setEditingInlineExId(ex.id);
    setExDraft({
      name: ex.name,
      muscleGroup: ex.muscleGroup || 'სხვა',
      defaultSets: ex.defaultSets || 3,
      defaultReps: ex.defaultReps || '10-12',
      weightsText: (ex.suggestedWeights || []).join(', '),
    });
  };

  const commitInlineExercise = (ex: Exercise) => {
    const parsedWeights = exDraft.weightsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((w) => (/^\d+(\.\d+)?$/.test(w) ? `${w}kg` : w));

    const sets = Math.max(1, Math.min(12, Number(exDraft.defaultSets) || 3));
    const reps = exDraft.defaultReps.trim() || '10';
    onSaveExerciseInDay(activeEditDay.id, {
      ...ex,
      name: exDraft.name.trim() || ex.name,
      muscleGroup: exDraft.muscleGroup,
      defaultSets: sets,
      defaultReps: reps,
      setsReps: `${sets}×${reps}`,
      suggestedWeights: parsedWeights.length > 0 ? parsedWeights : ex.suggestedWeights,
    });
    setEditingInlineExId(null);
    flashNotice('ვარჯიში განახლდა ✓');
  };

  const flashNotice = (msg: string) => {
    setInlineSavedNotice(msg);
    window.setTimeout(() => setInlineSavedNotice(null), 2600);
  };

  // Tab 3: Profile & Daily Habits state
  const [profileForm, setProfileForm] = useState<UserProfile>(
    () => state.profile || DEFAULT_USER_PROFILE
  );
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  useEffect(() => {
    if (state.profile) {
      setProfileForm(state.profile);
    }
  }, [state.profile]);

  const metrics = useMemo(() => calculateProfileMetrics(profileForm), [profileForm]);

  const handleSubmitProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile({ ...profileForm, updatedAt: new Date().toISOString() });
    setProfileSavedToast(true);
    window.setTimeout(() => setProfileSavedToast(false), 2600);
  };

  const tabs: { id: SettingsTabId; label: string; icon: React.ReactNode }[] = [
    { id: 'reminders', label: 'შეხსენება & ეკრანი', icon: <Bell className="w-4 h-4 shrink-0" /> },
    { id: 'workouts', label: 'ვარჯიშები & გეგმა', icon: <Dumbbell className="w-4 h-4 shrink-0" /> },
    { id: 'appearance', label: 'დიზაინი & ფონი', icon: <Palette className="w-4 h-4 shrink-0" /> },
    { id: 'zhora', label: 'ასისტენტი & სლოგანები', icon: <Bot className="w-4 h-4 shrink-0" /> },
    { id: 'profile', label: 'პროფილი & ჩვევები', icon: <UserIcon className="w-4 h-4 shrink-0" /> },
    { id: 'data', label: 'მონაცემები & აპი', icon: <Database className="w-4 h-4 shrink-0" /> },
  ];

  const isBuiltInProgram = WORKOUT_PROGRAMS.some((p) => p.id === currentProgram.id);
  const previewHeadPx = Math.min(168, Math.max(40, Math.round(72 * coachScale)));

  return (
    <div className="max-w-6xl w-full mx-auto px-3 sm:px-5 py-3 sm:py-4 space-y-3.5">
      {/* Shared Hidden File Inputs for Assistant & App Backgrounds */}
      <input
        ref={coachBgInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadCoachBg}
        className="hidden"
      />
      <input
        ref={customAvatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadCustomAvatar}
        className="hidden"
      />
      <input
        ref={appBgInputRef}
        type="file"
        accept="image/*"
        onChange={handleUploadAppBg}
        className="hidden"
      />

      {bgUploadError && (
        <div className="px-3.5 py-2 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center justify-between gap-2">
          <span>{bgUploadError}</span>
          <button
            type="button"
            onClick={() => setBgUploadError(null)}
            className="text-xs font-black px-2 py-0.5"
          >
            ✕
          </button>
        </div>
      )}

      {/* Compact Single-Row Header */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToWorkout}
            className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">ვარჯიშზე დაბრუნება</span>
            <span className="sm:hidden">უკან</span>
          </button>

          <h1 className="text-sm sm:text-lg font-black tracking-tight text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0 truncate">
            <SlidersHorizontal className="w-4 h-4 text-orange-500 shrink-0" />
            <span className="truncate">პარამეტრები და მონაცემები</span>
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenAIAssistant}
          className="h-10 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 transition-colors shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
          <span className="truncate max-w-[100px] sm:max-w-none">{activeAssistantName} AI</span>
        </button>
      </div>

      {/* Instant Settings Search Bar */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="პარამეტრების სწრაფი ძებნა (მაგ: შეტყობინება, ფონი, ჟორა, წონა, სპლიტი)..."
            aria-label="პარამეტრების ძებნა"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="ძებნის გასუფთავება"
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {searchQuery.trim() && (
          <div className="rounded-xl border border-orange-500/30 bg-white dark:bg-slate-900 p-2 shadow-sm space-y-1">
            {searchResults.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 px-2.5 py-2">
                „{searchQuery}“ — შესაბამისი პარამეტრი ვერ მოიძებნა.
              </p>
            ) : (
              searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateToSettingSection(item.tab, item.sectionId)}
                  className="w-full text-left px-3 py-2 rounded-lg hover:bg-orange-500/10 flex items-center justify-between gap-2 transition-colors"
                >
                  <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {item.title}
                  </span>
                  <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 shrink-0">
                    {item.tabLabel} →
                  </span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      {/* Responsive Shell: Left Rail (Desktop) / Compact Horizontal Tabs (Mobile) */}
      <div className="flex flex-col lg:flex-row gap-3.5 lg:gap-4 items-start">
        <aside className="w-full lg:w-60 shrink-0">
          <nav
            aria-label="პარამეტრების სექციები"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-0.5 lg:pb-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors shrink-0 lg:w-full text-left ${
                    active
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Active Panel Content */}
        <div className="flex-1 min-w-0 w-full space-y-3.5">
          {/* ===================== TAB 1: ZHORA & SLOGANS ===================== */}
          {activeTab === 'zhora' && (
            <div className="space-y-3.5">
              {/* Bust Assistant toggle, size scaling, frame shape, ring & background palettes */}
              <section id="sec-zhora-main" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div>
                    <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Scaling className="w-4 h-4 text-orange-500" />
                      <span>ასისტენტი, ჩარჩო, ფერები და ზომა</span>
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      ატვირთული ფოტო ავტომატურად იღებს ანიმაციას · მზერის გაყოლება და ჟესტები
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {state.coachPosition && (
                      <button
                        type="button"
                        disabled={!coachEnabled}
                        onClick={onResetCoachPosition}
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-400 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 disabled:opacity-40"
                        title="ჟორას ჩარჩოს საწყის კუთხეში დაბრუნება"
                      >
                        <RotateCcw className="w-3.5 h-3.5 text-orange-500" />
                        <span>პოზიციის განულება</span>
                      </button>
                    )}

                    {coachEnabled ? (
                      <button
                        type="button"
                        onClick={() => onToggleCoach(false)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5 shrink-0" />
                        <span>ასისტენტის წაშლა</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleCoach(true)}
                        className="min-h-[42px] px-3.5 py-2 rounded-xl border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center gap-1.5 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>ასისტენტის დაბრუნება</span>
                      </button>
                    )}

                    <label className="min-h-[42px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-2 cursor-pointer shrink-0">
                      <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        {coachEnabled ? 'ჩართულია' : 'გამორთულია'}
                      </span>
                      <input
                        type="checkbox"
                        checked={coachEnabled}
                        onChange={(e) => onToggleCoach(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                    </label>
                  </div>
                </div>

                {/* Assistant Persona Switcher */}
                <div className="space-y-2.5 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-orange-500" />
                      <span>ასისტენტის არჩევა</span>
                    </h3>
                    {secretAssistantsUnlocked ? (
                      <button
                        type="button"
                        onClick={() => onLockSecretAssistants?.()}
                        className="text-[11px] font-bold text-slate-500 hover:text-orange-500 flex items-center gap-1"
                        title="დამატებითი ასისტენტების დაბლოკვა და დამალვა"
                      >
                        <Lock className="w-3 h-3" />
                        <span>დამალვა</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-slate-400">ჟორა ან საკუთარი</span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {visibleAssistants.map((opt) => {
                      const selected = coachAssistantId === opt.id;
                      const label = getCoachAssistantDisplayName(
                        opt.id,
                        state.coachAssistantNames,
                        state.coachCustomName
                      );
                      const showCustomDelete =
                        opt.id === 'custom' && (hasCustomConfigured || selected);
                      return (
                        <div
                          key={opt.id}
                          className={`min-h-[58px] p-2 rounded-xl border flex items-center gap-2 transition-all ${
                            selected
                              ? 'border-orange-500 bg-orange-500/10 dark:bg-orange-950/35 ring-1 ring-orange-500/40'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-orange-400/60'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onChangeCoachAssistantId?.(opt.id);
                              if (!coachEnabled) onToggleCoach(true);
                            }}
                            className="flex-1 min-w-0 text-left flex items-center gap-2.5"
                          >
                            <ZhoraAvatarBadge
                              size="sm"
                              assistantId={opt.id}
                              assistantNames={state.coachAssistantNames}
                              customAssistantName={state.coachCustomName}
                              customAvatarImage={state.coachCustomAvatarImage}
                              frameShape={coachFrameShape}
                              ringStyle={coachRingStyle}
                              ringColor={coachRingColor}
                              bgStyle={coachBgStyle}
                              bgColor={coachBgColor}
                              bgImage={state.coachBgImage}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {label}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                                {opt.role}
                              </div>
                            </div>
                          </button>

                          {showCustomDelete && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onDeleteCustomAssistant) {
                                  onDeleteCustomAssistant();
                                } else {
                                  onChangeCoachCustomAvatarImage?.(undefined);
                                  onChangeCoachCustomName?.('');
                                  onChangeCoachAssistantName?.('custom', '');
                                  onChangeCoachAssistantId?.('zhora');
                                }
                              }}
                              title="საკუთარი ასისტენტის წაშლა"
                              aria-label="საკუთარი ასისტენტის წაშლა"
                              className="w-9 h-9 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {!secretAssistantsUnlocked && (
                    <form
                      onSubmit={handleUnlockSecretAssistants}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 space-y-2"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                        <Lock className="w-3.5 h-3.5 text-orange-500" />
                        <span>დამატებითი ასისტენტები (დაბლოკილია პაროლით)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          value={unlockPassInput}
                          onChange={(e) => {
                            setUnlockPassInput(e.target.value);
                            if (unlockPassError) setUnlockPassError(null);
                          }}
                          placeholder="შეიყვანეთ პაროლი..."
                          autoComplete="off"
                          className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                        />
                        <button
                          type="submit"
                          className="min-h-[42px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-black flex items-center gap-1.5 shrink-0"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                          <span>გახსნა</span>
                        </button>
                      </div>
                      {unlockPassError && (
                        <p className="text-[11px] font-bold text-rose-500">{unlockPassError}</p>
                      )}
                    </form>
                  )}

                  {/* Active Assistant Rename + Custom Avatar Controls */}
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                        <span>ასისტენტის სახელის შეცვლა ({activeAssistantOption.name})</span>
                      </label>
                      {currentAssistantNameInput.trim() && (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeCoachAssistantName?.(coachAssistantId, '');
                            if (coachAssistantId === 'custom') onChangeCoachCustomName?.('');
                          }}
                          className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ნაგულისხმევი</span>
                        </button>
                      )}
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                      <input
                        type="text"
                        value={currentAssistantNameInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          onChangeCoachAssistantName?.(coachAssistantId, val);
                          if (coachAssistantId === 'custom') {
                            onChangeCoachCustomName?.(val);
                          }
                        }}
                        placeholder={`სახელი (ნაგულისხმევი: ${activeAssistantOption.name})`}
                        maxLength={28}
                        className="flex-1 min-h-[42px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                      />

                      {coachAssistantId === 'custom' && (
                        <div className="flex items-center gap-2 shrink-0 flex-wrap">
                          <button
                            type="button"
                            onClick={() => customAvatarInputRef.current?.click()}
                            className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-400 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5"
                          >
                            <Upload className="w-3.5 h-3.5 text-orange-500" />
                            <span>
                              {state.coachCustomAvatarImage
                                ? 'ფოტოს შეცვლა'
                                : 'ფოტოს ატვირთვა (ავტო-ანიმაცია)'}
                            </span>
                          </button>

                          {hasCustomConfigured && (
                            <button
                              type="button"
                              onClick={() => {
                                if (onDeleteCustomAssistant) {
                                  onDeleteCustomAssistant();
                                } else {
                                  onChangeCoachCustomAvatarImage?.(undefined);
                                  onChangeCoachCustomName?.('');
                                  onChangeCoachAssistantName?.('custom', '');
                                  onChangeCoachAssistantId?.('zhora');
                                }
                              }}
                              className="min-h-[42px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>ასისტენტის წაშლა</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Live Visual Preview + Size Controls */}
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3.5 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5">
                  <div className="flex flex-col items-center justify-center min-h-[200px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3 pt-8 pb-3 gap-2 overflow-visible">
                    {coachEnabled ? (
                      <div
                        className="flex items-center justify-center transition-all duration-200"
                        style={{ width: previewHeadPx, height: previewHeadPx }}
                      >
                        <ZhoraAvatarBadge
                          mood={previewLevel > 0 ? 'cheer' : 'idle'}
                          isSpeaking={previewLevel > 0}
                          celebrationLevel={previewLevel}
                          easyMove={coachEasyMove}
                          mediumMove={coachMediumMove}
                          hardMove={coachHardMove}
                          allowPopOut={true}
                          frameShape={coachFrameShape}
                          ringStyle={coachRingStyle}
                          ringColor={coachRingColor}
                          bgStyle={coachBgStyle}
                          bgColor={coachBgColor}
                          bgImage={state.coachBgImage}
                          assistantId={coachAssistantId}
                          assistantNames={state.coachAssistantNames}
                          customAssistantName={state.coachCustomName}
                          customAvatarImage={state.coachCustomAvatarImage}
                          className="!w-full !h-full"
                        />
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onToggleCoach(true)}
                        className="min-h-[40px] px-3 rounded-xl border border-orange-500/40 bg-orange-500/10 text-orange-600 dark:text-orange-400 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>ასისტენტის დაბრუნება</span>
                      </button>
                    )}

                    <span className="font-mono text-xs font-bold tabular-nums text-orange-600 dark:text-orange-400">
                      {Math.round(coachScale * 100)}% · {Math.round(78 * coachScale)}px
                    </span>

                    <button
                      type="button"
                      disabled={!coachEnabled}
                      onClick={() => {
                        const next = (((previewLevel + 1) % 4) as 0 | 1 | 2 | 3);
                        setPreviewLevel(next);
                        const moveForNext =
                          next === 1
                            ? coachEasyMove
                            : next === 2
                            ? coachMediumMove
                            : next === 3
                            ? coachHardMove
                            : null;
                        if (moveForNext === 'clap') {
                          sound.playApplauseBurst(next === 3);
                        } else if (next > 0) {
                          sound.playTick();
                        }
                      }}
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-all disabled:opacity-40 ${
                        previewLevel > 0
                          ? 'bg-orange-600 text-white border-orange-500 shadow-sm'
                          : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-orange-400'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate max-w-[155px]">
                        {previewLevel === 0
                          ? 'მილოცვის ტესტი (I–III)'
                          : previewLevel === 1
                          ? `მარტივი · ${getCoachMoveOption(coachEasyMove).name}`
                          : previewLevel === 2
                          ? `საშუალო · ${getCoachMoveOption(coachMediumMove).name}`
                          : `რთული · ${getCoachMoveOption(coachHardMove).name}`}
                      </span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      {COACH_SIZE_OPTIONS.map((opt) => {
                        const isSelected = Math.abs(coachScale - opt.scale) < 0.08;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!coachEnabled}
                            onClick={() => onChangeCoachScale(opt.scale)}
                            className={`min-h-[44px] py-1.5 px-2 rounded-xl border text-center transition-all disabled:opacity-40 ${
                              isSelected
                                ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                            }`}
                          >
                            <div className="text-xs font-black">{opt.shortLabel}</div>
                            <div
                              className={`text-[10px] mt-0.5 ${
                                isSelected ? 'text-orange-100' : 'text-slate-400'
                              }`}
                            >
                              {Math.round(opt.scale * 100)}%
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        disabled={!coachEnabled || coachScale <= 0.55}
                        onClick={() => onChangeCoachScale(clampCoachScale(coachScale - 0.15))}
                        className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label="ჟორას დაპატარავება"
                      >
                        <Minus className="w-4 h-4" />
                      </button>

                      <input
                        type="range"
                        min={0.55}
                        max={2.5}
                        step={0.05}
                        disabled={!coachEnabled}
                        value={coachScale}
                        onChange={(e) => onChangeCoachScale(clampCoachScale(parseFloat(e.target.value)))}
                        className="flex-1 accent-orange-600 cursor-pointer"
                        aria-label="ჟორას ზომის სლაიდერი"
                      />

                      <button
                        type="button"
                        disabled={!coachEnabled || coachScale >= 2.5}
                        onClick={() => onChangeCoachScale(clampCoachScale(coachScale + 0.15))}
                        className="w-11 h-11 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800"
                        aria-label="ჟორას გადიდება"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Frame Shape Selector */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      ჩარჩოს ფორმა
                    </h3>
                    <span className="text-[11px] text-slate-400">
                      {getCoachFrameOption(coachFrameShape).name}
                    </span>
                  </div>
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {COACH_FRAME_OPTIONS.map((shape) => {
                      const selected = coachFrameShape === shape.id;
                      return (
                        <button
                          key={shape.id}
                          type="button"
                          disabled={!coachEnabled}
                          onClick={() => onChangeCoachFrameShape?.(shape.id)}
                          className={`min-h-[54px] p-2 rounded-xl border flex flex-col items-center justify-center gap-1.5 transition-all disabled:opacity-40 ${
                            selected
                              ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white ring-1 ring-orange-500/40'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                          }`}
                        >
                          <span
                            className={`w-6 h-6 block border-2 ${
                              selected
                                ? 'border-orange-500 bg-orange-500/20'
                                : 'border-slate-400 dark:border-slate-500 bg-slate-200/40 dark:bg-slate-800/60'
                            }`}
                            style={{
                              borderRadius: shape.outerRadiusCss,
                              clipPath: shape.clipPathCss,
                            }}
                          />
                          <span className="text-[10px] font-bold leading-none truncate max-w-full">
                            {shape.name}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Ring & Background Variant Selectors + Color Palettes */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-1">
                  {/* Ring Style Options + Frame Color Palette */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        ჩარჩოს სტილი & ფერების პალიტრა
                      </h3>
                      {coachRingColor ? (
                        <button
                          type="button"
                          onClick={() => onChangeCoachRingColor?.(undefined)}
                          className="text-[11px] font-bold text-orange-500 hover:underline"
                        >
                          სტილზე დაბრუნება
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">6 სტილი + პალიტრა</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {COACH_RING_OPTIONS.map((ring) => {
                        const selected = !coachRingColor && coachRingStyle === ring.id;
                        return (
                          <button
                            key={ring.id}
                            type="button"
                            disabled={!coachEnabled}
                            onClick={() => {
                              onChangeCoachRingColor?.(undefined);
                              onChangeCoachRingStyle(ring.id);
                            }}
                            className={`min-h-[44px] p-2 rounded-xl border text-left flex items-center gap-2 transition-all disabled:opacity-40 ${
                              selected
                                ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white ring-1 ring-orange-500/40'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full p-[2.5px] shrink-0 shadow-xs"
                              style={{ background: ring.speakingGradient }}
                            >
                              <span className="w-full h-full rounded-full block bg-slate-900" />
                            </span>
                            <span className="text-[11px] font-bold leading-tight truncate">
                              {ring.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Frame Color Palette Swatches + Custom Color Picker */}
                    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <span>ჩარჩოს ფერების პალიტრა</span>
                        {coachRingColor && (
                          <span className="font-mono text-orange-500 uppercase">{coachRingColor}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COACH_FRAME_COLOR_PALETTE.map((swatch) => {
                          const active = coachRingColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              disabled={!coachEnabled}
                              onClick={() => onChangeCoachRingColor?.(swatch.hex)}
                              title={swatch.name}
                              aria-label={`ჩარჩოს ფერი: ${swatch.name}`}
                              className={`w-7 h-7 rounded-full border transition-transform disabled:opacity-40 ${
                                active
                                  ? 'scale-110 ring-2 ring-orange-500 border-white'
                                  : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                        <label
                          className="h-7 px-2.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer relative overflow-hidden"
                          title="საკუთარი ფერის არჩევა"
                        >
                          <Palette className="w-3.5 h-3.5 text-orange-500" />
                          <span>პალიტრა</span>
                          <input
                            type="color"
                            disabled={!coachEnabled}
                            value={coachRingColor || '#f97316'}
                            onChange={(e) => onChangeCoachRingColor?.(e.target.value)}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                            aria-label="ჩარჩოს ფერის პალიტრიდან არჩევა"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  {/* Background Style Options + Color Palette + Custom Photo Upload */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                        შიდა ფონი & ფერების პალიტრა
                      </h3>
                      {(coachBgColor || state.coachBgImage) ? (
                        <button
                          type="button"
                          onClick={() => {
                            onChangeCoachBgColor?.(undefined);
                            onChangeCoachBgImage(undefined);
                          }}
                          className="text-[11px] font-bold text-orange-500 hover:underline"
                        >
                          სტილზე დაბრუნება
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">6 სტილი + პალიტრა + ფოტო</span>
                      )}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {COACH_BG_OPTIONS.map((bg) => {
                        const selected =
                          !state.coachBgImage && !coachBgColor && coachBgStyle === bg.id;
                        return (
                          <button
                            key={bg.id}
                            type="button"
                            disabled={!coachEnabled}
                            onClick={() => {
                              onChangeCoachBgImage(undefined);
                              onChangeCoachBgColor?.(undefined);
                              onChangeCoachBgStyle(bg.id);
                            }}
                            className={`min-h-[44px] p-2 rounded-xl border text-left flex items-center gap-2 transition-all disabled:opacity-40 ${
                              selected
                                ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white ring-1 ring-orange-500/40'
                                : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700'
                            }`}
                          >
                            <span
                              className="w-6 h-6 rounded-full shrink-0 border border-slate-300/60 dark:border-slate-700 shadow-xs"
                              style={{ background: bg.previewCss }}
                            />
                            <span className="text-[11px] font-bold leading-tight truncate">
                              {bg.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Background Color Palette Swatches + Custom Color Picker */}
                    <div className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                        <span>ფონის ფერების პალიტრა</span>
                        {!state.coachBgImage && coachBgColor && (
                          <span className="font-mono text-orange-500 uppercase">{coachBgColor}</span>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {COACH_BG_COLOR_PALETTE.map((swatch) => {
                          const active =
                            !state.coachBgImage &&
                            coachBgColor?.toLowerCase() === swatch.hex.toLowerCase();
                          return (
                            <button
                              key={swatch.hex}
                              type="button"
                              disabled={!coachEnabled}
                              onClick={() => {
                                onChangeCoachBgImage(undefined);
                                onChangeCoachBgColor?.(swatch.hex);
                              }}
                              title={swatch.name}
                              aria-label={`ფონის ფერი: ${swatch.name}`}
                              className={`w-7 h-7 rounded-full border transition-transform disabled:opacity-40 ${
                                active
                                  ? 'scale-110 ring-2 ring-orange-500 border-white'
                                  : 'border-slate-300 dark:border-slate-700 hover:scale-105'
                              }`}
                              style={{ backgroundColor: swatch.hex }}
                            />
                          );
                        })}
                        <label
                          className="h-7 px-2.5 rounded-full border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 cursor-pointer relative overflow-hidden"
                          title="საკუთარი ფონის ფერის არჩევა"
                        >
                          <Palette className="w-3.5 h-3.5 text-orange-500" />
                          <span>პალიტრა</span>
                          <input
                            type="color"
                            disabled={!coachEnabled}
                            value={coachBgColor || '#0f172a'}
                            onChange={(e) => {
                              onChangeCoachBgImage(undefined);
                              onChangeCoachBgColor?.(e.target.value);
                            }}
                            className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                            aria-label="ფონის ფერის პალიტრიდან არჩევა"
                          />
                        </label>
                      </div>
                    </div>

                    {/* Custom Assistant Background Photo Upload */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2 min-w-0">
                        {state.coachBgImage && (
                          <img
                            src={state.coachBgImage}
                            alt="ასისტენტის ატვირთული ფონი"
                            className="w-9 h-9 rounded-lg object-cover border-2 border-orange-500 shrink-0"
                          />
                        )}
                        <button
                          type="button"
                          disabled={!coachEnabled}
                          onClick={() => coachBgInputRef.current?.click()}
                          className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-40 ${
                            state.coachBgImage
                              ? 'border-orange-500 bg-orange-500/10 text-orange-700 dark:text-orange-300'
                              : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 text-slate-700 dark:text-slate-200 hover:border-orange-400'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                          <span>
                            {state.coachBgImage
                              ? 'ასისტენტის ფოტოს შეცვლა'
                              : 'ასისტენტის ფონად სურათის ატვირთვა'}
                          </span>
                        </button>
                      </div>

                      {state.coachBgImage && (
                        <button
                          type="button"
                          onClick={() => onChangeCoachBgImage(undefined)}
                          className="min-h-[40px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>წაშლა</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick App Background Upload Strip */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {state.appBgImage ? (
                      <img
                        src={state.appBgImage}
                        alt="აპის ფონი"
                        className="w-12 h-10 rounded-lg object-cover border border-orange-500 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-10 rounded-lg bg-slate-200 dark:bg-slate-800 flex items-center justify-center text-slate-400 shrink-0">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-black text-slate-900 dark:text-white">
                        აპის მთავარი უკანა ფონის სურათი
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {state.appBgImage
                          ? 'საკუთარი ფოტო დაყენებულია მთელ აპლიკაციაზე'
                          : 'ატვირთე სასურველი ფოტო მთლიანი აპის ფონად'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => appBgInputRef.current?.click()}
                      className="min-h-[42px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{state.appBgImage ? 'ფოტოს შეცვლა' : 'აპის ფონის ატვირთვა'}</span>
                    </button>

                    {state.appBgImage && (
                      <button
                        type="button"
                        onClick={() => onChangeAppBgImage(undefined)}
                        className="min-h-[42px] px-3 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>წაშლა</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Set Difficulty Movements & Idle Dumbbell Workout */}
              <section id="sec-zhora-moves" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Dumbbell className="w-4 h-4 text-orange-500" />
                      <span>მოძრაობები სეტების მიხედვით & ვარჯიში</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      აირჩიე ცალ-ცალკე მოძრაობა მარტივი, საშუალო და რთული სეტებისთვის — ყველა სეტზე მხოლოდ თავისი მოძრაობა შესრულდება
                    </p>
                  </div>

                  <label className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-2.5 cursor-pointer shrink-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      თავისუფალ დროს ჰანტელით ვარჯიში
                    </span>
                    <input
                      type="checkbox"
                      disabled={!coachEnabled}
                      checked={coachIdleWorkoutEnabled}
                      onChange={(e) => onToggleCoachIdleWorkout(e.target.checked)}
                      className="w-4 h-4 accent-orange-600 rounded"
                    />
                  </label>
                </div>

                <div className="space-y-3">
                  {(
                    [
                      {
                        level: 1 as const,
                        label: 'მარტივი სეტი (I)',
                        hint: 'ვარჯიშის საწყისი სეტების დასრულებისას',
                        value: coachEasyMove,
                        onSelect: onChangeCoachEasyMove,
                      },
                      {
                        level: 2 as const,
                        label: 'საშუალო სეტი (II)',
                        hint: 'შუალედური სეტების შესრულებისას',
                        value: coachMediumMove,
                        onSelect: onChangeCoachMediumMove,
                      },
                      {
                        level: 3 as const,
                        label: 'რთული / ბოლო სეტი (III)',
                        hint: 'ფინალური სეტისა და ვარჯიშის დასრულებისას',
                        value: coachHardMove,
                        onSelect: onChangeCoachHardMove,
                      },
                    ]
                  ).map((tier) => (
                    <div
                      key={tier.level}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-2.5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div>
                          <div className="text-xs font-black text-slate-900 dark:text-white">
                            {tier.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {tier.hint}
                          </div>
                        </div>
                        <span className="text-xs font-bold text-orange-600 dark:text-orange-400">
                          {getCoachMoveOption(tier.value).name}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {COACH_MOVE_OPTIONS.map((move) => {
                          const selected = tier.value === move.id;
                          return (
                            <button
                              key={move.id}
                              type="button"
                              disabled={!coachEnabled}
                              onClick={() => {
                                tier.onSelect(move.id);
                                setPreviewLevel(tier.level);
                                if (move.id === 'clap') {
                                  sound.playApplauseBurst(tier.level === 3);
                                } else {
                                  sound.playTick();
                                }
                              }}
                              className={`min-h-[48px] p-2.5 rounded-xl border text-left transition-all disabled:opacity-40 ${
                                selected
                                  ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                              }`}
                            >
                              <div className="text-xs font-black leading-tight">
                                {move.name}
                              </div>
                              <div
                                className={`text-[10px] mt-0.5 leading-snug ${
                                  selected ? 'text-orange-100' : 'text-slate-400'
                                }`}
                              >
                                {move.shortDesc}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Slogans & Friend Cloud Sync */}
              <section id="sec-zhora-slogans" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <MessageSquarePlus className="w-4 h-4 text-orange-500" />
                      <span>გამახნევებელი სლოგანები</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isCloudAdmin
                        ? `${activeSlogansCount} სლოგანი (საერთო + პირადი)`
                        : `${sharedSlogansCount} საერთო · ${activeSlogansCount} პირადი`}
                    </p>
                  </div>

                  <label className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-2.5 cursor-pointer shrink-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {slogansEnabled ? 'სლოგანები ჩართულია' : 'გამორთულია'}
                    </span>
                    <input
                      type="checkbox"
                      checked={slogansEnabled}
                      onChange={(e) => onToggleSlogans(e.target.checked)}
                      className="w-4 h-4 accent-orange-600 rounded"
                    />
                  </label>
                </div>

                {/* Motivational Text Size Selector + Live Preview */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 sm:p-4 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                        სამოტივაციო ტექსტის ზომა
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        აირჩიე რამდენად მსხვილად გამოჩნდეს ჟორას გამახნევებელი ტექსტი ვარჯიშის დროს
                      </p>
                    </div>
                    <span className="text-xs font-bold text-orange-600 dark:text-orange-400 shrink-0">
                      {sloganSizeOption.name} ({sloganSizeOption.shortLabel})
                    </span>
                  </div>

                  <div className="grid grid-cols-5 gap-1.5">
                    {SLOGAN_TEXT_SIZE_OPTIONS.map((opt) => {
                      const selected = sloganTextSize === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={!slogansEnabled}
                          onClick={() => onChangeSloganTextSize(opt.id)}
                          className={`min-h-[44px] py-1.5 px-2 rounded-xl border text-center transition-all disabled:opacity-40 ${
                            selected
                              ? 'border-orange-500 bg-orange-600 text-white shadow-sm'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                          }`}
                        >
                          <div className="text-xs font-black">{opt.shortLabel}</div>
                          <div
                            className={`text-[10px] mt-0.5 truncate ${
                              selected ? 'text-orange-100' : 'text-slate-400'
                            }`}
                          >
                            {opt.name}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl bg-slate-900 dark:bg-slate-950 border border-slate-800 px-4 py-3 flex items-center gap-2.5">
                    <Sparkles className="w-4 h-4 text-orange-400 shrink-0" />
                    <span className={`${sloganSizeOption.bubbleTextClass} font-black text-white leading-snug tracking-tight`}>
                      დღეს რეკორდი იდება — არ გაჩერდე!
                    </span>
                  </div>
                </div>

                {/* Cloud Sync Strip */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Cloud
                        className={`w-4 h-4 shrink-0 ${
                          isCloudAdmin ? 'text-emerald-500' : 'text-orange-500'
                        }`}
                      />
                      <span>
                        {isCloudAdmin
                          ? `მეგობრებთან სინქრონიზაცია ჩართულია (${authUserEmail})`
                          : 'გამოჩნდეს მეგობრებთანაც (Google Cloud)'}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {isCloudAdmin
                        ? 'აქ ჩაწერილი სლოგანები ავტომატურად აისახება მეგობრების აპშიც.'
                        : 'შედით Google ანგარიშით საერთო ბაზის განახლებისთვის ან სინქრონიზაციისთვის.'}
                    </p>
                  </div>

                  {isCloudAdmin ? (
                    <button
                      type="button"
                      disabled={isSyncingSlogans}
                      onClick={() => onSaveSlogansToCloud()}
                      className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>{isSyncingSlogans ? 'ინახება...' : 'მეგობრებისთვის განახლება'}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onSignInForSlogans}
                      className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <LogIn className="w-4 h-4" />
                      <span>Google-ით შესვლა</span>
                    </button>
                  )}
                </div>

                {slogansSyncMessage && (
                  <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                    {slogansSyncMessage}
                  </p>
                )}

                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newSloganInput}
                    onChange={(e) => setNewSloganInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleQuickAddSlogan();
                      }
                    }}
                    maxLength={200}
                    placeholder="ჩაწერე ახალი სლოგანი (მაგ: დღეს რეკორდი იდება!)"
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                  />
                  <button
                    type="button"
                    onClick={handleQuickAddSlogan}
                    disabled={!newSloganInput.trim() || isSyncingSlogans}
                    className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>დამატება</span>
                  </button>
                </div>

                <textarea
                  value={customSlogansText}
                  onChange={(e) => onChangeCustomSlogansText(e.target.value)}
                  rows={5}
                  placeholder={'თითო სლოგანი ახალ ხაზზე:\nყოჩაღ!\nნადირი ხარ!\nარ გაჩერდე!'}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 p-3.5 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500/40 resize-y leading-relaxed"
                />
              </section>
            </div>
          )}

          {/* ===================== TAB 2: WORKOUTS, PROGRAMS & DATA EDITOR ===================== */}
          {activeTab === 'workouts' && (
            <div className="space-y-5">
              {inlineSavedNotice && (
                <div className="px-4 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                  {inlineSavedNotice}
                </div>
              )}

              {/* Active Program Manager */}
              <section id="sec-workouts-program" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-orange-500" />
                      <span>აქტიური სავარჯიშო პროგრამა (სპლიტი)</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      შეცვალეთ პროგრამა, გადაარქვით სახელი, შექმენით ახალი ან გაანულეთ კვირა
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={onResetWeekPrompt}
                    className="min-h-[44px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>ახალი კვირა (განულება)</span>
                  </button>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <select
                    value={currentProgram.id}
                    onChange={(e) => {
                      const found = allPrograms.find((p) => p.id === e.target.value);
                      if (found) onSelectProgram(found);
                    }}
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                    aria-label="აქტიური პროგრამის არჩევა"
                  >
                    {allPrograms.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} ({p.daysPerWeek} დღე)
                      </option>
                    ))}
                  </select>

                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => onEditProgram(currentProgram)}
                      className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                      <span>სახელი</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenCreateProgram}
                      className="min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>ახალი სპლიტი</span>
                    </button>

                    <button
                      type="button"
                      onClick={onOpenProgramsModal}
                      className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                    >
                      <Layers className="w-3.5 h-3.5 text-orange-500" />
                      <span>ყველა სპლიტი</span>
                    </button>

                    {isBuiltInProgram && (
                      <button
                        type="button"
                        onClick={() => {
                          onResetSplitToOriginal(currentProgram.id);
                          flashNotice('სპლიტი დაბრუნდა საწყის ვერსიაზე ✓');
                        }}
                        className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1.5"
                        title="საწყისი სპლიტის აღდგენა"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>საწყისი</span>
                      </button>
                    )}

                    {currentProgram.id !== 'original_split' && (
                      <button
                        type="button"
                        onClick={() => onDeleteProgram(currentProgram.id)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-rose-500/30 text-rose-500 hover:bg-rose-500/10 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>წაშლა</span>
                      </button>
                    )}
                  </div>
                </div>
              </section>

              {/* Day-by-Day & Exercise Inline Editor */}
              {activeEditDay && (
                <section id="sec-workouts-days" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-orange-500" />
                        <span>დღეებისა და ვარჯიშების სრული რედაქტორი</span>
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        აირჩიეთ დღე და შეცვალეთ სათაური, დასვენება, ვარჯიშები, სეტები ან წონები
                      </p>
                    </div>
                  </div>

                  {/* Day Switcher */}
                  <div className="grid grid-cols-7 gap-1.5">
                    {days.map((d) => {
                      const isSel = d.id === activeEditDay.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setEditDayId(d.id);
                            onSelectDay(d.id);
                            setEditingInlineExId(null);
                          }}
                          className={`min-h-[44px] py-2 px-1 rounded-xl border text-center transition-colors ${
                            isSel
                              ? 'border-orange-500 bg-orange-600 text-white'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 text-slate-700 dark:text-slate-300 hover:border-orange-400'
                          }`}
                        >
                          <div className="text-xs font-black">{d.shortName}</div>
                          <div
                            className={`text-[10px] font-mono tabular-nums ${
                              isSel ? 'text-orange-100' : 'text-slate-400'
                            }`}
                          >
                            {d.isRestDay ? 'დასვ.' : `${d.exercises.length}ვ`}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Selected Day Title, Rest Toggle, and Move/Copy/Swap */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-4 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_auto] gap-2.5 items-center">
                      <input
                        type="text"
                        value={dayTitleDraft}
                        onChange={(e) => setDayTitleDraft(e.target.value)}
                        placeholder="დღის ფოკუსი (მაგ: მკერდი + ტრიცეფსი)"
                        className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 text-sm font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500/40"
                      />

                      <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center gap-2 cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                        <input
                          type="checkbox"
                          checked={activeEditDay.isRestDay}
                          onChange={(e) => {
                            const isRest = e.target.checked;
                            onSaveDay({
                              ...activeEditDay,
                              isRestDay: isRest,
                              title: isRest
                                ? 'დასვენება'
                                : dayTitleDraft.trim() && dayTitleDraft !== 'დასვენება'
                                ? dayTitleDraft.trim()
                                : 'სავარჯიშო დღე',
                            });
                            flashNotice(`${activeEditDay.name} განახლდა ✓`);
                          }}
                          className="w-4 h-4 accent-orange-600 rounded"
                        />
                        <span>დასვენების დღე</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveDay({
                            ...activeEditDay,
                            title: dayTitleDraft.trim() || activeEditDay.title,
                          });
                          flashNotice(`${activeEditDay.name}-ის სათაური შენახულია ✓`);
                        }}
                        className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>შენახვა</span>
                      </button>
                    </div>

                    {/* Move / Copy / Swap Day */}
                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center gap-2.5">
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300 shrink-0">
                        {activeEditDay.name}-ის ვარჯიშების გადატანა →
                      </span>

                      <select
                        value={targetMoveDayId}
                        onChange={(e) => setTargetMoveDayId(e.target.value)}
                        className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white"
                      >
                        {days
                          .filter((d) => d.id !== activeEditDay.id)
                          .map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.name} ({d.isRestDay ? 'დასვენება' : d.title})
                            </option>
                          ))}
                      </select>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onMoveOrCopyDay(activeEditDay.id, targetMoveDayId, 'move');
                            setEditDayId(targetMoveDayId);
                            flashNotice('ვარჯიში გადმოტანილია ✓');
                          }}
                          className="min-h-[44px] px-3 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <MoveRight className="w-3.5 h-3.5" />
                          <span>გადატანა</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMoveOrCopyDay(activeEditDay.id, targetMoveDayId, 'copy');
                            flashNotice('ვარჯიში დაკოპირდა ✓');
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>კოპირება</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onMoveOrCopyDay(activeEditDay.id, targetMoveDayId, 'swap');
                            flashNotice('დღეები გაიცვალა ✓');
                          }}
                          className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1"
                        >
                          <ArrowRightLeft className="w-3.5 h-3.5" />
                          <span>გაცვლა</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Exercises List + Inline Editor */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <h3 className="text-xs font-black uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        {activeEditDay.name} · ვარჯიშები ({activeEditDay.exercises.length})
                      </h3>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenFitPassForDay(activeEditDay.id)}
                          className="min-h-[44px] px-3 rounded-xl border border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-600 dark:text-cyan-400 text-xs font-bold flex items-center gap-1"
                        >
                          <Waves className="w-3.5 h-3.5" />
                          <span>+ FitPass</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAddExerciseForDay(activeEditDay.id)}
                          className="min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>ვარჯიშის დამატება</span>
                        </button>
                      </div>
                    </div>

                    {activeEditDay.exercises.length === 0 ? (
                      <div className="p-6 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500 dark:text-slate-400">
                        ამ დღეზე ვარჯიშები არ არის. დაამატეთ ვარჯიში ან გადმოიტანეთ სხვა დღიდან.
                      </div>
                    ) : (
                      <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                        {activeEditDay.exercises.map((ex, idx) => {
                          const isEditing = editingInlineExId === ex.id;
                          return (
                            <div
                              key={ex.id}
                              className="p-3.5 bg-white dark:bg-slate-900 space-y-3"
                            >
                              {!isEditing ? (
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                  <div className="min-w-0">
                                    <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                      {idx + 1}. {ex.name}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                                      <span>{ex.muscleGroup}</span>
                                      <span>·</span>
                                      <span className="font-mono tabular-nums">
                                        {ex.defaultSets}×{ex.defaultReps}
                                      </span>
                                      {ex.suggestedWeights && ex.suggestedWeights.length > 0 && (
                                        <>
                                          <span>·</span>
                                          <span className="font-mono text-orange-600 dark:text-orange-400">
                                            {ex.suggestedWeights.join(' / ')}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-1 shrink-0">
                                    <button
                                      type="button"
                                      disabled={idx === 0}
                                      onClick={() =>
                                        onReorderExerciseInDay(activeEditDay.id, idx, idx - 1)
                                      }
                                      className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                                      aria-label="ზემოთ აწევა"
                                    >
                                      <ArrowUp className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={idx === activeEditDay.exercises.length - 1}
                                      onClick={() =>
                                        onReorderExerciseInDay(activeEditDay.id, idx, idx + 1)
                                      }
                                      className="w-10 h-10 rounded-lg border border-slate-200 dark:border-slate-800 flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white disabled:opacity-30"
                                      aria-label="ქვემოთ ჩაწევა"
                                    >
                                      <ArrowDown className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => startInlineEditExercise(ex)}
                                      className="h-10 px-3 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-orange-500/15 text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1"
                                    >
                                      <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                                      <span>შეცვლა</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => onOpenEditExerciseModal(activeEditDay.id, ex)}
                                      className="h-10 px-2.5 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 hover:text-orange-500"
                                      title="დეტალური ფანჯარა (რჩევები, სუნთქვა)"
                                    >
                                      დეტალები
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteExerciseInDay(activeEditDay.id, ex.id);
                                        flashNotice('ვარჯიში წაიშალა');
                                      }}
                                      className="w-10 h-10 rounded-lg border border-rose-500/25 text-rose-500 hover:bg-rose-500/10 flex items-center justify-center"
                                      aria-label="წაშლა"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ) : (
                                <div className="space-y-3 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl border border-orange-500/30">
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <div>
                                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                        დასახელება
                                      </label>
                                      <input
                                        type="text"
                                        value={exDraft.name}
                                        onChange={(e) =>
                                          setExDraft((p) => ({ ...p, name: e.target.value }))
                                        }
                                        className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white"
                                      />
                                    </div>

                                    <div>
                                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                        კუნთის ჯგუფი
                                      </label>
                                      <select
                                        value={exDraft.muscleGroup}
                                        onChange={(e) =>
                                          setExDraft((p) => ({
                                            ...p,
                                            muscleGroup: e.target.value,
                                          }))
                                        }
                                        className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-bold text-slate-900 dark:text-white"
                                      >
                                        {MUSCLE_GROUPS.map((m) => (
                                          <option key={m} value={m}>
                                            {m}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  </div>

                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                                    <div>
                                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                        მისვლები (სეტები)
                                      </label>
                                      <input
                                        type="number"
                                        min={1}
                                        max={12}
                                        value={exDraft.defaultSets}
                                        onChange={(e) =>
                                          setExDraft((p) => ({
                                            ...p,
                                            defaultSets: Number(e.target.value),
                                          }))
                                        }
                                        className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                                      />
                                    </div>

                                    <div>
                                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                        გამეორებები
                                      </label>
                                      <input
                                        type="text"
                                        value={exDraft.defaultReps}
                                        onChange={(e) =>
                                          setExDraft((p) => ({ ...p, defaultReps: e.target.value }))
                                        }
                                        className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                                      />
                                    </div>

                                    <div className="col-span-2 sm:col-span-1">
                                      <label className="text-[11px] font-bold text-slate-500 block mb-1">
                                        წონები (მძიმით: 20, 30, 40)
                                      </label>
                                      <input
                                        type="text"
                                        value={exDraft.weightsText}
                                        onChange={(e) =>
                                          setExDraft((p) => ({ ...p, weightsText: e.target.value }))
                                        }
                                        placeholder="20kg, 25kg, 30kg"
                                        className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono text-slate-900 dark:text-white"
                                      />
                                    </div>
                                  </div>

                                  <div className="flex justify-end gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setEditingInlineExId(null)}
                                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300"
                                    >
                                      გაუქმება
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => commitInlineExercise(ex)}
                                      className="h-9 px-4 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      <span>შენახვა</span>
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>
          )}

          {/* ===================== TAB 3: PROFILE & DAILY HABITS ===================== */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Saved & Shared App Profiles */}
              {currentProfileSummary &&
                onSaveNewProfile &&
                onUpdateSavedProfile &&
                onApplySavedProfile &&
                onRenameSavedProfile &&
                onDeleteSavedProfile &&
                onSelectIncomingProfileForImport &&
                onImportProfileFile &&
                onShareProfile && (
                  <section
                    id="sec-profile-saved"
                    className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4"
                  >
                    <div>
                      <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-orange-500" />
                        <span>პროფილები, გაზიარება და პარამეტრების გადართვა</span>
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        შეინახეთ სრული კონფიგურაცია (თემა, ფონტი, შეტყობინებები, ასისტენტი და ვარჯიშები),
                        აირჩიეთ სასურველი პროფილი, გადაარქვით ან გაუზიარეთ მეგობრებს
                      </p>
                    </div>

                    <ProfilesPanel
                      savedProfiles={savedProfiles}
                      activeSavedProfileId={activeSavedProfileId}
                      incomingSharedProfiles={incomingSharedProfiles}
                      authUser={authUser}
                      currentProfileSummary={currentProfileSummary}
                      currentProgramTitle={currentProgram.title}
                      onSaveNewProfile={onSaveNewProfile}
                      onUpdateActiveProfile={onUpdateSavedProfile}
                      onApplyProfile={onApplySavedProfile}
                      onRenameProfile={onRenameSavedProfile}
                      onDeleteProfile={onDeleteSavedProfile}
                      onSelectIncomingProfile={onSelectIncomingProfileForImport}
                      onImportProfileFile={onImportProfileFile}
                      onShareProfile={onShareProfile}
                      onSignIn={async () => {
                        onSignInForSlogans();
                      }}
                    />
                  </section>
                )}

              {/* Biometrics & Profile Editor */}
              <form
                id="sec-profile-bio"
                onSubmit={handleSubmitProfile}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <UserIcon className="w-4 h-4 text-orange-500" />
                      <span>ათლეტის პროფილი და ბიომეტრია</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      ეს მონაცემები გამოიყენება კალორიებისა და AI მწვრთნელის რჩევების გამოსათვლელად
                    </p>
                  </div>

                  <button
                    type="submit"
                    className="min-h-[44px] px-5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <Save className="w-4 h-4" />
                    <span>{profileSavedToast ? 'შენახულია ✓' : 'პროფილის შენახვა'}</span>
                  </button>
                </div>

                {/* Live Calculated Metrics Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">BMI ინდექსი</div>
                    <div className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      {metrics.bmi}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">საბაზო BMR</div>
                    <div className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-white">
                      {metrics.bmr}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">სამიზნე კკალ</div>
                    <div className="text-lg font-black font-mono tabular-nums text-orange-600 dark:text-orange-400">
                      {metrics.targetCalories}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500">ცილა / დღე</div>
                    <div className="text-lg font-black font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
                      {metrics.targetProteinGrams}გ
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 col-span-2 sm:col-span-1">
                    <div className="text-[11px] text-slate-500">წყლის ნორმა</div>
                    <div className="text-lg font-black font-mono tabular-nums text-sky-600 dark:text-sky-400">
                      {metrics.targetWaterLiters}ლ
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      სახელი
                    </label>
                    <input
                      type="text"
                      value={profileForm.name}
                      onChange={(e) => setProfileForm((p) => ({ ...p, name: e.target.value }))}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      ასაკი
                    </label>
                    <input
                      type="number"
                      min={14}
                      max={95}
                      value={profileForm.age || ''}
                      onChange={(e) =>
                        setProfileForm((p) => ({ ...p, age: Number(e.target.value) || undefined }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      სქესი
                    </label>
                    <select
                      value={profileForm.gender || 'male'}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          gender: e.target.value as 'male' | 'female' | 'other',
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="male">მამრობითი</option>
                      <option value="female">მდედრობითი</option>
                      <option value="other">სხვა</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      წონა (კგ)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={profileForm.weightKg || ''}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          weightKg: Number(e.target.value) || undefined,
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      სიმაღლე (სმ)
                    </label>
                    <input
                      type="number"
                      value={profileForm.heightCm || ''}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          heightCm: Number(e.target.value) || undefined,
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      სამიზნე წონა (კგ)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={profileForm.targetWeightKg || ''}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          targetWeightKg: Number(e.target.value) || undefined,
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm font-mono text-slate-900 dark:text-white"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      მთავარი მიზანი
                    </label>
                    <select
                      value={profileForm.primaryGoal}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          primaryGoal: e.target.value as UserProfile['primaryGoal'],
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="hypertrophy">კუნთოვანი მასა (ჰიპერტროფია)</option>
                      <option value="strength">ძალისმიერი ბაზა</option>
                      <option value="fat_loss">ცხიმის წვა & რელიეფი</option>
                      <option value="health_mobility">ჯანმრთელობა & ტონუსი</option>
                      <option value="endurance">გამძლეობა</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      გამოცდილება
                    </label>
                    <select
                      value={profileForm.experienceLevel}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          experienceLevel: e.target.value as UserProfile['experienceLevel'],
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="beginner">დამწყები (0-1 წელი)</option>
                      <option value="intermediate">საშუალო (1-3 წელი)</option>
                      <option value="advanced">გამოცდილი (3-5 წელი)</option>
                      <option value="athlete">ათლეტი (5+ წელი)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      აქტივობის დონე
                    </label>
                    <select
                      value={profileForm.activityLevel}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          activityLevel: e.target.value as UserProfile['activityLevel'],
                        }))
                      }
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    >
                      <option value="sedentary">მჯდომარე</option>
                      <option value="light">მსუბუქი</option>
                      <option value="moderate">საშუალო (3-4 ვარჯიში)</option>
                      <option value="very_active">მაღალი დატვირთვა</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className="text-xs font-bold text-slate-600 dark:text-slate-300 block mb-1">
                      ტრავმები / შეზღუდვები / შენიშვნები
                    </label>
                    <input
                      type="text"
                      value={profileForm.injuriesOrLimitations || ''}
                      onChange={(e) =>
                        setProfileForm((p) => ({
                          ...p,
                          injuriesOrLimitations: e.target.value,
                        }))
                      }
                      placeholder="მაგ: მხრის დისკომფორტი, მუხლის ტრავმა ან არანაირი"
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                </div>
              </form>

              {/* Today's Daily Habits Editor */}
              <section id="sec-profile-habits" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div>
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Droplet className="w-4 h-4 text-sky-500" />
                    <span>დღის ჩვევები & აღდგენა</span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    წყლის, ნაბიჯების, ძილისა და გახურების მონაცემების შეცვლა
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-sky-600 dark:text-sky-400">
                        <Droplet className="w-4 h-4" />
                        <span>წყალი (მლ)</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {todayHabits.waterMl} / {todayHabits.waterGoalMl} მლ
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">მიღებული</label>
                        <input
                          type="number"
                          min={0}
                          step={50}
                          value={todayHabits.waterMl}
                          onChange={(e) =>
                            onUpdateHabits({
                              ...todayHabits,
                              waterMl: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">დღის მიზანი</label>
                        <input
                          type="number"
                          min={500}
                          step={250}
                          value={todayHabits.waterGoalMl}
                          onChange={(e) =>
                            onUpdateHabits({
                              ...todayHabits,
                              waterGoalMl: Math.max(500, Number(e.target.value) || 2500),
                            })
                          }
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateHabits({ ...todayHabits, waterMl: todayHabits.waterMl + 250 })
                        }
                        className="flex-1 min-h-[40px] rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold"
                      >
                        +250 მლ
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateHabits({ ...todayHabits, waterMl: todayHabits.waterMl + 500 })
                        }
                        className="flex-1 min-h-[40px] rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-xs font-bold"
                      >
                        +500 მლ
                      </button>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                        <Footprints className="w-4 h-4" />
                        <span>ნაბიჯები</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200">
                        {todayHabits.steps.toLocaleString()} /{' '}
                        {todayHabits.stepsGoal.toLocaleString()}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">დღევანდელი</label>
                        <input
                          type="number"
                          min={0}
                          step={500}
                          value={todayHabits.steps}
                          onChange={(e) =>
                            onUpdateHabits({
                              ...todayHabits,
                              steps: Math.max(0, Number(e.target.value) || 0),
                            })
                          }
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-500 block mb-1">მიზანი</label>
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          value={todayHabits.stepsGoal}
                          onChange={(e) =>
                            onUpdateHabits({
                              ...todayHabits,
                              stepsGoal: Math.max(1000, Number(e.target.value) || 10000),
                            })
                          }
                          className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs font-mono font-bold text-slate-900 dark:text-white"
                        />
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateHabits({ ...todayHabits, steps: todayHabits.steps + 1000 })
                        }
                        className="flex-1 min-h-[40px] rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
                      >
                        +1,000
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateHabits({ ...todayHabits, steps: todayHabits.steps + 3000 })
                        }
                        className="flex-1 min-h-[40px] rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                      >
                        +3,000
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                      <Moon className="w-4 h-4 text-indigo-400" />
                      <span>ძილი (საათი)</span>
                    </span>
                    <input
                      type="number"
                      min={3}
                      max={14}
                      step={0.5}
                      value={todayHabits.sleepHours}
                      onChange={(e) =>
                        onUpdateHabits({
                          ...todayHabits,
                          sleepHours: Math.max(3, Math.min(14, Number(e.target.value) || 8)),
                        })
                      }
                      className="w-20 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-center text-xs font-mono font-bold text-slate-900 dark:text-white"
                    />
                  </div>

                  <label className="min-h-[44px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span>დილის გახურება</span>
                    <input
                      type="checkbox"
                      checked={todayHabits.mobilityDone}
                      onChange={(e) =>
                        onUpdateHabits({ ...todayHabits, mobilityDone: e.target.checked })
                      }
                      className="w-4 h-4 accent-orange-600 rounded"
                    />
                  </label>

                  <label className="min-h-[44px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between cursor-pointer text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span>სუფთა კვება</span>
                    <input
                      type="checkbox"
                      checked={todayHabits.cleanDietDone}
                      onChange={(e) =>
                        onUpdateHabits({ ...todayHabits, cleanDietDone: e.target.checked })
                      }
                      className="w-4 h-4 accent-orange-600 rounded"
                    />
                  </label>
                </div>
              </section>
            </div>
          )}

          {/* ===================== TAB 4: REMINDERS & LIVE NOTIFICATIONS ===================== */}
          {activeTab === 'reminders' && (
            <div className="space-y-5">
              <section id="sec-reminders-main" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <BellRing className="w-4 h-4 text-orange-500" />
                      <span>დღის შეხსენება & სისტემური შეტყობინებები</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isNativeAndroid
                        ? 'ვარჯიშის დაწყებისას გარე ეკრანზე და ჩამოსაშლელ შეტყობინებების დაფაზე გამოდის ინტერაქტიული ჩექლისტი'
                        : 'არჩეულ კვირის დღეებში ეკრანზე გამოჩნდება იმ დღის ვარჯიშის გეგმა ან დასვენების დღის შეტყობინება'}
                    </p>
                  </div>

                  <label className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 flex items-center gap-2.5 cursor-pointer shrink-0">
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
                      {activeReminders.enabled ? 'შეხსენებები ჩართულია' : 'გამორთულია'}
                    </span>
                    <input
                      type="checkbox"
                      checked={activeReminders.enabled}
                      onChange={(e) =>
                        onChangeReminderSettings?.({
                          ...activeReminders,
                          enabled: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-orange-600 rounded"
                    />
                  </label>
                </div>

                {/* Time & Notification Permission Strip */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-2.5">
                    <label
                      htmlFor="reminder-time-input"
                      className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5"
                    >
                      <Clock className="w-4 h-4 text-orange-500" />
                      <span>შეხსენების სასურველი დრო</span>
                    </label>
                    <div className="flex items-center gap-3">
                      <input
                        id="reminder-time-input"
                        type="time"
                        disabled={!activeReminders.enabled}
                        value={activeReminders.time || '18:00'}
                        onChange={(e) =>
                          onChangeReminderSettings?.({
                            ...activeReminders,
                            time: e.target.value || '18:00',
                            lastTriggeredDate: undefined,
                          })
                        }
                        className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono font-bold text-base text-slate-900 dark:text-white disabled:opacity-40"
                      />
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        არჩეულ დროს გამოიტანს დღის შეხსენებას
                      </span>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                        <Bell className="w-4 h-4 text-orange-500" />
                        <span>ტელეფონის შეტყობინებების ველი</span>
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          notificationPermission === 'granted'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : notificationPermission === 'denied'
                            ? 'text-rose-500'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {notificationPermission === 'granted'
                          ? 'ნებადართულია ✓'
                          : notificationPermission === 'denied'
                          ? 'დაბლოკილია — ჩართეთ ნებართვა'
                          : notificationPermission === 'unsupported'
                          ? 'მხოლოდ აპის შიდა რეჟიმი'
                          : 'არ არის ჩართული'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {notificationPermission !== 'granted' &&
                        notificationPermission !== 'unsupported' &&
                        onRequestNotificationPermission && (
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await onRequestNotificationPermission();
                              setReminderTestMsg(
                                res === 'granted'
                                  ? 'სისტემური შეტყობინებები ჩაირთო ✓'
                                  : 'გთხოვთ აპის პარამეტრებში ჩართოთ შეტყობინებები'
                              );
                              window.setTimeout(() => setReminderTestMsg(null), 4000);
                            }}
                            className="min-h-[44px] px-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>
                              {notificationPermission === 'denied'
                                ? 'პარამეტრებში ჩართვა'
                                : 'ნებართვის ჩართვა'}
                            </span>
                          </button>
                        )}

                      {onTriggerTestReminder && (
                        <button
                          type="button"
                          onClick={async () => {
                            const freshDiag = isNativeAndroid && onRefreshNativeDiagnostics
                              ? await onRefreshNativeDiagnostics()
                              : nativeDiagnostics;

                            if (
                              isNativeAndroid &&
                              freshDiag &&
                              (!freshDiag.postNotificationsGranted || !freshDiag.appNotificationsEnabled) &&
                              onRequestNotificationPermission
                            ) {
                              const perm = await onRequestNotificationPermission();
                              if (perm !== 'granted') {
                                setReminderTestMsg(
                                  'თუ Notifications გადამრთველი ნაცრისფერია: გახსნილ App Info ეკრანზე → ზედა მარჯვენა ⋮ → «შეზღუდული პარამეტრების დაშვება» (Allow restricted settings)'
                                );
                                window.setTimeout(() => setReminderTestMsg(null), 6500);
                                return;
                              }
                            } else if (
                              notificationPermission !== 'granted' &&
                              onRequestNotificationPermission
                            ) {
                              const perm = await onRequestNotificationPermission();
                              if (perm !== 'granted') {
                                setReminderTestMsg('შეტყობინებების ნებართვა გამორთულია');
                                window.setTimeout(() => setReminderTestMsg(null), 4500);
                                return;
                              }
                            }

                            const afterDiag = isNativeAndroid && onRefreshNativeDiagnostics
                              ? await onRefreshNativeDiagnostics()
                              : freshDiag;

                            if (isNativeAndroid && afterDiag?.firstBlockingIssue?.severity === 'critical') {
                              const issue = afterDiag.firstBlockingIssue;
                              setReminderTestMsg(`გამორთულია: ${issue.title} — გადაყვანილი ხართ კონკრეტულ პარამეტრში`);
                              void openNativeSpecificSetting(issue.settingTarget);
                              window.setTimeout(() => setReminderTestMsg(null), 5500);
                              return;
                            }

                            onTriggerTestReminder();
                            setReminderTestMsg(
                              isNativeAndroid
                                ? 'გარე ეკრანის შეხსენება გაიგზავნა შეტყობინებების დაფაზე ✓'
                                : 'დღევანდელი გეგმის შეხსენება გაიგზავნა ✓'
                            );
                            window.setTimeout(() => setReminderTestMsg(null), 4000);
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-500/60 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5"
                        >
                          <BellRing className="w-3.5 h-3.5 text-orange-500" />
                          <span>შეხსენების ტესტი</span>
                        </button>
                      )}

                      {isNativeAndroid && notificationPermission !== 'granted' && (
                        <button
                          type="button"
                          onClick={() => void openNativeSpecificSetting('app_details')}
                          className="min-h-[44px] px-3.5 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-black flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>App Info (⋮ დაშვება)</span>
                        </button>
                      )}

                      {isNativeAndroid && (
                        <button
                          type="button"
                          onClick={() => void openNativeNotificationSettings()}
                          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-orange-500/60 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-orange-500" />
                          <span>სისტემური პარამეტრები</span>
                        </button>
                      )}
                    </div>

                    {isNativeAndroid && nativeDiagnostics && (
                      <div className="mt-3 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                              <ShieldCheck className={`w-4 h-4 ${nativeDiagnostics.allOptimal ? 'text-emerald-500' : 'text-amber-500'}`} />
                              <span>Samsung / Android სისტემური შემოწმება</span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">
                              {nativeDiagnostics.deviceModel || 'Android'} · Android {nativeDiagnostics.androidVersion || ''}
                            </div>
                          </div>
                          {onRefreshNativeDiagnostics && (
                            <button
                              type="button"
                              onClick={() => void onRefreshNativeDiagnostics()}
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:border-orange-500/50 flex items-center gap-1"
                            >
                              <RefreshCw className="w-3 h-3 text-orange-500" />
                              <span>განახლება</span>
                            </button>
                          )}
                        </div>

                        {nativeDiagnostics.firstBlockingIssue && (
                          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-black text-rose-600 dark:text-rose-400">
                                  {nativeDiagnostics.firstBlockingIssue.title}
                                </div>
                                <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                                  {nativeDiagnostics.firstBlockingIssue.description}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  void openNativeSpecificSetting(
                                    nativeDiagnostics.firstBlockingIssue!.settingTarget
                                  )
                                }
                                className="px-3 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-black shrink-0"
                              >
                                {nativeDiagnostics.firstBlockingIssue.settingTarget === 'app_details'
                                  ? 'App Info გახსნა (⋮) →'
                                  : nativeDiagnostics.firstBlockingIssue.settingTarget === 'request_runtime'
                                    ? 'ნებართვის მოთხოვნა →'
                                    : 'პირდაპირ გადასვლა →'}
                              </button>
                            </div>
                            {(!nativeDiagnostics.postNotificationsGranted || !nativeDiagnostics.appNotificationsEnabled) && (
                              <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[11px] text-slate-700 dark:text-slate-200 space-y-1">
                                <div className="font-black text-amber-700 dark:text-amber-300">
                                  თუ Samsung-ზე «შეტყობინების დაშვება» ნაცრისფერია და არ ირთვება:
                                </div>
                                <div>
                                  1) დააჭირეთ <strong>App Info გახსნა</strong> → 2) ზედა მარჯვენა კუთხეში შეეხეთ <strong>⋮ (3 წერტილს)</strong> → 3) აირჩიეთ <strong>«შეზღუდული პარამეტრების დაშვება» (Allow restricted settings)</strong> და დაადასტურეთ PIN/თითის ანაბეჭდით → 4) შემდეგ შედით Notifications-ში და ჩართეთ.
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {[
                            {
                              label: '1. აპის შეტყობინებები',
                              ok: nativeDiagnostics.appNotificationsEnabled && nativeDiagnostics.postNotificationsGranted,
                              target: nativeDiagnostics.canRequestRuntimePrompt
                                ? ('request_runtime' as const)
                                : !nativeDiagnostics.postNotificationsGranted
                                  ? ('app_details' as const)
                                  : ('app_notifications' as const),
                            },
                            {
                              label: '2. ვარჯიშის ჩექლისტის არხი',
                              ok: nativeDiagnostics.liveChannelEnabled && nativeDiagnostics.liveChannelImportance >= 3,
                              target: 'live_channel' as const,
                            },
                            {
                              label: '3. დღის შეხსენების არხი',
                              ok: nativeDiagnostics.reminderChannelEnabled,
                              target: 'reminder_channel' as const,
                            },
                            {
                              label: '4. დაბლოკილი ეკრანი (Details / ჩვენება)',
                              ok:
                                nativeDiagnostics.lockscreenNotificationsEnabled &&
                                nativeDiagnostics.lockscreenPrivateContentAllowed &&
                                nativeDiagnostics.liveChannelLockscreenPublic,
                              target: !nativeDiagnostics.liveChannelLockscreenPublic
                                ? ('live_channel' as const)
                                : ('lockscreen' as const),
                            },
                            {
                              label: '5. ბატარეის შეზღუდვა (Unrestricted)',
                              ok: nativeDiagnostics.batteryUnrestricted && !nativeDiagnostics.backgroundRestricted,
                              target: 'battery' as const,
                            },
                            {
                              label: '6. Do Not Disturb (DND)',
                              ok: !nativeDiagnostics.dndActive,
                              target: 'dnd' as const,
                            },
                          ].map((row) => (
                            <button
                              key={row.label}
                              type="button"
                              onClick={() => void openNativeSpecificSetting(row.target)}
                              className={`p-2 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                                row.ok
                                  ? 'border-emerald-500/25 bg-emerald-500/5 hover:border-emerald-500/40'
                                  : 'border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/15'
                              }`}
                            >
                              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate">
                                {row.label}
                              </span>
                              <span
                                className={`text-[10px] font-black shrink-0 ${
                                  row.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                                }`}
                              >
                                {row.ok ? '✓ მზადაა' : 'ჩართვა →'}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {reminderTestMsg && (
                      <p className={`text-[11px] font-bold ${
                        reminderTestMsg.includes('დაბლოკილია') || reminderTestMsg.includes('გამორთულია')
                          ? 'text-rose-500'
                          : 'text-emerald-600 dark:text-emerald-400'
                      }`}>
                        {reminderTestMsg}
                      </p>
                    )}
                  </div>
                </div>

                {/* Weekday Reminder Selection */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      კვირის დღეები (სპლიტის მიხედვით)
                    </h3>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        disabled={!activeReminders.enabled}
                        onClick={() =>
                          onChangeReminderSettings?.({
                            ...activeReminders,
                            days: days.map((d) => d.id),
                          })
                        }
                        className="font-bold text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-40"
                      >
                        ყველა დღე
                      </button>
                      <span className="text-slate-300 dark:text-slate-700">|</span>
                      <button
                        type="button"
                        disabled={!activeReminders.enabled}
                        onClick={() =>
                          onChangeReminderSettings?.({
                            ...activeReminders,
                            days: days.filter((d) => !d.isRestDay).map((d) => d.id),
                          })
                        }
                        className="font-bold text-slate-600 dark:text-slate-300 hover:underline disabled:opacity-40"
                      >
                        მხოლოდ სავარჯიშო დღეები
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                    {days.map((d) => {
                      const isDayOn = activeReminders.days.includes(d.id);
                      const isRest = d.isRestDay || d.exercises.length === 0;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          disabled={!activeReminders.enabled}
                          onClick={() => {
                            const nextDays = isDayOn
                              ? activeReminders.days.filter((id) => id !== d.id)
                              : [...activeReminders.days, d.id];
                            onChangeReminderSettings?.({
                              ...activeReminders,
                              days: nextDays,
                            });
                          }}
                          className={`min-h-[68px] p-2.5 rounded-xl border text-left flex flex-col justify-between gap-1 transition-all disabled:opacity-40 ${
                            isDayOn
                              ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white ring-1 ring-orange-500/30'
                              : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full">
                            <span className="text-xs font-black">{d.shortName}</span>
                            {isDayOn && (
                              <Check className="w-3.5 h-3.5 text-orange-500 stroke-[3]" />
                            )}
                          </div>
                          <span className="text-[10px] leading-tight line-clamp-2 flex items-center gap-1">
                            {isRest ? (
                              <>
                                <MoonStar className="w-3 h-3 text-amber-500 shrink-0" />
                                <span>დასვენება</span>
                              </>
                            ) : (
                              <span className="font-semibold text-slate-700 dark:text-slate-300 truncate">
                                {d.title}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Behavior Toggles */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <label className="min-h-[52px] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        დასვენების დღეებზე შეხსენება
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        გაჩვენოთ თუ დღეს აღდგენის დღეა
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!activeReminders.enabled}
                      checked={activeReminders.includeRestDays}
                      onChange={(e) =>
                        onChangeReminderSettings?.({
                          ...activeReminders,
                          includeRestDays: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-orange-600 rounded shrink-0"
                    />
                  </label>

                  <label className="min-h-[52px] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        ეკრანზე დღის ბარათი
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        მთავარ გვერდზე დღის გეგმის შეხსენება
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      disabled={!activeReminders.enabled}
                      checked={activeReminders.showOnScreenBanner}
                      onChange={(e) =>
                        onChangeReminderSettings?.({
                          ...activeReminders,
                          showOnScreenBanner: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-orange-600 rounded shrink-0"
                    />
                  </label>

                  <label className="min-h-[52px] p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between gap-3 cursor-pointer">
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
                        ვარჯიშის პირდაპირი შეტყობინება
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        სტატუს-ბარში აქტიური ვარჯიშის მართვა (სეტის მონიშვნა / შემდეგი)
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeReminders.liveWorkoutNotification !== false}
                      onChange={(e) =>
                        onChangeReminderSettings?.({
                          ...activeReminders,
                          liveWorkoutNotification: e.target.checked,
                        })
                      }
                      className="w-4 h-4 accent-orange-600 rounded shrink-0"
                    />
                  </label>
                </div>
              </section>
            </div>
          )}

          {/* ===================== TAB 5: APPEARANCE ===================== */}
          {activeTab === 'appearance' && (
            <div className="space-y-5">
              {/* Custom App Background Wallpaper & Contrast Scrim */}
              <section id="sec-appearance-bg" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      <ImageIcon className="w-4 h-4 text-orange-500" />
                      <span>აპის უკანა ფონის სურათი</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      დააყენე შენი ფოტო მთლიანი აპლიკაციის ფონად და დაარეგულირე სიმკვეთრე/დაბნელება
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => appBgInputRef.current?.click()}
                      className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Upload className="w-4 h-4" />
                      <span>{state.appBgImage ? 'სურათის შეცვლა' : 'სურათის ატვირთვა'}</span>
                    </button>

                    {state.appBgImage && (
                      <button
                        type="button"
                        onClick={() => onChangeAppBgImage(undefined)}
                        className="min-h-[44px] px-3.5 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-bold flex items-center gap-1.5"
                      >
                        <Trash2 className="w-4 h-4" />
                        <span>ფონის წაშლა</span>
                      </button>
                    )}
                  </div>
                </div>

                {state.appBgImage && (
                  <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-4 items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5">
                    <div className="relative h-28 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                      <img
                        src={state.appBgImage}
                        alt="აპის ფონის პრევიუ"
                        className="w-full h-full object-cover"
                      />
                      <div
                        className={`absolute inset-0 ${state.darkMode ? 'bg-slate-950' : 'bg-white'}`}
                        style={{ opacity: appBgDim }}
                      />
                      <span className="absolute bottom-2 left-2 text-[11px] font-bold text-slate-900 dark:text-white">
                        ფონის პრევიუ
                      </span>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-700 dark:text-slate-200">
                          ტექსტის კითხვადობის დაფარვა (Scrim)
                        </span>
                        <span className="font-mono font-bold tabular-nums text-orange-600 dark:text-orange-400">
                          {Math.round(appBgDim * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.85}
                        step={0.05}
                        value={appBgDim}
                        onChange={(e) => onChangeAppBgDim(parseFloat(e.target.value))}
                        className="w-full accent-orange-600 cursor-pointer"
                        aria-label="ფონის დაბნელების ინტენსივობა"
                      />
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        ნაკლები პროცენტი უფრო მკვეთრად აჩენს ფოტოს, მეტი პროცენტი კი ზრდის ტექსტის კონტრასტს.
                      </p>
                    </div>
                  </div>
                )}
              </section>

              {/* General & Front Screen Visibility */}
              <section id="sec-appearance-system" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Eye className="w-4 h-4 text-orange-500" />
                  <span>სისტემა, ხმა & ფრონტის ხედი</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleDarkMode(!state.darkMode)}
                    className="min-h-[48px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-orange-500/50"
                  >
                    <span className="flex items-center gap-2">
                      {state.darkMode ? (
                        <Moon className="w-4 h-4 text-indigo-400" />
                      ) : (
                        <Sun className="w-4 h-4 text-amber-500" />
                      )}
                      <span>{state.darkMode ? 'მუქი რეჟიმი' : 'ნათელი რეჟიმი'}</span>
                    </span>
                    <span className="text-orange-500">შეცვლა</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSound(!state.soundEnabled)}
                    className="min-h-[48px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100 hover:border-orange-500/50"
                  >
                    <span className="flex items-center gap-2">
                      {state.soundEnabled ? (
                        <Volume2 className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <VolumeX className="w-4 h-4 text-slate-400" />
                      )}
                      <span>ხმის ეფექტები</span>
                    </span>
                    <span className={state.soundEnabled ? 'text-emerald-500' : 'text-slate-400'}>
                      {state.soundEnabled ? 'ჩართ.' : 'გამორთ.'}
                    </span>
                  </button>

                  <div className="min-h-[48px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-xs font-bold text-slate-800 dark:text-slate-100">
                    <span className="flex items-center gap-2">
                      <Timer className="w-4 h-4 text-orange-500" />
                      <span>დასვენების ტაიმერი</span>
                    </span>
                    <select
                      value={state.restTimerSeconds}
                      onChange={(e) => onChangeRestTimer(Number(e.target.value) || 60)}
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 font-mono text-xs"
                    >
                      {[30, 45, 60, 90, 120, 180].map((sec) => (
                        <option key={sec} value={sec}>
                          {sec} წმ
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Front Visibility Toggles */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-xs font-bold text-slate-600 dark:text-slate-300">
                    ფრონტზე გამოსაჩენი ბლოკები (სტანდარტულად ჩანს მხოლოდ სამუშაო ვარჯიშები)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <label className="min-h-[44px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>დღეების ზოლი</span>
                      <input
                        type="checkbox"
                        checked={state.showDaySelectorBar !== false}
                        onChange={(e) => onToggleDaySelectorBar(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                    </label>
                    <label className="min-h-[44px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>აქტიური პროგრამის ზოლი</span>
                      <input
                        type="checkbox"
                        checked={state.showActiveProgramBar === true}
                        onChange={(e) => onToggleActiveProgramBar(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                    </label>
                    <label className="min-h-[44px] p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 flex items-center justify-between cursor-pointer text-xs font-bold text-slate-800 dark:text-slate-200">
                      <span>დღიური ჩვევების ზოლი</span>
                      <input
                        type="checkbox"
                        checked={state.showDailyHabitsBar === true}
                        onChange={(e) => onToggleDailyHabitsBar(e.target.checked)}
                        className="w-4 h-4 accent-orange-600 rounded"
                      />
                    </label>
                  </div>
                </div>
              </section>

              {/* Color Themes, Menu Style & Fonts */}
              <section id="sec-appearance-theme" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <Palette className="w-4 h-4 text-orange-500" />
                    <span>ფერები, მენიუ და შრიფტი</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTheme('orange');
                      onSelectMenuStyle('classic');
                      onSelectFontFamily('sport_pair');
                    }}
                    className="text-xs font-bold text-slate-500 hover:text-orange-500"
                  >
                    სტანდარტულზე დაბრუნება
                  </button>
                </div>

                {/* Color Themes */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {THEME_OPTIONS.map((t) => {
                    const selected = currentTheme === t.id;
                    const primary = t.id === 'system' ? (systemPrimaryHex || t.primaryHex) : t.primaryHex;
                    const accent = t.id === 'system' ? (systemAccentHex || t.accentHex) : t.accentHex;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => onSelectTheme(t.id)}
                        className={`min-h-[56px] p-3 rounded-xl border text-left flex items-center gap-2.5 transition-all ${
                          t.id === 'system' ? 'col-span-2 sm:col-span-1' : ''
                        } ${
                          selected
                            ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20 ring-1 ring-orange-500/40'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <span
                          className="w-6 h-6 rounded-lg shrink-0 flex items-center justify-center text-white shadow-sm"
                          style={{ background: `linear-gradient(135deg, ${primary}, ${accent})` }}
                        >
                          {selected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-bold text-slate-900 dark:text-white truncate block">
                            {t.name}
                          </span>
                          {t.id === 'system' && (
                            <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate block">
                              ტელეფონის სისტემური პალიტრა
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Menu Styles */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {MENU_STYLE_OPTIONS.map((m) => {
                    const selected = currentMenuStyle === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onSelectMenuStyle(m.id)}
                        className={`min-h-[56px] p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold text-slate-900 dark:text-white">
                          {m.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                          {m.description}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Font Families */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {FONT_FAMILY_OPTIONS.map((f) => {
                    const selected = currentFontFamily === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => onSelectFontFamily(f.id)}
                        style={{ fontFamily: f.fontFamilyCss }}
                        className={`min-h-[56px] p-3 rounded-xl border text-left transition-all ${
                          selected
                            ? 'border-orange-500 bg-orange-50/40 dark:bg-orange-950/20 ring-1 ring-orange-500/30'
                            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                        }`}
                      >
                        <div
                          className="text-xs font-extrabold text-slate-900 dark:text-white truncate"
                          style={{ fontFamily: f.headingFontFamilyCss || f.fontFamilyCss }}
                        >
                          {f.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {f.tagline}
                        </div>
                        <div
                          className="text-[10px] font-bold text-orange-600 dark:text-orange-400 tabular-nums mt-1 truncate"
                          style={{ fontFamily: f.monoFontFamilyCss || f.fontFamilyCss }}
                        >
                          12x · 00:45 · დაწყება
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {/* ===================== TAB 6: DATA, BACKUP & ANDROID APP ===================== */}
          {activeTab === 'data' && (
            <div className="space-y-5">
              {/* Files, Backup & Tools */}
              <section id="sec-data-tools" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3">
                <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Database className="w-4 h-4 text-orange-500" />
                  <span>ფაილები, გაზიარება და სარეზერვო ასლი</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {!isNativeAndroid && (
                    <button
                      type="button"
                      onClick={onOpenLocalSync}
                      className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                    >
                      <Folder className="w-4 h-4 text-orange-500 shrink-0" />
                      <span>ვიდეოების ფოლდერი (Sync)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onOpenDriveImport}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                  >
                    <HardDriveDownload className="w-4 h-4 text-indigo-500 shrink-0" />
                    <span>Google Drive იმპორტი</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenWeekOverview}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                  >
                    <Calendar className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>კვირის მიმოხილვა & ისტორია</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenShare}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                  >
                    <Share2 className="w-4 h-4 text-orange-500 shrink-0" />
                    <span>პროგრამის გაზიარება</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenApkShare || onOpenShare}
                    className="min-h-[48px] px-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:border-emerald-500/60 text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-2.5"
                  >
                    <Smartphone className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>APK ინსტალერის გაზიარება (.apk)</span>
                  </button>

                  <button
                    type="button"
                    onClick={onExportJson}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                  >
                    <Download className="w-4 h-4 text-sky-500 shrink-0" />
                    <span>{isNativeAndroid ? 'სარეზერვო ასლი (JSON გაზიარება)' : 'JSON მონაცემების ექსპორტი'}</span>
                  </button>

                  {!isNativeAndroid && (
                    <button
                      type="button"
                      onClick={onOpenInstall}
                      className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/50 text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2.5"
                    >
                      <Smartphone className="w-4 h-4 text-orange-500 shrink-0" />
                      <span>ეკრანზე დაყენება (PWA)</span>
                    </button>
                  )}
                </div>
              </section>

              {/* App Version & Android Native System Card */}
              <section id="sec-data-version" className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-black text-slate-900 dark:text-white flex items-center gap-2">
                      {isNativeAndroid ? (
                        <ShieldCheck className="w-4 h-4 text-emerald-500" />
                      ) : (
                        <RefreshCw className="w-4 h-4 text-orange-500" />
                      )}
                      <span>{isNativeAndroid ? 'Android APK ვერსია და სისტემა' : 'ვერსია და ავტო-განახლება'}</span>
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {isNativeAndroid
                        ? 'დაინსტალირებულია ავტონომიური Android აპლიკაცია — მონაცემები და ვარჯიშები მუშაობს ინტერნეტის გარეშეც'
                        : 'ყოველი განახლების შემდეგ აპი ავტომატურად ამოწმებს სერვერს და რეფრეშდება; აქვე შეგიძლიათ რეალურად გადაამოწმოთ ვერსია'}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {isNativeAndroid ? (
                      <>
                        <button
                          type="button"
                          onClick={onOpenApkShare || onOpenShare}
                          className="min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                          <span>APK ფაილის გაზიარება</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void openNativeNotificationSettings()}
                          className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
                        >
                          <Bell className="w-3.5 h-3.5" />
                          <span>შეტყობინებების პარამეტრები</span>
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={isCheckingVersion || isForcingRefresh}
                          onClick={handleCheckVersion}
                          className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/60 hover:border-orange-500/60 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 text-orange-500 ${isCheckingVersion ? 'animate-spin' : ''}`} />
                          <span>{isCheckingVersion ? 'მოწმდება...' : 'ვერსიის შემოწმება'}</span>
                        </button>

                        <button
                          type="button"
                          disabled={isForcingRefresh}
                          onClick={handleForceRefreshApp}
                          className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
                        >
                          <RotateCcw className={`w-3.5 h-3.5 ${isForcingRefresh ? 'animate-spin' : ''}`} />
                          <span>{isForcingRefresh ? 'ახლდება...' : 'სრული რეფრეში'}</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {isNativeAndroid ? 'Android APK ვერსია' : 'ეკრანზე გაშვებული ვერსია'}
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-mono text-lg font-black tabular-nums text-slate-900 dark:text-white">
                        {APP_VERSION}
                      </span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                        Build #{APP_BUILD_ID}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                      აწყობის დრო: {formatBuildDateTime(APP_BUILD_TIME)}
                    </div>
                  </div>

                  {isNativeAndroid ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        შეტყობინებების სტატუსი
                      </div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span
                          className={`text-sm font-black ${
                            notificationPermission === 'granted'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {notificationPermission === 'granted'
                            ? 'აქტიურია ✓ (გარე ეკრანი + დაფა)'
                            : 'საჭიროა ნებართვის ჩართვა'}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        პაკეტი: ge.g50fitplan.app
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 p-3.5 space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        სერვერის სტატუსი {lastCheckedAt ? `(${lastCheckedAt})` : ''}
                      </div>
                      {!versionCheck ? (
                        <div className="text-xs font-bold text-slate-600 dark:text-slate-300 pt-1">
                          სერვერთან შედარება მიმდინარეობს...
                        </div>
                      ) : !versionCheck.ok ? (
                        <div className="text-xs font-bold text-amber-600 dark:text-amber-400 pt-1">
                          {versionCheck.error || 'სერვერთან კავშირი ვერ შედგა'}
                        </div>
                      ) : versionCheck.hasNewer ? (
                        <>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-lg font-black tabular-nums text-amber-600 dark:text-amber-400">
                              {versionCheck.serverVersion}
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-amber-600 dark:text-amber-400">
                              Build #{versionCheck.serverBuildId}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-amber-600 dark:text-amber-400">
                            ნაპოვნია ახალი განახლება — დააჭირეთ „სრული რეფრეშს“
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="font-mono text-lg font-black tabular-nums text-emerald-600 dark:text-emerald-400">
                              {versionCheck.serverVersion} ✓
                            </span>
                            <span className="font-mono text-[11px] tabular-nums text-emerald-600 dark:text-emerald-400">
                              Build #{versionCheck.serverBuildId}
                            </span>
                          </div>
                          <div className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                            დადასტურებულია: გაშვებულია უახლესი ვერსია
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Settings Version Strip */}
      <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
              აპლიკაციის ვერსია:
            </span>
            <span className="font-mono text-xs font-black tabular-nums text-slate-900 dark:text-white">
              {APP_VERSION}
            </span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              (#{APP_BUILD_ID})
            </span>
            {isNativeAndroid ? (
              <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                · Android APK ✓
              </span>
            ) : versionCheck?.ok ? (
              <span
                className={`text-[11px] font-bold ${
                  versionCheck.hasNewer
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {versionCheck.hasNewer
                  ? `· ახალი ვერსია: ${versionCheck.serverVersion}`
                  : '· ბოლო ვერსიაა ✓'}
              </span>
            ) : null}
          </div>
          <p className="text-[11px] text-slate-400">
            აწყობის დრო: {formatBuildDateTime(APP_BUILD_TIME)}
            {!isNativeAndroid && lastCheckedAt ? ` · შემოწმდა: ${lastCheckedAt}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {isNativeAndroid ? (
            <button
              type="button"
              onClick={() => void openNativeNotificationSettings()}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-orange-500/60 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5 text-orange-500" />
              <span>შეტყობინებების პარამეტრები</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                disabled={isCheckingVersion || isForcingRefresh}
                onClick={handleCheckVersion}
                className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-orange-500/60 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-orange-500 ${isCheckingVersion ? 'animate-spin' : ''}`} />
                <span>{isCheckingVersion ? 'მოწმდება...' : 'შემოწმება'}</span>
              </button>

              <button
                type="button"
                disabled={isForcingRefresh}
                onClick={handleForceRefreshApp}
                className="min-h-[44px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isForcingRefresh ? 'animate-spin' : ''}`} />
                <span>{isForcingRefresh ? 'ახლდება...' : 'რეფრეში'}</span>
              </button>
            </>
          )}
        </div>
      </footer>
    </div>
  );
};
