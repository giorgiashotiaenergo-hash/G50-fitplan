import React, { useState, useEffect, useRef } from 'react';
import { WorkoutDay, Exercise, ExerciseProgress, ExerciseSet, ExerciseVideoSource } from '../types/workout';
import {
  AlertTriangle,
  Check,
  Play,
  ChevronLeft,
  ChevronRight,
  X,
  ExternalLink,
  Timer,
  Trophy,
  Flame,
  Volume2,
  Maximize2,
  Minimize2,
  Bell,
  Dumbbell,
  Repeat,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { sound } from '../utils/audio';
import { getSuggestedWeightForSet, parseRepsNumber, COMMON_WEIGHT_OPTIONS, COMMON_REPS_OPTIONS } from '../utils/weightHelper';
import { WheelSelect } from './WheelSelect';
import { getExerciseVideoId, extractYoutubeId } from '../data/exerciseVideos';
import { getLocalVideoBlob } from '../utils/videoStorage';
import { VideoModal } from './VideoModal';
import { NotificationPermissionState } from '../utils/notifications';
import { useBackHandler } from '../utils/backNavigation';

interface ActiveWorkoutModalProps {
  day: WorkoutDay;
  progress: Record<string, ExerciseProgress>;
  isOpen: boolean;
  onClose: () => void;
  onMinimize?: () => void;
  onUpdateSet: (exerciseId: string, setIndex: number, completed: boolean, weightKg?: number, reps?: number) => void;
  onApplyWeightToAllSets?: (exerciseId: string, weightKg: number) => void;
  onCompleteExercise: (exerciseId: string) => void;
  onFinishWorkout: () => void;
  onUpdateExerciseVideos?: (
    exerciseId: string,
    updatedVideos: ExerciseVideoSource[],
    activeVideoUrl?: string
  ) => void;
  onActiveExerciseChange?: (exercise: Exercise | null) => void;
  currentIdx?: number;
  onChangeCurrentIdx?: (idx: number) => void;
  restSecondsLeft?: number;
  isResting?: boolean;
  onStartRest?: (seconds: number) => void;
  onStopRest?: () => void;
  onAddRestSeconds?: (delta: number) => void;
  elapsedSeconds?: number;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => void;
  openCelebration?: boolean;
}

export const ActiveWorkoutModal: React.FC<ActiveWorkoutModalProps> = ({
  day,
  progress,
  isOpen,
  onClose,
  onMinimize,
  onUpdateSet,
  onApplyWeightToAllSets,
  onCompleteExercise,
  onFinishWorkout,
  onUpdateExerciseVideos,
  onActiveExerciseChange,
  currentIdx: controlledIdx,
  onChangeCurrentIdx,
  restSecondsLeft: controlledRestLeft,
  isResting: controlledIsResting,
  onStartRest,
  onStopRest,
  onAddRestSeconds,
  elapsedSeconds: controlledElapsed,
  notificationPermission,
  onRequestNotificationPermission,
  openCelebration = false,
}) => {
  const [internalIdx, setInternalIdx] = useState(0);
  const [internalRestSecondsLeft, setInternalRestSecondsLeft] = useState(0);
  const [internalIsResting, setInternalIsResting] = useState(false);
  const [isFinishedCelebration, setIsFinishedCelebration] = useState(false);
  const [isTechniqueOpen, setIsTechniqueOpen] = useState(false);
  const [localBlobUrl, setLocalBlobUrl] = useState<string | null>(null);
  const [internalElapsedSeconds, setInternalElapsedSeconds] = useState(0);
  const [pendingBulkWeight, setPendingBulkWeight] = useState<number | null>(null);
  const [pendingNextWarningIdx, setPendingNextWarningIdx] = useState<number | null>(null);
  const [showFinishIncompleteModal, setShowFinishIncompleteModal] = useState(false);
  const [showExerciseStatusList, setShowExerciseStatusList] = useState(false);
  const [swipeOffsetX, setSwipeOffsetX] = useState(0);
  const touchSwipeRef = useRef<{
    x: number;
    y: number;
    axis: 'none' | 'horizontal' | 'vertical';
    ignored: boolean;
  } | null>(null);

  const currentIdx = controlledIdx !== undefined ? controlledIdx : internalIdx;
  const setCurrentIdx = (idx: number) => {
    if (onChangeCurrentIdx) onChangeCurrentIdx(idx);
    else setInternalIdx(idx);
  };

  const restSecondsLeft =
    controlledRestLeft !== undefined ? controlledRestLeft : internalRestSecondsLeft;
  const isResting =
    controlledIsResting !== undefined ? controlledIsResting : internalIsResting;
  const elapsedSeconds =
    controlledElapsed !== undefined ? controlledElapsed : internalElapsedSeconds;

  useEffect(() => {
    if (controlledElapsed !== undefined) return;
    let interval: any = null;
    if (isOpen && !isFinishedCelebration) {
      interval = setInterval(() => {
        setInternalElapsedSeconds((s) => s + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOpen, isFinishedCelebration, controlledElapsed]);

  const exercises = day.exercises;
  const currentExercise = exercises[currentIdx] || exercises[0];

  // Load local blob for current exercise when applicable
  useEffect(() => {
    let activeObjUrl: string | null = null;
    let isMounted = true;

    async function loadBlob() {
      if (!currentExercise) return;
      const localVid = currentExercise.videos?.find((v) => v.type === 'local_upload' && v.storageKey);
      let storageKey = localVid?.storageKey;
      if (!storageKey && currentExercise.videoUrl?.startsWith('local://')) {
        storageKey = currentExercise.videoUrl.replace('local://', '');
      }

      if (storageKey) {
        const blob = await getLocalVideoBlob(storageKey);
        if (blob && isMounted) {
          activeObjUrl = URL.createObjectURL(blob);
          setLocalBlobUrl(activeObjUrl);
          return;
        }
      }
      if (isMounted) setLocalBlobUrl(null);
    }

    loadBlob();

    return () => {
      isMounted = false;
      if (activeObjUrl) {
        URL.revokeObjectURL(activeObjUrl);
      }
    };
  }, [currentExercise]);

  // Track open state so we only initialize currentIdx when opening, NEVER on set progress updates!
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (controlledIdx !== undefined) {
      if (isOpen && !wasOpenRef.current) {
        wasOpenRef.current = true;
        setIsFinishedCelebration(openCelebration);
      } else if (isOpen && openCelebration) {
        setIsFinishedCelebration(true);
      } else if (!isOpen) {
        wasOpenRef.current = false;
      }
      return;
    }

    if (isOpen && !wasOpenRef.current) {
      wasOpenRef.current = true;
      setIsFinishedCelebration(false);
      // Find the first incomplete exercise so the user resumes where they left off
      const firstIncompleteIdx = day.exercises.findIndex((ex) => {
        const p = progress[`${day.id}_${ex.id}`];
        if (p?.completed) return false;
        const compSets = p?.sets?.filter((s) => s.completed).length || 0;
        return compSets < ex.defaultSets;
      });
      setCurrentIdx(firstIncompleteIdx >= 0 ? firstIncompleteIdx : 0);
    } else if (!isOpen) {
      wasOpenRef.current = false;
    }
  }, [isOpen, day.id, controlledIdx]);

  // Rest timer countdown (only when uncontrolled)
  useEffect(() => {
    if (controlledIsResting !== undefined) return;
    let timer: NodeJS.Timeout | null = null;
    if (internalIsResting && internalRestSecondsLeft > 0) {
      timer = setInterval(() => {
        setInternalRestSecondsLeft((prev) => {
          if (prev <= 4 && prev > 1) sound.playTick();
          if (prev === 1) {
            sound.playTimerAlert();
            setInternalIsResting(false);
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [internalIsResting, internalRestSecondsLeft, controlledIsResting]);

  useEffect(() => {
    setPendingBulkWeight(null);
    setPendingNextWarningIdx(null);
    setShowFinishIncompleteModal(false);
    setShowExerciseStatusList(false);
  }, [currentIdx, isOpen]);

  useEffect(() => {
    if (!onActiveExerciseChange) return;
    if (isOpen && !isFinishedCelebration && currentExercise) {
      onActiveExerciseChange(currentExercise);
    } else if (!isOpen) {
      onActiveExerciseChange(null);
    }
  }, [isOpen, isFinishedCelebration, currentExercise, onActiveExerciseChange]);

  const handleClose = () => {
    setIsFinishedCelebration(false);
    setPendingNextWarningIdx(null);
    setShowFinishIncompleteModal(false);
    setShowExerciseStatusList(false);
    wasOpenRef.current = false;
    setCurrentIdx(0);
    onClose();
  };

  useBackHandler(isOpen && exercises.length > 0, () => {
    if (pendingNextWarningIdx !== null) {
      setPendingNextWarningIdx(null);
      return true;
    }
    if (showFinishIncompleteModal) {
      setShowFinishIncompleteModal(false);
      return true;
    }
    if (isTechniqueOpen) {
      setIsTechniqueOpen(false);
      return true;
    }
    if (showExerciseStatusList) {
      setShowExerciseStatusList(false);
      return true;
    }
    handleClose();
    return true;
  });

  if (!isOpen || exercises.length === 0) return null;

  const currentKey = `${day.id}_${currentExercise.id}`;
  const currentProg = progress[currentKey];
  const currentTotalSets = currentExercise.defaultSets || 1;
  const sets: ExerciseSet[] =
    currentProg?.sets ||
    Array.from({ length: currentTotalSets }, (): ExerciseSet => ({ completed: false }));

  const completedSetsCount = Array.from({ length: currentTotalSets }).filter(
    (_, i) => sets[i]?.completed
  ).length;
  const isCurrentExComplete =
    Boolean(currentProg?.completed) || completedSetsCount >= currentTotalSets;

  const exerciseStatuses = exercises.map((ex, index) => {
    const exTotalSets = ex.defaultSets || 1;
    const prog = progress[`${day.id}_${ex.id}`];
    const doneSets = Array.from({ length: exTotalSets }).filter(
      (_, i) => prog?.sets?.[i]?.completed
    ).length;
    const isDone = Boolean(prog?.completed) || doneSets >= exTotalSets;
    return {
      index,
      exercise: ex,
      doneSets,
      totalSets: exTotalSets,
      isDone,
    };
  });
  const incompleteExercises = exerciseStatuses.filter((item) => !item.isDone);

  const totalExercises = exercises.length;
  const completedExercisesCount = exerciseStatuses.filter((item) => item.isDone).length;

  const handleSetDone = (setIdx: number) => {
    const isCompleted = sets[setIdx]?.completed;
    const suggestedW = getSuggestedWeightForSet(currentExercise.suggestedWeights, setIdx);
    const effectiveWeight = sets[setIdx]?.weightKg ?? suggestedW;
    onUpdateSet(currentExercise.id, setIdx, !isCompleted, effectiveWeight, sets[setIdx]?.reps);

    if (!isCompleted) {
      sound.playCompleteChord();
      if (onStartRest) {
        onStartRest(60);
      } else {
        setInternalRestSecondsLeft(60);
        setInternalIsResting(true);
      }
    }
  };

  const handleWeightChange = (setIdx: number, val: string) => {
    const num = val.trim() === '' ? undefined : parseFloat(val);
    const currentSet = sets[setIdx] || { completed: false };
    onUpdateSet(currentExercise.id, setIdx, currentSet.completed, num, currentSet.reps);

    if (num !== undefined && !Number.isNaN(num) && currentExercise.defaultSets > 1 && onApplyWeightToAllSets) {
      const hasOtherDifferentSet = Array.from({ length: currentExercise.defaultSets }).some((_, i) => {
        if (i === setIdx) return false;
        const otherSetWeight = sets[i]?.weightKg ?? getSuggestedWeightForSet(currentExercise.suggestedWeights, i);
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
    onUpdateSet(currentExercise.id, setIdx, currentSet.completed, currentSet.weightKg, Number.isNaN(num) ? undefined : num);
  };

  const confirmFinishWorkout = () => {
    setShowFinishIncompleteModal(false);
    setPendingNextWarningIdx(null);
    setShowExerciseStatusList(false);
    setIsTechniqueOpen(false);
    setIsFinishedCelebration(false);
    wasOpenRef.current = false;
    sound.playWorkoutFinish();
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
    });
    onFinishWorkout();
  };

  const requestAdvanceToNext = () => {
    if (currentIdx < exercises.length - 1) {
      if (!isCurrentExComplete) {
        sound.playTick();
        setPendingNextWarningIdx(currentIdx + 1);
        return;
      }
      setCurrentIdx(currentIdx + 1);
    } else {
      handleCheckFinish();
    }
  };

  const handleNext = () => {
    requestAdvanceToNext();
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx(currentIdx - 1);
    }
  };

  const handleCheckFinish = () => {
    if (incompleteExercises.length > 0) {
      sound.playTick();
      setShowFinishIncompleteModal(true);
      return;
    }
    confirmFinishWorkout();
  };

  const handleTouchStartSwipe = (e: React.TouchEvent<HTMLDivElement>) => {
    if (
      isFinishedCelebration ||
      isTechniqueOpen ||
      pendingNextWarningIdx !== null ||
      showFinishIncompleteModal ||
      e.touches.length !== 1
    ) {
      return;
    }
    const targetEl = e.target as HTMLElement | null;
    const isInteractive = Boolean(
      targetEl?.closest('input, textarea, select, video, iframe, [data-no-swipe="true"], [data-wheel-modal="true"]')
    );
    touchSwipeRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
      axis: 'none',
      ignored: isInteractive,
    };
  };

  const handleTouchMoveSwipe = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchSwipeRef.current;
    if (!state || state.ignored || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - state.x;
    const dy = e.touches[0].clientY - state.y;

    if (state.axis === 'none') {
      if (Math.abs(dy) > 16 && Math.abs(dy) >= Math.abs(dx)) {
        state.axis = 'vertical';
        return;
      }
      if (Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.25) {
        state.axis = 'horizontal';
      }
    }

    if (state.axis === 'horizontal') {
      const canMove = (dx < 0 && currentIdx < exercises.length - 1) || (dx > 0 && currentIdx > 0);
      const damped = canMove ? dx * 0.32 : dx * 0.12;
      setSwipeOffsetX(Math.max(-68, Math.min(68, damped)));
    }
  };

  const handleTouchEndSwipe = (e: React.TouchEvent<HTMLDivElement>) => {
    const state = touchSwipeRef.current;
    touchSwipeRef.current = null;
    setSwipeOffsetX(0);
    if (!state || state.ignored || state.axis === 'vertical' || e.changedTouches.length === 0) {
      return;
    }
    const dx = e.changedTouches[0].clientX - state.x;
    const dy = e.changedTouches[0].clientY - state.y;
    if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.25 || Math.abs(dy) > 100) {
      return;
    }

    if (dx < 0 && currentIdx < exercises.length - 1) {
      if (!isCurrentExComplete) {
        sound.playTick();
        setPendingNextWarningIdx(currentIdx + 1);
      } else {
        sound.playTick();
        setCurrentIdx(currentIdx + 1);
      }
    } else if (dx > 0 && currentIdx > 0) {
      sound.playTick();
      setCurrentIdx(currentIdx - 1);
    }
  };

  return (
    <div
      onTouchStart={handleTouchStartSwipe}
      onTouchMove={handleTouchMoveSwipe}
      onTouchEnd={handleTouchEndSwipe}
      onTouchCancel={() => {
        touchSwipeRef.current = null;
        setSwipeOffsetX(0);
      }}
      className="fixed inset-0 z-50 flex flex-col bg-slate-950 text-white animate-in fade-in touch-pan-y"
    >
      {/* Top Bar */}
      <div className="h-16 px-4 border-b border-slate-800 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={handleClose}
            className="p-2 -ml-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-sm font-bold text-white">{day.name} — {day.title}</h2>
            <span className="text-xs text-orange-400 font-mono">
              ვარჯიში {currentIdx + 1} / {totalExercises}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Rest Timer Capsule */}
          {isResting && (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-600/30 border border-orange-500/50 text-orange-400 text-xs font-mono font-bold tabular-nums">
              <Timer className="w-3.5 h-3.5" />
              <span>{restSecondsLeft}წმ</span>
            </div>
          )}

          {notificationPermission === 'default' && onRequestNotificationPermission && (
            <button
              type="button"
              onClick={onRequestNotificationPermission}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-orange-400 border border-orange-500/35 transition-colors"
              title="შეტყობინებების ველში კომპაქტური მართვის ჩართვა"
              aria-label="შეტყობინებების ველში ჩართვა"
            >
              <Bell className="w-4 h-4" />
            </button>
          )}

          {onMinimize && !isFinishedCelebration && (
            <button
              type="button"
              onClick={onMinimize}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold flex items-center gap-1 border border-slate-700 transition-colors"
              title="ჩაკეცვა კომპაქტურ შეტყობინებაში"
            >
              <Minimize2 className="w-3.5 h-3.5 text-orange-400" />
              <span className="hidden sm:inline">ჩაკეცვა</span>
            </button>
          )}

          <button
            onClick={handleCheckFinish}
            className={`text-xs font-bold px-3 py-1.5 rounded-lg text-white transition-colors flex items-center gap-1.5 ${
              incompleteExercises.length === 0
                ? 'bg-emerald-600 hover:bg-emerald-500'
                : 'bg-amber-600 hover:bg-amber-500'
            }`}
          >
            {incompleteExercises.length > 0 && <AlertTriangle className="w-3.5 h-3.5 shrink-0" />}
            <span>დასრულება</span>
          </button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-800 h-1.5 shrink-0">
        <div
          className="bg-orange-500 h-full transition-all duration-300"
          style={{ width: `${((currentIdx + 1) / totalExercises) * 100}%` }}
        />
      </div>

      {/* Sticky Compact Exercise Navigation Bar (Never hides on scroll) */}
      <div className="sticky top-0 z-30 bg-slate-900/98 backdrop-blur-md border-b border-slate-800/90 px-2.5 sm:px-4 py-2 flex flex-col gap-2 shadow-md shrink-0">
        <div className="flex items-center justify-between gap-2">
          {/* Compact Arrows & Count */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handlePrev}
              disabled={currentIdx === 0}
              className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-25 border border-slate-700/80 text-white flex items-center justify-center active:scale-95 transition-all"
              title="წინა ვარჯიში"
              aria-label="წინა ვარჯიში"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-center font-mono tabular-nums">
              <span className="text-xs font-black text-orange-400">
                {currentIdx + 1}/{totalExercises}
              </span>
            </div>

            <button
              type="button"
              onClick={handleNext}
              className="w-8 h-8 rounded-lg bg-orange-600 hover:bg-orange-500 text-white flex items-center justify-center active:scale-95 shadow-sm transition-all"
              title={currentIdx === exercises.length - 1 ? 'დასრულება' : 'შემდეგი ვარჯიში'}
              aria-label="შემდეგი ვარჯიში"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Incomplete Indicator Badge + Current Exercise Title + Elapsed Time */}
          <div className="flex-1 min-w-0 flex items-center justify-end gap-1.5">
            {incompleteExercises.length > 0 && (
              <button
                type="button"
                onClick={() => setShowExerciseStatusList((prev) => !prev)}
                className="px-2 py-1 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/45 text-amber-300 text-[11px] font-bold flex items-center gap-1 shrink-0 transition-colors"
                title="დაუსრულებელი ვარჯიშების ნახვა"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="tabular-nums">დარჩა {incompleteExercises.length}</span>
              </button>
            )}

            <span className="text-xs font-semibold text-slate-300 truncate">
              {currentExercise.name}
            </span>

            <div className="px-2.5 py-1 rounded-lg bg-slate-800/90 border border-slate-700/70 text-white font-mono text-xs font-black tabular-nums shrink-0 flex items-center gap-1">
              <Timer className="w-3.5 h-3.5 text-orange-400" />
              <span>
                {String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:
                {String(elapsedSeconds % 60).padStart(2, '0')}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Exercise Status Drawer (tap 'დარჩა X' badge to inspect/jump) */}
        {showExerciseStatusList && (
          <div
            data-no-swipe="true"
            className="rounded-xl bg-slate-950 border border-slate-800 p-2 space-y-1 max-h-52 overflow-y-auto"
          >
            <div className="px-1.5 py-1 flex items-center justify-between text-[11px] font-bold text-slate-400">
              <span>
                შესრულებულია {completedExercisesCount}/{totalExercises} ვარჯიში
              </span>
              <button
                type="button"
                onClick={() => setShowExerciseStatusList(false)}
                className="text-slate-400 hover:text-white px-1"
              >
                დახურვა
              </button>
            </div>
            {exerciseStatuses.map((item) => (
              <button
                key={item.exercise.id}
                type="button"
                onClick={() => {
                  setCurrentIdx(item.index);
                  setShowExerciseStatusList(false);
                }}
                className={`w-full min-h-[42px] px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between gap-2 transition-colors ${
                  item.index === currentIdx
                    ? 'border-orange-500 bg-orange-500/10 text-white'
                    : item.isDone
                    ? 'border-emerald-500/20 bg-emerald-500/5 text-emerald-200'
                    : 'border-amber-500/30 bg-amber-500/10 text-amber-100'
                }`}
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span
                    className={`w-6 h-6 rounded-md text-[11px] font-mono font-black flex items-center justify-center shrink-0 ${
                      item.isDone
                        ? 'bg-emerald-500 text-white'
                        : 'bg-amber-500 text-slate-950'
                    }`}
                  >
                    {item.isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : '!'}
                  </span>
                  <span className="text-xs font-bold truncate">
                    {item.index + 1}. {item.exercise.name}
                  </span>
                </div>
                <span className="text-[11px] font-mono tabular-nums font-bold shrink-0">
                  {item.doneSets}/{item.totalSets}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Runner Body */}
      {isFinishedCelebration ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto space-y-6">
          <div className="w-20 h-20 rounded-full bg-emerald-500/20 border border-emerald-500 flex items-center justify-center text-emerald-400">
            <Trophy className="w-10 h-10" />
          </div>

          <div>
            <h2 className="text-2xl font-black text-white">ყოჩაღ! ვარჯიში შესრულებულია!</h2>
            <p className="text-sm text-slate-400 mt-2">
              დღევანდელი სავარჯიშო გეგმა {day.name}-სთვის წარმატებით ჩაიწერა.
            </p>
          </div>

          <div className="w-full p-4 rounded-xl bg-slate-900 border border-slate-800 flex justify-around">
            <div className="text-center">
              <span className="text-xs text-slate-500 block">ვარჯიშები</span>
              <span className="text-lg font-bold text-white font-mono">{totalExercises}</span>
            </div>
            <div className="text-center">
              <span className="text-xs text-slate-500 block">სტატუსი</span>
              <span className="text-lg font-bold text-emerald-400 font-mono">100%</span>
            </div>
            <div className="text-center">
              <span className="text-xs text-slate-500 block">სერია</span>
              <span className="text-lg font-bold text-orange-400 font-mono flex items-center justify-center gap-1">
                <Flame className="w-4 h-4 fill-current" /> +1
              </span>
            </div>
          </div>

          <button
            onClick={handleClose}
            className="w-full py-3.5 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-base shadow-lg transition-transform active:scale-98"
          >
            მთავარ გვერდზე დაბრუნება
          </button>
        </div>
      ) : (
        <div
          key={currentExercise.id}
          style={
            swipeOffsetX !== 0
              ? { transform: `translateX(${swipeOffsetX}px)`, transition: 'none' }
              : { transition: 'transform 180ms ease-out' }
          }
          className="flex-1 overflow-y-auto p-4 sm:p-6 max-w-lg mx-auto w-full flex flex-col justify-between animate-in fade-in duration-150"
        >
          <div className="space-y-5">
            {/* Exercise Header */}
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="text-xs px-2.5 py-0.5 rounded bg-orange-500/20 text-orange-400 font-semibold">
                  {currentExercise.muscleGroup}
                </span>
                <span className="text-xs text-slate-400 font-mono">
                  {currentExercise.setsReps}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
                {currentExercise.name}
              </h1>
            </div>

            {/* Embedded Auto-Playing Video Instruction */}
            {(() => {
              const activeUrl = currentExercise.videoUrl || '';
              const driveFileIdMatch = activeUrl.match(/(?:file\/d\/|open\?id=|uc\?id=|folders\/|id=)([a-zA-Z0-9_-]{25,45})/);
              const driveId = driveFileIdMatch ? driveFileIdMatch[1] : null;
              const driveDirectStreamUrl = driveId ? `https://drive.google.com/uc?export=download&id=${driveId}` : null;
              const driveEmbedUrl = driveId ? `https://drive.google.com/file/d/${driveId}/preview` : null;

              const isDirectFileUrl = activeUrl && (activeUrl.startsWith('/') || /\.(mp4|mov|webm|m4v)(\?.*)?$/i.test(activeUrl));
              const directSrc = localBlobUrl || driveDirectStreamUrl || (isDirectFileUrl ? activeUrl : null);

              const activeYtId = extractYoutubeId(activeUrl) || getExerciseVideoId(currentExercise.name, currentExercise.youtubeVideoId, activeUrl);
              const youtubeEmbedUrl = `https://www.youtube-nocookie.com/embed/${activeYtId}?autoplay=1&mute=1&loop=1&playlist=${activeYtId}&controls=1&modestbranding=1&rel=0&playsinline=1`;
              const resolvedIframeSrc = driveEmbedUrl || (activeUrl && !activeUrl.includes('youtube.com') && !activeUrl.includes('youtu.be') ? activeUrl : youtubeEmbedUrl);

              return (
                <div className="rounded-2xl overflow-hidden border border-slate-800 bg-black shadow-xl relative group">
                  <div className="aspect-video w-full max-h-[220px] sm:max-h-[260px] flex items-center justify-center bg-black relative">
                    {directSrc ? (
                      <video
                        key={`${currentExercise.id}_${directSrc}`}
                        src={directSrc}
                        autoPlay
                        loop
                        muted
                        playsInline
                        controls
                        className="w-full h-full object-contain bg-black"
                      />
                    ) : (
                      <iframe
                        key={`${currentExercise.id}_${resolvedIframeSrc}`}
                        src={resolvedIframeSrc}
                        title={`${currentExercise.name} video tutorial`}
                        className="w-full h-full border-0 bg-black"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                        allowFullScreen
                      />
                    )}

                    <div className="absolute top-2.5 left-2.5 pointer-events-none z-10">
                      <span className="px-2.5 py-0.5 rounded-lg bg-black/75 backdrop-blur-md text-[10px] text-white font-bold flex items-center gap-1.5 border border-white/10">
                        <span>{localBlobUrl ? '📁 შიდა ვიდეო' : '▶ ვიდეო გაიდი'}</span>
                      </span>
                    </div>

                    {/* Fullscreen & Technique Rules Modal Launcher */}
                    <button
                      type="button"
                      onClick={() => setIsTechniqueOpen(true)}
                      className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-xl bg-black/80 hover:bg-orange-600 text-white text-xs font-bold backdrop-blur-md border border-white/10 transition-colors flex items-center gap-1.5 shadow-md z-10"
                      title="სრული ეკრანი & ტექნიკის წესები"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>სრული გაიდი & წესები</span>
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Set by Set Big Action Buttons */}
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                სეტების შესრულება
              </h3>

              {pendingBulkWeight !== null && onApplyWeightToAllSets && (
                <div className="p-3 rounded-xl bg-orange-500/15 border border-orange-500/40 flex items-center justify-between gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Dumbbell className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>
                      დავაყენოთ ყველა სეტის წონა{' '}
                      <strong className="font-mono text-orange-400">{pendingBulkWeight} კგ</strong>-ზე?
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5 ml-auto">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyWeightToAllSets(currentExercise.id, pendingBulkWeight);
                        setPendingBulkWeight(null);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs shadow-xs active:scale-95 transition-all"
                    >
                      დიახ, ყველაზე ({pendingBulkWeight} კგ)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingBulkWeight(null)}
                      className="px-2 py-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 text-xs font-medium transition-colors"
                    >
                      არა
                    </button>
                  </div>
                </div>
              )}

              <div className="grid gap-2.5">
                {Array.from({ length: currentExercise.defaultSets }).map((_, idx) => {
                  const set = sets[idx] || { completed: false };
                  const suggestedW = getSuggestedWeightForSet(currentExercise.suggestedWeights, idx);
                  const numericDefaultReps =
                    (currentExercise.defaultReps || '')
                      .replace(/[^\d\-–.,]/g, '')
                      .trim() ||
                    String(parseRepsNumber(currentExercise.defaultReps) || '—');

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
                      onClick={() => handleSetDone(idx)}
                      className={`w-full p-2.5 sm:p-3 rounded-2xl border flex items-center gap-2.5 sm:gap-3 text-left transition-all cursor-pointer ${
                        set.completed
                          ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 shadow-sm shadow-emerald-950/30'
                          : 'bg-slate-900 border-slate-800 text-white hover:border-slate-700'
                      }`}
                    >
                      {/* Set Complete Checkbox (shows set number cleanly when unchecked) */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSetDone(idx);
                        }}
                        className={`w-10 h-12 rounded-xl border-2 flex items-center justify-center shrink-0 font-mono font-black text-base tabular-nums transition-colors ${
                          set.completed
                            ? 'bg-emerald-500 border-emerald-500 text-white shadow-sm'
                            : 'border-slate-600 bg-slate-950/70 text-slate-300 hover:border-orange-500'
                        }`}
                        title={`სეტი ${idx + 1} შესრულების მონიშვნა`}
                        aria-label={`სეტი ${idx + 1}`}
                      >
                        {set.completed ? <Check className="w-5 h-5 stroke-[3]" /> : idx + 1}
                      </button>

                      {/* 2 Big Boxes: Weight & Reps (numeric values + icons only) */}
                      <div
                        data-no-swipe="true"
                        onClick={(e) => e.stopPropagation()}
                        className="flex-1 grid grid-cols-2 gap-2.5 min-w-0"
                      >
                        <div className="flex items-center gap-2 bg-slate-950/90 px-2.5 py-1.5 rounded-xl border border-slate-800/90 min-w-0">
                          <Dumbbell className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 shrink-0" />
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
                            modalTitle={`${currentExercise.name} — სეტი ${idx + 1} (წონა)`}
                            title="წონის არჩევა"
                            unit="კგ"
                            allowDecimal={false}
                            onChange={(val) => handleWeightChange(idx, val)}
                            triggerClassName="flex-1 w-full min-h-[42px] bg-slate-900 text-white font-mono font-black text-xl sm:text-2xl tabular-nums rounded-xl px-2 border border-slate-700/90 outline-none hover:border-orange-500 cursor-pointer"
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

                        <div className="flex items-center gap-2 bg-slate-950/90 px-2.5 py-1.5 rounded-xl border border-slate-800/90 min-w-0">
                          <Repeat className="w-4 h-4 sm:w-5 sm:h-5 text-orange-500 shrink-0" />
                          <WheelSelect
                            value={set.reps !== undefined ? String(set.reps) : ''}
                            triggerLabel={repsDisplay}
                            fallbackFocusValue={String(parseRepsNumber(currentExercise.defaultReps) || 12)}
                            modalTitle={`${currentExercise.name} — სეტი ${idx + 1} (გამეორება)`}
                            title="გამეორებების არჩევა"
                            unit="გამ."
                            allowDecimal={false}
                            onChange={(val) => handleRepsChange(idx, val)}
                            triggerClassName="flex-1 w-full min-h-[42px] bg-slate-900 text-white font-mono font-black text-xl sm:text-2xl tabular-nums rounded-xl px-2 border border-slate-700/90 outline-none hover:border-orange-500 cursor-pointer"
                            options={[
                              {
                                value: '',
                                label: currentExercise.defaultReps ? `გეგმა: ${currentExercise.defaultReps}` : '—',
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

            {/* Rest Timer Controls */}
            {isResting && (
              <div className="p-4 rounded-xl bg-slate-900 border border-orange-500/40 text-center">
                <span className="text-xs text-slate-400 uppercase tracking-wider block mb-1">
                  შესვენების ტაიმერი
                </span>
                <span className="text-5xl font-black font-mono text-orange-400 tabular-nums tracking-tight">
                  {restSecondsLeft}წმ
                </span>
                <div className="flex justify-center gap-2 mt-3">
                  <button
                    onClick={() =>
                      onAddRestSeconds
                        ? onAddRestSeconds(15)
                        : setInternalRestSecondsLeft((p) => p + 15)
                    }
                    className="px-3 py-1 rounded bg-slate-800 text-xs text-slate-300 hover:bg-slate-700"
                  >
                    +15წმ
                  </button>
                  <button
                    onClick={() =>
                      onStopRest ? onStopRest() : setInternalIsResting(false)
                    }
                    className="px-3 py-1 rounded bg-slate-800 text-xs text-rose-400 hover:bg-slate-700"
                  >
                    გამოტოვება
                  </button>
                </div>
              </div>
            )}

            {/* Tips snippet */}
            {currentExercise.tips && currentExercise.tips.length > 0 && (
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800/80 text-xs text-slate-400 space-y-1">
                <span className="font-semibold text-slate-300 block mb-1">რჩევა ტექნიკისთვის:</span>
                <p>• {currentExercise.tips[0]}</p>
              </div>
            )}
          </div>

          {/* Bottom Navigation Buttons */}
          <div className="pt-6 pb-2 flex items-center justify-between gap-3 shrink-0">
            <button
              onClick={handlePrev}
              disabled={currentIdx === 0}
              className="h-12 px-4 rounded-xl bg-slate-900 disabled:opacity-30 border border-slate-800 text-white font-medium text-sm flex items-center gap-1"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>წინა</span>
            </button>

            <button
              onClick={handleNext}
              className="flex-1 h-12 rounded-xl bg-orange-600 hover:bg-orange-500 text-white font-bold text-sm flex items-center justify-center gap-1 shadow-lg shadow-orange-600/30 active:scale-98 transition-all"
            >
              <span>{currentIdx === exercises.length - 1 ? 'ვარჯიშის დასრულება' : 'შემდეგი ვარჯიში'}</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Technique & Video Modal */}
      <VideoModal
        exercise={currentExercise}
        isOpen={isTechniqueOpen}
        onClose={() => setIsTechniqueOpen(false)}
        onUpdateExerciseVideos={onUpdateExerciseVideos}
        hasPrevExercise={currentIdx > 0}
        hasNextExercise={currentIdx < exercises.length - 1}
        onPrevExercise={handlePrev}
        onNextExercise={() => {
          if (currentIdx < exercises.length - 1) {
            if (!isCurrentExComplete) {
              setIsTechniqueOpen(false);
              setPendingNextWarningIdx(currentIdx + 1);
            } else {
              setCurrentIdx(currentIdx + 1);
            }
          }
        }}
        exerciseCounterLabel={`${currentIdx + 1}/${totalExercises}`}
      />

      {/* Incomplete Exercise Advance Warning Modal (on Next / Swipe Left) */}
      {pendingNextWarningIdx !== null && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="დაუსრულებელი ვარჯიშის გაფრთხილება"
        >
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/40 bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-black text-white">
                  ვარჯიში ბოლომდე არ დასრულებულა
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  „<strong className="text-white">{currentExercise.name}</strong>“ — მონიშნულია{' '}
                  <strong className="font-mono text-amber-400 tabular-nums">
                    {completedSetsCount}/{currentTotalSets}
                  </strong>{' '}
                  სეტი. გსურთ სეტების დასრულება გადასვლამდე?
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setPendingNextWarningIdx(null)}
                className="w-full min-h-[46px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
              >
                დარჩენა და სეტების დასრულება
              </button>
              <button
                type="button"
                onClick={() => {
                  const targetIdx = pendingNextWarningIdx;
                  setPendingNextWarningIdx(null);
                  setCurrentIdx(targetIdx);
                }}
                className="w-full min-h-[44px] px-4 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
              >
                მაინც შემდეგ ვარჯიშზე გადასვლა →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Finish Workout Incomplete Exercises Warning Modal */}
      {showFinishIncompleteModal && (
        <div
          data-no-swipe="true"
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in"
          role="dialog"
          aria-modal="true"
          aria-label="დაუსრულებელი ვარჯიშების სია"
        >
          <div className="w-full max-w-md rounded-2xl border border-amber-500/45 bg-slate-900 p-5 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-start gap-3 shrink-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="text-base font-black text-white">
                  დაუსრულებელია {incompleteExercises.length} ვარჯიში
                </h3>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  დარწმუნდით, რომ არ გამოგრჩათ სეტი ან ვარჯიში. დააჭირეთ ვარჯიშს დასაბრუნებლად:
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowFinishIncompleteModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 shrink-0"
                aria-label="დახურვა"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-2 pr-0.5 flex-1">
              {incompleteExercises.map((item) => (
                <button
                  key={item.exercise.id}
                  type="button"
                  onClick={() => {
                    setShowFinishIncompleteModal(false);
                    setCurrentIdx(item.index);
                  }}
                  className="w-full min-h-[48px] px-3 py-2 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/20 text-left flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0 flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-lg bg-amber-500 text-slate-950 font-mono font-black text-xs flex items-center justify-center shrink-0">
                      {item.index + 1}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold text-white truncate">
                        {item.exercise.name}
                      </div>
                      <div className="text-[11px] text-amber-300 font-medium">
                        {item.exercise.muscleGroup} · {item.doneSets}/{item.totalSets} სეტი შესრულდა
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-amber-300 shrink-0">
                    გადასვლა →
                  </span>
                </button>
              ))}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 shrink-0 pt-1">
              <button
                type="button"
                onClick={() => {
                  const first = incompleteExercises[0];
                  setShowFinishIncompleteModal(false);
                  if (first) setCurrentIdx(first.index);
                }}
                className="flex-1 min-h-[46px] px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs sm:text-sm transition-colors"
              >
                გამოტოვებულზე გადასვლა
              </button>
              <button
                type="button"
                onClick={confirmFinishWorkout}
                className="min-h-[46px] px-4 rounded-xl border border-slate-700 bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm transition-colors"
              >
                მაინც დასრულება
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
