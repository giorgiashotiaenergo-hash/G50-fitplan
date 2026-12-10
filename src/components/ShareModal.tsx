import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Copy,
  Check,
  Share2,
  Send,
  MessageCircle,
  Globe,
  Sparkles,
  Film,
  Mail,
  UserPlus,
  Trash2,
  Download,
  Layers,
  LogIn,
  Loader2,
  ChevronDown,
  FileArchive,
  Upload,
  Cloud,
  RefreshCw,
  ExternalLink,
  Link2,
  Smartphone,
  ShieldCheck,
  User as UserIcon,
  FileJson,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { SavedAppProfile, WorkoutDay, WorkoutProgram } from '../types/workout';
import { encodeProgramPayload } from '../utils/shareEncoder';
import { APP_VERSION, forceUpdateAndReload } from '../utils/appVersion';
import { WheelSelect, WheelOption } from './WheelSelect';
import { isValidGmailOrEmail, normalizeGmail } from '../utils/firebaseFolders';
import {
  SharedWorkoutSplit,
  upsertSharedWorkoutSplit,
  updateSharedSplitEmails,
  deleteSharedWorkoutSplit,
} from '../utils/firebaseSplits';
import {
  SharedAppProfile,
  upsertSharedAppProfile,
  updateSharedProfileEmails,
  deleteSharedAppProfile,
} from '../utils/firebaseProfiles';
import {
  buildProfileShareSummary,
  encodeProfilePayload,
  exportProfileAsFile,
  sanitizeProfileName,
} from '../utils/profileShare';
import {
  SplitZipImportResult,
  exportSplitToZipBlob,
  formatBytesCompact,
  getSplitVideoSummary,
  importSplitFromZipFile,
  triggerZipDownload,
} from '../utils/splitZip';
import {
  DrivePermission,
  DriveSplitZipFile,
  downloadDriveZipAsFile,
  extractDriveFileId,
  getCachedDriveToken,
  listDriveFolderPermissions,
  listDriveSplitZips,
  makeDriveFileAnyoneReadable,
  revokeDriveFolderPermission,
  shareDriveFolderWithGmail,
  signInWithGoogleDrive,
  uploadApkFileToDrive,
  uploadZipSplitToDrive,
} from '../utils/driveStorage';
import {
  NativeApkInfo,
  getNativeApkInfo,
  isNativeAndroidWorkoutSupported,
  saveNativeApkToDownloads,
  shareNativeApk,
  shareNativeText,
} from '../utils/nativeWorkoutNotification';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  shareUrl: string;
  liveShareUrl?: string;
  publicShareUrl?: string;
  programs: WorkoutProgram[];
  initialProgramId?: string | null;
  initialTab?: ShareTab;
  activeProgramId: string;
  activeDays: WorkoutDay[];
  authUser?: User | null;
  ownedSharedSplits?: SharedWorkoutSplit[];
  incomingSharedSplits?: SharedWorkoutSplit[];
  onImportSharedSplit?: (split: SharedWorkoutSplit, activateNow: boolean) => void;
  onImportZipSplit?: (result: SplitZipImportResult) => void;
  onSignIn?: () => Promise<void>;
  // Full profile sharing props
  currentProfileSnapshot?: SavedAppProfile;
  savedProfiles?: SavedAppProfile[];
  initialProfileId?: string | null;
  ownedSharedProfiles?: SharedAppProfile[];
  incomingSharedProfiles?: SharedAppProfile[];
  onSelectIncomingProfile?: (shared: SharedAppProfile) => void;
  onImportProfileFile?: (file: File) => void;
}

export type ShareTab = 'profile' | 'link' | 'gmail' | 'zip' | 'apk';

export const ShareModal: React.FC<ShareModalProps> = ({
  isOpen,
  onClose,
  shareUrl,
  liveShareUrl,
  publicShareUrl,
  programs,
  initialProgramId,
  initialTab,
  activeProgramId,
  activeDays,
  authUser = null,
  ownedSharedSplits = [],
  incomingSharedSplits = [],
  onImportSharedSplit,
  onImportZipSplit,
  onSignIn,
  currentProfileSnapshot,
  savedProfiles = [],
  initialProfileId,
  ownedSharedProfiles = [],
  incomingSharedProfiles = [],
  onSelectIncomingProfile,
  onImportProfileFile,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string>(
    initialProgramId || activeProgramId
  );
  const [activeTab, setActiveTab] = useState<ShareTab>(initialTab || 'link');
  const [linkChannel, setLinkChannel] = useState<'live' | 'public'>('live');
  const [isRefreshingCache, setIsRefreshingCache] = useState(false);

  const [copiedCustom, setCopiedCustom] = useState(false);
  const [copiedMain, setCopiedMain] = useState(false);
  const [copiedDriveLink, setCopiedDriveLink] = useState(false);

  // APK share state
  const isNativeAndroid = isNativeAndroidWorkoutSupported();
  const [apkInfo, setApkInfo] = useState<NativeApkInfo | null>(null);
  const [isSharingApk, setIsSharingApk] = useState(false);
  const [apkStatus, setApkStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [selectedLocalApkFile, setSelectedLocalApkFile] = useState<File | null>(null);
  const [apkUploadProgress, setApkUploadProgress] = useState<number | null>(null);
  const [uploadedDriveApk, setUploadedDriveApk] = useState<DriveSplitZipFile | null>(null);
  const [copiedApkLink, setCopiedApkLink] = useState(false);
  const apkInputRef = useRef<HTMLInputElement | null>(null);

  // ZIP state
  const [zipBusyMode, setZipBusyMode] = useState<'export' | 'import' | 'drive_upload' | 'drive_import' | null>(null);
  const [zipProgress, setZipProgress] = useState<{ percent: number; stage: string } | null>(null);
  const [zipStatus, setZipStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Google Drive ZIP state
  const [driveToken, setDriveToken] = useState<string | null>(() => getCachedDriveToken());
  const [isConnectingDrive, setIsConnectingDrive] = useState(false);
  const [uploadedDriveZip, setUploadedDriveZip] = useState<DriveSplitZipFile | null>(null);
  const [driveShareEmail, setDriveShareEmail] = useState('');
  const [driveFilePerms, setDriveFilePerms] = useState<DrivePermission[]>([]);
  const [isAnyoneReadable, setIsAnyoneReadable] = useState(false);
  const [confirmRevokePermId, setConfirmRevokePermId] = useState<string | null>(null);
  const [driveZipList, setDriveZipList] = useState<DriveSplitZipFile[]>([]);
  const [isLoadingDriveList, setIsLoadingDriveList] = useState(false);
  const [driveLinkImportInput, setDriveLinkImportInput] = useState('');

  // Gmail sharing state
  const [gmailInput, setGmailInput] = useState('');
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [isSavingGmail, setIsSavingGmail] = useState(false);
  const [gmailStatus, setGmailStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  // Full Profile Share state
  const [selectedProfileIdForShare, setSelectedProfileIdForShare] = useState<string>(
    initialProfileId || '__current__'
  );
  const [profileShareCustomName, setProfileShareCustomName] = useState('');
  const [profileGmailInput, setProfileGmailInput] = useState('');
  const [profileAllowedEmails, setProfileAllowedEmails] = useState<string[]>([]);
  const [isSavingProfileCloud, setIsSavingProfileCloud] = useState(false);
  const [profileShareStatus, setProfileShareStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [copiedProfileLink, setCopiedProfileLink] = useState(false);
  const [confirmDeleteProfileCloudId, setConfirmDeleteProfileCloudId] = useState<string | null>(null);
  const profileFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedProgramId(initialProgramId || activeProgramId || programs[0]?.id || '');
      if (initialTab) setActiveTab(initialTab);
      setSelectedProfileIdForShare(initialProfileId || '__current__');
      setProfileShareCustomName('');
      setProfileShareStatus(null);
      setConfirmDeleteProfileCloudId(null);
      setGmailStatus(null);
      setConfirmDeleteId(null);
      setZipStatus(null);
      setZipProgress(null);
      setApkStatus(null);
      setApkUploadProgress(null);
      setConfirmRevokePermId(null);
      if (isNativeAndroid) {
        void getNativeApkInfo().then((info) => setApkInfo(info));
      }
      const token = getCachedDriveToken();
      setDriveToken(token);
      if (token) {
        setIsLoadingDriveList(true);
        listDriveSplitZips(token)
          .then((list) => setDriveZipList(list))
          .catch(() => {})
          .finally(() => setIsLoadingDriveList(false));
      }
    }
  }, [isOpen, initialProgramId, initialProfileId, initialTab, activeProgramId, programs, isNativeAndroid]);

  const selectedProgram = useMemo(() => {
    return (
      programs.find((p) => p.id === selectedProgramId) ||
      programs.find((p) => p.id === activeProgramId) ||
      programs[0]
    );
  }, [programs, selectedProgramId, activeProgramId]);

  const existingOwnedRecord = useMemo(() => {
    if (!selectedProgram) return undefined;
    return ownedSharedSplits.find((s) => s.sourceProgramId === selectedProgram.id);
  }, [ownedSharedSplits, selectedProgram]);

  useEffect(() => {
    if (existingOwnedRecord) {
      setAllowedEmails(existingOwnedRecord.allowedEmails || []);
    } else {
      setAllowedEmails([]);
    }
    setGmailStatus(null);
  }, [selectedProgram?.id, existingOwnedRecord?.id]);

  const activeShareProfileBase = useMemo<SavedAppProfile | null>(() => {
    if (selectedProfileIdForShare && selectedProfileIdForShare !== '__current__') {
      const found = savedProfiles.find((p) => p.id === selectedProfileIdForShare);
      if (found) return found;
    }
    return currentProfileSnapshot || savedProfiles[0] || null;
  }, [selectedProfileIdForShare, savedProfiles, currentProfileSnapshot]);

  const resolvedShareProfile = useMemo<SavedAppProfile | null>(() => {
    if (!activeShareProfileBase) return null;
    const customName = profileShareCustomName.trim();
    return customName
      ? { ...activeShareProfileBase, name: sanitizeProfileName(customName, activeShareProfileBase.name) }
      : activeShareProfileBase;
  }, [activeShareProfileBase, profileShareCustomName]);

  const existingOwnedCloudProfile = useMemo(() => {
    if (!activeShareProfileBase) return undefined;
    return ownedSharedProfiles.find(
      (sp) =>
        sp.id === activeShareProfileBase.sourceProfileId ||
        sp.id.endsWith(`_${activeShareProfileBase.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64)}`)
    );
  }, [ownedSharedProfiles, activeShareProfileBase]);

  useEffect(() => {
    if (existingOwnedCloudProfile) {
      setProfileAllowedEmails(existingOwnedCloudProfile.allowedEmails || []);
    } else {
      setProfileAllowedEmails([]);
    }
    setProfileShareStatus(null);
  }, [activeShareProfileBase?.id, existingOwnedCloudProfile?.id]);

  if (!isOpen) return null;

  const resolvedLiveUrl =
    liveShareUrl || shareUrl || 'https://ais-dev-gsazf4cqeqafpukoyfb7zv-280158843747.europe-west2.run.app';
  const resolvedPublicUrl =
    publicShareUrl || 'https://ais-pre-gsazf4cqeqafpukoyfb7zv-280158843747.europe-west2.run.app';
  const PREVIEW_APP_URL = linkChannel === 'live' ? resolvedLiveUrl : resolvedPublicUrl;

  const handleForceRefreshAppVersion = async () => {
    setIsRefreshingCache(true);
    await forceUpdateAndReload(true);
  };

  const splitDays: WorkoutDay[] =
    selectedProgram?.id === activeProgramId
      ? activeDays
      : selectedProgram?.days || [];

  const splitTitle = selectedProgram?.title || 'სავარჯიშო სპლიტი';
  const activeTrainingDaysCount = splitDays.filter((d) => !d.isRestDay).length;
  const totalExercisesCount = splitDays.reduce((acc, d) => acc + (d.exercises?.length || 0), 0);
  const zipVideoSummary = selectedProgram
    ? getSplitVideoSummary(selectedProgram, splitDays)
    : { totalExercises: 0, localVideosCount: 0, externalLinksCount: 0 };

  const encodedProgramHash =
    splitDays.length > 0
      ? encodeProgramPayload(splitTitle, splitDays, {
          badge: selectedProgram?.badge,
          tagline: selectedProgram?.tagline,
          goal: selectedProgram?.goal,
          intensity: selectedProgram?.intensity,
          durationWeeks: selectedProgram?.durationWeeks,
          description: selectedProgram?.description,
          iconName: selectedProgram?.iconName,
        })
      : '';

  const customProgramUrl = encodedProgramHash
    ? `${PREVIEW_APP_URL}#import_program=${encodedProgramHash}`
    : PREVIEW_APP_URL;

  const wheelProgramOptions: WheelOption[] = programs.map((p) => {
    const pDays = p.id === activeProgramId ? activeDays : p.days;
    const activeCount = pDays.filter((d) => !d.isRestDay).length;
    return {
      value: p.id,
      label: `${p.title} (${activeCount} დღე)`,
    };
  });

  const copyToClipboard = async (text: string, type: 'custom' | 'main') => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
    }
    if (type === 'custom') {
      setCopiedCustom(true);
      setTimeout(() => setCopiedCustom(false), 2500);
    } else {
      setCopiedMain(true);
      setTimeout(() => setCopiedMain(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    const shareMsg = `ჩემი სავარჯიშო სპლიტი: ${splitTitle} (${activeTrainingDaysCount} დღე, ${totalExercisesCount} ვარჯიში). გახსენი და დაამატე შენს გეგმებში!`;
    if (isNativeAndroidWorkoutSupported()) {
      const ok = await shareNativeText({
        title: `G50 fitplan - ${splitTitle}`,
        subject: `G50 fitplan - ${splitTitle}`,
        text: `${shareMsg}\n${customProgramUrl}`,
      });
      if (!ok) {
        copyToClipboard(customProgramUrl, 'custom');
      }
      return;
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: `G50 fitplan - ${splitTitle}`,
          text: shareMsg,
          url: customProgramUrl,
        });
      } catch {
        // Cancelled
      }
    } else {
      copyToClipboard(customProgramUrl, 'custom');
    }
  };

  const handleAddEmailChip = () => {
    const clean = normalizeGmail(gmailInput);
    if (!clean) return;
    if (!isValidGmailOrEmail(clean)) {
      setGmailStatus({ type: 'error', text: 'მიუთითეთ სწორი Gmail მისამართი.' });
      return;
    }
    if (authUser?.email && normalizeGmail(authUser.email) === clean) {
      setGmailStatus({ type: 'error', text: 'საკუთარი Gmail უკვე წვდომის მფლობელია.' });
      return;
    }
    if (!allowedEmails.includes(clean)) {
      setAllowedEmails((prev) => [...prev, clean]);
    }
    setGmailInput('');
    setGmailStatus(null);
  };

  const handleRemoveEmailChip = (email: string) => {
    setAllowedEmails((prev) => prev.filter((e) => e !== email));
  };

  const handlePublishSplitToGmail = async () => {
    if (!selectedProgram) return;
    if (!authUser || !authUser.emailVerified) {
      setGmailStatus({ type: 'error', text: 'გაიარეთ Google ავტორიზაცია.' });
      return;
    }

    // If user typed an email into input without pressing "+", include it automatically
    let finalEmails = [...allowedEmails];
    if (gmailInput.trim()) {
      const clean = normalizeGmail(gmailInput);
      if (!isValidGmailOrEmail(clean)) {
        setGmailStatus({ type: 'error', text: 'მიუთითეთ სწორი Gmail მისამართი.' });
        return;
      }
      if (!finalEmails.includes(clean)) {
        finalEmails.push(clean);
      }
      setAllowedEmails(finalEmails);
      setGmailInput('');
    }

    if (finalEmails.length === 0) {
      setGmailStatus({ type: 'error', text: 'ჩაწერეთ მინიმუმ ერთი მეგობრის Gmail მისამართი.' });
      return;
    }

    setIsSavingGmail(true);
    setGmailStatus(null);
    try {
      await upsertSharedWorkoutSplit({
        existingDocId: existingOwnedRecord?.id,
        program: selectedProgram,
        days: splitDays,
        allowedEmails: finalEmails,
      });
      setGmailStatus({
        type: 'success',
        text: `"${splitTitle}" გაზიარდა (${finalEmails.length} მეგობართან) ✓`,
      });
    } catch (err) {
      console.error('Failed to publish split to Gmail:', err);
      setGmailStatus({
        type: 'error',
        text: 'სპლიტის გაზიარება ვერ მოხერხდა. შეამოწმეთ კავშირი.',
      });
    } finally {
      setIsSavingGmail(false);
    }
  };

  const handleRevokeEmailFromOwned = async (split: SharedWorkoutSplit, emailToRemove: string) => {
    const nextEmails = split.allowedEmails.filter((e) => e !== emailToRemove);
    try {
      await updateSharedSplitEmails(split.id, nextEmails);
      if (split.sourceProgramId === selectedProgram?.id) {
        setAllowedEmails(nextEmails);
      }
    } catch (err) {
      console.error('Failed to revoke split email:', err);
    }
  };

  const handleDeleteOwnedSplit = async (splitId: string) => {
    try {
      await deleteSharedWorkoutSplit(splitId);
      setConfirmDeleteId(null);
      setGmailStatus({ type: 'success', text: 'გაზიარებული სპლიტი წაიშალა.' });
    } catch (err) {
      console.error('Failed to delete shared split:', err);
    }
  };

  const handleSignInClick = async () => {
    if (!onSignIn) return;
    setIsSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleExportZip = async () => {
    if (!selectedProgram || zipBusyMode) return;
    setZipBusyMode('export');
    setZipStatus(null);
    setZipProgress({ percent: 5, stage: 'მომზადება...' });
    try {
      const result = await exportSplitToZipBlob(selectedProgram, splitDays, (percent, stage) => {
        setZipProgress({ percent, stage });
      });
      triggerZipDownload(result.blob, result.fileName);
      setZipStatus({
        type: 'success',
        text: `ZIP ჩამოიტვირთა: ${result.fileName} (${result.exportedVideosCount} ვიდეო · ${formatBytesCompact(result.totalSizeBytes)})`,
      });
    } catch (err: any) {
      console.error('ZIP export failed:', err);
      setZipStatus({
        type: 'error',
        text: err?.message || 'ZIP ექსპორტი ვერ მოხერხდა.',
      });
    } finally {
      setZipBusyMode(null);
      setZipProgress(null);
    }
  };

  const handleConnectDrive = async (): Promise<string | null> => {
    setIsConnectingDrive(true);
    setZipStatus(null);
    try {
      const { accessToken } = await signInWithGoogleDrive();
      setDriveToken(accessToken);
      setIsLoadingDriveList(true);
      listDriveSplitZips(accessToken)
        .then((list) => setDriveZipList(list))
        .catch(() => {})
        .finally(() => setIsLoadingDriveList(false));
      return accessToken;
    } catch (err: any) {
      setZipStatus({
        type: 'error',
        text: err?.message || 'Google Drive ავტორიზაცია ვერ მოხერხდა.',
      });
      return null;
    } finally {
      setIsConnectingDrive(false);
    }
  };

  const handleRefreshDriveZips = async () => {
    const token = driveToken || getCachedDriveToken();
    if (!token) return;
    setIsLoadingDriveList(true);
    try {
      const list = await listDriveSplitZips(token);
      setDriveZipList(list);
    } catch (err: any) {
      setZipStatus({ type: 'error', text: err?.message || 'სიის განახლება ვერ მოხერხდა.' });
      if (!getCachedDriveToken()) setDriveToken(null);
    } finally {
      setIsLoadingDriveList(false);
    }
  };

  const handleUploadZipToDrive = async () => {
    if (!selectedProgram || zipBusyMode) return;
    const token = driveToken || getCachedDriveToken() || (await handleConnectDrive());
    if (!token) return;

    setZipBusyMode('drive_upload');
    setZipStatus(null);
    setZipProgress({ percent: 5, stage: 'ZIP პაკეტის მომზადება...' });
    try {
      const zipRes = await exportSplitToZipBlob(selectedProgram, splitDays, (pct, stage) => {
        setZipProgress({ percent: Math.round(pct * 0.5), stage });
      });

      setZipProgress({ percent: 52, stage: 'Google Drive-ზე ატვირთვა...' });
      const uploaded = await uploadZipSplitToDrive(
        zipRes.blob,
        zipRes.fileName,
        splitTitle,
        token,
        (upPct) => {
          setZipProgress({
            percent: Math.min(99, Math.round(52 + upPct * 0.48)),
            stage: `Google Drive-ზე ატვირთვა (${upPct}%)...`,
          });
        }
      );

      setUploadedDriveZip(uploaded);
      setIsAnyoneReadable(false);
      const perms = await listDriveFolderPermissions(uploaded.id, token).catch(() => []);
      setDriveFilePerms(perms);
      setDriveZipList((prev) => [uploaded, ...prev.filter((f) => f.id !== uploaded.id)]);

      setZipStatus({
        type: 'success',
        text: `ატვირთულია Drive-ზე: ${uploaded.name} (${zipRes.exportedVideosCount} ვიდეო · ${formatBytesCompact(zipRes.totalSizeBytes)}) ✓`,
      });
    } catch (err: any) {
      console.error('Drive ZIP upload failed:', err);
      setZipStatus({
        type: 'error',
        text: err?.message || 'Google Drive-ზე ატვირთვა ვერ მოხერხდა.',
      });
      if (!getCachedDriveToken()) setDriveToken(null);
    } finally {
      setZipBusyMode(null);
      setZipProgress(null);
    }
  };

  const handleShareDriveZipWithGmail = async () => {
    if (!uploadedDriveZip) return;
    const token = driveToken || getCachedDriveToken();
    if (!token) return;
    const clean = normalizeGmail(driveShareEmail);
    if (!isValidGmailOrEmail(clean)) {
      setZipStatus({ type: 'error', text: 'მიუთითეთ სწორი Gmail მისამართი.' });
      return;
    }

    setZipBusyMode('drive_upload');
    setZipStatus(null);
    try {
      const perm = await shareDriveFolderWithGmail(uploadedDriveZip.id, token, clean, 'reader');
      setDriveFilePerms((prev) => [...prev.filter((p) => p.id !== perm.id), perm]);
      setDriveShareEmail('');
      setZipStatus({
        type: 'success',
        text: `ZIP ფაილი გაუზიარდა ${clean}-ს Google Drive-ზე ✓`,
      });
    } catch (err: any) {
      setZipStatus({ type: 'error', text: err?.message || 'გაზიარება ვერ მოხერხდა.' });
      if (!getCachedDriveToken()) setDriveToken(null);
    } finally {
      setZipBusyMode(null);
    }
  };

  const handleMakeDriveZipPublicLink = async () => {
    if (!uploadedDriveZip) return;
    const token = driveToken || getCachedDriveToken();
    if (!token) return;
    try {
      const perm = await makeDriveFileAnyoneReadable(uploadedDriveZip.id, token);
      setIsAnyoneReadable(true);
      setDriveFilePerms((prev) => [...prev.filter((p) => p.id !== perm.id), perm]);
      setZipStatus({
        type: 'success',
        text: 'ბმულით წვდომა ჩართულია — ნებისმიერ მეგობარს შეუძლია იმპორტი ბმულით ✓',
      });
    } catch (err: any) {
      setZipStatus({ type: 'error', text: err?.message || 'ბმულით გახსნა ვერ მოხერხდა.' });
    }
  };

  const handleRevokeDriveFilePermission = async (permId: string) => {
    if (!uploadedDriveZip) return;
    const token = driveToken || getCachedDriveToken();
    if (!token) return;
    try {
      await revokeDriveFolderPermission(uploadedDriveZip.id, permId, token);
      setDriveFilePerms((prev) => prev.filter((p) => p.id !== permId));
      setConfirmRevokePermId(null);
      setZipStatus({ type: 'success', text: 'წვდომა გაუქმდა.' });
    } catch (err: any) {
      setZipStatus({ type: 'error', text: err?.message || 'წვდომის გაუქმება ვერ მოხერხდა.' });
    }
  };

  const handleImportDriveZipById = async (fileIdInput: string, fileNameHint = 'split.zip') => {
    const fileId = extractDriveFileId(fileIdInput);
    if (!fileId || zipBusyMode) return;
    const token = driveToken || getCachedDriveToken() || (await handleConnectDrive());
    if (!token) return;

    setZipBusyMode('drive_import');
    setZipStatus(null);
    setZipProgress({ percent: 5, stage: 'Drive-იდან ZIP ფაილის გადმოწერა...' });
    try {
      const downloadedFile = await downloadDriveZipAsFile(fileId, token, fileNameHint, (pct) => {
        setZipProgress({
          percent: Math.min(55, Math.round(5 + pct * 0.5)),
          stage: `Drive-იდან გადმოწერა (${pct}%)...`,
        });
      });

      const result = await importSplitFromZipFile(downloadedFile, (pct, stage) => {
        setZipProgress({
          percent: Math.min(100, Math.round(55 + pct * 0.45)),
          stage,
        });
      });

      if (onImportZipSplit) {
        onImportZipSplit(result);
        onClose();
      } else {
        setZipStatus({
          type: 'success',
          text: `დაიმპორტდა Drive-იდან: "${result.program.title}" (${result.restoredVideosCount} ვიდეო)`,
        });
      }
    } catch (err: any) {
      console.error('Drive ZIP import failed:', err);
      setZipStatus({
        type: 'error',
        text: err?.message || 'Google Drive-იდან სპლიტის ჩამოტვირთვა ვერ მოხერხდა.',
      });
      if (!getCachedDriveToken()) setDriveToken(null);
    } finally {
      setZipBusyMode(null);
      setZipProgress(null);
    }
  };

  const handleZipFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (zipInputRef.current) {
      zipInputRef.current.value = '';
    }
    if (!file || zipBusyMode) return;

    setZipBusyMode('import');
    setZipStatus(null);
    setZipProgress({ percent: 5, stage: 'ZIP ფაილის წაკითხვა...' });
    try {
      const result = await importSplitFromZipFile(file, (percent, stage) => {
        setZipProgress({ percent, stage });
      });
      if (onImportZipSplit) {
        onImportZipSplit(result);
        onClose();
      } else {
        setZipStatus({
          type: 'success',
          text: `დაიმპორტდა: "${result.program.title}" (${result.restoredVideosCount} ვიდეო)`,
        });
      }
    } catch (err: any) {
      console.error('ZIP import failed:', err);
      setZipStatus({
        type: 'error',
        text: err?.message || 'ZIP ფაილის იმპორტი ვერ მოხერხდა.',
      });
    } finally {
      setZipBusyMode(null);
      setZipProgress(null);
    }
  };

  const handleShareInstalledApk = async () => {
    if (isSharingApk) return;
    setIsSharingApk(true);
    setApkStatus(null);
    try {
      const res = await shareNativeApk(`G50 fitplan ${APP_VERSION} — APK გაზიარება`);
      if (res.ok) {
        setApkStatus({
          type: 'success',
          text: `${res.fileName || `G50-fitplan-${APP_VERSION}.apk`} გაზიარებისთვის მზადაა ✓`,
        });
      } else {
        setApkStatus({
          type: 'error',
          text: res.error ? `APK ფაილის გაზიარება ვერ მოხერხდა (${res.error})` : 'APK ფაილის გაზიარება ვერ მოხერხდა.',
        });
      }
    } finally {
      setIsSharingApk(false);
    }
  };

  const handleSaveApkToDownloads = async () => {
    if (isSharingApk) return;
    setIsSharingApk(true);
    setApkStatus(null);
    try {
      const res = await saveNativeApkToDownloads();
      if (res.ok) {
        setApkStatus({
          type: 'success',
          text: `შენახულია Downloads საქაღალდეში: ${res.fileName || `G50-fitplan-${APP_VERSION}.apk`} ✓`,
        });
      } else {
        setApkStatus({
          type: 'error',
          text: res.error ? `Downloads-ში შენახვა ვერ მოხერხდა (${res.error})` : 'Downloads-ში შენახვა ვერ მოხერხდა.',
        });
      }
    } finally {
      setIsSharingApk(false);
    }
  };

  const handleLocalApkSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (apkInputRef.current) {
      apkInputRef.current.value = '';
    }
    if (!file) return;
    setSelectedLocalApkFile(file);
    setUploadedDriveApk(null);
    setApkStatus(null);
  };

  const handleShareLocalApkViaBrowser = async () => {
    if (!selectedLocalApkFile) return;
    setApkStatus(null);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        const shareData: ShareData = {
          title: `G50 fitplan (${selectedLocalApkFile.name})`,
          text: 'G50 fitplan Android აპლიკაცია (.apk)',
          files: [selectedLocalApkFile],
        };
        if (!navigator.canShare || navigator.canShare({ files: [selectedLocalApkFile] })) {
          await navigator.share(shareData);
          setApkStatus({
            type: 'success',
            text: `${selectedLocalApkFile.name} გაზიარდა ✓`,
          });
          return;
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    setApkStatus({
      type: 'error',
      text: 'ეს ბრაუზერი პირდაპირ ფაილის გაგზავნას არ უჭერს მხარს — გამოიყენეთ Google Drive-ზე ატვირთვა და ბმულით გაზიარება.',
    });
  };

  const handleUploadLocalApkToDrive = async () => {
    if (!selectedLocalApkFile || isSharingApk) return;
    const token = driveToken || getCachedDriveToken() || (await handleConnectDrive());
    if (!token) return;

    setIsSharingApk(true);
    setApkStatus(null);
    setApkUploadProgress(5);
    try {
      const uploaded = await uploadApkFileToDrive(selectedLocalApkFile, token, (pct) => {
        setApkUploadProgress(pct);
      });
      await makeDriveFileAnyoneReadable(uploaded.id, token).catch(() => {});
      setUploadedDriveApk(uploaded);
      setApkStatus({
        type: 'success',
        text: `APK აიტვირთა Google Drive-ზე და საჯარო ბმული გახსნილია ✓`,
      });
    } catch (err: any) {
      setApkStatus({
        type: 'error',
        text: err?.message || 'Google Drive-ზე APK ატვირთვა ვერ მოხერხდა.',
      });
      if (!getCachedDriveToken()) setDriveToken(null);
    } finally {
      setIsSharingApk(false);
      setApkUploadProgress(null);
    }
  };

  const shareText = encodeURIComponent(
    `ჩემი სავარჯიშო სპლიტი (${splitTitle} — ${activeTrainingDaysCount} დღე) ვიდეოებითურთ:`
  );
  const encodedCustomUrl = encodeURIComponent(customProgramUrl);
  const telegramShare = `https://t.me/share/url?url=${encodedCustomUrl}&text=${shareText}`;
  const whatsappShare = `https://api.whatsapp.com/send?text=${shareText}%20${encodedCustomUrl}`;

  // Full profile share computed links & handlers
  const profileSummaryMeta = resolvedShareProfile
    ? buildProfileShareSummary(resolvedShareProfile)
    : null;
  const encodedProfileHash = resolvedShareProfile
    ? encodeProfilePayload(resolvedShareProfile)
    : '';
  const profileShareUrl = encodedProfileHash
    ? `${PREVIEW_APP_URL}#import_profile=${encodedProfileHash}`
    : PREVIEW_APP_URL;
  const profileWheelOptions: WheelOption[] = [
    ...(currentProfileSnapshot
      ? [
          {
            value: '__current__',
            label: `მიმდინარე აქტიური (${currentProfileSnapshot.name})`,
          },
        ]
      : []),
    ...savedProfiles.map((p) => ({
      value: p.id,
      label: p.name,
    })),
  ];

  const handleCopyProfileUrl = async () => {
    await copyToClipboard(profileShareUrl, 'custom');
    setCopiedProfileLink(true);
    setTimeout(() => setCopiedProfileLink(false), 2500);
  };

  const handleNativeShareProfile = async () => {
    if (!resolvedShareProfile) return;
    const msg = `ჩემი G50 fitplan პროფილი „${resolvedShareProfile.name}“ — ყველა პარამეტრით (ფერი, ფონტი, შეტყობინებები) და ვარჯიშებით (${resolvedShareProfile.activeProgramTitle}). გახსენი და დააყენე შენთანაც!`;
    if (isNativeAndroidWorkoutSupported()) {
      const ok = await shareNativeText({
        title: `G50 fitplan პროფილი — ${resolvedShareProfile.name}`,
        subject: `G50 fitplan — ${resolvedShareProfile.name}`,
        text: `${msg}\n${profileShareUrl}`,
      });
      if (!ok) await handleCopyProfileUrl();
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: `G50 fitplan პროფილი — ${resolvedShareProfile.name}`,
          text: msg,
          url: profileShareUrl,
        });
      } catch {
        // cancelled
      }
    } else {
      await handleCopyProfileUrl();
    }
  };

  const handleAddProfileEmailChip = () => {
    const clean = normalizeGmail(profileGmailInput);
    if (!clean) return;
    if (!isValidGmailOrEmail(clean)) {
      setProfileShareStatus({ type: 'error', text: 'მიუთითეთ სწორი Gmail მისამართი.' });
      return;
    }
    if (authUser?.email && normalizeGmail(authUser.email) === clean) {
      setProfileShareStatus({ type: 'error', text: 'საკუთარი Gmail უკვე წვდომის მფლობელია.' });
      return;
    }
    if (!profileAllowedEmails.includes(clean)) {
      setProfileAllowedEmails((prev) => [...prev, clean]);
    }
    setProfileGmailInput('');
    setProfileShareStatus(null);
  };

  const handlePublishProfileToGmail = async () => {
    if (!resolvedShareProfile) return;
    if (!authUser || !authUser.emailVerified) {
      setProfileShareStatus({ type: 'error', text: 'გაიარეთ Google ავტორიზაცია.' });
      return;
    }

    const finalEmails = [...profileAllowedEmails];
    if (profileGmailInput.trim()) {
      const clean = normalizeGmail(profileGmailInput);
      if (!isValidGmailOrEmail(clean)) {
        setProfileShareStatus({ type: 'error', text: 'მიუთითეთ სწორი Gmail მისამართი.' });
        return;
      }
      if (!finalEmails.includes(clean)) finalEmails.push(clean);
      setProfileAllowedEmails(finalEmails);
      setProfileGmailInput('');
    }

    if (finalEmails.length === 0) {
      setProfileShareStatus({ type: 'error', text: 'ჩაწერეთ მინიმუმ ერთი მეგობრის Gmail მისამართი.' });
      return;
    }

    setIsSavingProfileCloud(true);
    setProfileShareStatus(null);
    try {
      await upsertSharedAppProfile({
        existingDocId: existingOwnedCloudProfile?.id,
        profile: resolvedShareProfile,
        allowedEmails: finalEmails,
      });
      setProfileShareStatus({
        type: 'success',
        text: `პროფილი „${resolvedShareProfile.name}“ ყველა პარამეტრითა და ვარჯიშით გაზიარდა (${finalEmails.length} მეგობართან) ✓`,
      });
    } catch (err) {
      console.error('Failed to publish shared profile:', err);
      setProfileShareStatus({
        type: 'error',
        text: 'პროფილის გაზიარება ვერ მოხერხდა. შეამოწმეთ კავშირი.',
      });
    } finally {
      setIsSavingProfileCloud(false);
    }
  };

  const handleRevokeProfileEmail = async (shared: SharedAppProfile, emailToRemove: string) => {
    const nextEmails = shared.allowedEmails.filter((e) => e !== emailToRemove);
    try {
      await updateSharedProfileEmails(shared.id, nextEmails);
      if (existingOwnedCloudProfile?.id === shared.id) {
        setProfileAllowedEmails(nextEmails);
      }
    } catch (err) {
      console.error('Failed to revoke profile email:', err);
    }
  };

  const handleDeleteOwnedCloudProfile = async (profileId: string) => {
    try {
      await deleteSharedAppProfile(profileId);
      setConfirmDeleteProfileCloudId(null);
      setProfileShareStatus({ type: 'success', text: 'გაზიარებული პროფილი წაიშალა.' });
    } catch (err) {
      console.error('Failed to delete shared profile:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-lg shadow-2xl p-5 sm:p-6 relative max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-orange-600/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Share2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              <span>
                {activeTab === 'apk'
                  ? 'APK ფაილის გაზიარება'
                  : activeTab === 'profile'
                  ? 'სრული პროფილის გაზიარება'
                  : 'სპლიტისა და აპის გაზიარება'}
              </span>
              <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {activeTab === 'profile'
                ? 'მიჰყვება აპის ყველა მონიშნული პარამეტრი, ფერები, შეტყობინებები და ვარჯიშები'
                : 'გაუზიარეთ სრული პროფილი, სპლიტი ბმულით/ZIP-ით/Gmail-ით ან Android APK'}
            </p>
          </div>
        </div>

        {/* Individual Split Selector (WheelSelect) */}
        {activeTab !== 'apk' && activeTab !== 'profile' && (
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2.5 mb-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-orange-500" />
                <span>ასარჩევი სპლიტი</span>
              </span>
              {selectedProgram?.id === activeProgramId && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                  აქტიური სპლიტი
                </span>
              )}
            </div>

            <WheelSelect
              value={selectedProgram?.id || ''}
              options={wheelProgramOptions}
              onChange={(val) => setSelectedProgramId(val)}
              modalTitle="აირჩიეთ გასაზიარებელი სპლიტი"
              triggerLabel={splitTitle}
              triggerClassName="w-full justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white hover:border-orange-500/50 transition-colors text-left"
            />

            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300 px-0.5">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="px-2 py-0.5 rounded bg-orange-500/15 text-orange-600 dark:text-orange-400 font-bold">
                  {selectedProgram?.badge || 'სპლიტი'}
                </span>
                <span>{activeTrainingDaysCount} სავარჯიშო დღე</span>
                <span>·</span>
                <span>{totalExercisesCount} ვარჯიში</span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>
          </div>
        )}

        {/* Share Mode Tabs */}
        <div className="grid grid-cols-5 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 mb-4">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`py-2 px-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all relative ${
              activeTab === 'profile'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <UserIcon className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">პროფილი</span>
            {incomingSharedProfiles.length > 0 && (
              <span className="px-1 rounded-full bg-emerald-600 text-white text-[9px] font-black">
                {incomingSharedProfiles.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('link')}
            className={`py-2 px-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'link'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Film className="w-3.5 h-3.5 shrink-0" />
            <span>ბმული</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('zip')}
            className={`py-2 px-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'zip'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileArchive className="w-3.5 h-3.5 shrink-0" />
            <span>ZIP</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('apk')}
            className={`py-2 px-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all ${
              activeTab === 'apk'
                ? 'bg-white dark:bg-slate-900 text-emerald-600 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5 shrink-0" />
            <span>APK</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('gmail')}
            className={`py-2 px-1 rounded-lg text-[10px] sm:text-xs font-bold flex items-center justify-center gap-1 transition-all relative ${
              activeTab === 'gmail'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Mail className="w-3.5 h-3.5 shrink-0" />
            <span>Gmail</span>
            {incomingSharedSplits.length > 0 && (
              <span className="px-1 rounded-full bg-orange-600 text-white text-[9px] font-black">
                {incomingSharedSplits.length}
              </span>
            )}
          </button>
        </div>

        {activeTab === 'profile' ? (
          <div className="space-y-4">
            <input
              ref={profileFileInputRef}
              type="file"
              accept=".json,.fitplan-profile.json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file && onImportProfileFile) {
                  onImportProfileFile(file);
                  onClose();
                }
                e.target.value = '';
              }}
              className="hidden"
            />

            {/* Profile Picker & Rename Before Share */}
            {resolvedShareProfile && profileSummaryMeta && (
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-3">
                {profileWheelOptions.length > 1 && (
                  <div className="space-y-1">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      აირჩიე გასაზიარებელი პროფილი
                    </span>
                    <WheelSelect
                      value={selectedProfileIdForShare}
                      options={profileWheelOptions}
                      onChange={(val) => setSelectedProfileIdForShare(val)}
                      modalTitle="აირჩიე პროფილი"
                      triggerLabel={resolvedShareProfile.name}
                      triggerClassName="w-full justify-between px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white hover:border-orange-500/50 transition-colors text-left"
                    />
                  </div>
                )}

                <div className="space-y-1">
                  <label className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                    გასაზიარებელი პროფილის სახელი (არასავალდებულო)
                  </label>
                  <input
                    type="text"
                    value={profileShareCustomName}
                    onChange={(e) => setProfileShareCustomName(e.target.value)}
                    placeholder={activeShareProfileBase?.name || 'ჩემი სრული პროფილი'}
                    maxLength={100}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-orange-500"
                  />
                </div>

                <div className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700/70">
                  <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: profileSummaryMeta.themeHex }}
                    />
                    <span>პროფილს მიჰყვება ყველა პარამეტრი და ვარჯიში:</span>
                  </div>
                  <p>
                    {profileSummaryMeta.themeName} · {profileSummaryMeta.modeLabel} · მენიუ:{' '}
                    {profileSummaryMeta.menuLabel} · {profileSummaryMeta.fontLabel}
                  </p>
                  <p>
                    სპლიტი: {resolvedShareProfile.activeProgramTitle} (
                    {profileSummaryMeta.trainingDaysCount} დღე · {profileSummaryMeta.exercisesCount}{' '}
                    ვარჯიში)
                    {profileSummaryMeta.customProgramsCount > 0
                      ? ` · +${profileSummaryMeta.customProgramsCount} მორგებული პროგრამა`
                      : ''}
                  </p>
                  <p>
                    ასისტენტი: {profileSummaryMeta.coachLabel} · სლოგანები:{' '}
                    {profileSummaryMeta.slogansLabel} · შეხსენება: {profileSummaryMeta.reminderLabel}
                  </p>
                </div>
              </div>
            )}

            {/* Direct URL Share for Full Profile */}
            {encodedProfileHash && resolvedShareProfile && (
              <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/30 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4 shrink-0" />
                    <span>პროფილის პირდაპირი ბმული</span>
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setLinkChannel('live')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        linkChannel === 'live'
                          ? 'bg-orange-600 text-white'
                          : 'bg-white/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Live
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkChannel('public')}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        linkChannel === 'public'
                          ? 'bg-orange-600 text-white'
                          : 'bg-white/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Pre
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    readOnly
                    value={profileShareUrl}
                    className="bg-transparent flex-1 text-xs text-slate-800 dark:text-slate-200 font-mono outline-none select-all truncate"
                  />
                  <button
                    type="button"
                    onClick={handleCopyProfileUrl}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                      copiedProfileLink
                        ? 'bg-emerald-500 text-white'
                        : 'bg-orange-600 hover:bg-orange-500 text-white shadow-sm'
                    }`}
                  >
                    {copiedProfileLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedProfileLink ? 'დაკოპირდა' : 'კოპირება'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`https://t.me/share/url?url=${encodeURIComponent(profileShareUrl)}&text=${encodeURIComponent(
                      `ჩემი G50 fitplan პროფილი „${resolvedShareProfile.name}“ ყველა პარამეტრითა და ვარჯიშით:`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#229ED9]/10 hover:bg-[#229ED9]/20 text-[#229ED9] text-xs font-bold border border-[#229ED9]/20"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Telegram</span>
                  </a>
                  <a
                    href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                      `ჩემი G50 fitplan პროფილი „${resolvedShareProfile.name}“: ${profileShareUrl}`
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] text-xs font-bold border border-[#25D366]/20"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>WhatsApp</span>
                  </a>
                </div>

                {(isNativeAndroid || (typeof navigator !== 'undefined' && 'share' in navigator)) && (
                  <button
                    type="button"
                    onClick={handleNativeShareProfile}
                    className="w-full py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>ბმულის გაზიარება სხვა აპლიკაციით</span>
                  </button>
                )}
              </div>
            )}

            {/* File Export / Import (.fitplan-profile.json) */}
            {resolvedShareProfile && (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => exportProfileAsFile(resolvedShareProfile)}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <FileJson className="w-4 h-4 text-orange-500 shrink-0" />
                  <span>ფაილად გაზიარება</span>
                </button>
                <button
                  type="button"
                  onClick={() => profileFileInputRef.current?.click()}
                  className="min-h-[42px] px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-1.5"
                >
                  <Upload className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>ფაილიდან შემოტანა</span>
                </button>
              </div>
            )}

            {/* Gmail Cloud Profile Sharing */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Mail className="w-4 h-4 text-orange-500" />
                  <span>მეგობრის Gmail-ით გაზიარება (Cloud)</span>
                </span>
                {authUser?.email && (
                  <span className="text-[10px] text-slate-500 truncate max-w-[140px]">
                    {authUser.email}
                  </span>
                )}
              </div>

              {!authUser ? (
                <div className="text-center space-y-2 py-1">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Gmail მისამართებით პირდაპირ გასაზიარებლად გაიარეთ Google ავტორიზაცია.
                  </p>
                  <button
                    type="button"
                    onClick={handleSignInClick}
                    disabled={isSigningIn}
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-60"
                  >
                    {isSigningIn ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LogIn className="w-3.5 h-3.5" />}
                    <span>Google-ით შესვლა</span>
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={profileGmailInput}
                      onChange={(e) => setProfileGmailInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddProfileEmailChip();
                        }
                      }}
                      placeholder="friend@gmail.com"
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddProfileEmailChip}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>დამატება</span>
                    </button>
                  </div>

                  {profileAllowedEmails.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {profileAllowedEmails.map((em) => (
                        <span
                          key={em}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                        >
                          <span>{em}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setProfileAllowedEmails((prev) => prev.filter((item) => item !== em))
                            }
                            className="text-slate-400 hover:text-rose-500"
                            aria-label={`წაშლა: ${em}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {profileShareStatus && (
                    <div
                      className={`text-[11px] font-semibold px-3 py-2 rounded-xl ${
                        profileShareStatus.type === 'success'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {profileShareStatus.text}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handlePublishProfileToGmail}
                    disabled={isSavingProfileCloud || !resolvedShareProfile}
                    className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60"
                  >
                    {isSavingProfileCloud ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {existingOwnedCloudProfile
                        ? 'გაზიარებული პროფილის განახლება'
                        : 'პროფილის გაზიარება Gmail-ზე'}
                    </span>
                  </button>

                  {incomingSharedProfiles.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        ჩემთან გაზიარებული პროფილები ({incomingSharedProfiles.length})
                      </h4>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {incomingSharedProfiles.map((sp) => (
                          <div
                            key={sp.id}
                            className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {sp.profileName}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                                {sp.ownerEmail} · {sp.activeProgramTitle}
                              </div>
                            </div>
                            {onSelectIncomingProfile && (
                              <button
                                type="button"
                                onClick={() => {
                                  onSelectIncomingProfile(sp);
                                  onClose();
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                              >
                                <Download className="w-3 h-3" />
                                <span>არჩევა</span>
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {ownedSharedProfiles.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-700">
                      <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        ჩემი გაზიარებული პროფილები ({ownedSharedProfiles.length})
                      </h4>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto">
                        {ownedSharedProfiles.map((sp) => (
                          <div
                            key={sp.id}
                            className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {sp.profileName}
                                </div>
                                <div className="text-[10px] text-slate-500">
                                  {sp.allowedEmails.length} მეგობარი
                                </div>
                              </div>
                              {confirmDeleteProfileCloudId === sp.id ? (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteOwnedCloudProfile(sp.id)}
                                    className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                                  >
                                    წაშლა
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteProfileCloudId(null)}
                                    className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold"
                                  >
                                    არა
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteProfileCloudId(sp.id)}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500"
                                  title="გაზიარების გაუქმება"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>

                            {sp.allowedEmails.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {sp.allowedEmails.map((em) => (
                                  <span
                                    key={em}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300"
                                  >
                                    <span>{em}</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeProfileEmail(sp, em)}
                                      className="text-slate-400 hover:text-rose-500"
                                    >
                                      <X className="w-2.5 h-2.5" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        ) : activeTab === 'link' ? (
          <>
            {/* Quick Direct APK Installer Share Card */}
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2.5 mb-4">
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span className="truncate">APK საინსტალაციო ფაილის გაზიარება</span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                  {isNativeAndroid
                    ? `გაუგზავნე აპის .apk ფაილი (${APP_VERSION}) პირდაპირ მეგობარს`
                    : 'აირჩიე ან გააზიარე Android .apk საინსტალაციო ფაილი'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (isNativeAndroid) {
                    setActiveTab('apk');
                    void handleShareInstalledApk();
                  } else {
                    setActiveTab('apk');
                  }
                }}
                className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 shadow-sm"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>APK</span>
              </button>
            </div>

            {/* Individual Split Link Box */}
            {encodedProgramHash && (
              <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/30 space-y-2 mb-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
                    <Film className="w-4 h-4 text-orange-500 shrink-0" />
                    <span className="truncate">„{splitTitle}“ — პირდაპირი ბმული</span>
                  </label>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-600 text-white shrink-0">
                    ცალკე სპლიტი
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  ბმულის გახსნისთანავე მეგობარს ჩაეტვირთება მხოლოდ ეს არჩეული სპლიტი ({activeTrainingDaysCount} დღე, {totalExercisesCount} ვარჯიში) თავისი ვიდეო ბმულებით.
                </p>

                <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                  <input
                    type="text"
                    readOnly
                    value={customProgramUrl}
                    className="bg-transparent flex-1 text-xs text-slate-800 dark:text-slate-200 font-mono outline-none select-all truncate"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(customProgramUrl, 'custom')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                      copiedCustom
                        ? 'bg-emerald-500 text-white'
                        : 'bg-orange-600 hover:bg-orange-500 text-white shadow-sm'
                    }`}
                  >
                    {copiedCustom ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>დაკოპირდა</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>კოპირება</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Quick Social / Messenger Share Buttons */}
            <div className="space-y-2 mb-4">
              <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider">
                სწრაფი გაგზავნა მესენჯერებში
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <a
                  href={telegramShare}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-[#229ED9]/10 hover:bg-[#229ED9]/20 text-[#229ED9] text-xs font-bold transition-colors border border-[#229ED9]/20"
                >
                  <Send className="w-4 h-4" />
                  <span>Telegram</span>
                </a>

                <a
                  href={whatsappShare}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 p-2.5 rounded-xl bg-[#25D366]/10 hover:bg-[#25D366]/20 text-[#25D366] text-xs font-bold transition-colors border border-[#25D366]/20"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>

            {(isNativeAndroid || (typeof navigator !== 'undefined' && 'share' in navigator)) && (
              <button
                type="button"
                onClick={handleNativeShare}
                className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors mb-4 shadow-md shadow-orange-600/20"
              >
                <Share2 className="w-4 h-4" />
                <span>სხვა აპლიკაციით გაზიარება</span>
              </button>
            )}

            {/* Link Version Selector: Live (Latest Changes) vs Public Snapshot */}
            <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80 space-y-2 mb-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300">
                  ბმულის ვერსია
                </span>
                <button
                  type="button"
                  onClick={handleForceRefreshAppVersion}
                  disabled={isRefreshingCache}
                  className="text-[11px] font-bold text-orange-600 dark:text-orange-400 hover:underline flex items-center gap-1 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3 h-3 ${isRefreshingCache ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingCache ? 'ახლდება...' : 'ქეშის განახლება'}</span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLinkChannel('live')}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                    linkChannel === 'live'
                      ? 'bg-orange-600 text-white border-orange-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  ბოლო განახლებული (Live)
                </button>
                <button
                  type="button"
                  onClick={() => setLinkChannel('public')}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                    linkChannel === 'public'
                      ? 'bg-orange-600 text-white border-orange-500 shadow-sm'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  საჯარო ბმული (Pre)
                </button>
              </div>
            </div>

            {/* General App Link */}
            <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <label className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-emerald-500" />
                <span>აპლიკაციის საერთო მთავარი ბმული</span>
              </label>

              <div className="flex items-center gap-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                <input
                  type="text"
                  readOnly
                  value={PREVIEW_APP_URL}
                  className="bg-transparent flex-1 text-xs text-slate-800 dark:text-slate-200 font-mono outline-none select-all truncate"
                />
                <button
                  type="button"
                  onClick={() => copyToClipboard(PREVIEW_APP_URL, 'main')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 ${
                    copiedMain
                      ? 'bg-emerald-500 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-300'
                  }`}
                >
                  {copiedMain ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>დაკოპირდა</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>კოპირება</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        ) : activeTab === 'zip' ? (
          <div className="space-y-4">
            {/* Google Drive ZIP Upload & Share Section */}
            <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 flex items-center gap-1.5">
                  <Cloud className="w-4 h-4 shrink-0" />
                  <span>Google Drive-ზე ZIP ატვირთვა და გაზიარება</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-600 text-white shrink-0">
                  Drive + ვიდეოები
                </span>
              </div>

              {!driveToken ? (
                <div className="space-y-2.5">
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    ატვირთეთ „{splitTitle}“ ვიდეოებიანად Google Drive-ზე, გაუზიარეთ მეგობრებს Gmail-ით ან ბმულით და გადმოიწერეთ სხვა მოწყობილობაზე.
                  </p>
                  <button
                    type="button"
                    onClick={handleConnectDrive}
                    disabled={isConnectingDrive}
                    className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-bold text-xs flex items-center justify-center gap-2.5 shadow-sm transition-all disabled:opacity-60"
                  >
                    {isConnectingDrive ? (
                      <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                    ) : (
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 48 48">
                        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
                        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
                        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
                        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
                      </svg>
                    )}
                    <span>Google Drive-ით შესვლა</span>
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <button
                    type="button"
                    disabled={zipBusyMode !== null || !selectedProgram}
                    onClick={handleUploadZipToDrive}
                    className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
                  >
                    {zipBusyMode === 'drive_upload' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Cloud className="w-4 h-4" />
                    )}
                    <span>
                      „{splitTitle}“ ატვირთვა Drive-ზე ({zipVideoSummary.localVideosCount} ვიდეო)
                    </span>
                  </button>

                  {uploadedDriveZip && (
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-500/30 space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          ✓ {uploadedDriveZip.name}
                        </span>
                        {uploadedDriveZip.webViewLink && (
                          <a
                            href={uploadedDriveZip.webViewLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1 shrink-0 hover:underline"
                          >
                            <span>Drive</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      {/* Shareable App Import Link */}
                      {(() => {
                        const driveImportAppUrl = `${PREVIEW_APP_URL}#import_drive_zip=${uploadedDriveZip.id}`;
                        const driveMsgText = encodeURIComponent(
                          `ჩემი სპლიტი ვიდეოებით (${splitTitle}) Google Drive-ზე: გახსენი და ჩაისვი აპში!`
                        );
                        return (
                          <div className="space-y-2">
                            <div className="flex items-center gap-1.5 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                              <input
                                type="text"
                                readOnly
                                value={driveImportAppUrl}
                                className="bg-transparent flex-1 text-[11px] font-mono text-slate-700 dark:text-slate-200 outline-none truncate"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard?.writeText(driveImportAppUrl).catch(() => {});
                                  setCopiedDriveLink(true);
                                  setTimeout(() => setCopiedDriveLink(false), 2000);
                                }}
                                className={`px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                                  copiedDriveLink
                                    ? 'bg-emerald-500 text-white'
                                    : 'bg-indigo-600 text-white hover:bg-indigo-500'
                                }`}
                              >
                                {copiedDriveLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                                <span>{copiedDriveLink ? 'დაკოპირდა' : 'ბმული'}</span>
                              </button>
                            </div>

                            <div className="flex items-center gap-2 flex-wrap">
                              {!isAnyoneReadable && (
                                <button
                                  type="button"
                                  onClick={handleMakeDriveZipPublicLink}
                                  className="px-2.5 py-1 rounded-lg bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold flex items-center gap-1 border border-indigo-500/25"
                                >
                                  <Link2 className="w-3 h-3" />
                                  <span>ბმულით ყველასთვის გახსნა</span>
                                </button>
                              )}
                              <a
                                href={`https://t.me/share/url?url=${encodeURIComponent(driveImportAppUrl)}&text=${driveMsgText}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-[#229ED9]/10 text-[#229ED9] text-[11px] font-bold flex items-center gap-1"
                              >
                                <Send className="w-3 h-3" />
                                <span>Telegram</span>
                              </a>
                              <a
                                href={`https://api.whatsapp.com/send?text=${driveMsgText}%20${encodeURIComponent(driveImportAppUrl)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-lg bg-[#25D366]/10 text-[#25D366] text-[11px] font-bold flex items-center gap-1"
                              >
                                <MessageCircle className="w-3 h-3" />
                                <span>WhatsApp</span>
                              </a>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Share Drive ZIP directly to friend's Gmail */}
                      <div className="flex items-center gap-1.5 pt-1">
                        <input
                          type="email"
                          value={driveShareEmail}
                          onChange={(e) => setDriveShareEmail(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleShareDriveZipWithGmail();
                            }
                          }}
                          placeholder="მეგობრის Gmail (friend@gmail.com)"
                          className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
                        />
                        <button
                          type="button"
                          onClick={handleShareDriveZipWithGmail}
                          disabled={zipBusyMode !== null || !driveShareEmail.trim()}
                          className="px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>გაზიარება</span>
                        </button>
                      </div>

                      {driveFilePerms.filter((p) => p.emailAddress || p.type === 'anyone').length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {driveFilePerms
                            .filter((p) => (p.emailAddress && p.role !== 'owner') || p.type === 'anyone')
                            .map((perm) => (
                              <span
                                key={perm.id}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-700 dark:text-slate-200"
                              >
                                <span>{perm.type === 'anyone' ? 'ყველა (ბმულით)' : perm.emailAddress}</span>
                                {confirmRevokePermId === perm.id ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeDriveFilePermission(perm.id)}
                                      className="text-rose-600 font-bold ml-1"
                                    >
                                      დადასტურება
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRevokePermId(null)}
                                      className="text-slate-400 ml-0.5"
                                    >
                                      არა
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmRevokePermId(perm.id)}
                                    className="text-slate-400 hover:text-rose-500"
                                    aria-label="წვდომის გაუქმება"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </span>
                            ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Google Drive Import ZIP Section */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Download className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span>Google Drive-იდან ZIP სპლიტის ჩასმა</span>
                </span>
                {driveToken && (
                  <button
                    type="button"
                    onClick={handleRefreshDriveZips}
                    disabled={isLoadingDriveList}
                    className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1 hover:underline"
                  >
                    <RefreshCw className={`w-3 h-3 ${isLoadingDriveList ? 'animate-spin' : ''}`} />
                    <span>განახლება</span>
                  </button>
                )}
              </div>

              {/* Paste Drive link or file ID */}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={driveLinkImportInput}
                  onChange={(e) => setDriveLinkImportInput(e.target.value)}
                  placeholder="ჩასვით Drive ბმული ან ფაილის ID..."
                  className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs outline-none focus:border-indigo-500"
                />
                <button
                  type="button"
                  disabled={zipBusyMode !== null || !driveLinkImportInput.trim()}
                  onClick={() => handleImportDriveZipById(driveLinkImportInput)}
                  className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold shrink-0"
                >
                  ჩასმა
                </button>
              </div>

              {/* Available Drive ZIP files */}
              {driveToken && driveZipList.length > 0 && (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                  {driveZipList.map((f) => (
                    <div
                      key={f.id}
                      className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {f.name}
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          {f.sharedWithMe ? `გაზიარებული (${f.ownerEmail || 'მეგობრისგან'})` : 'ჩემი Drive'}
                          {f.sizeBytes ? ` · ${formatBytesCompact(f.sizeBytes)}` : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={zipBusyMode !== null}
                        onClick={() => handleImportDriveZipById(f.id, f.name)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0 disabled:opacity-60"
                      >
                        <Download className="w-3 h-3" />
                        <span>ჩასმა</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Export Local ZIP Section */}
            <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-500/30 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                  <FileArchive className="w-4 h-4 shrink-0" />
                  <span>„{splitTitle}“ — მოწყობილობაში შენახვა (.zip)</span>
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-sky-600 text-white shrink-0">
                  ვიდეოებითურთ
                </span>
              </div>

              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                ქმნის ერთ `.zip` ფაილს სპლიტის გეგმით და ყველა მიბმული ლოკალური ვიდეოთი ({zipVideoSummary.localVideosCount} ფაილი, {zipVideoSummary.externalLinksCount} ბმული).
              </p>

              <button
                type="button"
                disabled={zipBusyMode !== null || !selectedProgram}
                onClick={handleExportZip}
                className="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
              >
                {zipBusyMode === 'export' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                <span>ZIP ფაილის ექსპორტი (.zip)</span>
              </button>
            </div>

            {/* Import Local ZIP Section */}
            {onImportZipSplit && (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Upload className="w-4 h-4 shrink-0" />
                    <span>ლოკალური ZIP ფაილის იმპორტი</span>
                  </span>
                </div>

                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  onChange={handleZipFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={zipBusyMode !== null}
                  onClick={() => zipInputRef.current?.click()}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
                >
                  {zipBusyMode === 'import' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>.zip ფაილის არჩევა და იმპორტი</span>
                </button>
              </div>
            )}

            {zipProgress && (
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span>{zipProgress.stage}</span>
                  <span className="font-mono text-orange-500">{zipProgress.percent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 transition-all duration-150"
                    style={{ width: `${zipProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {zipStatus && (
              <div
                className={`text-[11px] font-semibold px-3 py-2 rounded-xl ${
                  zipStatus.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                }`}
              >
                {zipStatus.text}
              </div>
            )}
          </div>
        ) : activeTab === 'apk' ? (
          <div className="space-y-4">
            {/* Installed Android APK Direct Share */}
            {isNativeAndroid ? (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>დაინსტალირებული APK ფაილის გაზიარება</span>
                  </span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                    {apkInfo?.versionName ? `v${apkInfo.versionName}` : APP_VERSION}
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/25 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {apkInfo?.fileName || `G50-fitplan-${APP_VERSION}.apk`}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Android ინსტალაციის პაკეტი
                      {apkInfo?.sizeBytes ? ` · ${formatBytesCompact(apkInfo.sizeBytes)}` : ''}
                    </div>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0" />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleShareInstalledApk}
                    disabled={isSharingApk}
                    className="py-3 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 disabled:opacity-60 transition-all"
                  >
                    {isSharingApk ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Share2 className="w-4 h-4" />
                    )}
                    <span>
                      {isSharingApk ? 'მზადდება...' : 'პირდაპირი გაზიარება (.apk)'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSaveApkToDownloads}
                    disabled={isSharingApk}
                    className="py-3 px-3 rounded-xl bg-white dark:bg-slate-900 border border-emerald-500/40 hover:border-emerald-500 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
                  >
                    <Download className="w-4 h-4" />
                    <span>Downloads-ში შენახვა</span>
                  </button>
                </div>

                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  გაიხსნება Android-ის გაზიარების მენიუ (Telegram, WhatsApp, Quick Share, Bluetooth, Gmail) ან შეინახება Downloads საქაღალდეში. მიმღებმა ფაილის გახსნისას უნდა დაუშვას „უცნობი აპების ინსტალაცია“.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 shrink-0" />
                    <span>Android APK ფაილის გაზიარება</span>
                  </span>
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-emerald-600 text-white shrink-0">
                    {APP_VERSION}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Android აპლიკაციაში ერთი ღილაკით შეგიძლიათ გააგზავნოთ დაინსტალირებული `.apk` ფაილი პირდაპირ. ბრაუზერიდან გასაზიარებლად აირჩიეთ ჩამოტვირთული `.apk` ფაილი ქვემოთ და გააგზავნეთ ან ატვირთეთ Google Drive-ზე ბმულის მისაღებად.
                </p>
              </div>
            )}

            {/* Local .apk file share or Google Drive upload */}
            <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Upload className="w-4 h-4 text-orange-500 shrink-0" />
                  <span>ლოკალური .apk ფაილის არჩევა და გაზიარება</span>
                </span>
              </div>

              <input
                ref={apkInputRef}
                type="file"
                accept=".apk,application/vnd.android.package-archive"
                onChange={handleLocalApkSelected}
                className="hidden"
              />

              <button
                type="button"
                disabled={isSharingApk}
                onClick={() => apkInputRef.current?.click()}
                className="w-full py-2.5 px-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:border-orange-500/60 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center justify-center gap-2 transition-all"
              >
                <Upload className="w-4 h-4 text-orange-500" />
                <span>
                  {selectedLocalApkFile
                    ? `არჩეულია: ${selectedLocalApkFile.name} (${formatBytesCompact(selectedLocalApkFile.size)})`
                    : '.apk ფაილის არჩევა მოწყობილობიდან'}
                </span>
              </button>

              {selectedLocalApkFile && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {typeof navigator !== 'undefined' && 'share' in navigator && (
                    <button
                      type="button"
                      disabled={isSharingApk}
                      onClick={handleShareLocalApkViaBrowser}
                      className="py-2.5 px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      <span>ფაილის გაზიარება</span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={isSharingApk}
                    onClick={handleUploadLocalApkToDrive}
                    className={`py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm disabled:opacity-60 ${
                      typeof navigator !== 'undefined' && 'share' in navigator ? '' : 'sm:col-span-2'
                    }`}
                  >
                    {isSharingApk ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Cloud className="w-3.5 h-3.5" />
                    )}
                    <span>Google Drive ბმული</span>
                  </button>
                </div>
              )}

              {apkUploadProgress !== null && (
                <div className="p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                    <span>Google Drive-ზე ატვირთვა...</span>
                    <span className="font-mono text-indigo-500">{apkUploadProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-indigo-500 transition-all duration-150"
                      style={{ width: `${apkUploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {uploadedDriveApk && (() => {
                const apkDriveLink =
                  uploadedDriveApk.webViewLink ||
                  `https://drive.google.com/file/d/${uploadedDriveApk.id}/view?usp=sharing`;
                const apkMsg = encodeURIComponent(
                  `G50 fitplan Android აპლიკაცია (${uploadedDriveApk.name}) — ჩამოტვირთე და დააინსტალირე:`
                );
                return (
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-indigo-500/30 space-y-2.5">
                    <div className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                      ✓ {uploadedDriveApk.name}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        readOnly
                        value={apkDriveLink}
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-[11px] font-mono text-slate-700 dark:text-slate-200 outline-none truncate"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await navigator.clipboard.writeText(apkDriveLink);
                          } catch {
                            // fallback
                          }
                          setCopiedApkLink(true);
                          setTimeout(() => setCopiedApkLink(false), 2000);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0 ${
                          copiedApkLink
                            ? 'bg-emerald-500 text-white'
                            : 'bg-indigo-600 text-white'
                        }`}
                      >
                        {copiedApkLink ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedApkLink ? 'დაკოპირდა' : 'კოპირება'}</span>
                      </button>
                    </div>
                    <div className="flex items-center gap-2">
                      <a
                        href={`https://t.me/share/url?url=${encodeURIComponent(apkDriveLink)}&text=${apkMsg}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-1.5 rounded-lg bg-[#229ED9]/10 text-[#229ED9] text-[11px] font-bold flex items-center justify-center gap-1"
                      >
                        <Send className="w-3 h-3" />
                        <span>Telegram</span>
                      </a>
                      <a
                        href={`https://api.whatsapp.com/send?text=${apkMsg}%20${encodeURIComponent(apkDriveLink)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-1.5 rounded-lg bg-[#25D366]/10 text-[#25D366] text-[11px] font-bold flex items-center justify-center gap-1"
                      >
                        <MessageCircle className="w-3 h-3" />
                        <span>WhatsApp</span>
                      </a>
                    </div>
                  </div>
                );
              })()}
            </div>

            {apkStatus && (
              <div
                className={`text-[11px] font-semibold px-3 py-2 rounded-xl ${
                  apkStatus.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                }`}
              >
                {apkStatus.text}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {!authUser ? (
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-center space-y-3">
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Gmail-ით სპლიტის გასაზიარებლად და მეგობრებისგან გამოგზავნილი სპლიტების სანახავად გაიარეთ Google ავტორიზაცია.
                </p>
                <button
                  type="button"
                  onClick={handleSignInClick}
                  disabled={isSigningIn}
                  className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 transition-all"
                >
                  {isSigningIn ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                  <span>Google-ით შესვლა</span>
                </button>
              </div>
            ) : (
              <>
                <div className="p-3.5 rounded-2xl bg-orange-500/10 border border-orange-500/25 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-orange-600 dark:text-orange-400">
                      „{splitTitle}“ — მეგობრის Gmail-ით გაზიარება
                    </span>
                    <span className="text-[10px] text-slate-500 truncate max-w-[140px]">
                      {authUser.email}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={gmailInput}
                      onChange={(e) => setGmailInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddEmailChip();
                        }
                      }}
                      placeholder="friend@gmail.com"
                      className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs text-slate-900 dark:text-white outline-none focus:border-orange-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddEmailChip}
                      className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold flex items-center gap-1 shrink-0"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>დამატება</span>
                    </button>
                  </div>

                  {allowedEmails.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {allowedEmails.map((email) => (
                        <span
                          key={email}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                        >
                          <span>{email}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveEmailChip(email)}
                            className="text-slate-400 hover:text-rose-500"
                            aria-label={`წაშლა: ${email}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {gmailStatus && (
                    <div
                      className={`text-[11px] font-semibold px-3 py-2 rounded-xl ${
                        gmailStatus.type === 'success'
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                      }`}
                    >
                      {gmailStatus.text}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handlePublishSplitToGmail}
                    disabled={isSavingGmail}
                    className="w-full py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold flex items-center justify-center gap-2 shadow-sm disabled:opacity-60 transition-all"
                  >
                    {isSavingGmail ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    <span>
                      {existingOwnedRecord
                        ? 'გაზიარებული სპლიტის განახლება'
                        : 'სპლიტის გაზიარება Gmail-ზე'}
                    </span>
                  </button>
                </div>

                {/* Incoming Shared Splits from Friends */}
                {incomingSharedSplits.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      ჩემთან გაზიარებული სპლიტები ({incomingSharedSplits.length})
                    </h4>
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                      {incomingSharedSplits.map((split) => (
                        <div
                          key={split.id}
                          className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {split.title}
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {split.ownerEmail} · {split.daysPerWeek} დღე
                            </div>
                          </div>
                          {onImportSharedSplit && (
                            <button
                              type="button"
                              onClick={() => {
                                onImportSharedSplit(split, true);
                                onClose();
                              }}
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold flex items-center gap-1 shrink-0"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>დამატება</span>
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* My Shared Splits List */}
                {ownedSharedSplits.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      ჩემი გაზიარებული სპლიტები ({ownedSharedSplits.length})
                    </h4>
                    <div className="space-y-2 max-h-44 overflow-y-auto pr-0.5">
                      {ownedSharedSplits.map((split) => (
                        <div
                          key={split.id}
                          className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {split.title}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {split.allowedEmails.length} მეგობარი
                              </div>
                            </div>

                            {confirmDeleteId === split.id ? (
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteOwnedSplit(split.id)}
                                  className="px-2 py-1 rounded bg-rose-600 text-white text-[10px] font-bold"
                                >
                                  წაშლა
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 text-[10px] font-bold"
                                >
                                  არა
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(split.id)}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                                title="გაზიარების გაუქმება"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>

                          {split.allowedEmails.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {split.allowedEmails.map((em) => (
                                <span
                                  key={em}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300"
                                >
                                  <span>{em}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRevokeEmailFromOwned(split, em)}
                                    className="text-slate-400 hover:text-rose-500"
                                    aria-label={`წაშლა: ${em}`}
                                  >
                                    <X className="w-2.5 h-2.5" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <div className="text-center pt-3">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            დახურვა
          </button>
        </div>
      </div>
    </div>
  );
};
