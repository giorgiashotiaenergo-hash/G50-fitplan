import React, { useState, useEffect } from 'react';
import { Exercise } from '../types/workout';
import { Play, Pause, RotateCcw, X, Check, Timer } from 'lucide-react';
import { sound } from '../utils/audio';

interface CardioTimerModalProps {
  exercise: Exercise | null;
  isOpen: boolean;
  onClose: () => void;
  onCompleteExercise: (exerciseId: string) => void;
}

export const CardioTimerModal: React.FC<CardioTimerModalProps> = ({
  exercise,
  isOpen,
  onClose,
  onCompleteExercise,
}) => {
  if (!isOpen || !exercise) return null;

  const defaultDuration = exercise.timerDurationSeconds || (exercise.name.includes('Plank') ? 30 : 1200);

  const [mode, setMode] = useState<'countdown' | 'stopwatch'>('countdown');
  const [totalSeconds, setTotalSeconds] = useState(defaultDuration);
  const [seconds, setSeconds] = useState(defaultDuration);
  const [isRunning, setIsRunning] = useState(false);

  useEffect(() => {
    const d = exercise.timerDurationSeconds || (exercise.name.includes('Plank') ? 30 : 1200);
    setTotalSeconds(d);
    setSeconds(mode === 'countdown' ? d : 0);
    setIsRunning(false);
  }, [exercise, mode]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isRunning) {
      interval = setInterval(() => {
        if (mode === 'countdown') {
          setSeconds((prev) => {
            if (prev <= 4 && prev > 1) {
              sound.playTick();
            }
            if (prev === 1) {
              sound.playTimerAlert();
              setIsRunning(false);
            }
            return Math.max(0, prev - 1);
          });
        } else {
          setSeconds((prev) => prev + 1);
        }
      }, 1000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, mode]);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleFinish = () => {
    sound.playCompleteChord();
    onCompleteExercise(exercise.id);
    onClose();
  };

  const percent = mode === 'countdown' && totalSeconds > 0
    ? Math.round(((totalSeconds - seconds) / totalSeconds) * 100)
    : 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-sm shadow-2xl p-6 text-center relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center justify-center gap-1.5 mb-1 text-emerald-500">
          <Timer className="w-4 h-4" />
          <span className="text-xs font-bold tracking-wider uppercase">
            {exercise.name}
          </span>
        </div>

        <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-4">
          {exercise.setsReps}
        </h3>

        {/* Mode switcher */}
        <div className="inline-flex p-1 bg-slate-100 dark:bg-slate-800 rounded-lg mb-6">
          <button
            onClick={() => {
              setMode('countdown');
              setSeconds(totalSeconds);
              setIsRunning(false);
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
              mode === 'countdown'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            უკუთვლა
          </button>
          <button
            onClick={() => {
              setMode('stopwatch');
              setSeconds(0);
              setIsRunning(false);
            }}
            className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors ${
              mode === 'stopwatch'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            წამზომი
          </button>
        </div>

        {/* Big Digit Display */}
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 mb-6">
          <div className="text-5xl font-black font-mono tracking-tight tabular-nums text-slate-900 dark:text-white">
            {formatTime(seconds)}
          </div>
          {mode === 'countdown' && (
            <div className="w-full bg-slate-200 dark:bg-slate-800 h-1.5 rounded-full mt-4 overflow-hidden">
              <div
                className="bg-emerald-500 h-full transition-all duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <button
            onClick={() => {
              setSeconds(mode === 'countdown' ? totalSeconds : 0);
              setIsRunning(false);
            }}
            className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            title="გადატვირთვა"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsRunning(!isRunning)}
            className="w-16 h-16 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg shadow-emerald-600/30 flex items-center justify-center active:scale-95 transition-all"
            aria-label={isRunning ? 'შეჩერება' : 'დაწყება'}
          >
            {isRunning ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current ml-1" />}
          </button>

          <button
            onClick={handleFinish}
            className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-200 dark:hover:bg-emerald-900/60 flex items-center justify-center transition-colors"
            title="შესრულებულად მონიშვნა"
          >
            <Check className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        <p className="text-xs text-slate-400">
          დასრულებისას დააჭირეთ მწვანე ღილაკს ვარჯიშის დასაფიქსირებლად
        </p>
      </div>
    </div>
  );
};
