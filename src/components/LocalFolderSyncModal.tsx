import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  X,
  Folder,
  Check,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Film,
  HardDrive,
  Smartphone,
  Share2,
  Mail,
  Trash2,
  Cloud,
  Inbox,
  ExternalLink,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { User } from 'firebase/auth';
import confetti from 'canvas-confetti';
import { WorkoutDay, Exercise } from '../types/workout';
import { syncLocalFilesToExercises } from '../utils/localVideoMatcher';
import { WheelSelect } from './WheelSelect';
import { saveLocalVideo, getLocalVideoRecord } from '../utils/videoStorage';
import {
  auth,
  DEFAULT_DRIVE_FOLDER_ID,
  DrivePermission,
  DriveVideoFile,
  signInWithGoogleDrive,
  getCachedDriveToken,
  initDriveAuth,
  extractDriveFolderId,
  getDriveFolderMetadata,
  fetchDriveFolderFiles,
  listDriveFolderPermissions,
  shareDriveFolderWithGmail,
  revokeDriveFolderPermission,
  createDriveFolder,
  uploadVideoFileToDriveFolder,
  autoMatchDriveFilesToExercises,
} from '../utils/driveStorage';
import {
  SharedVideoFolder,
  SharedVideoMapping,
  normalizeGmail,
  isValidGmailOrEmail,
  sanitizeSharedVideos,
  subscribeToOwnedFolders,
  subscribeToIncomingSharedFolders,
  upsertSharedVideoFolder,
  updateSharedFolderEmails,
  applySharedFolderToDays,
} from '../utils/firebaseFolders';

interface LocalFolderSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
  days: WorkoutDay[];
  onApplyUpdatedDays: (updatedDays: WorkoutDay[]) => void;
}

type ModalTab = 'local' | 'drive' | 'shared_with_me';

type PendingConfirmAction =
  | {
      type: 'share_drive';
      email: string;
      folderId: string;
      folderName: string;
    }
  | {
      type: 'upload_and_share_local';
      email: string;
      folderName: string;
      localCount: number;
    }
  | {
      type: 'revoke_access';
      email: string;
      folderId: string;
      firestoreDocId?: string;
      permissionId?: string;
      remainingEmails: string[];
    };

const GoogleSignInButton: React.FC<{
  onClick: () => void;
  disabled?: boolean;
  label?: string;
}> = ({ onClick, disabled, label = 'Sign in with Google' }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-4 py-2.5 rounded-full bg-white hover:bg-slate-50 text-[#1f1f1f] border border-[#747775] font-medium text-xs sm:text-sm shadow-xs transition-all active:scale-98 disabled:opacity-50"
  >
    <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4 shrink-0">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
      <path fill="none" d="M0 0h48v48H0z" />
    </svg>
    <span>{label}</span>
  </button>
);

export const LocalFolderSyncModal: React.FC<LocalFolderSyncModalProps> = ({
  isOpen,
  onClose,
  days,
  onApplyUpdatedDays,
}) => {
  const [activeTab, setActiveTab] = useState<ModalTab>('drive');
  const [isProcessing, setIsProcessing] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [unmatchedList, setUnmatchedList] = useState<File[]>([]);

  // Auth & Google Drive Token state (memory-only for accessToken)
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [driveToken, setDriveToken] = useState<string | null>(() => getCachedDriveToken());
  const [needsDriveAuth, setNeedsDriveAuth] = useState<boolean>(() => !getCachedDriveToken());

  // Drive folder state
  const [driveFolderInput, setDriveFolderInput] = useState(DEFAULT_DRIVE_FOLDER_ID);
  const [driveFolderName, setDriveFolderName] = useState('FitPlan GE - ვიდეოების ფოლდერი');
  const [fetchedDriveFiles, setFetchedDriveFiles] = useState<DriveVideoFile[]>([]);
  const [drivePermissions, setDrivePermissions] = useState<DrivePermission[]>([]);

  // Gmail sharing state
  const [recipientEmail, setRecipientEmail] = useState('');
  const [ownedFolders, setOwnedFolders] = useState<SharedVideoFolder[]>([]);
  const [incomingFolders, setIncomingFolders] = useState<SharedVideoFolder[]>([]);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirmAction | null>(null);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const filesInputRef = useRef<HTMLInputElement | null>(null);

  // Sync Firebase Auth + Drive in-memory token state
  useEffect(() => {
    const unsub = initDriveAuth(
      (user, token) => {
        setAuthUser(user);
        setDriveToken(token);
        setNeedsDriveAuth(false);
      },
      (user) => {
        setAuthUser(user);
        setDriveToken(getCachedDriveToken());
        setNeedsDriveAuth(!getCachedDriveToken());
      }
    );
    return () => unsub();
  }, []);

  // Subscribe to owned & incoming shared folders in Firestore when modal is open and user verified
  useEffect(() => {
    if (!isOpen || !authUser?.uid || !authUser?.email || !authUser.emailVerified) {
      return;
    }

    const unsubOwned = subscribeToOwnedFolders(
      authUser.uid,
      (list) => setOwnedFolders(list),
      (err) => console.error('Owned folders subscription error:', err)
    );

    const unsubIncoming = subscribeToIncomingSharedFolders(
      authUser.email,
      (list) => setIncomingFolders(list),
      (err) => console.error('Incoming folders subscription error:', err)
    );

    return () => {
      unsubOwned();
      unsubIncoming();
    };
  }, [isOpen, authUser?.uid, authUser?.email, authUser?.emailVerified]);

  const activeDriveFolderId = useMemo(() => extractDriveFolderId(driveFolderInput), [driveFolderInput]);

  // Matching Firestore record for the currently entered Drive folder (if any)
  const matchingOwnedFolder = useMemo(() => {
    return ownedFolders.find((f) => f.driveFolderId === activeDriveFolderId) || ownedFolders[0] || null;
  }, [ownedFolders, activeDriveFolderId]);

  if (!isOpen) return null;

  const ensureDriveToken = async (): Promise<{ user: User; token: string }> => {
    const cached = getCachedDriveToken();
    if (cached && auth.currentUser) {
      return { user: auth.currentUser, token: cached };
    }
    const res = await signInWithGoogleDrive();
    setAuthUser(res.user);
    setDriveToken(res.accessToken);
    setNeedsDriveAuth(false);
    return { user: res.user, token: res.accessToken };
  };

  const handleGoogleSignIn = async () => {
    setIsProcessing(true);
    setStatusMessage(null);
    try {
      const { user, accessToken } = await signInWithGoogleDrive();
      setAuthUser(user);
      setDriveToken(accessToken);
      setNeedsDriveAuth(false);
      setStatusMessage({
        type: 'success',
        text: `დაკავშირდა: ${user.email}`,
      });
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Google ავტორიზაცია ვერ მოხერხდა.',
      });
    } finally {
      setIsProcessing(false);
    }
  };

  // --- LOCAL DEVICE SYNC ---
  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const filesArray = Array.from(fileList);
    if (filesArray.length === 0) return;

    setIsProcessing(true);
    setStatusMessage(null);
    setProgressText('ვიდეო ფაილების ამოცნობა...');

    try {
      const result = await syncLocalFilesToExercises(days, filesArray, (done, total) => {
        setProgressText(`მუშავდება: ${done} / ${total} ვიდეო...`);
      });

      if (result.matchedCount > 0) {
        onApplyUpdatedDays(result.updatedDays);
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        setStatusMessage({
          type: 'success',
          text: `🎉 წარმატებით დაკავშირდა ${result.matchedCount} ვარჯიში თქვენს ვიდეოებთან! ახლა შეგიძლიათ გაუზიაროთ მეგობარს ქვემოთ Gmail-ით.`,
        });
      } else {
        setStatusMessage({
          type: 'error',
          text: `ვიდეოები მოიძებნა (${result.totalFiles}), თუმცა ვარჯიშების სახელებთან ავტომატური დამთხვევა ვერ მოხერხდა. შეგიძლიათ ქვემოთ ხელით მიაბათ.`,
        });
      }

      setUnmatchedList(result.unmatchedFiles);
    } catch (err: any) {
      console.error('Local folder sync error:', err);
      setStatusMessage({
        type: 'error',
        text: err?.message || 'ფაილების დამუშავებისას მოხდა შეცდომა.',
      });
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  const handlePickDirectoryApi = () => {
    try {
      folderInputRef.current?.click();
    } catch (err) {
      console.error('Error opening folder picker:', err);
      filesInputRef.current?.click();
    }
  };

  const handleManualAssign = async (exerciseId: string, fileIndex: number) => {
    const file = unmatchedList[fileIndex];
    if (!file) return;

    try {
      const storageKey = `local_vid_${exerciseId}_${Date.now()}`;
      await saveLocalVideo(storageKey, file, file.name);

      const source = {
        id: `local_src_${exerciseId}_${Date.now()}`,
        title: `📱 ${file.name.replace(/\.[^/.]+$/, '')}`,
        type: 'local_upload' as const,
        storageKey,
        url: `local://${storageKey}`,
        isPrimary: true,
        createdAt: Date.now(),
      };

      const updated = days.map((day) => ({
        ...day,
        exercises: day.exercises.map((ex) => {
          if (ex.id === exerciseId) {
            const existing = (ex.videos || []).filter((v) => v.type !== 'local_upload');
            return {
              ...ex,
              videoUrl: source.url,
              videos: [source, ...existing.map((v) => ({ ...v, isPrimary: false }))],
            };
          }
          return ex;
        }),
      }));

      onApplyUpdatedDays(updated);
      confetti({ particleCount: 50, spread: 50 });
    } catch (err) {
      console.error(err);
    }
  };

  // --- GOOGLE DRIVE SYNC ---
  const handleSyncDriveFolder = async () => {
    setIsProcessing(true);
    setStatusMessage(null);
    setProgressText('Google Drive ფოლდერთან დაკავშირება...');

    try {
      const { token } = await ensureDriveToken();
      const folderId = activeDriveFolderId;
      if (!folderId) {
        throw new Error('გთხოვთ ჩაწეროთ სწორი Google Drive ფოლდერის ბმული ან ID.');
      }

      const meta = await getDriveFolderMetadata(folderId, token);
      if (meta.name) {
        setDriveFolderName(meta.name);
      }

      const files = await fetchDriveFolderFiles(folderId, token);
      setFetchedDriveFiles(files);

      try {
        const perms = await listDriveFolderPermissions(folderId, token);
        setDrivePermissions(perms);
      } catch {
        setDrivePermissions([]);
      }

      const { updatedDays, matchedCount } = autoMatchDriveFilesToExercises(days, files);
      if (matchedCount > 0) {
        onApplyUpdatedDays(updatedDays);
        confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      }

      setStatusMessage({
        type: files.length > 0 || matchedCount > 0 ? 'success' : 'error',
        text:
          files.length > 0
            ? `☁️ ფოლდერში "${meta.name}" მოიძებნა ${files.length} ფაილი და დაკავშირდა ${matchedCount} ვარჯიში!`
            : `ფოლდერი "${meta.name}" ცარიელია ან ვიდეო ფაილები ვერ მოიძებნა.`,
      });
    } catch (err: any) {
      console.error('Drive folder sync error:', err);
      setStatusMessage({
        type: 'error',
        text: err?.message || 'Google Drive ფოლდერთან დაკავშირება ვერ მოხერხდა.',
      });
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // Collect all exercises & counts
  const allExercises: { dayName: string; exercise: Exercise }[] = [];
  days.forEach((day) => {
    day.exercises.forEach((ex) => {
      allExercises.push({ dayName: day.name, exercise: ex });
    });
  });

  const localLinkedExercises = allExercises.filter(({ exercise }) =>
    Boolean(
      exercise.videos?.find((v) => v.type === 'local_upload' && v.storageKey) ||
        exercise.videoUrl?.startsWith('local://')
    )
  );
  const localVideosCount = localLinkedExercises.length;

  // Prepare share confirmation modal
  const requestShareAction = (sourceMode: 'drive' | 'local') => {
    setStatusMessage(null);
    const cleanEmail = normalizeGmail(recipientEmail);
    if (!isValidGmailOrEmail(cleanEmail)) {
      setStatusMessage({
        type: 'error',
        text: 'გთხოვთ ჩაწეროთ სწორი Gmail მისამართი (მაგ: friend@gmail.com).',
      });
      return;
    }

    if (sourceMode === 'local') {
      if (localVideosCount === 0) {
        setStatusMessage({
          type: 'error',
          text: 'ჯერ აირჩიეთ ვიდეოების ფოლდერი ან ფაილები მოწყობილობიდან.',
        });
        return;
      }
      setPendingConfirm({
        type: 'upload_and_share_local',
        email: cleanEmail,
        folderName: 'FitPlan GE - სავარჯიშო ვიდეოები',
        localCount: localVideosCount,
      });
      return;
    }

    if (!activeDriveFolderId) {
      setStatusMessage({
        type: 'error',
        text: 'გთხოვთ მიუთითოთ Google Drive ფოლდერის ბმული ან ID.',
      });
      return;
    }

    setPendingConfirm({
      type: 'share_drive',
      email: cleanEmail,
      folderId: activeDriveFolderId,
      folderName: driveFolderName || 'Google Drive ფოლდერი',
    });
  };

  const requestRevokeAction = (email: string, permissionId?: string, folderDoc?: SharedVideoFolder) => {
    const cleanEmail = normalizeGmail(email);
    const currentAllowed = folderDoc?.allowedEmails || matchingOwnedFolder?.allowedEmails || [];
    const remaining = currentAllowed.filter((e) => normalizeGmail(e) !== cleanEmail);

    setPendingConfirm({
      type: 'revoke_access',
      email: cleanEmail,
      folderId: folderDoc?.driveFolderId || activeDriveFolderId,
      firestoreDocId: folderDoc?.id || matchingOwnedFolder?.id,
      permissionId,
      remainingEmails: remaining,
    });
  };

  // Execute confirmed mutating/destructive action
  const executeConfirmedAction = async () => {
    const action = pendingConfirm;
    if (!action) return;
    setPendingConfirm(null);
    setIsProcessing(true);
    setStatusMessage(null);

    try {
      if (action.type === 'share_drive') {
        setProgressText(`ფოლდერის გაზიარება ${action.email}-სთვის...`);
        const { token } = await ensureDriveToken();

        let driveSharedOk = false;
        let driveWarn = '';
        try {
          await shareDriveFolderWithGmail(action.folderId, token, action.email, 'reader');
          driveSharedOk = true;
          const updatedPerms = await listDriveFolderPermissions(action.folderId, token).catch(() => []);
          if (updatedPerms.length > 0) setDrivePermissions(updatedPerms);
        } catch (driveErr: any) {
          console.warn('Drive permission share note:', driveErr);
          driveWarn = driveErr?.message || '';
        }

        // Also pull files if not fetched yet so friend receives ready-to-play video mappings
        let mappedDays = days;
        let resolvedName = action.folderName;
        try {
          const meta = await getDriveFolderMetadata(action.folderId, token);
          if (meta.name) resolvedName = meta.name;
          const files = fetchedDriveFiles.length > 0 ? fetchedDriveFiles : await fetchDriveFolderFiles(action.folderId, token);
          if (files.length > 0) {
            setFetchedDriveFiles(files);
            mappedDays = autoMatchDriveFilesToExercises(days, files).updatedDays;
          }
        } catch {
          // Keep existing days mappings if metadata/listing unavailable
        }

        const existingEmails =
          ownedFolders.find((f) => f.driveFolderId === action.folderId)?.allowedEmails || [];
        const nextEmails = Array.from(new Set([...existingEmails, action.email]));
        const videoMappings = sanitizeSharedVideos(mappedDays);

        await upsertSharedVideoFolder({
          existingDocId: ownedFolders.find((f) => f.driveFolderId === action.folderId)?.id,
          folderName: resolvedName,
          driveFolderId: action.folderId,
          allowedEmails: nextEmails,
          videos: videoMappings,
        });

        setRecipientEmail('');
        confetti({ particleCount: 70, spread: 60 });

        setStatusMessage({
          type: 'success',
          text: driveSharedOk
            ? `✅ ფოლდერი წარმატებით გაუზიარდა ${action.email}-ს Google Drive-სა და აპლიკაციაში!`
            : `✅ ფოლდერი გაუზიარდა ${action.email}-ს აპლიკაციაში!${driveWarn ? ` (Drive შენიშვნა: ${driveWarn})` : ''}`,
        });
      } else if (action.type === 'upload_and_share_local') {
        const { token } = await ensureDriveToken();

        setProgressText('Google Drive-ში ახალი ფოლდერის შექმნა...');
        const newFolder = await createDriveFolder(action.folderName, token);
        setDriveFolderInput(newFolder.id);
        setDriveFolderName(newFolder.name);

        const uploadedMappings: SharedVideoMapping[] = [];
        const uploadedSourceByExercise = new Map<string, DriveVideoFile>();

        for (let i = 0; i < localLinkedExercises.length; i++) {
          const { exercise } = localLinkedExercises[i];
          setProgressText(`ატვირთვა Drive-ში: ${i + 1} / ${localLinkedExercises.length} (${exercise.name})...`);

          const localSource = exercise.videos?.find((v) => v.type === 'local_upload' && v.storageKey);
          const storageKey =
            localSource?.storageKey ||
            (exercise.videoUrl?.startsWith('local://') ? exercise.videoUrl.replace('local://', '') : '');
          if (!storageKey) continue;

          const record = await getLocalVideoRecord(storageKey);
          if (!record) continue;

          const extMatch = record.fileName.match(/\.[^/.]+$/);
          const safeFileName = record.fileName || `${exercise.name}${extMatch ? extMatch[0] : '.mp4'}`;
          const fileObj = new File([record.blob], safeFileName, {
            type: record.mimeType || 'video/mp4',
          });

          const uploaded = await uploadVideoFileToDriveFolder(fileObj, newFolder.id, token);
          uploadedSourceByExercise.set(exercise.id, uploaded);
          uploadedMappings.push({
            exerciseId: exercise.id,
            exerciseName: exercise.name,
            title: `📹 ${uploaded.name}`,
            fileId: uploaded.id,
            embedUrl: uploaded.embedUrl,
          });
        }

        // Link newly uploaded Drive URLs onto days so owner & recipient stay synced
        const syncedDays = days.map((day) => ({
          ...day,
          exercises: day.exercises.map((ex) => {
            const uploaded = uploadedSourceByExercise.get(ex.id);
            if (!uploaded) return ex;
            const driveSource = {
              id: `drive_${uploaded.id}`,
              title: `☁️ ${uploaded.name}`,
              type: 'preset' as const,
              url: uploaded.embedUrl,
              isPrimary: true,
              createdAt: Date.now(),
            };
            const existing = (ex.videos || []).filter((v) => !v.id.startsWith('drive_'));
            return {
              ...ex,
              videoUrl: uploaded.embedUrl,
              videos: [driveSource, ...existing.map((v) => ({ ...v, isPrimary: false }))],
            };
          }),
        }));
        onApplyUpdatedDays(syncedDays);

        setProgressText(`გაზიარება ${action.email}-სთვის...`);
        await shareDriveFolderWithGmail(newFolder.id, token, action.email, 'reader');

        const perms = await listDriveFolderPermissions(newFolder.id, token).catch(() => []);
        setDrivePermissions(perms);

        await upsertSharedVideoFolder({
          folderName: newFolder.name,
          driveFolderId: newFolder.id,
          allowedEmails: [action.email],
          videos: uploadedMappings,
        });

        setRecipientEmail('');
        confetti({ particleCount: 90, spread: 70 });
        setStatusMessage({
          type: 'success',
          text: `🎉 ${uploadedMappings.length} ვიდეო აიტვირთა Google Drive ფოლდერში "${newFolder.name}" და გაუზიარდა ${action.email}-ს!`,
        });
      } else if (action.type === 'revoke_access') {
        setProgressText(`${action.email}-სთვის წვდომის გაუქმება...`);
        if (action.permissionId && action.folderId) {
          const { token } = await ensureDriveToken();
          await revokeDriveFolderPermission(action.folderId, action.permissionId, token);
          const refreshed = await listDriveFolderPermissions(action.folderId, token).catch(() => []);
          setDrivePermissions(refreshed);
        }

        if (action.firestoreDocId) {
          await updateSharedFolderEmails(action.firestoreDocId, action.remainingEmails);
        }

        setStatusMessage({
          type: 'success',
          text: `🔒 ${action.email}-ს გაუუქმდა წვდომა ფოლდერზე.`,
        });
      }
    } catch (err: any) {
      console.error('Folder share action error:', err);
      setStatusMessage({
        type: 'error',
        text: err?.message || 'ოპერაცია ვერ შესრულდა.',
      });
    } finally {
      setIsProcessing(false);
      setProgressText('');
    }
  };

  // Apply friend's shared folder onto own workout
  const handleApplyIncomingFolder = (folder: SharedVideoFolder) => {
    const { updatedDays, appliedCount } = applySharedFolderToDays(days, folder);
    if (appliedCount > 0) {
      onApplyUpdatedDays(updatedDays);
      confetti({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
      setStatusMessage({
        type: 'success',
        text: `✅ "${folder.folderName}"-დან წარმატებით დაემატა ${appliedCount} ვარჯიშის ვიდეო!`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: 'ამ ფოლდერის ვიდეოები მიმდინარე სპლიტის ვარჯიშებს ვერ დაემთხვა.',
      });
    }
  };

  // Merge Drive permissions & Firestore allowedEmails for clean display
  const mergedSharedEmails = useMemo(() => {
    const map = new Map<string, { email: string; role: string; permissionId?: string }>();

    for (const perm of drivePermissions) {
      if (perm.type === 'user' && perm.emailAddress && perm.role !== 'owner') {
        const clean = normalizeGmail(perm.emailAddress);
        map.set(clean, {
          email: clean,
          role: perm.role,
          permissionId: perm.id,
        });
      }
    }

    for (const email of matchingOwnedFolder?.allowedEmails || []) {
      const clean = normalizeGmail(email);
      if (!map.has(clean)) {
        map.set(clean, { email: clean, role: 'reader' });
      }
    }

    return Array.from(map.values());
  }, [drivePermissions, matchingOwnedFolder]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      {/* Hidden local folder & file inputs */}
      <input
        type="file"
        ref={folderInputRef}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
        // @ts-ignore
        webkitdirectory="true"
        // @ts-ignore
        directory="true"
        multiple
        className="hidden"
      />
      <input
        type="file"
        ref={filesInputRef}
        onChange={(e) => {
          if (e.target.files && e.target.files.length > 0) {
            handleFilesSelected(e.target.files);
          }
          e.target.value = '';
        }}
        multiple
        accept="video/*,.mp4,.mov,.webm,.m4v,.mkv,.avi"
        className="hidden"
      />

      {/* Explicit Confirmation Modal for Drive Permissions / Uploads / Revocations */}
      {pendingConfirm && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-2xl w-full max-w-md shadow-2xl p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-black text-slate-900 dark:text-white">
                  {pendingConfirm.type === 'revoke_access'
                    ? 'წვდომის გაუქმების დადასტურება'
                    : 'ფოლდერის გაზიარების დადასტურება'}
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {pendingConfirm.type === 'share_drive' && (
                    <>
                      გსურთ Google Drive ფოლდერის <strong>"{pendingConfirm.folderName}"</strong> გაზიარება
                      მომხმარებლისთვის <strong>{pendingConfirm.email}</strong> (წაკითხვის უფლებით)?
                    </>
                  )}
                  {pendingConfirm.type === 'upload_and_share_local' && (
                    <>
                      მოწყობილობიდან მონიშნული <strong>{pendingConfirm.localCount} ვიდეო</strong> აიტვირთება
                      თქვენს Google Drive-ში ფოლდერად <strong>"{pendingConfirm.folderName}"</strong> და
                      გაუზიარდება მომხმარებელს <strong>{pendingConfirm.email}</strong>. გავაგრძელოთ?
                    </>
                  )}
                  {pendingConfirm.type === 'revoke_access' && (
                    <>
                      ნამდვილად გსურთ მომხმარებლისთვის <strong>{pendingConfirm.email}</strong> ფოლდერზე
                      წვდომის გაუქმება?
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPendingConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                გაუქმება
              </button>
              <button
                type="button"
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-xl text-white text-xs font-bold shadow-md ${
                  pendingConfirm.type === 'revoke_access'
                    ? 'bg-rose-600 hover:bg-rose-500'
                    : 'bg-orange-600 hover:bg-orange-500'
                }`}
              >
                დადასტურება
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl max-h-[92vh] shadow-2xl p-5 sm:p-6 flex flex-col overflow-hidden relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-3 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
            <Folder className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-white flex items-center gap-1.5">
              ვიდეოების ფოლდერი & გაზიარება
              <Sparkles className="w-4 h-4 text-orange-500 shrink-0" />
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              დააკავშირეთ ვიდეოების ფოლდერი და გაუზიარეთ სხვა მომხმარებელს Gmail-ით
            </p>
          </div>
        </div>

        {/* Google Account & Drive Connection Status Bar */}
        <div className="mb-3 p-2.5 px-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          {authUser ? (
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center text-xs font-black shrink-0">
                {authUser.email?.charAt(0).toUpperCase() || 'G'}
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                  {authUser.email}
                </div>
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {driveToken
                    ? '✓ Google Drive გაზიარება აქტიურია'
                    : 'Drive გაზიარებისთვის საჭიროა Google-ით დაკავშირება'}
                </div>
              </div>
            </div>
          ) : (
            <div className="text-xs text-slate-600 dark:text-slate-300 font-medium">
              ფოლდერის გაზიარებისა და გაზიარებული ფოლდერების სანახავად შედით Google-ით:
            </div>
          )}

          {needsDriveAuth && (
            <GoogleSignInButton
              onClick={handleGoogleSignIn}
              disabled={isProcessing}
              label={authUser ? 'Google Drive-ის ჩართვა' : 'Sign in with Google'}
            />
          )}
        </div>

        {/* Mode Switcher Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-slate-100 dark:bg-slate-800 mb-3 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('drive')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'drive'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Cloud className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">Google Drive & Gmail</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('local')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'local'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">მოწყობილობის ფოლდერი</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shared_with_me')}
            className={`py-2 px-2 rounded-xl text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
              activeTab === 'shared_with_me'
                ? 'bg-white dark:bg-slate-900 text-orange-600 dark:text-orange-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Inbox className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">ჩემთან გაზიარებული</span>
            {incomingFolders.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-orange-600 text-white text-[10px] font-black">
                {incomingFolders.length}
              </span>
            )}
          </button>
        </div>

        {/* Progress Banner */}
        {isProcessing && (
          <div className="p-3 rounded-2xl bg-orange-50 dark:bg-orange-950/20 border border-orange-500/20 text-orange-600 dark:text-orange-400 text-xs font-semibold flex items-center gap-2 mb-3 animate-pulse shrink-0">
            <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
            <span>{progressText || 'მიმდინარეობს დამუშავება...'}</span>
          </div>
        )}

        {/* Status Message */}
        {statusMessage && (
          <div
            className={`p-3 rounded-2xl text-xs font-semibold flex items-center gap-2 mb-3 border shrink-0 ${
              statusMessage.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400'
                : 'bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-400'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <Check className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
          {/* TAB 1: GOOGLE DRIVE & GMAIL SHARE */}
          {activeTab === 'drive' && (
            <div className="space-y-4">
              {/* Drive Folder Link & Sync */}
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Google Drive ფოლდერის ბმული ან ID:
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={driveFolderInput}
                    onChange={(e) => setDriveFolderInput(e.target.value)}
                    placeholder="ჩასვით Drive ფოლდერის ბმული ან ID"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <button
                    type="button"
                    onClick={handleSyncDriveFolder}
                    disabled={isProcessing}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>ვიდეოების მიბმა</span>
                  </button>
                </div>
                {fetchedDriveFiles.length > 0 && (
                  <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                    ✓ ფოლდერში "{driveFolderName}" ნაპოვნია {fetchedDriveFiles.length} ფაილი
                  </div>
                )}
              </div>

              {/* Share Folder by Gmail */}
              <div className="p-4 rounded-2xl bg-orange-500/8 dark:bg-orange-950/20 border border-orange-500/25 space-y-3">
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white">
                    ამ ფოლდერის გაზიარება სხვა იუზერთან (Gmail-ით)
                  </h4>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                  ჩაწერეთ მეგობრის Gmail მისამართი — ფოლდერი გაზიარდება როგორც Google Drive-ში (წვდომის
                  შეტყობინებით), ასევე გამოუჩნდება FitPlan GE-ში ავტორიზაციისთანავე.
                </p>

                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={recipientEmail}
                      onChange={(e) => setRecipientEmail(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          requestShareAction('drive');
                        }
                      }}
                      placeholder="friend@gmail.com"
                      className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-orange-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => requestShareAction('drive')}
                    disabled={isProcessing}
                    className="px-4 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/20 active:scale-98 transition-all disabled:opacity-50 shrink-0"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>გაზიარება</span>
                  </button>
                </div>

                {/* Currently Shared Gmail Accounts */}
                {mergedSharedEmails.length > 0 && (
                  <div className="pt-2 border-t border-orange-500/15 space-y-1.5">
                    <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      ვისთან არის გაზიარებული ({mergedSharedEmails.length}):
                    </div>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto">
                      {mergedSharedEmails.map((item) => (
                        <div
                          key={item.email}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Mail className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                            <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                              {item.email}
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 font-bold shrink-0">
                              წვდომა აქვს
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => requestRevokeAction(item.email, item.permissionId)}
                            disabled={isProcessing}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                            title="წვდომის გაუქმება"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Owned Shared Folders History */}
              {ownedFolders.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-300">
                    ჩემი გაზიარებული ფოლდერები ({ownedFolders.length})
                  </div>
                  <div className="space-y-1.5">
                    {ownedFolders.map((folder) => (
                      <div
                        key={folder.id}
                        className="p-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 dark:text-white truncate">
                            {folder.folderName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            გაზიარებული: {folder.allowedEmails.length > 0 ? folder.allowedEmails.join(', ') : 'მხოლოდ თქვენ'}
                          </div>
                        </div>
                        {folder.driveFolderId && (
                          <button
                            type="button"
                            onClick={() => {
                              setDriveFolderInput(folder.driveFolderId);
                              setDriveFolderName(folder.folderName);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-orange-500 hover:text-white text-[11px] font-bold shrink-0 transition-colors"
                          >
                            არჩევა
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LOCAL DEVICE FOLDER SYNC + UPLOAD & SHARE BY GMAIL */}
          {activeTab === 'local' && (
            <div className="space-y-4">
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                აირჩიეთ ტელეფონში ან კომპიუტერში შენახული ვიდეოების ფოლდერი — აპი ავტომატურად მიაბამს
                ვარჯიშებს სახელებით. სურვილის შემთხვევაში ქვემოთ შეგიძლიათ იგივე ფოლდერი ატვირთოთ Drive-ში
                და გაუზიაროთ მეგობარს Gmail-ით.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handlePickDirectoryApi}
                  disabled={isProcessing}
                  className="py-3 px-3.5 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-orange-600/20 active:scale-98 transition-all disabled:opacity-50"
                >
                  <Folder className="w-4 h-4 shrink-0" />
                  <span>📁 საქაღალდის არჩევა (ფოლდერი)</span>
                </button>

                <button
                  type="button"
                  onClick={() => filesInputRef.current?.click()}
                  disabled={isProcessing}
                  className="py-3 px-3.5 rounded-2xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs flex items-center justify-center gap-2 border border-slate-200 dark:border-slate-700 active:scale-98 transition-all disabled:opacity-50"
                >
                  <Smartphone className="w-4 h-4 text-orange-500 shrink-0" />
                  <span>🎬 ვიდეოების მონიშვნა (ტელეფონიდან)</span>
                </button>
              </div>

              {/* Share Local Folder with Friend's Gmail */}
              <div className="p-3.5 rounded-2xl bg-orange-500/8 dark:bg-orange-950/20 border border-orange-500/25 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-orange-500" />
                    ამ ფოლდერის გაზიარება Gmail-ით
                  </span>
                  <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400">
                    {localVideosCount} ვიდეო მზადაა
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="email"
                    value={recipientEmail}
                    onChange={(e) => setRecipientEmail(e.target.value)}
                    placeholder="friend@gmail.com"
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs outline-none focus:ring-2 focus:ring-orange-500"
                  />
                  <button
                    type="button"
                    onClick={() => requestShareAction('local')}
                    disabled={isProcessing}
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>ატვირთვა & გაზიარება</span>
                  </button>
                </div>
              </div>

              {/* Local Exercises Status Summary */}
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5 text-orange-500" />
                    <span>ვარჯიშების სტატუსი</span>
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 font-bold">
                    {localVideosCount} / {allExercises.length} დაკავშირებულია
                  </span>
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {allExercises.map(({ dayName, exercise }) => {
                    const hasLocal =
                      exercise.videos?.some((v) => v.type === 'local_upload') ||
                      exercise.videoUrl?.startsWith('local://');

                    return (
                      <div
                        key={exercise.id}
                        className={`p-2 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                          hasLocal
                            ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/30'
                            : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-1.5">
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-200 dark:bg-slate-700 font-bold shrink-0">
                            {dayName}
                          </span>
                          <span className="font-bold text-slate-900 dark:text-white truncate">
                            {exercise.name}
                          </span>
                        </div>

                        <div className="shrink-0">
                          {hasLocal ? (
                            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                              <Check className="w-3.5 h-3.5 stroke-[3]" />
                              <span>დაკავშირებულია</span>
                            </span>
                          ) : unmatchedList.length > 0 ? (
                            <WheelSelect
                              value=""
                              modalTitle={`${exercise.name} — ვიდეოს მიბმა`}
                              onChange={(val) => {
                                const idx = parseInt(val, 10);
                                if (!isNaN(idx)) handleManualAssign(exercise.id, idx);
                              }}
                              triggerClassName="px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs max-w-[140px]"
                              options={[
                                { value: '', label: '-- მიაბით ვიდეო --' },
                                ...unmatchedList.map((file, idx) => ({
                                  value: String(idx),
                                  label: file.name,
                                })),
                              ]}
                            />
                          ) : (
                            <span className="text-[10px] text-slate-400">არ არის მიბმული</span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: INCOMING FOLDERS SHARED WITH CURRENT USER'S GMAIL */}
          {activeTab === 'shared_with_me' && (
            <div className="space-y-3">
              {!authUser ? (
                <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-center space-y-3">
                  <Inbox className="w-8 h-8 text-orange-500 mx-auto" />
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    შედით თქვენი Google ანგარიშით, რათა იხილოთ სხვა მომხმარებლების მიერ თქვენს Gmail-ზე
                    გაზიარებული ვიდეოების ფოლდერები.
                  </p>
                  <GoogleSignInButton onClick={handleGoogleSignIn} disabled={isProcessing} />
                </div>
              ) : incomingFolders.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 text-center space-y-1.5">
                  <Inbox className="w-7 h-7 text-slate-400 mx-auto" />
                  <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    თქვენს Gmail-ზე ({authUser.email}) გაზიარებული ფოლდერი ჯერ არ არის
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    როდესაც მეგობარი თავის ფოლდერში ჩაწერს თქვენს Gmail-ს, აქ ავტომატურად გამოჩნდება.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {incomingFolders.map((folder) => (
                    <div
                      key={folder.id}
                      className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-black text-slate-900 dark:text-white truncate">
                            📁 {folder.folderName}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            გამომგზავნი: <span className="font-semibold">{folder.ownerEmail}</span> •{' '}
                            {folder.videos.length} ვიდეო
                          </div>
                        </div>

                        {folder.driveFolderId && (
                          <a
                            href={`https://drive.google.com/drive/folders/${folder.driveFolderId}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-300 hover:border-orange-500 flex items-center gap-1 shrink-0"
                          >
                            <span>Drive</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleApplyIncomingFolder(folder)}
                        className="w-full py-2 px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-98 transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>ვიდეოების გადმოტანა ჩემს ვარჯიშებში</span>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="pt-3 mt-3 border-t border-slate-200 dark:border-slate-800 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs"
          >
            დახურვა
          </button>
        </div>
      </div>
    </div>
  );
};
