import React, { useState } from 'react';
import { DailyHabits } from '../types/workout';
import { Droplet, Footprints, Sparkles, Moon, Plus, Minus, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { sound } from '../utils/audio';

interface DailyHabitsTrackerProps {
  dateKey: string;
  habits: DailyHabits;
  onUpdateHabits: (updated: DailyHabits) => void;
}

export const DailyHabitsTracker: React.FC<DailyHabitsTrackerProps> = ({
  dateKey,
  habits,
  onUpdateHabits,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  const currentWater = habits?.waterMl || 0;
  const targetWater = habits?.waterGoalMl || 2500;
  const currentSteps = habits?.steps || 0;
  const targetSteps = habits?.stepsGoal || 10000;
  const isMobilityDone = habits?.mobilityDone || false;
  const sleepHours = habits?.sleepHours || 8;

  const waterPercent = Math.min(100, Math.round((currentWater / targetWater) * 100));
  const stepsPercent = Math.min(100, Math.round((currentSteps / targetSteps) * 100));

  const addWater = (ml: number) => {
    const next = Math.max(0, currentWater + ml);
    onUpdateHabits({ ...habits, waterMl: next });
    sound.playTick();
  };

  const addSteps = (s: number) => {
    const next = Math.max(0, currentSteps + s);
    onUpdateHabits({ ...habits, steps: next });
    sound.playTick();
  };

  const toggleMobility = () => {
    const next = !isMobilityDone;
    onUpdateHabits({ ...habits, mobilityDone: next });
    if (next) sound.playCompleteChord();
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
      {/* Collapsed Bar / Header (Always Visible) */}
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        className="p-3.5 sm:p-4 flex items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                დღის რეჟიმი & აღდგენა
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                დამატებითი ინფორმაცია
              </span>
              {waterPercent >= 100 && stepsPercent >= 100 && (
                <span className="text-[11px] font-bold text-emerald-500 flex items-center gap-1">
                  🔥 მიზნები შესრულებულია
                </span>
              )}
            </div>

            {/* Quick Mini Badges when collapsed or preview */}
            <div className="flex items-center gap-2.5 sm:gap-3 text-xs text-slate-500 dark:text-slate-400 mt-1 flex-wrap font-mono">
              <span className="flex items-center gap-1">
                <Droplet className="w-3 h-3 text-sky-500" />
                <span>{currentWater} / {targetWater} მლ</span>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Footprints className="w-3 h-3 text-emerald-500" />
                <span>{currentSteps.toLocaleString()} ნაბიჯი</span>
              </span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <Moon className="w-3 h-3 text-indigo-400" />
                <span>{sleepHours}სთ</span>
              </span>
              {isMobilityDone && (
                <>
                  <span>·</span>
                  <span className="text-purple-600 dark:text-purple-400 font-sans text-[11px] font-semibold">
                    გახურება ✓
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Toggle Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded(!isExpanded);
          }}
          className="text-xs font-bold px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center gap-1.5 transition-colors shrink-0"
        >
          <span>{isExpanded ? 'ჩაკეცვა' : 'გახსნა'}</span>
          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expanded Interactive Controls */}
      {isExpanded && (
        <div className="p-4 sm:p-5 pt-1 border-t border-slate-100 dark:border-slate-800 space-y-4 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {/* Water Intake Card */}
            <div className="p-3.5 rounded-xl bg-sky-50/50 dark:bg-sky-950/20 border border-sky-100 dark:border-sky-900/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-sky-800 dark:text-sky-300 flex items-center gap-1.5">
                    <Droplet className="w-4 h-4 text-sky-500 fill-sky-500/30" />
                    <span>წყლის მიღება</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-sky-700 dark:text-sky-400">
                    {currentWater} / {targetWater} მლ ({waterPercent}%)
                  </span>
                </div>

                <div className="w-full bg-sky-200/50 dark:bg-sky-900/40 h-2 rounded-full overflow-hidden mb-3">
                  <div
                    className="bg-sky-500 h-full transition-all duration-300"
                    style={{ width: `${waterPercent}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  onClick={() => addWater(250)}
                  className="flex-1 py-1 px-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1 transition-all active:scale-95"
                >
                  <Plus className="w-3 h-3" /> 250 მლ (ჭიქა)
                </button>
                <button
                  onClick={() => addWater(500)}
                  className="py-1 px-2.5 rounded-lg bg-sky-100 dark:bg-sky-900/60 hover:bg-sky-200 text-sky-700 dark:text-sky-300 font-semibold text-xs transition-colors"
                >
                  +500 მლ
                </button>
                <button
                  onClick={() => addWater(-250)}
                  className="p-1 rounded-lg text-sky-400 hover:text-sky-600 dark:hover:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/40"
                  title="-250 მლ"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Steps Tracker Card */}
            <div className="p-3.5 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/30 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300 flex items-center gap-1.5">
                    <Footprints className="w-4 h-4 text-emerald-500" />
                    <span>ნაბიჯები (სიარული)</span>
                  </span>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                    {currentSteps.toLocaleString()} / {targetSteps.toLocaleString()} ({stepsPercent}%)
                  </span>
                </div>

                <div className="w-full bg-emerald-200/50 dark:bg-emerald-900/40 h-2 rounded-full overflow-hidden mb-3">
                  <div
                    className="bg-emerald-500 h-full transition-all duration-300"
                    style={{ width: `${stepsPercent}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 pt-1">
                <button
                  onClick={() => addSteps(1000)}
                  className="flex-1 py-1 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1 transition-all active:scale-95"
                >
                  <Plus className="w-3 h-3" /> 1,000 ნაბიჯი
                </button>
                <button
                  onClick={() => addSteps(3000)}
                  className="py-1 px-2.5 rounded-lg bg-emerald-100 dark:bg-emerald-900/60 hover:bg-emerald-200 text-emerald-700 dark:text-emerald-300 font-semibold text-xs transition-colors"
                >
                  +3,000
                </button>
                <button
                  onClick={() => addSteps(-1000)}
                  className="p-1 rounded-lg text-emerald-400 hover:text-emerald-600 dark:hover:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/40"
                  title="-1,000 ნაბიჯი"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Habit Checkboxes & Sleep */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
            <button
              onClick={toggleMobility}
              className={`p-2.5 rounded-xl border flex items-center gap-2.5 text-left transition-all ${
                isMobilityDone
                  ? 'bg-purple-50 dark:bg-purple-950/40 border-purple-300 dark:border-purple-800/60 text-purple-800 dark:text-purple-300'
                  : 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
              }`}
            >
              <div
                className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                  isMobilityDone
                    ? 'bg-purple-600 border-purple-600 text-white'
                    : 'border-slate-300 dark:border-slate-600'
                }`}
              >
                {isMobilityDone && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <div>
                <span className="text-xs font-bold block">დილის გახურება & გაჭიმვა</span>
                <span className="text-[11px] text-slate-500">10 წუთი სახსრების მობილობისთვის</span>
              </div>
            </button>

            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                <Moon className="w-4 h-4 text-indigo-400" />
                <div>
                  <span className="font-bold block">ძილის ხანგრძლივობა:</span>
                  <span className="text-[11px] text-slate-500">სრული აღდგენისთვის</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 font-mono font-bold">
                <button
                  onClick={() => onUpdateHabits({ ...habits, sleepHours: Math.max(4, sleepHours - 0.5) })}
                  className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
                  aria-label="ძილის შემცირება"
                >
                  -
                </button>
                <span className="w-10 text-center font-bold text-slate-900 dark:text-white">{sleepHours}სთ</span>
                <button
                  onClick={() => onUpdateHabits({ ...habits, sleepHours: Math.min(12, sleepHours + 0.5) })}
                  className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors"
                  aria-label="ძილის მომატება"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
