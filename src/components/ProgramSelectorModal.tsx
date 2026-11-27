import React, { useState, useEffect, useRef } from 'react';
import { WorkoutDay, WorkoutProgram } from '../types/workout';
import { WORKOUT_PROGRAMS } from '../data/programs';
import { SharedWorkoutSplit } from '../utils/firebaseSplits';
import {
  SplitZipImportResult,
  exportSplitToZipBlob,
  formatBytesCompact,
  getSplitVideoSummary,
  importSplitFromZipFile,
  triggerZipDownload,
} from '../utils/splitZip';
import {
  X,
  Check,
  Flame,
  Dumbbell,
  Zap,
  Shield,
  Home,
  Sparkles,
  Layers,
  Waves,
  Plus,
  Trash2,
  RotateCcw,
  Edit3,
  Share2,
  Mail,
  Download,
  FileArchive,
  Upload,
  Loader2,
  Cloud,
} from 'lucide-react';

interface ProgramSelectorModalProps {
  activeProgramId: string;
  activeDays?: WorkoutDay[];
  allPrograms: WorkoutProgram[];
  isOpen: boolean;
  onClose: () => void;
  onSelectProgram: (program: WorkoutProgram) => void;
  onOpenCreateProgram: () => void;
  onDeleteProgram?: (id: string) => void;
  onEditProgram?: (program: WorkoutProgram) => void;
  onShareProgram?: (program: WorkoutProgram, initialTab?: 'link' | 'gmail' | 'zip') => void;
  incomingSharedSplits?: SharedWorkoutSplit[];
  onImportSharedSplit?: (split: SharedWorkoutSplit, activateNow: boolean) => void;
  onImportZipSplit?: (result: SplitZipImportResult) => void;
  onRestoreDefaultPrograms?: () => void;
  onResetSplitToOriginal?: (programId: string) => void;
  hasDeletedPrograms?: boolean;
  onOpenAIAssistant?: () => void;
}

export const ProgramSelectorModal: React.FC<ProgramSelectorModalProps> = ({
  activeProgramId,
  activeDays,
  allPrograms,
  isOpen,
  onClose,
  onSelectProgram,
  onOpenCreateProgram,
  onDeleteProgram,
  onEditProgram,
  onShareProgram,
  incomingSharedSplits = [],
  onImportSharedSplit,
  onImportZipSplit,
  onRestoreDefaultPrograms,
  onResetSplitToOriginal,
  hasDeletedPrograms = false,
  onOpenAIAssistant,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string>(activeProgramId);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [zipBusyMode, setZipBusyMode] = useState<'export' | 'import' | null>(null);
  const [zipProgress, setZipProgress] = useState<{ percent: number; stage: string } | null>(null);
  const [zipStatus, setZipStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const zipInputRef = useRef<HTMLInputElement | null>(null);

  // Sync selected program on open
  useEffect(() => {
    if (isOpen) {
      setSelectedProgramId(activeProgramId);
      setConfirmResetId(null);
      setZipStatus(null);
      setZipProgress(null);
    }
  }, [isOpen, activeProgramId]);

  if (!isOpen) return null;

  const selectedProgram = allPrograms.find((p) => p.id === selectedProgramId) || allPrograms[0];
  const isBuiltInSplit = selectedProgram ? WORKOUT_PROGRAMS.some((p) => p.id === selectedProgram.id) : false;
  const selectedDays =
    selectedProgram && selectedProgram.id === activeProgramId && activeDays
      ? activeDays
      : selectedProgram?.days || [];
  const selectedVideoSummary = selectedProgram
    ? getSplitVideoSummary(selectedProgram, selectedDays)
    : { totalExercises: 0, localVideosCount: 0, externalLinksCount: 0 };

  const handleExportZip = async (program: WorkoutProgram) => {
    if (zipBusyMode) return;
    setZipBusyMode('export');
    setZipStatus(null);
    setZipProgress({ percent: 5, stage: 'მომზადება...' });
    try {
      const liveDays = program.id === activeProgramId && activeDays ? activeDays : program.days;
      const result = await exportSplitToZipBlob(program, liveDays, (percent, stage) => {
        setZipProgress({ percent, stage });
      });
      triggerZipDownload(result.blob, result.fileName);
      setZipStatus({
        type: 'success',
        text: `ZIP ჩამოიტვირთა: ${result.fileName} (${result.exportedVideosCount} ვიდეო ფაილი · ${formatBytesCompact(result.totalSizeBytes)})`,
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

  const handleZipFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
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

  const getProgramIcon = (iconName: string) => {
    switch (iconName) {
      case 'Flame':
        return <Flame className="w-5 h-5 text-rose-500" />;
      case 'Zap':
        return <Zap className="w-5 h-5 text-amber-500" />;
      case 'Shield':
        return <Shield className="w-5 h-5 text-sky-500" />;
      case 'Home':
        return <Home className="w-5 h-5 text-emerald-500" />;
      case 'Waves':
        return <Waves className="w-5 h-5 text-cyan-500" />;
      default:
        return <Dumbbell className="w-5 h-5 text-orange-500" />;
    }
  };

  const handleActivate = (program: WorkoutProgram) => {
    onSelectProgram(program);
    onClose();
  };

  const handleDelete = (progId: string) => {
    if (!onDeleteProgram) return;
    onDeleteProgram(progId);
    if (selectedProgramId === progId) {
      const remaining = allPrograms.filter((p) => p.id !== progId);
      setSelectedProgramId(remaining[0]?.id || 'original_split');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl max-h-[92vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between shrink-0 gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-orange-600/10 text-orange-600 dark:text-orange-400 flex items-center justify-center font-bold shrink-0">
              <Layers className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white truncate">
                სავარჯიშო კოლექციები
              </h2>
              <p className="text-xs text-slate-500 truncate">
                დააჭირეთ სასურველ გეგმას, გააზიარეთ ან შექმენით ახალი
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {onImportZipSplit && (
              <>
                <input
                  ref={zipInputRef}
                  type="file"
                  accept=".zip,application/zip,application/x-zip-compressed"
                  onChange={handleZipFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={zipBusyMode !== null}
                  onClick={() => zipInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-60"
                  title="სპლიტის ZIP ფაილის იმპორტი ვიდეოებით"
                >
                  {zipBusyMode === 'import' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>ZIP იმპორტი</span>
                </button>
              </>
            )}

            {onOpenAIAssistant && (
              <button
                onClick={() => {
                  onClose();
                  onOpenAIAssistant();
                }}
                className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm shadow-orange-500/20 transition-all active:scale-95"
                title="AI სპლიტის გენერაცია"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>✨ AI სპლიტი</span>
              </button>
            )}

            {/* Create New Program Button */}
            <button
              onClick={() => {
                onClose();
                onOpenCreateProgram();
              }}
              className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>+ ახალი</span>
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="დახურვა"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {(zipProgress || zipStatus) && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0 space-y-1.5">
            {zipProgress && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-500" />
                    <span>{zipProgress.stage}</span>
                  </span>
                  <span className="font-mono text-orange-500">{zipProgress.percent}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-orange-500 transition-all duration-150"
                    style={{ width: `${zipProgress.percent}%` }}
                  />
                </div>
              </div>
            )}

            {zipStatus && (
              <div
                className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                  zipStatus.type === 'success'
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                }`}
              >
                {zipStatus.text}
              </div>
            )}
          </div>
        )}

        {/* 2-Column Split: Programs list on left / Details on right */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800">
          {/* Left Column: Programs Grid/List */}
          <div className="md:col-span-5 p-3 sm:p-4 space-y-2 overflow-y-auto flex flex-col justify-between">
            <div className="space-y-2">
              {incomingSharedSplits.length > 0 && onImportSharedSplit && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 space-y-2 mb-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                    <Mail className="w-3.5 h-3.5" />
                    <span>ჩემთან გაზიარებული სპლიტები ({incomingSharedSplits.length})</span>
                  </div>
                  <div className="space-y-1.5">
                    {incomingSharedSplits.map((split) => (
                      <div
                        key={split.id}
                        className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-emerald-500/20 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {split.title}
                          </div>
                          <div className="text-[10px] text-slate-500 truncate">
                            {split.ownerEmail} · {split.daysPerWeek} დღე
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onImportSharedSplit(split, true)}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold flex items-center gap-1 shrink-0"
                        >
                          <Download className="w-3 h-3" />
                          <span>დამატება</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between px-1 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  ხელმისაწვდომი გეგმები ({allPrograms.length})
                </span>
                <button
                  onClick={() => {
                    onClose();
                    onOpenCreateProgram();
                  }}
                  className="text-xs text-orange-500 hover:underline font-bold"
                >
                  + დამატება
                </button>
              </div>

              {allPrograms.map((prog) => {
                const isSelected = prog.id === selectedProgram?.id;
                const isActive = prog.id === activeProgramId;
                const canDelete = prog.id !== 'original_split' && Boolean(onDeleteProgram);

                return (
                  <div
                    key={prog.id}
                    onClick={() => setSelectedProgramId(prog.id)}
                    className={`w-full p-3.5 rounded-xl border text-left transition-all relative cursor-pointer ${
                      isSelected
                        ? 'bg-orange-50/70 dark:bg-orange-950/30 border-orange-500/50 shadow-sm ring-1 ring-orange-500/30'
                        : 'bg-white dark:bg-slate-800/60 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                          {getProgramIcon(prog.iconName)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug truncate">
                              {prog.title}
                            </h3>
                            {prog.custom && (
                              <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 shrink-0">
                                საკუთარი
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 dark:text-slate-400 block truncate">
                            {prog.badge}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {isActive ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-bold shrink-0 flex items-center gap-1 border border-emerald-500/20">
                            <Check className="w-3 h-3 stroke-[3]" /> აქტიური
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleActivate(prog);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white text-[11px] font-bold shadow-sm transition-all active:scale-95 shrink-0"
                          >
                            არჩევა
                          </button>
                        )}

                        {onShareProgram && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onShareProgram(prog);
                            }}
                            className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-500/10 rounded-lg transition-colors"
                            title="ამ სპლიტის გაზიარება"
                            aria-label={`გაზიარება: ${prog.title}`}
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {onEditProgram && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEditProgram(prog);
                            }}
                            className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-500/10 rounded-lg transition-colors"
                            title="კოლექციის სახელის/დეტალების რედაქტირება"
                            aria-label={`რედაქტირება: ${prog.title}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}

                        {canDelete && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(prog.id);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
                            title="კოლექციის წაშლა"
                            aria-label={`კოლექციის წაშლა: ${prog.title}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mt-1">
                      {prog.tagline}
                    </p>

                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-500">
                      <span>{prog.daysPerWeek} დღე კვირაში</span>
                      <span>·</span>
                      <span className="font-semibold">{prog.intensity}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {hasDeletedPrograms && onRestoreDefaultPrograms && (
              <div className="pt-3 mt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                <button
                  type="button"
                  onClick={onRestoreDefaultPrograms}
                  className="text-xs text-slate-500 hover:text-orange-500 flex items-center justify-center gap-1.5 mx-auto font-medium"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>წაშლილი სტანდარტული კოლექციების აღდგენა</span>
                </button>
              </div>
            )}
          </div>

          {/* Right Column: Selected Program Preview */}
          <div className="md:col-span-7 p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50/50 dark:bg-slate-950/30">
            {selectedProgram ? (
              <>
                {/* Header info */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-400">
                      {selectedProgram.badge}
                    </span>
                    <span className="text-xs text-slate-500">
                      {selectedProgram.daysPerWeek} სავარჯიშო დღე / კვირაში
                    </span>
                  </div>

                  <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white">
                    {selectedProgram.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                    {selectedProgram.description}
                  </p>
                </div>

                {/* Quick Metrics Cards */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">მიზანი</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 line-clamp-1">
                      {selectedProgram.goal}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">ინტენსივობა</span>
                    <span className="text-xs font-semibold text-orange-500">
                      {selectedProgram.intensity}
                    </span>
                  </div>

                  <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                    <span className="text-[10px] uppercase font-bold text-slate-400 block mb-0.5">ხანგრძლივობა</span>
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {selectedProgram.durationWeeks}
                    </span>
                  </div>
                </div>

                {/* Daily Routine Preview */}
                <div className="space-y-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    სავარჯიშო დღეების სტრუქტურა
                  </h4>

                  <div className="space-y-2">
                    {selectedProgram.days
                      .filter((d) => !d.isRestDay)
                      .map((day) => (
                        <div
                          key={day.id}
                          className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-bold text-slate-900 dark:text-white">
                              {day.name} — <span className="text-orange-500 font-semibold">{day.title}</span>
                            </span>
                            <span className="text-slate-400 font-mono text-[11px]">
                              {day.exercises.length} ვარჯიში
                            </span>
                          </div>

                          <div className="flex flex-wrap gap-1 text-[11px] text-slate-500">
                            {day.exercises.map((ex) => (
                              <span
                                key={ex.id}
                                className="bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded text-slate-700 dark:text-slate-300"
                              >
                                {ex.name} ({ex.setsReps})
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                {/* Action Bar */}
                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleActivate(selectedProgram)}
                    className={`w-full py-3.5 rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-98 ${
                      selectedProgram.id === activeProgramId
                        ? 'bg-emerald-600 text-white shadow-emerald-600/30'
                        : 'bg-orange-600 hover:bg-orange-500 text-white shadow-orange-600/30'
                    }`}
                  >
                    {selectedProgram.id === activeProgramId ? (
                      <>
                        <Check className="w-4 h-4 stroke-[3]" />
                        <span>ეს პროგრამა უკვე აქტიურია (დახურვა)</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4 fill-current" />
                        <span>ამ პროგრამის გააქტიურება</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    disabled={zipBusyMode !== null}
                    onClick={() => handleExportZip(selectedProgram)}
                    className="w-full py-2.5 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {zipBusyMode === 'export' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileArchive className="w-4 h-4" />
                    )}
                    <span>
                      ZIP ექსპორტი ვიდეოებით ({selectedVideoSummary.localVideosCount} ფაილი · {selectedVideoSummary.externalLinksCount} ბმული)
                    </span>
                  </button>

                  {onShareProgram && (
                    <button
                      type="button"
                      onClick={() => onShareProgram(selectedProgram, 'zip')}
                      className="w-full py-2.5 rounded-xl bg-indigo-500/10 hover:bg-indigo-500/20 border border-indigo-500/30 text-indigo-700 dark:text-indigo-300 font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                    >
                      <Cloud className="w-4 h-4" />
                      <span>Drive-ზე ZIP ატვირთვა, გაზიარება & ჩასმა</span>
                    </button>
                  )}

                  {onShareProgram && (
                    <button
                      type="button"
                      onClick={() => onShareProgram(selectedProgram, 'link')}
                      className="w-full py-2.5 rounded-xl bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-600 dark:text-orange-400 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>ამ სპლიტის გაზიარება (ბმულით ან Gmail-ით)</span>
                    </button>
                  )}

                  {onEditProgram && (
                    <button
                      type="button"
                      onClick={() => onEditProgram(selectedProgram)}
                      className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <Edit3 className="w-4 h-4 text-orange-500" />
                      <span>კოლექციის სახელის/დეტალების რედაქტირება</span>
                    </button>
                  )}

                  {onResetSplitToOriginal && (
                    confirmResetId === selectedProgram.id ? (
                      <div className="p-3 rounded-xl border border-amber-500/40 bg-amber-500/10 space-y-2.5 text-center">
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                          {isBuiltInSplit
                            ? 'დავაბრუნოთ ეს სპლიტი პირვანდელ მონაცემებზე? (შეცვლილი წონები, გამეორებები და ვარჯიშები განულდება)'
                            : 'გავასუფთაოთ ამ სპლიტში შეცვლილი წონები, გამეორებები და მონიშვნები?'}
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmResetId(null)}
                            className="flex-1 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            გაუქმება
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onResetSplitToOriginal(selectedProgram.id);
                              setConfirmResetId(null);
                            }}
                            className="flex-1 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold shadow-sm transition-colors"
                          >
                            დიახ, დაბრუნება
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmResetId(selectedProgram.id)}
                        className="w-full py-2.5 rounded-xl border border-amber-500/35 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-500/10 transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>პირვანდელ მონაცემებზე დაბრუნება</span>
                      </button>
                    )
                  )}

                  {selectedProgram.id !== 'original_split' && onDeleteProgram && (
                    <button
                      type="button"
                      onClick={() => handleDelete(selectedProgram.id)}
                      className="w-full py-2.5 rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-500/10 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>ამ კოლექციის წაშლა</span>
                    </button>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
};
