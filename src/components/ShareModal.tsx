import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  Dumbbell,
  FileJson,
  Layers,
  Loader2,
  Share2,
  Smartphone,
  Upload,
  User as UserIcon,
  X,
} from 'lucide-react';
import { SavedAppProfile, WorkoutDay, WorkoutProgram } from '../types/workout';
import { APP_VERSION } from '../utils/appVersion';
import {
  NativeApkInfo,
  getNativeApkInfo,
  isNativeAndroidWorkoutSupported,
} from '../utils/nativeWorkoutNotification';
import {
  downloadStandardAppFile,
  shareNativeApk,
} from '../utils/appPackageDownload';
import {
  buildProfileShareSummary,
  exportProfileAsFile,
  sanitizeProfileName,
} from '../utils/profileShare';
import {
  ParsedChecklistResult,
  exportChecklistAsFile,
  parseChecklistFromFile,
  sanitizeChecklistTitle,
} from '../utils/checklistShare';
import { formatBytesCompact } from '../utils/splitZip';

export type ShareTab = 'app' | 'profile' | 'checklist';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  appUrl: string;
  programs: WorkoutProgram[];
  initialProgramId?: string | null;
  initialTab?: ShareTab;
  activeProgramId: string;
  activeDays: WorkoutDay[];
  currentProfileSnapshot?: SavedAppProfile;
  savedProfiles?: SavedAppProfile[];
  initialProfileId?: string | null;
  onImportProfileFile: (file: File) => void;
  onImportChecklistProgram: (program: WorkoutProgram, activateNow: boolean) => void;
  onOpenInstallModal?: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  appUrl,
  programs,
  initialProgramId,
  initialTab,
  activeProgramId,
  activeDays,
  currentProfileSnapshot,
  savedProfiles = [],
  initialProfileId,
  onImportProfileFile,
  onImportChecklistProgram,
  onOpenInstallModal,
}) => {
  const isNativeAndroid = isNativeAndroidWorkoutSupported();
  const [activeTab, setActiveTab] = useState<ShareTab>(initialTab || 'checklist');

  // App tab state
  const [apkInfo, setApkInfo] = useState<NativeApkInfo | null>(null);
  const [isDownloadingApp, setIsDownloadingApp] = useState(false);
  const [appStatus, setAppStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Profile tab state
  const [selectedProfileId, setSelectedProfileId] = useState<string>(
    initialProfileId || '__current__'
  );
  const [customProfileExportName, setCustomProfileExportName] = useState('');
  const [isExportingProfile, setIsExportingProfile] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);

  // Checklist tab state
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    initialProgramId || activeProgramId
  );
  const [isExportingChecklist, setIsExportingChecklist] = useState(false);
  const [checklistStatus, setChecklistStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [pendingChecklistImport, setPendingChecklistImport] = useState<ParsedChecklistResult | null>(null);
  const [importedChecklistTitle, setImportedChecklistTitle] = useState('');
  const checklistFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab || 'checklist');
    setSelectedProgramId(initialProgramId || activeProgramId || programs[0]?.id || '');
    setSelectedProfileId(initialProfileId || '__current__');
    setCustomProfileExportName('');
    setAppStatus(null);
    setProfileStatus(null);
    setChecklistStatus(null);
    setPendingChecklistImport(null);
    setImportedChecklistTitle('');
    if (isNativeAndroid) {
      void getNativeApkInfo().then((info) => setApkInfo(info));
    }
  }, [isOpen, initialTab, initialProgramId, initialProfileId, activeProgramId, programs, isNativeAndroid]);

  const selectedProgram = useMemo(() => {
    return (
      programs.find((p) => p.id === selectedProgramId) ||
      programs.find((p) => p.id === activeProgramId) ||
      programs[0]
    );
  }, [programs, selectedProgramId, activeProgramId]);

  const selectedChecklistDays = useMemo(() => {
    if (!selectedProgram) return [];
    if (selectedProgram.id === activeProgramId && activeDays.length > 0) {
      return activeDays;
    }
    return selectedProgram.days || [];
  }, [selectedProgram, activeProgramId, activeDays]);

  const checklistStats = useMemo(() => {
    const trainingDays = selectedChecklistDays.filter((d) => !d.isRestDay);
    const exercisesCount = selectedChecklistDays.reduce(
      (sum, d) => sum + (Array.isArray(d.exercises) ? d.exercises.length : 0),
      0
    );
    return { trainingDaysCount: trainingDays.length, exercisesCount };
  }, [selectedChecklistDays]);

  const baseProfileToShare = useMemo<SavedAppProfile | undefined>(() => {
    if (selectedProfileId === '__current__') {
      return currentProfileSnapshot;
    }
    return savedProfiles.find((p) => p.id === selectedProfileId) || currentProfileSnapshot;
  }, [selectedProfileId, savedProfiles, currentProfileSnapshot]);

  const effectiveProfileToShare = useMemo<SavedAppProfile | undefined>(() => {
    if (!baseProfileToShare) return undefined;
    const trimmed = customProfileExportName.trim();
    if (!trimmed) return baseProfileToShare;
    return {
      ...baseProfileToShare,
      name: sanitizeProfileName(trimmed, baseProfileToShare.name),
    };
  }, [baseProfileToShare, customProfileExportName]);

  const profileSummary = useMemo(() => {
    return effectiveProfileToShare ? buildProfileShareSummary(effectiveProfileToShare) : null;
  }, [effectiveProfileToShare]);

  if (!isOpen) return null;

  const handleDownloadAppFile = async () => {
    if (isDownloadingApp) return;
    setIsDownloadingApp(true);
    setAppStatus(null);
    try {
      const res = await downloadStandardAppFile(appUrl);
      if (res.ok) {
        const sizeLabel = res.sizeBytes ? ` (${formatBytesCompact(res.sizeBytes)})` : '';
        setAppStatus({
          type: 'success',
          text:
            res.location === 'Downloads'
              ? `ფაილი ჩამოიტვირთა Downloads ფოლდერში: ${res.fileName}${sizeLabel}`
              : `ფაილი ჩამოიტვირთა: ${res.fileName}${sizeLabel}`,
        });
      } else {
        setAppStatus({
          type: 'error',
          text: `ჩამოტვირთვა ვერ მოხერხდა${res.error ? `: ${res.error}` : '.'}`,
        });
      }
    } finally {
      setIsDownloadingApp(false);
    }
  };

  const handleShareApkViaSheet = async () => {
    if (isDownloadingApp) return;
    setIsDownloadingApp(true);
    setAppStatus(null);
    try {
      const res = await shareNativeApk('G50 fitplan — სტანდარტული APK ფაილი');
      if (res.ok) {
        setAppStatus({
          type: 'success',
          text: `APK ფაილი მზადაა გასაგზავნად: ${res.fileName || `G50-fitplan-${APP_VERSION}.apk`}`,
        });
      } else {
        setAppStatus({
          type: 'error',
          text: `APK ფაილის გაგზავნა ვერ მოხერხდა${res.error ? `: ${res.error}` : '.'}`,
        });
      }
    } finally {
      setIsDownloadingApp(false);
    }
  };

  const handleDownloadProfileFile = async () => {
    if (!effectiveProfileToShare || isExportingProfile) return;
    setIsExportingProfile(true);
    setProfileStatus(null);
    try {
      const res = await exportProfileAsFile(effectiveProfileToShare);
      if (res.ok) {
        setProfileStatus({
          type: 'success',
          text:
            res.location === 'Downloads'
              ? `პროფილის ფაილი შენახულია Downloads-ში: ${res.fileName}`
              : `პროფილის ფაილი ჩამოიტვირთა: ${res.fileName}`,
        });
      } else {
        setProfileStatus({
          type: 'error',
          text: `შენახვა ვერ მოხერხდა${res.error ? `: ${res.error}` : '.'}`,
        });
      }
    } finally {
      setIsExportingProfile(false);
    }
  };

  const handleProfileUploadChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    onImportProfileFile(file);
    onClose();
  };

  const handleDownloadChecklistFile = async () => {
    if (!selectedProgram || isExportingChecklist) return;
    setIsExportingChecklist(true);
    setChecklistStatus(null);
    try {
      const res = await exportChecklistAsFile(selectedProgram, selectedChecklistDays);
      if (res.ok) {
        setChecklistStatus({
          type: 'success',
          text:
            res.location === 'Downloads'
              ? `ჩექლისტის ფაილი შენახულია Downloads-ში: ${res.fileName}`
              : `ჩექლისტის ფაილი ჩამოიტვირთა: ${res.fileName}`,
        });
      } else {
        setChecklistStatus({
          type: 'error',
          text: `ჩექლისტის შენახვა ვერ მოხერხდა${res.error ? `: ${res.error}` : '.'}`,
        });
      }
    } finally {
      setIsExportingChecklist(false);
    }
  };

  const handleChecklistUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setChecklistStatus(null);
    try {
      const parsed = await parseChecklistFromFile(file);
      setPendingChecklistImport(parsed);
      setImportedChecklistTitle(parsed.program.title);
    } catch (err: any) {
      setChecklistStatus({
        type: 'error',
        text: err?.message || 'ჩექლისტის ფაილის წაკითხვა ვერ მოხერხდა.',
      });
    }
  };

  const handleConfirmChecklistImport = (activateNow: boolean) => {
    if (!pendingChecklistImport) return;
    const finalTitle = sanitizeChecklistTitle(
      importedChecklistTitle,
      pendingChecklistImport.program.title
    );
    const updatedProgram: WorkoutProgram = {
      ...pendingChecklistImport.program,
      title: finalTitle,
    };
    onImportChecklistProgram(updatedProgram, activateNow);
    setPendingChecklistImport(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-orange-500/15 text-orange-500 flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white truncate">
                მარტივი გაზიარება ფაილით
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                ჩამოტვირთეთ ფაილი და ატვირთეთ სტანდარტულ აპში
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 flex items-center justify-center shrink-0"
            aria-label="დახურვა"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 Clean File Sharing Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('app')}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'app'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Smartphone className="w-4 h-4 shrink-0" />
            <span>აპი</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'profile'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <UserIcon className="w-4 h-4 shrink-0" />
            <span>პროფილი</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('checklist')}
            className={`min-h-[44px] px-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'checklist'
                ? 'bg-orange-600 text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>ჩექლისტი</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4">
          {/* TAB 1: STANDARD APP FILE DOWNLOAD */}
          {activeTab === 'app' && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-orange-500" />
                  <span>სტანდარტული აპის ფაილით გაზიარება</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {isNativeAndroid
                    ? `ჩამოტვირთეთ G50 fitplan-ის სტანდარტული საინსტალაციო ფაილი (.apk, ${APP_VERSION}) ტელეფონის Downloads ფოლდერში და გაუგზავნეთ სხვებს.`
                    : `ჩამოტვირთეთ სტანდარტული აპის გასახსნელი ფაილი (${APP_VERSION}) — მეგობარი გახსნის სუფთა აპს და ატვირთავს პროფილის ან ჩექლისტის ფაილს.`}
                </p>
              </div>

              {isNativeAndroid && apkInfo?.available && (
                <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-700 dark:text-slate-200 truncate">
                    {apkInfo.fileName || `G50-fitplan-${APP_VERSION}.apk`}
                  </span>
                  {apkInfo.sizeBytes ? (
                    <span className="font-mono font-bold text-orange-500 tabular-nums shrink-0 ml-2">
                      {formatBytesCompact(apkInfo.sizeBytes)}
                    </span>
                  ) : null}
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={isDownloadingApp}
                  onClick={handleDownloadAppFile}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all disabled:opacity-60"
                >
                  {isDownloadingApp ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>
                    {isNativeAndroid
                      ? 'აპის ფაილის ჩამოტვირთვა (.apk)'
                      : 'სტანდარტული აპის ფაილის ჩამოტვირთვა'}
                  </span>
                </button>

                {isNativeAndroid && (
                  <button
                    type="button"
                    disabled={isDownloadingApp}
                    onClick={handleShareApkViaSheet}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <Share2 className="w-4 h-4 text-orange-500" />
                    <span>APK ფაილის პირდაპირ გაგზავნა</span>
                  </button>
                )}

                {!isNativeAndroid && onOpenInstallModal && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenInstallModal();
                    }}
                    className="w-full min-h-[44px] px-4 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <Smartphone className="w-4 h-4 text-orange-500" />
                    <span>ტელეფონის ეკრანზე დაყენება (Android / iPhone)</span>
                  </button>
                )}
              </div>

              {appStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    appStatus.type === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {appStatus.text}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: PROFILE FILE DOWNLOAD & UPLOAD */}
          {activeTab === 'profile' && (
            <div className="space-y-4">
              <input
                ref={profileFileInputRef}
                type="file"
                accept=".json,.fitplan-profile.json,application/json"
                onChange={handleProfileUploadChange}
                className="hidden"
              />

              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <UserIcon className="w-4 h-4 text-orange-500" />
                  <span>პროფილის გაზიარება და ატვირთვა</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  მოყვება თემა, ფონტი, მენიუს სტილი, შეტყობინებები, ასისტენტი და ყველა ვარჯიში.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="share-profile-select"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  აირჩიეთ პროფილი ჩამოსატვირთად
                </label>
                <select
                  id="share-profile-select"
                  value={selectedProfileId}
                  onChange={(e) => setSelectedProfileId(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                >
                  {currentProfileSnapshot && (
                    <option value="__current__">
                      მიმდინარე პარამეტრები ({currentProfileSnapshot.name})
                    </option>
                  )}
                  {savedProfiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="share-profile-rename"
                  className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                >
                  სახელი ფაილში (სურვილისამებრ)
                </label>
                <input
                  id="share-profile-rename"
                  type="text"
                  value={customProfileExportName}
                  onChange={(e) => setCustomProfileExportName(e.target.value)}
                  placeholder={baseProfileToShare?.name || 'პროფილის სახელი'}
                  maxLength={100}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                />
              </div>

              {profileSummary && effectiveProfileToShare && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: profileSummary.themeHex }}
                    />
                    <span className="truncate">{effectiveProfileToShare.name}</span>
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {profileSummary.themeName} · {profileSummary.fontLabel} ·{' '}
                    {effectiveProfileToShare.activeProgramTitle} ({profileSummary.trainingDaysCount} დღე,{' '}
                    {profileSummary.exercisesCount} ვარჯიში)
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={!effectiveProfileToShare || isExportingProfile}
                  onClick={handleDownloadProfileFile}
                  className="min-h-[48px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
                >
                  {isExportingProfile ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>პროფილის ჩამოტვირთვა</span>
                </button>

                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  className="min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                >
                  <Upload className="w-4 h-4 text-orange-400" />
                  <span>პროფილის ატვირთვა</span>
                </button>
              </div>

              {profileStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    profileStatus.type === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {profileStatus.text}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: CHECKLIST FILE DOWNLOAD & UPLOAD */}
          {activeTab === 'checklist' && (
            <div className="space-y-4">
              <input
                ref={checklistFileInputRef}
                type="file"
                accept=".json,.fitplan-checklist.json,.zip,application/json,application/zip"
                onChange={handleChecklistUploadChange}
                className="hidden"
              />

              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-orange-500" />
                  <span>ჩექლისტის გაზიარება და ატვირთვა</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ჩამოტვირთეთ სავარჯიშო ჩექლისტი ფაილად (დღეები, წონები, სეტები და რჩევები) და ატვირთეთ სხვა აპში.
                </p>
              </div>

              {pendingChecklistImport ? (
                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                      <FileJson className="w-4 h-4" />
                      <span>ატვირთული ჩექლისტი მზადაა</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingChecklistImport(null)}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      გაუქმება
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="imported-checklist-title"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      ჩექლისტის სახელი
                    </label>
                    <input
                      id="imported-checklist-title"
                      type="text"
                      value={importedChecklistTitle}
                      onChange={(e) => setImportedChecklistTitle(e.target.value)}
                      maxLength={120}
                      className="w-full min-h-[44px] px-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                    />
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    {pendingChecklistImport.daysCount} სავარჯიშო დღე ·{' '}
                    {pendingChecklistImport.exercisesCount} ვარჯიში
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <button
                      type="button"
                      onClick={() => handleConfirmChecklistImport(true)}
                      className="flex-1 min-h-[44px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>გააქტიურება და შენახვა</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConfirmChecklistImport(false)}
                      className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold"
                    >
                      მხოლოდ დამატება
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <label
                      htmlFor="share-checklist-select"
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      აირჩიეთ ჩექლისტი ჩამოსატვირთად
                    </label>
                    <select
                      id="share-checklist-select"
                      value={selectedProgram?.id || ''}
                      onChange={(e) => setSelectedProgramId(e.target.value)}
                      className="w-full min-h-[44px] px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                    >
                      {programs.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {selectedProgram && (
                    <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1">
                      <div className="font-bold text-slate-900 dark:text-white truncate">
                        {selectedProgram.title}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {checklistStats.trainingDaysCount} სავარჯიშო დღე ·{' '}
                        {checklistStats.exercisesCount} ვარჯიში
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      disabled={!selectedProgram || isExportingChecklist}
                      onClick={handleDownloadChecklistFile}
                      className="min-h-[48px] px-4 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
                    >
                      {isExportingChecklist ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Download className="w-4 h-4" />
                      )}
                      <span>ჩექლისტის ჩამოტვირთვა</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => checklistFileInputRef.current?.click()}
                      className="min-h-[48px] px-4 rounded-xl bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2"
                    >
                      <Upload className="w-4 h-4 text-orange-400" />
                      <span>ჩექლისტის ატვირთვა</span>
                    </button>
                  </div>
                </>
              )}

              {checklistStatus && (
                <div
                  className={`p-3 rounded-xl text-xs font-semibold border ${
                    checklistStatus.type === 'success'
                      ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {checklistStatus.text}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
