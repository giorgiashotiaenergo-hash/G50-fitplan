import React, { useState, useEffect, useMemo } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronUp,
  Dumbbell,
  ListChecks,
  Maximize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  SkipBack,
  SkipForward,
  Timer,
  Trophy,
  Video,
  X,
} from 'lucide-react';
import { Exercise, ExerciseProgress, ExerciseSet, WorkoutDay } from '../types/workout';
import {
  COMMON_REPS_OPTIONS,
  COMMON_WEIGHT_OPTIONS,
  getSuggestedWeightForSet,
  parseRepsNumber,
} from '../utils/weightHelper';
import { WheelSelect } from './WheelSelect';

export type LiveWorkoutShadeMode = 'off' | 'media' | 'single';

interface LiveWorkoutNotificationBarProps {
  day: WorkoutDay;
  progress: Record<string, ExerciseProgress>;
  exerciseIndex: number;
  isResting: boolean;
  restSecondsLeft: number;
  defaultRestSeconds: number;
  elapsedSeconds: number;
  isPaused: boolean;
  forceExpandKey?: number;
  shadeMode?: LiveWorkoutShadeMode;
  onChangeShadeMode?: (mode: LiveWorkoutShadeMode) => void;
  onSelectExerciseIdx: (idx: number) => void;
  onPrevExercise: () => void;
  onNextExercise: () => void;
  onUpdateSet: (
    exerciseId: string,
    setIndex: number,
    completed: boolean,
    weightKg?: number,
    reps?: number
  ) => void;
  onApplyWeightToAllSets: (exerciseId: string, weightKg: number) => void;
  onToggleExercise: (exerciseId: string) => void;
  onStartRest: (seconds: number) => void;
  onStopRest: () => void;
  onAddRestSeconds: (delta: number) => void;
  onTogglePause: () => void;
  onOpenVideo: (exercise: Exercise) => void;
  onFinishWorkout: () => void;
  onExpand: () => void;
  onEndSession: () => void;
}

export const LiveWorkoutNotificationBar: React.FC<LiveWorkoutNotificationBarProps> = ({
  day,
  progress,
  exerciseIndex,
  isResting,
  restSecondsLeft,
  defaultRestSeconds,
  elapsedSeconds,
  isPaused,
  forceExpandKey,
  shadeMode = 'off',
  onChangeShadeMode,
  onSelectExerciseIdx,
  onPrevExercise,
  onNextExercise,
  onUpdateSet,
  onApplyWeightToAllSets,
  onToggleExercise,
  onStartRest,
  onStopRest,
  onAddRestSeconds,
  onTogglePause,
  onOpenVideo,
  onFinishWorkout,
  onExpand,
  onEndSession,
}) => {
  const [isDrawerExpanded, setIsDrawerExpanded] = useState(true);
  const [showExercisePicker, setShowExercisePicker] = useState(false);
  const [showShadePicker, setShowShadePicker] = useState(false);
  const [pendingBulkWeight, setPendingBulkWeight] = useState<number | null>(null);
  const [pendingIncompleteAction, setPendingIncompleteAction] = useState<'next' | 'finish' | null>(null);

  const exercises = day.exercises;
  const safeIndex = Math.max(0, Math.min(exercises.length - 1, exerciseIndex));
  const currentExercise = exercises[safeIndex] || exercises[0];
  const nextExercise = safeIndex + 1 < exercises.length ? exercises[safeIndex + 1] : null;

  useEffect(() => {
    setPendingBulkWeight(null);
    setPendingIncompleteAction(null);
  }, [day.id, safeIndex]);

  useEffect(() => {
    if (forceExpandKey && forceExpandKey > 0) {
      setIsDrawerExpanded(true);
    }
  }, [forceExpandKey]);

  const totalDayVolumeKg = useMemo(() => {
    let total = 0;
    exercises.forEach((ex) => {
      const prog = progress[`${day.id}_${ex.id}`];
      const setsList = prog?.sets || [];
      const defaultRepsNum = parseRepsNumber(ex.defaultReps) || 10;
      setsList.forEach((s, idx) => {
        if (!s?.completed) return;
        const w =
          s.weightKg !== undefined
            ? s.weightKg
            : getSuggestedWeightForSet(ex.suggestedWeights, idx) || 0;
        const r = s.reps !== undefined ? s.reps : defaultRepsNum;
        if (w > 0 && r > 0) {
          total += w * r;
        }
      });
    });
    return Math.round(total);
  }, [exercises, progress, day.id]);

  if (!currentExercise) return null;

  const totalExercises = exercises.length;
  const isFirstExercise = safeIndex === 0;
  const isLastExercise = safeIndex + 1 >= totalExercises;

  const currentKey = `${day.id}_${currentExercise.id}`;
  const currentProg = progress[currentKey];
  const totalSets = currentExercise.defaultSets || 3;
  const sets: ExerciseSet[] =
    currentProg?.sets ||
    Array.from({ length: totalSets }, (): ExerciseSet => ({ completed: false }));

  let firstIncompleteIdx = -1;
  let lastCompletedIdx = -1;
  for (let i = 0; i < totalSets; i++) {
    if (!sets[i]?.completed && firstIncompleteIdx === -1) {
      firstIncompleteIdx = i;
    }
    if (sets[i]?.completed) {
      lastCompletedIdx = i;
    }
  }
  const completedSetsCount = Array.from({ length: totalSets }).filter(
    (_, i) => sets[i]?.completed
  ).length;
  const allSetsDoneForExercise =
    Boolean(currentProg?.completed) || completedSetsCount >= totalSets;
  const targetSetIdx = firstIncompleteIdx === -1 ? Math.max(0, totalSets - 1) : firstIncompleteIdx;
  const targetSet = sets[targetSetIdx] || { completed: false };
  const targetSuggestedW = getSuggestedWeightForSet(
    currentExercise.suggestedWeights,
    targetSetIdx
  );
  const activeWeightVal =
    targetSet.weightKg !== undefined ? targetSet.weightKg : targetSuggestedW;
  const activeRepsVal =
    targetSet.reps !== undefined
      ? String(targetSet.reps)
      : currentExercise.defaultReps || '';

  const exerciseStatuses = exercises.map((ex, idx) => {
    const exTotalSets = ex.defaultSets || 3;
    const prog = progress[`${day.id}_${ex.id}`];
    const doneSets = Array.from({ length: exTotalSets }).filter(
      (_, i) => prog?.sets?.[i]?.completed
    ).length;
    const isDone = Boolean(prog?.completed) || doneSets >= exTotalSets;
    return { idx, ex, doneSets, exTotalSets, isDone };
  });
  const incompleteExercises = exerciseStatuses.filter((item) => !item.isDone);
  const completedExercisesCount = exerciseStatuses.filter((item) => item.isDone).length;
  const dayPercent =
    totalExercises > 0 ? Math.round((completedExercisesCount / totalExercises) * 100) : 0;

  const guardedNextOrFinish = () => {
    if (isLastExercise) {
      if (incompleteExercises.length > 0) {
        setIsDrawerExpanded(true);
        setPendingIncompleteAction('finish');
        return;
      }
      onFinishWorkout();
      return;
    }
    if (!allSetsDoneForExercise) {
      setIsDrawerExpanded(true);
      setPendingIncompleteAction('next');
      return;
    }
    onNextExercise();
  };

  const guardedFinish = () => {
    if (incompleteExercises.length > 0) {
      setIsDrawerExpanded(true);
      setPendingIncompleteAction('finish');
      return;
    }
    onFinishWorkout();
  };

  const elapsedMin = String(Math.floor(elapsedSeconds / 60)).padStart(2, '0');
  const elapsedSec = String(elapsedSeconds % 60).padStart(2, '0');
  const restMin = String(Math.floor(restSecondsLeft / 60)).padStart(2, '0');
  const restSec = String(restSecondsLeft % 60).padStart(2, '0');

  const handleToggleSet = (setIdx: number) => {
    const currentSet = sets[setIdx] || { completed: false };
    const nextCompleted = !currentSet.completed;
    const suggestedW = getSuggestedWeightForSet(currentExercise.suggestedWeights, setIdx);
    const effectiveWeight =
      currentSet.weightKg !== undefined ? currentSet.weightKg : suggestedW;
    const effectiveReps =
      currentSet.reps !== undefined
        ? currentSet.reps
        : parseRepsNumber(currentExercise.defaultReps);

    onUpdateSet(
      currentExercise.id,
      setIdx,
      nextCompleted,
      effectiveWeight,
      effectiveReps
    );
    if (nextCompleted) {
      onStartRest(defaultRestSeconds || 60);
    }
  };

  const handleUndoLastSet = () => {
    if (lastCompletedIdx < 0) return;
    const s = sets[lastCompletedIdx] || { completed: false };
    onUpdateSet(currentExercise.id, lastCompletedIdx, false, s.weightKg, s.reps);
  };

  const handleWeightChange = (setIdx: number, val: string) => {
    const num = val.trim() === '' ? undefined : parseFloat(val);
    const currentSet = sets[setIdx] || { completed: false };
    onUpdateSet(
      currentExercise.id,
      setIdx,
      currentSet.completed,
      num !== undefined && !Number.isNaN(num) ? num : undefined,
      currentSet.reps
    );

    if (num !== undefined && !Number.isNaN(num) && totalSets > 1) {
      const hasOtherDifferent = Array.from({ length: totalSets }).some((_, i) => {
        if (i === setIdx) return false;
        const otherW =
          sets[i]?.weightKg ??
          getSuggestedWeightForSet(currentExercise.suggestedWeights, i);
        return otherW !== num;
      });
      setPendingBulkWeight(hasOtherDifferent ? num : null);
    } else {
      setPendingBulkWeight(null);
    }
  };

  const handleRepsChange = (setIdx: number, val: string) => {
    const num = val.trim() === '' ? undefined : parseInt(val, 10);
    const currentSet = sets[setIdx] || { completed: false };
    onUpdateSet(
      currentExercise.id,
      setIdx,
      currentSet.completed,
      currentSet.weightKg,
      num !== undefined && !Number.isNaN(num) ? num : undefined
    );
  };

  const handleAdjustWeight = (setIdx: number, delta: number) => {
    const currentSet = sets[setIdx] || { completed: false };
    const suggestedW = getSuggestedWeightForSet(currentExercise.suggestedWeights, setIdx);
    const baseW = currentSet.weightKg ?? suggestedW ?? 0;
    const nextW = Math.max(0, Math.round((baseW + delta) * 10) / 10);
    handleWeightChange(setIdx, String(nextW));
  };

  const handleAdjustReps = (setIdx: number, delta: number) => {
    const currentSet = sets[setIdx] || { completed: false };
    const baseR = currentSet.reps ?? parseRepsNumber(currentExercise.defaultReps) ?? 10;
    const nextR = Math.max(1, baseR + delta);
    handleRepsChange(setIdx, String(nextR));
  };

  // Ring math for player album artwork cover
  const ringRadius = 18;
  const ringCirc = 2 * Math.PI * ringRadius;
  const ringOffset = ringCirc * (1 - Math.max(0.03, dayPercent / 100));

  const shadeModeLabel =
    shadeMode === 'media'
      ? 'One UI ფლეიერი'
      : shadeMode === 'single'
      ? '1 ბარათი'
      : 'გამორთული';

  return (
    <div
      role="region"
      aria-label="ვარჯიშის ფლეიერის კონტექსტური ფანჯარა"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-[68] w-[calc(100%-1rem)] max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl text-slate-900 dark:text-white shadow-2xl shadow-slate-900/20 dark:shadow-black/75 overflow-hidden animate-in slide-in-from-bottom-4 duration-200 flex flex-col max-h-[calc(100dvh-5rem)]"
    >
      {!isDrawerExpanded ? (
        /* ==================== COMPACT MINI-PLAYER BAR (Thumb Zone) ==================== */
        <div className="flex flex-col">
          <div className="px-3 py-2.5 flex items-center justify-between gap-2.5">
            {/* Artwork Cover + Track Title */}
            <button
              type="button"
              onClick={() => setIsDrawerExpanded(true)}
              className="min-w-0 flex-1 flex items-center gap-2.5 text-left group"
              title="ფლეიერის გაშლა"
            >
              <div className="relative w-11 h-11 rounded-2xl bg-slate-900 dark:bg-slate-800 text-white flex items-center justify-center shrink-0 overflow-hidden border border-slate-700/60">
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke={dayPercent >= 100 ? '#10b981' : '#f97316'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute text-[10px] font-mono font-black tabular-nums">
                  {safeIndex + 1}/{totalExercises}
                </span>
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                  {currentExercise.name}
                </div>
                <div className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 truncate flex items-center gap-1.5">
                  {isResting ? (
                    <span className="text-orange-600 dark:text-orange-400 font-bold">
                      ⏳ {restMin}:{restSec}
                    </span>
                  ) : (
                    <span>
                      სეტი {targetSetIdx + 1}/{totalSets}
                      {activeWeightVal !== undefined ? ` · ${activeWeightVal}კგ` : ''}
                      {activeRepsVal ? `×${activeRepsVal}` : ''}
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>
                    {elapsedMin}:{elapsedSec}
                  </span>
                </div>
              </div>
            </button>

            {/* Mini Player Transport Cluster */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={onPrevExercise}
                disabled={isFirstExercise}
                className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                aria-label="წინა ვარჯიში"
                title="წინა ვარჯიში"
              >
                <SkipBack className="w-4 h-4 fill-current" />
              </button>

              {!allSetsDoneForExercise ? (
                <button
                  type="button"
                  onClick={() => handleToggleSet(targetSetIdx)}
                  className="w-11 h-11 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white flex items-center justify-center shadow-sm active:scale-95 transition-all"
                  aria-label={`სეტი ${targetSetIdx + 1} მონიშვნა`}
                  title={`სეტი ${targetSetIdx + 1} მონიშვნა`}
                >
                  <Check className="w-5 h-5 stroke-[3]" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={isLastExercise ? onFinishWorkout : onNextExercise}
                  className="w-11 h-11 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white flex items-center justify-center shadow-sm active:scale-95 transition-all"
                  aria-label={isLastExercise ? 'დასრულება' : 'შემდეგი ვარჯიში'}
                  title={isLastExercise ? 'დასრულება' : 'შემდეგი ვარჯიში'}
                >
                  {isLastExercise ? (
                    <Trophy className="w-4 h-4" />
                  ) : (
                    <SkipForward className="w-4 h-4 fill-current" />
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={guardedNextOrFinish}
                className="w-10 h-10 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors"
                aria-label={isLastExercise ? 'დასრულება' : 'შემდეგი ვარჯიში'}
                title={isLastExercise ? 'დასრულება' : 'შემდეგი ვარჯიში'}
              >
                <SkipForward className="w-4 h-4 fill-current" />
              </button>

              <button
                type="button"
                onClick={() => setIsDrawerExpanded(true)}
                className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-orange-500 flex items-center justify-center transition-colors"
                aria-label="სრული ფლეიერის გაშლა"
                title="სრული ფლეიერის გაშლა"
              >
                <ChevronUp className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Slim Player Progress Scrubber Line */}
          <div className="w-full h-1 bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                dayPercent >= 100 ? 'bg-emerald-500' : 'bg-orange-500'
              }`}
              style={{ width: `${Math.max(4, dayPercent)}%` }}
            />
          </div>
        </div>
      ) : (
        /* ==================== EXPANDED PLAYER WORKOUT CONSOLE ==================== */
        <>
          {/* Player Hero Header: Artwork Cover + Track Info + Window Actions */}
          <div className="relative px-3.5 pt-3 pb-2.5 border-b border-slate-100 dark:border-slate-800/90 bg-gradient-to-br from-slate-50 via-white to-orange-50/40 dark:from-slate-900 dark:via-slate-900 dark:to-orange-950/20 shrink-0 space-y-2.5">
            {/* Top Utility Row: Device/OS Output Button · Day & Actions */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[11px] font-bold text-orange-600 dark:text-orange-400 truncate">
                  {day.name}
                </span>
                {onChangeShadeMode && (
                  <>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                      ·
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowShadePicker((p) => !p)}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[10px] font-bold transition-colors shrink-0 ${
                        shadeMode !== 'off'
                          ? 'border-orange-500/40 bg-orange-500/12 text-orange-600 dark:text-orange-400'
                          : 'border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-orange-500/40'
                      }`}
                      title="ტელეფონის სტატუს-ბარის ფლეიერის რეჟიმი"
                    >
                      <Radio className="w-3 h-3 shrink-0" />
                      <span>OS: {shadeModeLabel}</span>
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerExpanded(false);
                    setShowExercisePicker(false);
                    setShowShadePicker(false);
                  }}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
                  title="მინი-ფლეიერად ჩაკეცვა"
                  aria-label="მინი-ფლეიერად ჩაკეცვა"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onExpand}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center justify-center transition-colors"
                  title="სრულეკრანიანი ვარჯიშის გახსნა"
                  aria-label="სრულეკრანიანი ვარჯიშის გახსნა"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onEndSession}
                  className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-rose-500/15 text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 flex items-center justify-center transition-colors"
                  title="სესიის დახურვა"
                  aria-label="სესიის დახურვა"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Optional OS Shade Output Selector (Mirrors Samsung "მედიის გამოსავალი") */}
            {showShadePicker && onChangeShadeMode && (
              <div className="p-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950/90 space-y-2">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
                  სისტემური შეტყობინების სტილი (Android Shade)
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'off', label: 'გამორთული' },
                      { id: 'media', label: 'One UI ფლეიერი' },
                      { id: 'single', label: '1 ბარათი' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        onChangeShadeMode(opt.id);
                        setShowShadePicker(false);
                      }}
                      className={`min-h-[38px] px-2 rounded-xl border text-[11px] font-bold transition-colors ${
                        shadeMode === opt.id
                          ? 'border-orange-500 bg-orange-500/15 text-orange-600 dark:text-orange-400'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-orange-500/40'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                  „One UI ფლეიერი“ ჩანს მუსიკის ფლეიერის ადგილას ზედა ზოლში (თუმცა Android-ზე შესაძლოა პაუზაზე დააყენოს ფონური მუსიკა). „გამორთული“ ტოვებს სტატუს-ბარს სუფთას.
                </p>
              </div>
            )}

            {/* Main Artwork + Track Title + Video Trigger */}
            <div className="flex items-center gap-3">
              <div className="relative w-14 h-14 rounded-2xl bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-center shrink-0 border border-slate-700/70 shadow-sm">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 44 44" aria-hidden="true">
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.12)"
                    strokeWidth="3.5"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke={dayPercent >= 100 ? '#10b981' : '#f97316'}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                    strokeDasharray={ringCirc}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
                <span className="absolute text-[11px] font-mono font-black tabular-nums">
                  {dayPercent}%
                </span>
              </div>

              <button
                type="button"
                onClick={() => setShowExercisePicker((p) => !p)}
                className="min-w-0 flex-1 text-left group"
                title="ვარჯიშების სიის გახსნა"
              >
                <div className="flex items-center gap-1.5">
                  <span className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
                    {currentExercise.name}
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-slate-400 shrink-0 transition-transform ${
                      showExercisePicker ? 'rotate-180 text-orange-500' : ''
                    }`}
                  />
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
                  <span className="text-orange-600 dark:text-orange-400 font-bold">
                    {currentExercise.muscleGroup}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono">{currentExercise.setsReps}</span>
                  {totalDayVolumeKg > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-emerald-600 dark:text-emerald-400 font-bold">
                        {totalDayVolumeKg.toLocaleString('en-US')} კგ
                      </span>
                    </>
                  )}
                </div>
              </button>

              <button
                type="button"
                onClick={() => onOpenVideo(currentExercise)}
                className="min-h-[40px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-orange-500/50 text-slate-700 dark:text-slate-200 text-[11px] font-bold flex items-center gap-1 transition-colors shrink-0"
                title="ტექნიკის ვიდეო გაიდი"
              >
                <Video className="w-3.5 h-3.5 text-orange-500 shrink-0" />
                <span>ვიდეო</span>
              </button>
            </div>

            {/* Interactive Media Scrubber Track (Clickable Exercise Chapters + Elapsed Time) */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-1" role="group" aria-label="ვარჯიშების ტრეკი">
                {exercises.map((ex, idx) => {
                  const exProg = progress[`${day.id}_${ex.id}`];
                  const exDone = Boolean(exProg?.completed);
                  const isCurrent = idx === safeIndex;
                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => onSelectExerciseIdx(idx)}
                      title={`${idx + 1}. ${ex.name}`}
                      aria-label={`${idx + 1}. ${ex.name}`}
                      className="flex-1 py-1.5 group focus:outline-none"
                    >
                      <span
                        className={`block h-1.5 rounded-full transition-all ${
                          isCurrent
                            ? 'bg-orange-500 scale-y-125 shadow-sm shadow-orange-500/40'
                            : exDone
                            ? 'bg-emerald-500/80 group-hover:bg-emerald-500'
                            : 'bg-slate-200 dark:bg-slate-700 group-hover:bg-slate-300 dark:group-hover:bg-slate-600'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={onTogglePause}
                  className="inline-flex items-center gap-1 hover:text-orange-600 dark:hover:text-orange-400 font-bold transition-colors"
                  title={isPaused ? 'ტაიმერის გაგრძელება' : 'ტაიმერის დაპაუზება'}
                >
                  {isPaused ? (
                    <Play className="w-3 h-3 fill-current text-orange-500" />
                  ) : (
                    <Pause className="w-3 h-3" />
                  )}
                  <span>
                    {elapsedMin}:{elapsedSec}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onToggleExercise(currentExercise.id)}
                  className={`font-sans text-[11px] font-bold transition-colors ${
                    allSetsDoneForExercise
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-600 dark:text-slate-300 hover:text-orange-500'
                  }`}
                  title="მთლიანი ვარჯიშის მონიშვნა / მოხსნა"
                >
                  სეტი {completedSetsCount}/{totalSets}{' '}
                  {allSetsDoneForExercise ? '· შესრულდა ✓' : ''}
                </button>

                <span>
                  {safeIndex + 1}/{totalExercises}
                </span>
              </div>
            </div>
          </div>

          {/* Scrollable Player Body */}
          <div className="overflow-y-auto overscroll-contain px-3.5 py-2.5 space-y-2.5">
            {/* Playlist / Exercise Picker Drawer */}
            {showExercisePicker && (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/75 p-1.5 space-y-1 max-h-44 overflow-y-auto">
                <div className="px-2 py-1 flex items-center justify-between text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <span className="flex items-center gap-1.5">
                    <ListChecks className="w-3.5 h-3.5 text-orange-500" />
                    <span>
                      პროგრამის ტრეკები ({completedExercisesCount}/{totalExercises})
                    </span>
                  </span>
                  <span>აირჩიეთ</span>
                </div>
                {exercises.map((ex, idx) => {
                  const exProg = progress[`${day.id}_${ex.id}`];
                  const exDoneSets = (exProg?.sets || []).filter((s) => s.completed).length;
                  const exDone = Boolean(exProg?.completed) || exDoneSets >= ex.defaultSets;
                  const isCurrent = idx === safeIndex;

                  return (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => {
                        onSelectExerciseIdx(idx);
                        setShowExercisePicker(false);
                      }}
                      className={`w-full min-h-[44px] px-2.5 py-1.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-colors ${
                        isCurrent
                          ? 'border-orange-500 bg-orange-500/10 text-slate-900 dark:text-white'
                          : 'border-transparent hover:bg-white dark:hover:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg text-[11px] font-mono font-black flex items-center justify-center shrink-0 ${
                            exDone
                              ? 'bg-emerald-500 text-white'
                              : isCurrent
                              ? 'bg-orange-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {exDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{ex.name}</div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                            {ex.muscleGroup} · {ex.setsReps}
                          </div>
                        </div>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums font-bold text-slate-500 dark:text-slate-400 shrink-0">
                        {exDoneSets}/{ex.defaultSets}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Incomplete Exercise Warning Inline Banner */}
            {pendingIncompleteAction && (
              <div className="p-3 rounded-2xl bg-amber-500/15 border border-amber-500/45 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-snug">
                    {pendingIncompleteAction === 'finish'
                      ? `დარჩენილია ${incompleteExercises.length} დაუსრულებელი ვარჯიში (${incompleteExercises[0]?.ex.name || ''}).`
                      : `„${currentExercise.name}“ — შესრულებულია ${completedSetsCount}/${totalSets} სეტი.`}
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      if (pendingIncompleteAction === 'finish' && incompleteExercises[0]) {
                        onSelectExerciseIdx(incompleteExercises[0].idx);
                      }
                      setPendingIncompleteAction(null);
                    }}
                    className="min-h-[38px] px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs"
                  >
                    {pendingIncompleteAction === 'finish' ? 'გამოტოვებულზე გადასვლა' : 'დარჩენა'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const act = pendingIncompleteAction;
                      setPendingIncompleteAction(null);
                      if (act === 'finish') onFinishWorkout();
                      else onNextExercise();
                    }}
                    className="min-h-[38px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 font-bold text-xs"
                  >
                    {pendingIncompleteAction === 'finish' ? 'მაინც დასრულება' : 'მაინც შემდეგზე →'}
                  </button>
                </div>
              </div>
            )}

            {/* Bulk Weight Prompt */}
            {pendingBulkWeight !== null && (
              <div className="p-2.5 rounded-xl bg-orange-500/10 border border-orange-500/30 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  ყველა სეტზე{' '}
                  <strong className="font-mono text-orange-600 dark:text-orange-400">
                    {pendingBulkWeight} კგ
                  </strong>
                  ?
                </span>
                <div className="flex items-center gap-1.5 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      onApplyWeightToAllSets(currentExercise.id, pendingBulkWeight);
                      setPendingBulkWeight(null);
                    }}
                    className="min-h-[34px] px-2.5 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs"
                  >
                    დიახ, ყველაზე
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingBulkWeight(null)}
                    className="min-h-[34px] px-2 rounded-lg text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800 text-xs font-semibold"
                  >
                    არა
                  </button>
                </div>
              </div>
            )}

            {/* Interactive Visual Set Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Array.from({ length: totalSets }).map((_, idx) => {
                const set = sets[idx] || { completed: false };
                const suggestedW = getSuggestedWeightForSet(
                  currentExercise.suggestedWeights,
                  idx
                );
                const isNextTarget = !allSetsDoneForExercise && idx === targetSetIdx;
                const displayedWeight =
                  set.weightKg !== undefined ? set.weightKg : suggestedW;
                const displayedReps =
                  set.reps !== undefined
                    ? String(set.reps)
                    : currentExercise.defaultReps || '';

                return (
                  <div
                    key={idx}
                    className={`rounded-2xl border transition-colors overflow-hidden flex flex-col ${
                      set.completed
                        ? 'bg-emerald-500/12 dark:bg-emerald-950/40 border-emerald-500/60'
                        : isNextTarget
                        ? 'bg-orange-500/10 dark:bg-orange-950/25 border-orange-500'
                        : 'bg-slate-50/90 dark:bg-slate-950/60 border-slate-200 dark:border-slate-800'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => handleToggleSet(idx)}
                      className="w-full min-h-[44px] px-2.5 py-2 flex items-center justify-between gap-1.5 text-left active:scale-[0.98] transition-transform"
                      aria-label={`სეტი ${idx + 1} ${set.completed ? 'მოხსნა' : 'მონიშვნა'}`}
                      aria-pressed={set.completed}
                    >
                      <span
                        className={`text-xs font-extrabold truncate ${
                          set.completed
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : isNextTarget
                            ? 'text-orange-600 dark:text-orange-400'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        სეტი {idx + 1}
                      </span>

                      <span
                        className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center shrink-0 transition-colors ${
                          set.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white'
                            : isNextTarget
                            ? 'border-orange-500 bg-white dark:bg-slate-900 text-orange-500'
                            : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-transparent'
                        }`}
                      >
                        {set.completed ? (
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                        ) : isNextTarget ? (
                          <Play className="w-2.5 h-2.5 fill-current" />
                        ) : null}
                      </span>
                    </button>

                    <div className="px-1.5 pb-1.5 pt-1 border-t border-slate-200/70 dark:border-slate-800/80 grid grid-cols-2 gap-1">
                      <WheelSelect
                        value={
                          set.weightKg !== undefined
                            ? String(set.weightKg)
                            : suggestedW !== undefined
                            ? String(suggestedW)
                            : ''
                        }
                        fallbackFocusValue={
                          suggestedW !== undefined ? String(suggestedW) : '20'
                        }
                        triggerLabel={
                          displayedWeight !== undefined ? `${displayedWeight}კგ` : 'წონა'
                        }
                        modalTitle={`${currentExercise.name} — სეტი ${idx + 1} (წონა)`}
                        title="წონის შეცვლა"
                        unit="კგ"
                        allowDecimal={true}
                        onChange={(val) => handleWeightChange(idx, val)}
                        triggerClassName="w-full min-h-[38px] px-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold text-xs tabular-nums hover:border-orange-500/60"
                        options={[
                          {
                            value: '',
                            label: suggestedW !== undefined ? `გეგმა: ${suggestedW}` : 'წონა',
                          },
                          ...((set.weightKg ?? suggestedW) !== undefined &&
                          !COMMON_WEIGHT_OPTIONS.includes(
                            (set.weightKg ?? suggestedW) as number
                          )
                            ? [
                                ...COMMON_WEIGHT_OPTIONS,
                                (set.weightKg ?? suggestedW) as number,
                              ].sort((a, b) => a - b)
                            : COMMON_WEIGHT_OPTIONS
                          ).map((w) => ({
                            value: String(w),
                            label: String(w),
                          })),
                        ]}
                      />

                      <WheelSelect
                        value={set.reps !== undefined ? String(set.reps) : ''}
                        fallbackFocusValue={String(
                          parseRepsNumber(currentExercise.defaultReps) || 12
                        )}
                        triggerLabel={displayedReps ? `×${displayedReps}` : 'გამ.'}
                        modalTitle={`${currentExercise.name} — სეტი ${idx + 1} (გამეორება)`}
                        title="გამეორების შეცვლა"
                        unit="გამ."
                        allowDecimal={false}
                        onChange={(val) => handleRepsChange(idx, val)}
                        triggerClassName="w-full min-h-[38px] px-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white font-mono font-bold text-xs tabular-nums hover:border-orange-500/60"
                        options={[
                          {
                            value: '',
                            label: currentExercise.defaultReps || 'გამ.',
                          },
                          ...(set.reps !== undefined &&
                          !COMMON_REPS_OPTIONS.includes(set.reps)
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
                );
              })}
            </div>

            {/* Quick Weight & Reps Fine Steppers for Target Set */}
            {!allSetsDoneForExercise && (
              <div className="px-2.5 py-2 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Dumbbell className="w-3.5 h-3.5 text-orange-500" />
                  <span>სეტი {targetSetIdx + 1}:</span>
                </span>
                <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleAdjustWeight(targetSetIdx, -2.5)}
                    className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-500/60 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                  >
                    −2.5კგ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustWeight(targetSetIdx, 2.5)}
                    className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-500/60 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                  >
                    +2.5კგ
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                    |
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAdjustReps(targetSetIdx, -1)}
                    className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-500/60 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                  >
                    −1 გამ
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAdjustReps(targetSetIdx, 1)}
                    className="min-h-[36px] px-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-orange-500/60 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 active:scale-95 transition-all"
                  >
                    +1 გამ
                  </button>
                </div>
              </div>
            )}

            {/* Rest Countdown / Quick Timer Strip */}
            {isResting ? (
              <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-950/80 border border-orange-500/40 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <Timer className="w-4 h-4 text-orange-500 shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 block leading-none">
                      შესვენება
                    </span>
                    <span className="text-lg font-black font-mono tabular-nums text-orange-600 dark:text-orange-400 leading-tight">
                      {restMin}:{restSec}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onAddRestSeconds(-15)}
                    className="min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 hover:border-orange-500 flex items-center gap-0.5"
                  >
                    <Minus className="w-3 h-3" />
                    <span>15წმ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onAddRestSeconds(15)}
                    className="min-h-[38px] px-2.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-mono font-bold text-slate-700 dark:text-slate-200 hover:border-orange-500 flex items-center gap-0.5"
                  >
                    <Plus className="w-3 h-3" />
                    <span>15წმ</span>
                  </button>
                  <button
                    type="button"
                    onClick={onStopRest}
                    className="min-h-[38px] px-2.5 rounded-xl bg-rose-500/12 border border-rose-500/30 text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
                  >
                    გამოტოვება
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                    <Timer className="w-3.5 h-3.5 text-orange-500" />
                    <span>ტაიმერი:</span>
                  </span>
                  {[30, 60, 90].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => onStartRest(sec)}
                      className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-mono font-bold transition-colors ${
                        sec === (defaultRestSeconds || 60)
                          ? 'border-orange-500/40 bg-orange-500/10 text-orange-600 dark:text-orange-400'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-orange-500/40'
                      }`}
                    >
                      {sec}წმ
                    </button>
                  ))}
                </div>

                {nextExercise && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[180px]">
                    შემდეგი: <strong className="text-slate-700 dark:text-slate-200">{nextExercise.name}</strong>
                  </span>
                )}
              </div>
            )}
          </div>

          {/* 5-Button Media Player Transport Controls Deck */}
          <div className="px-3.5 py-2.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-950/75 flex items-center justify-between gap-2 shrink-0">
            {/* Slot 1: Undo Last Set */}
            <button
              type="button"
              onClick={handleUndoLastSet}
              disabled={lastCompletedIdx < 0}
              className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-30 text-slate-600 dark:text-slate-300 hover:border-orange-500/50 flex items-center justify-center transition-colors shrink-0"
              title="ბოლო სეტის მოხსნა"
              aria-label="ბოლო სეტის მოხსნა"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            {/* Slot 2: Previous Exercise */}
            <button
              type="button"
              onClick={onPrevExercise}
              disabled={isFirstExercise}
              className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 disabled:opacity-30 text-slate-800 dark:text-white hover:border-orange-500/50 flex items-center justify-center transition-colors shrink-0"
              title="წინა ვარჯიში"
              aria-label="წინა ვარჯიში"
            >
              <SkipBack className="w-5 h-5 fill-current" />
            </button>

            {/* Slot 3: Center Dominant Action (Mark Active Set or Advance) */}
            {!allSetsDoneForExercise ? (
              <button
                type="button"
                onClick={() => handleToggleSet(targetSetIdx)}
                className="flex-1 min-h-[48px] px-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-[0.98] transition-all whitespace-nowrap min-w-0"
              >
                <Check className="w-4 h-4 stroke-[3] shrink-0" />
                <span className="truncate">
                  სეტი {targetSetIdx + 1}
                  {activeWeightVal !== undefined ? ` (${activeWeightVal}კგ)` : ''}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={isLastExercise ? onFinishWorkout : onNextExercise}
                className="flex-1 min-h-[48px] px-3 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 shadow-md shadow-orange-600/20 active:scale-[0.98] transition-all whitespace-nowrap min-w-0"
              >
                {isLastExercise ? (
                  <>
                    <Trophy className="w-4 h-4 shrink-0" />
                    <span>დასრულება</span>
                  </>
                ) : (
                  <>
                    <span>შემდეგი ვარჯიში</span>
                    <SkipForward className="w-4 h-4 fill-current shrink-0" />
                  </>
                )}
              </button>
            )}

            {/* Slot 4: Next Exercise */}
            <button
              type="button"
              onClick={guardedNextOrFinish}
              className="w-11 h-11 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-white hover:border-orange-500/50 flex items-center justify-center transition-colors shrink-0"
              title={isLastExercise ? 'ვარჯიშის დასრულება' : 'შემდეგი ვარჯიში'}
              aria-label={isLastExercise ? 'ვარჯიშის დასრულება' : 'შემდეგი ვარჯიში'}
            >
              <SkipForward className="w-5 h-5 fill-current" />
            </button>

            {/* Slot 5: Finish & Record Workout */}
            <button
              type="button"
              onClick={guardedFinish}
              className={`w-11 h-11 rounded-2xl border flex items-center justify-center transition-colors shrink-0 ${
                incompleteExercises.length > 0
                  ? 'bg-amber-500/15 border-amber-500/45 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25'
                  : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20'
              }`}
              title="ვარჯიშის ჩაწერა და დასრულება"
              aria-label="ვარჯიშის ჩაწერა და დასრულება"
            >
              {incompleteExercises.length > 0 ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <Trophy className="w-4 h-4" />
              )}
            </button>
          </div>
        </>
      )}
    </div>
  );
};
