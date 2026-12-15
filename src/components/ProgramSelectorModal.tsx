import React, { useEffect, useRef, useState } from 'react';
import { WorkoutDay, WorkoutProgram } from '../types/workout';
import { WORKOUT_PROGRAMS } from '../data/programs';
import {
  exportChecklistAsFile,
  parseChecklistFromFile,
} from '../utils/checklistShare';
import {
  Check,
  Download,
  Dumbbell,
  Edit3,
  Flame,
  Home,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Share2,
  Shield,
  Sparkles,
  Trash2,
  Upload,
  Waves,
  X,
  Zap,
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
  onShareProgram?: (program: WorkoutProgram, initialTab?: 'app' | 'profile' | 'checklist') => void;
  onImportChecklistProgram?: (program: WorkoutProgram, activateNow: boolean) => void;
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
  onImportChecklistProgram,
  onRestoreDefaultPrograms,
  onResetSplitToOriginal,
  hasDeletedPrograms = false,
  onOpenAIAssistant,
}) => {
  const [selectedProgramId, setSelectedProgramId] = useState<string>(activeProgramId);
  const [confirmResetId, setConfirmResetId] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState<'export' | 'import' | null>(null);
  const [fileStatus, setFileStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const checklistInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedProgramId(activeProgramId);
      setConfirmResetId(null);
      setFileStatus(null);
    }
  }, [isOpen, activeProgramId]);

  if (!isOpen) return null;

  const selectedProgram = allPrograms.find((p) => p.id === selectedProgramId) || allPrograms[0];
  const isBuiltInSplit = selectedProgram ? WORKOUT_PROGRAMS.some((p) => p.id === selectedProgram.id) : false;

  const handleExportChecklistFile = async (program: WorkoutProgram) => {
    if (isBusy) return;
    setIsBusy('export');
    setFileStatus(null);
    try {
      const liveDays = program.id === activeProgramId && activeDays ? activeDays : program.days;
      const res = await exportChecklistAsFile(program, liveDays);
      if (res.ok) {
        setFileStatus({
          type: 'success',
          text:
            res.location === 'Downloads'
              ? `ჩექლისტის ფაილი შენახულია Downloads-ში: ${res.fileName}`
              : `ჩექლისტის ფაილი ჩამოიტვირთა: ${res.fileName}`,
        });
      } else {
        setFileStatus({
          type: 'error',
          text: `შენახვა ვერ მოხერხდა: ${res.error || 'შეცდომა'}`,
        });
      }
    } finally {
      setIsBusy(null);
    }
  };

  const handleChecklistFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (checklistInputRef.current) {
      checklistInputRef.current.value = '';
    }
    if (!file || isBusy) return;

    setIsBusy('import');
    setFileStatus(null);
    try {
      const parsed = await parseChecklistFromFile(file);
      if (onImportChecklistProgram) {
        onImportChecklistProgram(parsed.program, true);
        onClose();
      } else {
        setFileStatus({
          type: 'success',
          text: `დაიმპორტდა: „${parsed.program.title}“ (${parsed.exercisesCount} ვარჯიში)`,
        });
      }
    } catch (err: any) {
      setFileStatus({
        type: 'error',
        text: err?.message || 'ჩექლისტის ფაილის წაკითხვა ვერ მოხერხდა.',
      });
    } finally {
      setIsBusy(null);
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
                აირჩიეთ ჩექლისტი, ჩამოტვირთეთ ან ატვირთეთ ფაილიდან
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            {onImportChecklistProgram && (
              <>
                <input
                  ref={checklistInputRef}
                  type="file"
                  accept=".json,.fitplan-checklist.json,.zip,application/json,application/zip"
                  onChange={handleChecklistFileSelected}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isBusy !== null}
                  onClick={() => checklistInputRef.current?.click()}
                  className="min-h-[40px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm transition-all active:scale-95 disabled:opacity-60"
                >
                  {isBusy === 'import' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Upload className="w-4 h-4" />
                  )}
                  <span>ჩექლისტის ატვირთვა</span>
                </button>
              </>
            )}

            {onOpenAIAssistant && (
              <button
                onClick={() => {
                  onClose();
                  onOpenAIAssistant();
                }}
                className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 shadow-sm shadow-orange-500/20 transition-all active:scale-95"
                title="AI სპლიტის გენერაცია"
              >
                <Sparkles className="w-4 h-4 text-amber-200" />
                <span>AI სპლიტი</span>
              </button>
            )}

            <button
              onClick={() => {
                onClose();
                onOpenCreateProgram();
              }}
              className="min-h-[40px] px-3.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-all active:scale-95"
            >
              <Plus className="w-4 h-4" />
              <span>ახალი</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="დახურვა"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {fileStatus && (
          <div className="px-4 sm:px-5 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 shrink-0">
            <div
              className={`text-xs font-semibold px-3 py-1.5 rounded-lg ${
                fileStatus.type === 'success'
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-500/30'
              }`}
            >
              {fileStatus.text}
            </div>
          </div>
        )}

        {/* 2-Column Split */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-100 dark:divide-slate-800">
          {/* Left Column */}
          <div className="md:col-span-5 p-3 sm:p-4 space-y-2 overflow-y-auto flex flex-col justify-between">
            <div className="space-y-2">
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
                              onShareProgram(prog, 'checklist');
                            }}
                            className="p-1.5 text-slate-400 hover:text-orange-500 hover:bg-orange-500/10 rounded-lg transition-colors"
                            title="ჩექლისტის ფაილით გაზიარება"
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

          {/* Right Column */}
          <div className="md:col-span-7 p-4 sm:p-6 overflow-y-auto space-y-5 bg-slate-50/50 dark:bg-slate-950/30">
            {selectedProgram ? (
              <>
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

                <div className="pt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => handleActivate(selectedProgram)}
                    className={`w-full min-h-[48px] rounded-xl font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-all active:scale-98 ${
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
                    disabled={isBusy !== null}
                    onClick={() => void handleExportChecklistFile(selectedProgram)}
                    className="w-full min-h-[44px] rounded-xl bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-600 dark:text-orange-400 font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    {isBusy === 'export' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                    <span>ჩექლისტის ფაილის ჩამოტვირთვა (.fitplan-checklist.json)</span>
                  </button>

                  {onShareProgram && (
                    <button
                      type="button"
                      onClick={() => onShareProgram(selectedProgram, 'checklist')}
                      className="w-full min-h-[44px] rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Share2 className="w-4 h-4 text-orange-500" />
                      <span>ჩექლისტის / პროფილის / აპის გაზიარება</span>
                    </button>
                  )}

                  {onEditProgram && (
                    <button
                      type="button"
                      onClick={() => onEditProgram(selectedProgram)}
                      className="w-full min-h-[44px] rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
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
                        className="w-full min-h-[44px] rounded-xl border border-amber-500/35 text-amber-600 dark:text-amber-400 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-amber-500/10 transition-colors"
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
                      className="w-full min-h-[44px] rounded-xl border border-rose-500/30 text-rose-600 dark:text-rose-400 font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-rose-500/10 transition-colors"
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
