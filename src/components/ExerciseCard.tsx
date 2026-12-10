import React, { useState, useEffect } from 'react';
import { Exercise, ExerciseProgress, ExerciseSet } from '../types/workout';
import { Check, Play, Timer, ChevronDown, ChevronUp, Info, Dumbbell, Trash2, Edit3, Repeat, GripVertical } from 'lucide-react';
import { sound } from '../utils/audio';
import { getSuggestedWeightForSet, parseRepsNumber, COMMON_WEIGHT_OPTIONS, COMMON_REPS_OPTIONS } from '../utils/weightHelper';
import { WheelSelect } from './WheelSelect';

interface ExerciseCardProps {
  exercise: Exercise;
  dayId: string;
  progress?: ExerciseProgress;
  onToggleExercise: (exerciseId: string) => void;
  onUpdateSet: (exerciseId: string, setIndex: number, completed: boolean, weightKg?: number, reps?: number) => void;
  onApplyWeightToAllSets?: (exerciseId: string, weightKg: number) => void;
  cardRef?: (el: HTMLElement | null) => void;
  onDragHandlePointerDown?: (e: React.PointerEvent) => void;
  isDraggingCard?: boolean;
  isDropTarget?: boolean;
  onOpenVideo: (exercise: Exercise) => void;
  onStartRestTimer: (seconds: number) => void;
  onStartCardioTimer: (exercise: Exercise) => void;
  onDeleteExercise?: (exerciseId: string) => void;
  onEditExercise?: (exercise: Exercise) => void;
  onSelectExercise?: (exercise: Exercise) => void;
  isSelectedForCoach?: boolean;
}

export const ExerciseCard: React.FC<ExerciseCardProps> = ({
  exercise,
  dayId,
  progress,
  onToggleExercise,
  onUpdateSet,
  onApplyWeightToAllSets,
  cardRef,
  onDragHandlePointerDown,
  isDraggingCard = false,
  isDropTarget = false,
  onOpenVideo,
  onStartRestTimer,
  onStartCardioTimer,
  onDeleteExercise,
  onEditExercise,
  onSelectExercise,
  isSelectedForCoach = false,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showTips, setShowTips] = useState(false);
  const [pendingBulkWeight, setPendingBulkWeight] = useState<number | null>(null);

  useEffect(() => {
    setPendingBulkWeight(null);
  }, [dayId, exercise.id]);

  const isCompleted = progress?.completed || false;
  const sets: ExerciseSet[] = progress?.sets || Array.from({ length: exercise.defaultSets }, (): ExerciseSet => ({ completed: false }));

  const completedSetsCount = sets.filter((s) => s.completed).length;
  const hasUploadedVideo = Boolean(
    exercise.videos?.some((v) => v.type === 'local_upload') || exercise.videoUrl?.startsWith('local://')
  );

  const handleCheckboxClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleExercise(exercise.id);
  };

  const handleSetToggle = (setIdx: number, currentCompleted: boolean) => {
    onSelectExercise?.(exercise);
    const nextCompleted = !currentCompleted;
    const currentSet = sets[setIdx] || { completed: false };
    const effectiveWeight =
      currentSet.weightKg !== undefined
        ? currentSet.weightKg
        : getSuggestedWeightForSet(exercise.suggestedWeights, setIdx);
    onUpdateSet(exercise.id, setIdx, nextCompleted, effectiveWeight, currentSet.reps);

    if (nextCompleted) {
      sound.playCompleteChord();
      // Prompt quick rest timer
      onStartRestTimer(60);
    }
  };

  const handleWeightChange = (setIdx: number, val: string) => {
    const num = val.trim() === '' ? undefined : parseFloat(val);
    const currentSet = sets[setIdx] || { completed: false };
    onUpdateSet(exercise.id, setIdx, currentSet.completed, num, currentSet.reps);

    if (num !== undefined && !Number.isNaN(num) && exercise.defaultSets > 1 && onApplyWeightToAllSets) {
      const hasOtherDifferentSet = Array.from({ length: exercise.defaultSets }).some((_, i) => {
        if (i === setIdx) return false;
        const otherSetWeight = sets[i]?.weightKg ?? getSuggestedWeightForSet(exercise.suggestedWeights, i);
        return otherSetWeight !== num;
      });
      if (hasOtherDifferentSet) {
        setPendingBulkWeight(num);
      } else {
        setPendingBulkWeight(null);
      }
    } else {
      setPendingBulkWeight(null);
    }
  };

  const handleRepsChange = (setIdx: number, val: string) => {
    const num = val.trim() === '' ? undefined : parseInt(val, 10);
    const currentSet = sets[setIdx] || { completed: false };
    onUpdateSet(exercise.id, setIdx, currentSet.completed, currentSet.weightKg, Number.isNaN(num) ? undefined : num);
  };

  return (
    <div
      ref={cardRef}
      className={`rounded-xl border transition-all duration-200 overflow-hidden ${
        isDraggingCard
          ? 'ring-2 ring-orange-500 shadow-xl scale-[1.01] z-10 bg-orange-50/90 dark:bg-orange-950/40 border-orange-500'
          : isDropTarget
          ? 'border-orange-500 bg-orange-500/10 ring-1 ring-orange-500/40'
          : isSelectedForCoach
          ? 'bg-orange-50/40 dark:bg-orange-950/20 border-orange-400/70 dark:border-orange-500/50 shadow-sm'
          : isCompleted
          ? 'bg-emerald-50/50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 shadow-sm'
      }`}
    >
      {/* Main Bar: Responsive flex layout so all 4 sets fit 100% inside card boundaries */}
      <div className="p-2.5 sm:p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3 w-full">
        {/* Exercise Info & Instruction Button */}
        <div className="flex items-center justify-between md:justify-start gap-2.5 min-w-0 flex-1">
          {/* Drag Handle + Checkbox & Exercise Name + Muscle Group */}
          <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
            {onDragHandlePointerDown && (
              <button
                type="button"
                onPointerDown={onDragHandlePointerDown}
                onClick={(e) => e.stopPropagation()}
                className="touch-none select-none cursor-grab active:cursor-grabbing p-1 -ml-1 rounded-lg text-slate-400 hover:text-orange-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
                title="გადაათრიეთ ვარჯიშის რიგითობის შესაცვლელად"
                aria-label={`ვარჯიშის გადათრევა: ${exercise.name}`}
              >
                <GripVertical className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}

            <button
              type="button"
              onClick={handleCheckboxClick}
              aria-label={`მონიშვნა ${exercise.name}`}
              className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border-2 flex items-center justify-center shrink-0 transition-all ${
                isCompleted
                  ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-500/20'
                  : 'border-slate-300 dark:border-slate-600 bg-transparent hover:border-orange-500 dark:hover:border-orange-500'
              }`}
            >
              {isCompleted && <Check className="w-3.5 h-3.5 stroke-[3]" />}
            </button>

            <div
              onClick={() => onSelectExercise?.(exercise)}
              className="min-w-0 flex-1 cursor-pointer"
              title="დააჭირე ტექნიკის ანიმაციის სანახავად"
            >
              <h3
                className={`text-sm sm:text-base font-bold tracking-tight break-words leading-tight ${
                  isCompleted
                    ? 'line-through text-slate-500 dark:text-slate-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {exercise.name}
              </h3>
              <span className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 font-medium">
                {exercise.muscleGroup}
              </span>
            </div>
          </div>

          {/* Instruction / Video Button */}
          <div className="flex items-center shrink-0">
            <button
              onClick={() => {
                onSelectExercise?.(exercise);
                onOpenVideo(exercise);
              }}
              className="h-7 sm:h-8 px-2.5 sm:px-3 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all active:scale-95 whitespace-nowrap shrink-0"
              title="ინსტრუქციის ვიდეოს ნახვა"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>ინსტრუქცია</span>
            </button>
          </div>
        </div>

        {/* Sets & Weights (Interactive Cubes) + Expand Chevron */}
        <div className="flex items-center justify-between md:justify-end gap-1.5 sm:gap-2 pt-1.5 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800/60 w-full md:w-auto min-w-0">
          {/* Interactive Set Cubes: fitted 100% inside the card */}
          {exercise.isTimed ? (
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold font-mono shrink-0">
              <Timer className="w-3.5 h-3.5" />
              <span>{exercise.setsReps}</span>
            </div>
          ) : (
            <div className="flex items-center gap-1 sm:gap-1.5 flex-1 md:flex-initial min-w-0">
              {Array.from({ length: exercise.defaultSets }).map((_, idx) => {
                const set = sets[idx] || { completed: false };
                const suggestedW = getSuggestedWeightForSet(exercise.suggestedWeights, idx);
                const displayWeight =
                  set.weightKg !== undefined ? set.weightKg : (suggestedW !== undefined ? suggestedW : '');

                const activeWeightNum = set.weightKg !== undefined ? set.weightKg : suggestedW;
                const weightOptions =
                  activeWeightNum !== undefined && !COMMON_WEIGHT_OPTIONS.includes(activeWeightNum)
                    ? [...COMMON_WEIGHT_OPTIONS, activeWeightNum].sort((a, b) => a - b)
                    : COMMON_WEIGHT_OPTIONS;

                const repsOptions =
                  set.reps !== undefined && !COMMON_REPS_OPTIONS.includes(set.reps)
                    ? [...COMMON_REPS_OPTIONS, set.reps].sort((a, b) => a - b)
                    : COMMON_REPS_OPTIONS;

                return (
                  <div
                    key={idx}
                    className={`flex-1 md:flex-initial min-w-0 inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-2.5 py-1 sm:py-1.5 rounded-lg sm:rounded-xl border transition-all ${
                      set.completed
                        ? 'bg-emerald-500/15 border-emerald-500/60 text-emerald-700 dark:text-emerald-300 font-bold shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetToggle(idx, set.completed);
                      }}
                      className={`w-3.5 h-3.5 sm:w-4 sm:h-4 rounded flex items-center justify-center text-[9px] sm:text-[10px] font-bold shrink-0 transition-colors ${
                        set.completed
                          ? 'bg-emerald-500 text-white shadow-xs'
                          : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-400 hover:bg-orange-500 hover:text-white'
                      }`}
                      title={`სეტი ${idx + 1} - მონიშვნა`}
                    >
                      {set.completed ? <Check className="w-2.5 h-2.5 stroke-[3]" /> : idx + 1}
                    </button>

                    <div className="flex flex-col items-center min-w-0 gap-0.5 leading-tight">
                      <WheelSelect
                        value={
                          set.weightKg !== undefined
                            ? String(set.weightKg)
                            : suggestedW !== undefined
                            ? String(suggestedW)
                            : ''
                        }
                        fallbackFocusValue={suggestedW !== undefined ? String(suggestedW) : '20'}
                        triggerLabel={
                          set.weightKg !== undefined
                            ? `${set.weightKg}კგ`
                            : suggestedW !== undefined
                            ? `${suggestedW}კგ`
                            : 'კგ'
                        }
                        modalTitle={`${exercise.name} — სეტი ${idx + 1} (წონა)`}
                        title={`სეტი ${idx + 1} წონა - მიკრომეტრით ან ხელით`}
                        unit="კგ"
                        allowDecimal={false}
                        onChange={(val) => handleWeightChange(idx, val)}
                        triggerClassName="w-full max-w-[64px] sm:max-w-none sm:w-14 bg-transparent text-center font-mono font-extrabold text-[13px] sm:text-sm outline-none text-slate-900 dark:text-white cursor-pointer hover:text-orange-500 leading-tight"
                        options={[
                          {
                            value: '',
                            label: suggestedW !== undefined ? `გეგმა: ${suggestedW}` : 'წონა',
                          },
                          ...weightOptions.map((w) => ({
                            value: String(w),
                            label: String(w),
                          })),
                        ]}
                      />

                      <WheelSelect
                        value={set.reps !== undefined ? String(set.reps) : ''}
                        fallbackFocusValue={String(parseRepsNumber(exercise.defaultReps) || 12)}
                        triggerLabel={
                          set.reps !== undefined
                            ? `×${set.reps}`
                            : exercise.defaultReps
                            ? `×${exercise.defaultReps}`
                            : 'გამ.'
                        }
                        modalTitle={`${exercise.name} — სეტი ${idx + 1} (გამეორება)`}
                        title={`სეტი ${idx + 1} გამეორება - მიკრომეტრით ან ხელით`}
                        unit="გამ."
                        allowDecimal={false}
                        onChange={(val) => handleRepsChange(idx, val)}
                        triggerClassName="w-full max-w-[64px] sm:max-w-none sm:w-14 bg-transparent text-center font-mono font-bold text-xs sm:text-[13px] outline-none text-slate-600 dark:text-slate-300 cursor-pointer hover:text-orange-500 leading-tight"
                        options={[
                          {
                            value: '',
                            label: exercise.defaultReps ? `გეგმა: ${exercise.defaultReps}` : 'გამეორება',
                          },
                          ...repsOptions.map((r) => ({
                            value: String(r),
                            label: String(r),
                          })),
                        ]}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Expand Arrow button (opens edit, delete, timer, tips) */}
          <button
            type="button"
            onClick={() => {
              onSelectExercise?.(exercise);
              setIsExpanded(!isExpanded);
            }}
            className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0 ml-0.5"
            aria-label={isExpanded ? 'აკეცვა' : 'გაშლა (რედაქტირება & დეტალები)'}
            title={isExpanded ? 'აკეცვა' : 'რედაქტირება / წაშლა / დეტალები'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Inline Prompt: Apply changed weight to all sets in this exercise */}
      {pendingBulkWeight !== null && onApplyWeightToAllSets && (
        <div className="px-3 py-2 bg-orange-500/10 dark:bg-orange-950/40 border-t border-orange-500/25 flex items-center justify-between gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Dumbbell className="w-3.5 h-3.5 text-orange-500 shrink-0" />
            <span>
              დავაყენოთ ყველა სეტის წონა{' '}
              <strong className="font-mono text-orange-600 dark:text-orange-400">{pendingBulkWeight} კგ</strong>-ზე?
            </span>
          </span>
          <div className="flex items-center gap-1.5 ml-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onApplyWeightToAllSets(exercise.id, pendingBulkWeight);
                setPendingBulkWeight(null);
              }}
              className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
            >
              დიახ, ყველაზე ({pendingBulkWeight} კგ)
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPendingBulkWeight(null);
              }}
              className="px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-medium transition-colors"
            >
              არა
            </button>
          </div>
        </div>
      )}

      {/* Expanded Set Logger and Tips */}
      {isExpanded && (
        <div className="border-t border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 sm:p-4 space-y-3">
          {/* Set Rows */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 font-medium px-1">
              <span>სეტები & წონები</span>
              <button
                onClick={() => onStartRestTimer(60)}
                className="text-orange-500 hover:text-orange-400 flex items-center gap-1 font-semibold"
              >
                <Timer className="w-3 h-3" />
                <span>შესვენება (60წმ)</span>
              </button>
            </div>

            <div className="grid gap-2">
              {Array.from({ length: exercise.defaultSets }).map((_, idx) => {
                const set = sets[idx] || { completed: false };
                const suggestedW = getSuggestedWeightForSet(exercise.suggestedWeights, idx);
                const numericDefaultReps =
                  (exercise.defaultReps || '')
                    .replace(/[^\d\-–.,]/g, '')
                    .trim() ||
                  String(parseRepsNumber(exercise.defaultReps) || '—');

                const weightDisplay =
                  set.weightKg !== undefined
                    ? String(set.weightKg)
                    : suggestedW !== undefined
                    ? String(suggestedW)
                    : '—';

                const repsDisplay =
                  set.reps !== undefined ? String(set.reps) : numericDefaultReps;

                return (
                  <div
                    key={idx}
                    onClick={() => handleSetToggle(idx, set.completed)}
                    className={`w-full p-2 sm:p-2.5 rounded-xl border flex items-center gap-2 sm:gap-2.5 cursor-pointer transition-colors ${
                      set.completed
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700/70'
                        : 'bg-white dark:bg-slate-800/90 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSetToggle(idx, set.completed);
                      }}
                      className={`w-10 h-11 rounded-xl border-2 flex items-center justify-center shrink-0 font-mono font-black text-base tabular-nums transition-colors ${
                        set.completed
                          ? 'bg-emerald-500 border-emerald-500 text-white shadow-xs'
                          : 'border-slate-300 dark:border-slate-600 bg-slate-100/70 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300 hover:border-orange-500'
                      }`}
                      title={`სეტი ${idx + 1} შესრულების მონიშვნა`}
                      aria-label={`სეტი ${idx + 1}`}
                    >
                      {set.completed ? <Check className="w-5 h-5 stroke-[3]" /> : idx + 1}
                    </button>

                    <div
                      data-no-swipe="true"
                      onClick={(e) => e.stopPropagation()}
                      className="flex-1 grid grid-cols-2 gap-2 min-w-0"
                    >
                      <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 dark:bg-slate-900/90 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/90 min-w-0">
                        <Dumbbell className="w-4 h-4 text-orange-500 shrink-0" />
                        <WheelSelect
                          value={
                            set.weightKg !== undefined
                              ? String(set.weightKg)
                              : suggestedW !== undefined
                              ? String(suggestedW)
                              : ''
                          }
                          triggerLabel={weightDisplay}
                          fallbackFocusValue={suggestedW !== undefined ? String(suggestedW) : '20'}
                          modalTitle={`${exercise.name} — სეტი ${idx + 1} (წონა)`}
                          title="წონის არჩევა"
                          unit="კგ"
                          allowDecimal={false}
                          onChange={(val) => handleWeightChange(idx, val)}
                          triggerClassName="flex-1 w-full min-h-[38px] bg-white dark:bg-slate-950/80 text-slate-900 dark:text-white font-mono font-black text-lg sm:text-xl tabular-nums rounded-lg px-2 border border-slate-200 dark:border-slate-700 outline-none cursor-pointer hover:border-orange-500"
                          options={[
                            {
                              value: '',
                              label: suggestedW !== undefined ? `გეგმა: ${suggestedW}` : '—',
                            },
                            ...(
                              (set.weightKg ?? suggestedW) !== undefined &&
                              !COMMON_WEIGHT_OPTIONS.includes((set.weightKg ?? suggestedW) as number)
                                ? [...COMMON_WEIGHT_OPTIONS, (set.weightKg ?? suggestedW) as number].sort((a, b) => a - b)
                                : COMMON_WEIGHT_OPTIONS
                            ).map((w) => ({
                              value: String(w),
                              label: String(w),
                            })),
                          ]}
                        />
                      </div>

                      <div className="flex items-center gap-1.5 sm:gap-2 bg-slate-100 dark:bg-slate-900/90 px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700/90 min-w-0">
                        <Repeat className="w-4 h-4 text-orange-500 shrink-0" />
                        <WheelSelect
                          value={set.reps !== undefined ? String(set.reps) : ''}
                          triggerLabel={repsDisplay}
                          fallbackFocusValue={String(parseRepsNumber(exercise.defaultReps) || 12)}
                          modalTitle={`${exercise.name} — სეტი ${idx + 1} (გამეორება)`}
                          title="გამეორებების არჩევა"
                          unit="გამ."
                          allowDecimal={false}
                          onChange={(val) => handleRepsChange(idx, val)}
                          triggerClassName="flex-1 w-full min-h-[38px] bg-white dark:bg-slate-950/80 text-slate-900 dark:text-white font-mono font-black text-lg sm:text-xl tabular-nums rounded-lg px-2 border border-slate-200 dark:border-slate-700 outline-none cursor-pointer hover:border-orange-500"
                          options={[
                            {
                              value: '',
                              label: exercise.defaultReps ? `გეგმა: ${exercise.defaultReps}` : '—',
                            },
                            ...(set.reps !== undefined && !COMMON_REPS_OPTIONS.includes(set.reps)
                              ? [...COMMON_REPS_OPTIONS, set.reps].sort((a, b) => a - b)
                              : COMMON_REPS_OPTIONS
                            ).map((r) => ({
                              value: String(r),
                              label: String(r),
                            })),
                          ]}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Tips Accordion */}
          {exercise.tips && exercise.tips.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                onClick={() => setShowTips(!showTips)}
                className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 flex items-center gap-1 font-medium"
              >
                <Info className="w-3.5 h-3.5" />
                <span>{showTips ? 'რჩევების დამალვა' : 'შესრულების რჩევები (ტექნიკა)'}</span>
              </button>
              {showTips && (
                <ul className="mt-2 space-y-1 pl-4 text-xs text-slate-600 dark:text-slate-400 list-disc">
                  {exercise.tips.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {/* Actions Row: Edit and Delete buttons displayed when expanded via bottom arrow */}
          {(onEditExercise || onDeleteExercise || exercise.isTimed) && (
            <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                {exercise.isTimed && (
                  <button
                    type="button"
                    onClick={() => onStartCardioTimer(exercise)}
                    className="text-xs font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-3 py-1.5 rounded-xl border border-emerald-500/20 flex items-center gap-1.5 transition-colors"
                    title="ტაიმერი"
                  >
                    <Timer className="w-3.5 h-3.5" />
                    <span>ტაიმერის ჩართვა</span>
                  </button>
                )}

                {onEditExercise && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onEditExercise(exercise);
                    }}
                    className="text-xs font-bold text-slate-700 dark:text-slate-300 hover:text-orange-600 dark:hover:text-orange-400 bg-white dark:bg-slate-800 hover:bg-orange-50 dark:hover:bg-slate-700 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 transition-colors"
                    title="ვარჯიშის სახელწოდების ან წესების შეცვლა"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-orange-500" />
                    <span>რედაქტირება</span>
                  </button>
                )}
              </div>

              {onDeleteExercise && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteExercise(exercise.id);
                  }}
                  className="text-xs font-bold text-rose-500 hover:text-rose-600 hover:bg-rose-500/10 px-3 py-1.5 rounded-xl border border-rose-500/20 flex items-center gap-1.5 transition-colors ml-auto"
                  title="ამ ვარჯიშის წაშლა სიიდან"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>წაშლა</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
