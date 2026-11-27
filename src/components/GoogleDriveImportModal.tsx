import React, { useState } from 'react';
import { X, Folder, Check, AlertCircle, Sparkles, RefreshCw, Film, ExternalLink, Link2 } from 'lucide-react';
import { WorkoutDay, Exercise } from '../types/workout';
import {
  signInWithGoogleDrive,
  fetchDriveFolderFiles,
  autoMatchDriveFilesToExercises,
  DriveVideoFile,
} from '../utils/driveStorage';
import { WheelSelect } from './WheelSelect';
import confetti from 'canvas-confetti';

interface GoogleDriveImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  days: WorkoutDay[];
  onApplyUpdatedDays: (updatedDays: WorkoutDay[]) => void;
}

export const GoogleDriveImportModal: React.FC<GoogleDriveImportModalProps> = ({
  isOpen,
  onClose,
  days,
  onApplyUpdatedDays,
}) => {
  const [folderId, setFolderId] = useState('1jgdb_pEevRcrjIcUuQsvfm5DWxD_A3wf');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fetchedFiles, setFetchedFiles] = useState<DriveVideoFile[]>([]);
  const [matchedCount, setMatchedCount] = useState<number | null>(null);
  const [manualMap, setManualMap] = useState<Record<string, string>>({}); // exerciseId -> driveFileId

  if (!isOpen) return null;

  const handleFetchAndSync = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      // 1. Sign in with Google Drive
      const { accessToken } = await signInWithGoogleDrive();

      // 2. Extract folder ID from URL or input
      let cleanId = folderId.trim();
      const match = cleanId.match(/folders\/([a-zA-Z0-9_-]+)/);
      if (match) {
        cleanId = match[1];
      }

      if (!cleanId) {
        throw new Error('Google Drive საქაღალდის ID არასწორია');
      }

      // 3. Fetch files inside folder
      const files = await fetchDriveFolderFiles(cleanId, accessToken);
      setFetchedFiles(files);

      if (files.length === 0) {
        setErrorMsg('საქაღალდეში ვიდეო ფაილები ვერ მოიძებნა. დარწმუნდით, რომ საქაღალდე შეიცავს ვიდეოებს.');
        setIsLoading(false);
        return;
      }

      // 4. Auto-match by name
      const { updatedDays, matchedCount: count } = autoMatchDriveFilesToExercises(days, files);
      setMatchedCount(count);

      if (count > 0) {
        onApplyUpdatedDays(updatedDays);
        confetti({ particleCount: 100, spread: 80, origin: { y: 0.6 } });
      }
    } catch (err: any) {
      console.error('Drive import error:', err);
      setErrorMsg(err.message || 'Google Drive-თან დაკავშირება ვერ მოხერხდა.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleManualAssign = (exerciseId: string, driveFileId: string) => {
    const file = fetchedFiles.find((f) => f.id === driveFileId);
    if (!file) return;

    setManualMap((prev) => ({ ...prev, [exerciseId]: driveFileId }));

    const updatedDays = days.map((day) => ({
      ...day,
      exercises: day.exercises.map((ex) => {
        if (ex.id === exerciseId) {
          const driveSource = {
            id: `drive_${file.id}`,
            title: `📁 ${file.name}`,
            type: 'preset' as const,
            url: file.embedUrl,
            isPrimary: true,
            createdAt: Date.now(),
          };
          const existing = ex.videos ? ex.videos.filter((v) => !v.id.startsWith('drive_')) : [];
          return {
            ...ex,
            videoUrl: file.embedUrl,
            videos: [driveSource, ...existing.map((v) => ({ ...v, isPrimary: false }))],
          };
        }
        return ex;
      }),
    }));

    onApplyUpdatedDays(updatedDays);
  };

  // Collect all exercises in active plan
  const allExercises: { dayName: string; exercise: Exercise }[] = [];
  days.forEach((day) => {
    day.exercises.forEach((ex) => {
      allExercises.push({ dayName: day.name, exercise: ex });
    });
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-xl max-h-[92vh] shadow-2xl p-5 sm:p-6 flex flex-col overflow-hidden relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="w-12 h-12 rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center mb-3">
          <Folder className="w-6 h-6" />
        </div>

        <h3 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white mb-1 flex items-center gap-2">
          Google Drive საქაღალდის დაკავშირება
          <Sparkles className="w-4 h-4 text-orange-500" />
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4 leading-relaxed">
          Google Drive-ის საქაღალდედან ყველა ვიდეო ავტომატურად დაკავშირდება ვარჯიშებთან სახელების მიხედვით.
        </p>

        {/* Input & Sync Button */}
        <div className="space-y-3 mb-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Google Drive საქაღალდის ბმული ან ID:
            </label>
            <input
              type="text"
              value={folderId}
              onChange={(e) => setFolderId(e.target.value)}
              placeholder="https://drive.google.com/drive/folders/1jgdb_pEevRcrjIcUuQsvfm5DWxD_A3wf"
              className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <button
            onClick={handleFetchAndSync}
            disabled={isLoading}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-blue-600/30 transition-all active:scale-98 disabled:opacity-50"
          >
            {isLoading ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin" />
                <span>Google Drive-დან ვიდეოების წამოღება...</span>
              </>
            ) : (
              <>
                <Folder className="w-4 h-4" />
                <span>Google Drive-ით ავტორიზაცია & ვიდეოების სინქრონიზაცია</span>
              </>
            )}
          </button>
        </div>

        {/* Status / Errors / Success Message */}
        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {matchedCount !== null && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold flex items-center gap-2 mb-3">
            <Check className="w-4 h-4 shrink-0" />
            <span>🎉 ავტომატურად დაკავშირდა {matchedCount} ვიდეო ვარჯიშებთან!</span>
          </div>
        )}

        {/* Fetched Files & Manual Mapping Table */}
        {fetchedFiles.length > 0 && (
          <div className="flex-1 overflow-y-auto space-y-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                <Film className="w-3.5 h-3.5 text-blue-500" />
                <span>საქაღალდეში ნაპოვნი ვიდეოები ({fetchedFiles.length})</span>
              </span>
              <span className="text-[11px] text-slate-400">ხელით მინიჭება</span>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              {allExercises.map(({ dayName, exercise }) => {
                const hasDriveVid = exercise.videos?.some((v) => v.id.startsWith('drive_'));
                return (
                  <div
                    key={exercise.id}
                    className={`p-2.5 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                      hasDriveVid
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-500/30'
                        : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 font-bold">
                          {dayName}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white truncate">
                          {exercise.name}
                        </span>
                      </div>
                      {hasDriveVid && (
                        <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-semibold truncate mt-0.5">
                          ✓ დაკავშირებულია Google Drive-ის ვიდეო
                        </div>
                      )}
                    </div>

                    <WheelSelect
                      value={manualMap[exercise.id] || ''}
                      modalTitle={`${exercise.name} — ვიდეოს არჩევა`}
                      onChange={(val) => handleManualAssign(exercise.id, val)}
                      triggerClassName="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium outline-none max-w-[180px]"
                      options={[
                        { value: '', label: '-- აირჩიეთ ვიდეო --' },
                        ...fetchedFiles.map((file) => ({
                          value: file.id,
                          label: file.name,
                        })),
                      ]}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-4 mt-2 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold text-xs"
          >
            დასრულება & დახურვა
          </button>
        </div>
      </div>
    </div>
  );
};
