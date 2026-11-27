import React, { useEffect, useState } from 'react';
import { Play, Pause, RotateCcw, X, Plus, Minus, Volume2 } from 'lucide-react';
import { sound } from '../utils/audio';

interface RestTimerModalProps {
  initialSeconds: number;
  isOpen: boolean;
  onClose: () => void;
}

export const RestTimerModal: React.FC<RestTimerModalProps> = ({
  initialSeconds,
  isOpen,
  onClose,
}) => {
  const [totalSeconds, setTotalSeconds] = useState(initialSeconds);
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [isRunning, setIsRunning] = useState(true);

  useEffect(() => {
    setTotalSeconds(initialSeconds);
    setSecondsLeft(initialSeconds);
    setIsRunning(true);
  }, [initialSeconds, isOpen]);

  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    if (isOpen && isRunning && secondsLeft > 0) {
      interval = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 4 && prev > 1) {
            sound.playTick();
          }
          if (prev === 1) {
            sound.playTimerAlert();
          }
          return prev - 1;
        });
      }, 1000);
    } else if (secondsLeft === 0 && isRunning) {
      setIsRunning(false);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isOpen, isRunning, secondsLeft]);

  if (!isOpen) return null;

  const progress = totalSeconds > 0 ? (secondsLeft / totalSeconds) : 0;
  const strokeDashoffset = 283 * (1 - progress);

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleAdjust = (delta: number) => {
    setSecondsLeft((prev) => Math.max(5, prev + delta));
    setTotalSeconds((prev) => Math.max(5, prev + delta));
  };

  const setPreset = (s: number) => {
    setTotalSeconds(s);
    setSecondsLeft(s);
    setIsRunning(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 w-full max-w-sm shadow-2xl relative text-center">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="დახურვა"
        >
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-sm font-semibold tracking-wider uppercase text-slate-500 dark:text-slate-400 mb-1">
          შესვენების ტაიმერი
        </h3>
        <p className="text-xs text-slate-400 dark:text-slate-500 mb-5">
          მოემზადეთ შემდეგი სეტისთვის
        </p>

        {/* Circular Progress Ring */}
        <div className="relative w-48 h-48 mx-auto flex items-center justify-center mb-6">
          <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 100 100">
            {/* Background circle */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="transparent"
              stroke="currentColor"
              strokeWidth="6"
              className="text-slate-100 dark:text-slate-800"
            />
            {/* Active animated stroke */}
            <circle
              cx="50"
              cy="50"
              r="45"
              fill="transparent"
              stroke="currentColor"
              strokeWidth="6"
              strokeDasharray="283"
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className={`transition-all duration-300 ${
                secondsLeft <= 5 ? 'text-rose-500' : 'text-orange-500'
              }`}
            />
          </svg>

          {/* Time In Center */}
          <div className="absolute flex flex-col items-center">
            <span className="text-4xl font-extrabold font-mono tracking-tight tabular-nums text-slate-900 dark:text-white">
              {formatTime(secondsLeft)}
            </span>
            <span className="text-xs font-medium text-slate-400 mt-1">
              {secondsLeft === 0 ? 'დრო ამოიწურა!' : isRunning ? 'მიმდინარეობს' : 'შეჩერებულია'}
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-3 mb-6">
          <button
            onClick={() => handleAdjust(-15)}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            title="-15 წამი"
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            onClick={() => setIsRunning(!isRunning)}
            className="w-14 h-14 rounded-2xl bg-orange-600 hover:bg-orange-500 text-white shadow-lg shadow-orange-600/30 flex items-center justify-center active:scale-95 transition-all"
            aria-label={isRunning ? 'შეჩერება' : 'გაგრძელება'}
          >
            {isRunning ? <Pause className="w-6 h-6 fill-current" /> : <Play className="w-6 h-6 fill-current ml-0.5" />}
          </button>

          <button
            onClick={() => {
              setSecondsLeft(totalSeconds);
              setIsRunning(true);
            }}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            title="თავიდან დაწყება"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            onClick={() => handleAdjust(15)}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 flex items-center justify-center transition-colors"
            title="+15 წამი"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        {/* Quick Presets */}
        <div className="grid grid-cols-4 gap-2 pt-4 border-t border-slate-100 dark:border-slate-800">
          {[30, 60, 90, 120].map((sec) => (
            <button
              key={sec}
              onClick={() => setPreset(sec)}
              className={`py-1.5 text-xs font-semibold rounded-lg border transition-colors ${
                totalSeconds === sec && isRunning
                  ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/30'
                  : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-400 border-transparent hover:border-slate-200 dark:hover:border-slate-700'
              }`}
            >
              {sec}წმ
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
